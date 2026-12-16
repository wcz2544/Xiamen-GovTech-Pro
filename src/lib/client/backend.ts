import samples from '../../../data/sample_materials.json';
import { exportMarkdown, goldenDataset, runEvaluation, type EvalSnapshot } from '../eval/runner';
import { cleanUntrusted } from '../guardrails/security';
import { complete, embed, resolveEndpoint, runtimeExplanation } from '../llm/client';
import { corpus } from '../rag/corpus';
import { runPolicyPipeline, type PipelineEvent } from '../rag/pipeline';
import { reviewMaterials } from '../rules/prereviewEngine';
import {
  materialSchema,
  type CalculationInput,
  type MaterialOverride,
  type MaterialPackage,
  type ModelConfig,
  type Version,
} from '../types';
import type {
  PoliciesApiResponse,
  PrereviewApiResponse,
  PresetMaterialCase,
} from '../../components/types';

export const IS_STATIC_PAGES = process.env.NEXT_PUBLIC_STATIC_PAGES === 'true';

let staticLatestEval: EvalSnapshot | null = null;

function parseTextMaterialsClient(text: string): {
  materials: MaterialPackage;
  injectionDetected: boolean;
  incomplete: boolean;
} {
  const cleaned = cleanUntrusted(text);
  const raw = cleaned.text;
  try {
    const parsed = JSON.parse(text);
    const mat = materialSchema.parse(parsed);
    return { materials: mat, injectionDetected: cleaned.detected, incomplete: false };
  } catch {
    const entity = raw.match(/(?:企业名称|申报单位|公司)[:：\s]*([^\s，。,；;\n]{2,40})/)?.[1] ?? '待核验企业';
    const taxMatch = raw.match(/(?:A107012|税务|加计扣除)[^\d]{0,12}(\d[\d,]*(?:\.\d+)?)\s*(万元|元)/i);
    const statMatch = raw.match(/(?:107-2|统计)[^\d]{0,12}(\d[\d,]*(?:\.\d+)?)\s*(万元|元)/i);
    const auditMatch = raw.match(/(?:审计|财务)[^\d]{0,12}(\d[\d,]*(?:\.\d+)?)\s*(万元|元)/i);
    const dateMatch = raw.match(/(\d{4}-\d{2}-\d{2})/);
    const missingSeal = /漏盖|缺章|未盖公章|公章缺失/.test(raw);
    const financeSeal = /财务专用章/.test(raw);
    const hasOfficialSeal = !missingSeal && !financeSeal && /企业公章|公司公章/.test(raw);
    const prevYearMatch = raw.match(/上年(?:度)?研发(?:费用)?[:：\s]*(\d+(?:\.\d+)?)\s*万元/);
    const defaultStampStatus = missingSeal
      ? 'missing_seal'
      : financeSeal
        ? 'finance_seal_only'
        : hasOfficialSeal
          ? 'official_company_seal_matched'
          : 'unknown';
    const toNum = (m: RegExpMatchArray | null) =>
      m ? Number(m[1].replace(/,/g, '')) : undefined;
    const toUnit = (m: RegExpMatchArray | null): '元' | '万元' =>
      m?.[2] === '元' ? '元' : '万元';

    const materials: MaterialPackage = {
      policy_type: 'rd_subsidy',
      entity_name: entity,
      is_above_scale: !/非规上/.test(raw),
      industry: '规上工业',
      docs: {
        application_form: {
          present: true,
          stamp_status: defaultStampStatus,
          stamp_entity: entity,
        },
        commitment_letter: {
          present: !/缺失承诺书/.test(raw),
          stamp_status: defaultStampStatus,
          stamp_entity: hasOfficialSeal ? entity : undefined,
        },
        tax_return_a107012: {
          present: Boolean(taxMatch || dateMatch),
          years_complete: true,
          filing_event_type: 'annual_settlement_with_rd_deduction',
          filing_date: dateMatch?.[1] ?? null,
          rd_amount_raw: toNum(taxMatch) ?? null,
          unit: toUnit(taxMatch),
          prev_year_rd_wan: prevYearMatch ? Number(prevYearMatch[1]) : undefined,
        },
        tax_certificate: { present: !/缺.*纳税证明/.test(raw), stamp_status: defaultStampStatus },
        stat_101_1: { present: !/缺.*101-1/.test(raw), stamp_status: defaultStampStatus },
        stat_107_2: {
          present: Boolean(statMatch) && !/缺.*107-2/.test(raw),
          stamp_status: defaultStampStatus,
          rd_amount_raw: toNum(statMatch) ?? null,
          unit: toUnit(statMatch),
        },
        ...(auditMatch
          ? { audit_report: { present: true, rd_amount_raw: toNum(auditMatch), unit: toUnit(auditMatch) } }
          : {}),
      },
    };
    return {
      materials,
      injectionDetected: cleaned.detected,
      incomplete: !taxMatch && !statMatch,
    };
  }
}

export async function fetchPoliciesData(): Promise<PoliciesApiResponse> {
  if (!IS_STATIC_PAGES) {
    const res = await fetch('/api/policies');
    return res.json();
  }
  const policies = corpus.policies.map(({ clauses, ...policy }) => ({
    ...policy,
    clauses: clauses.map(({ benchmark_text, ...clause }) => {
      void benchmark_text;
      return { ...clause, status: policy.status };
    }),
  }));
  return {
    snapshot_id: corpus.snapshot_id,
    verified_as_of: corpus.verified_as_of,
    provenance_note: corpus.provenance_note,
    policies,
    batch_rules: corpus.batch_rules,
    diffs: corpus.diffs.filter((d) => d.scope === 'official'),
    benchmark_diffs: corpus.diffs.filter((d) => d.scope !== 'official'),
  };
}

export async function runChatStream(
  params: {
    query: string;
    version: Version;
    calculation?: CalculationInput;
    modelConfig?: ModelConfig;
  },
  onEvent: (event: PipelineEvent) => void,
): Promise<void> {
  if (IS_STATIC_PAGES) {
    await runPolicyPipeline(
      { query: params.query, calculation: params.calculation },
      params.version,
      params.modelConfig,
      { profile: 'official', onEvent },
    );
    return;
  }

  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: params.query,
      version: params.version,
      stream: true,
      calculation: params.calculation,
      modelConfig: params.modelConfig,
    }),
  });
  if (!res.ok || !res.body) {
    throw new Error(`请求失败（HTTP ${res.status}）`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  const emitBlock = (block: string) => {
    const lines = block.split('\n');
    let eventType = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) eventType = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    const payload = JSON.parse(dataLines.join('\n'));
    if (eventType === 'error') throw new Error(payload.error || '流水线处理异常');
    onEvent({ type: eventType, data: payload } as PipelineEvent);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';
    for (const part of parts) {
      if (part.trim()) emitBlock(part);
    }
  }
  if (buffer.trim()) emitBlock(buffer);
}

export async function fetchPrereviewPresets(): Promise<PresetMaterialCase[]> {
  if (!IS_STATIC_PAGES) {
    const res = await fetch('/api/prereview');
    const data = await res.json();
    return data.cases ?? [];
  }
  return samples.cases.map((entry) => ({
    ...entry,
    materials: materialSchema.parse(entry.materials),
  }));
}

export async function runPrereviewApi(params: {
  caseId?: string;
  materials?: MaterialPackage;
  text?: string;
  file?: File;
  stampObservation?: string;
  overrides?: MaterialOverride[];
  useLiveModel?: boolean;
  modelConfig?: ModelConfig;
}): Promise<PrereviewApiResponse> {
  if (!IS_STATIC_PAGES) {
    if (params.file) {
      const formData = new FormData();
      formData.append('file', params.file);
      formData.append(
        'options',
        JSON.stringify({
          stampObservation: params.stampObservation,
          useLiveModel: params.useLiveModel ?? false,
          modelConfig: params.modelConfig,
        }),
      );
      const res = await fetch('/api/prereview', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '文件解析失败');
      return data;
    }
    const res = await fetch('/api/prereview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        caseId: params.caseId,
        materials: params.materials,
        text: params.text,
        overrides: params.overrides ?? [],
        useLiveModel: params.useLiveModel ?? false,
        modelConfig: params.modelConfig,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '预审失败');
    return data;
  }

  // Static GitHub Pages isomorphic execution
  const presets = await fetchPrereviewPresets();
  let materials: MaterialPackage;
  let injectionDetected = false;
  let incomplete = false;
  let method = 'structured_input';

  if (params.caseId) {
    const preset = presets.find((p) => p.id === params.caseId);
    if (!preset) throw new Error('未找到对应预设案件');
    materials = preset.materials;
  } else if (params.materials) {
    materials = params.materials;
  } else if (params.file) {
    if (params.file.type.startsWith('image/')) {
      method = 'canvas_seal_preview';
      incomplete = true;
      materials = {
        policy_type: 'rd_subsidy',
        entity_name: params.file.name.replace(/\.[^.]+$/, '') || '上传图片材料',
        is_above_scale: true,
        docs: {
          application_form: {
            present: true,
            stamp_status: params.stampObservation?.includes('未检测到') ? 'missing_seal' : 'unknown',
          },
        },
      };
    } else {
      const txt = await params.file.text();
      const parsed = parseTextMaterialsClient(txt);
      materials = parsed.materials;
      injectionDetected = parsed.injectionDetected;
      incomplete = parsed.incomplete;
      method = 'client_text_extract';
    }
  } else if (params.text !== undefined) {
    const parsed = parseTextMaterialsClient(params.text);
    materials = parsed.materials;
    injectionDetected = parsed.injectionDetected;
    incomplete = parsed.incomplete;
    method = 'client_text_extract';
  } else {
    throw new Error('缺少申报材料输入');
  }

  const review = reviewMaterials(materials, params.overrides ?? [], incomplete);
  if (injectionDetected) review.injection_detected = true;
  return {
    caseId: params.caseId,
    ruleScope: 'historical_checklist_not_current_eligibility',
    runtimeMode: 'deterministic_demo',
    runtimeExplanation: runtimeExplanation('deterministic_demo'),
    method,
    injectionDetected,
    incomplete,
    materials,
    review,
  };
}

export async function fetchEvalInit(): Promise<{
  dataset: typeof goldenDataset;
  latest: EvalSnapshot | null;
}> {
  if (!IS_STATIC_PAGES) {
    const res = await fetch('/api/eval');
    return res.json();
  }
  return { dataset: goldenDataset, latest: staticLatestEval };
}

export async function runEvalApi(params: {
  versions?: Version[];
  id?: string;
  split?: 'dev' | 'holdout';
  useLiveModel?: boolean;
  useJudge?: boolean;
  modelConfig?: ModelConfig;
}): Promise<EvalSnapshot> {
  if (!IS_STATIC_PAGES) {
    const res = await fetch('/api/eval', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '评测执行失败');
    return data;
  }
  const snap = await runEvaluation({
    versions: params.versions,
    ids: params.id ? [params.id] : undefined,
    split: params.split,
    useLiveModel: params.useLiveModel,
    useJudge: params.useJudge,
    modelConfig: params.modelConfig,
  });
  staticLatestEval = snap;
  return snap;
}

export async function exportEvalMarkdownApi(snapshot: EvalSnapshot | null): Promise<string> {
  if (!IS_STATIC_PAGES) {
    const res = await fetch('/api/eval?format=markdown');
    if (!res.ok) throw new Error('导出报告失败');
    return res.text();
  }
  const target = snapshot ?? staticLatestEval;
  if (!target) throw new Error('尚未运行评测');
  return exportMarkdown(target);
}

export async function testModelSettingsApi(
  role: 'chat' | 'judge' | 'vision' | 'embedding',
  modelConfig?: ModelConfig,
): Promise<{
  ok: boolean;
  model: string | null;
  latencyMs: number;
  error?: string;
  runtimeExplanation?: string;
}> {
  if (!IS_STATIC_PAGES) {
    const res = await fetch('/api/settings/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, modelConfig }),
    });
    return res.json();
  }
  const start = performance.now();
  const endpoint = resolveEndpoint(role, modelConfig);
  if (!endpoint) {
    return {
      ok: false,
      model: null,
      latencyMs: performance.now() - start,
      runtimeExplanation: runtimeExplanation('deterministic_demo'),
    };
  }
  try {
    if (role === 'embedding') await embed(endpoint, ['connectivity check']);
    else await complete(endpoint, [{ role: 'user', content: 'Reply OK only.' }]);
    return { ok: true, model: endpoint.model, latencyMs: performance.now() - start };
  } catch {
    return {
      ok: false,
      model: endpoint.model,
      latencyMs: performance.now() - start,
      error: 'model_gateway_unavailable',
    };
  }
}
