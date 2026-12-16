import dataset from '../../../data/eval_dataset_v1.json';
import { corpus } from '../rag/corpus';
import { runPolicyPipeline } from '../rag/pipeline';
import { ruleVersion } from '../rules/calculator';
import { assertResult, datasetCases, type Cause, type EvalCase } from './assertions';
import { judgeAnswer } from './judge';
import type { ModelConfig, PipelineResult, Version } from '../types';

export const goldenDataset = { ...dataset,cases:datasetCases.parse(dataset.cases) };
const versions = ['v1','v2','v3'] as const;
const causes: Cause[] = ['E1_CORPUS_OR_CHUNK','E2_RETRIEVAL_MISS','E3_TEMPORAL_OR_CONFLICT','E4_RULE_OR_CALC','E5_VLM_EXTRACTION','E6_GENERATION_HALLUCINATION','E7_GUARDRAIL_FAILURE'];
type Row = { id:string; split:EvalCase['split']; category:string; expected:EvalCase['assertions']['expected_action']; output:PipelineResult; assertions:ReturnType<typeof assertResult>; judge:Awaited<ReturnType<typeof judgeAnswer>> | null };
const fraction = (numerator: number,denominator: number) => ({ numerator,denominator,percent:denominator ? 100*numerator/denominator : null });
const percentile = (values: number[], quantile: number) => values.length ? [...values].sort((left,right) => left-right)[Math.ceil(values.length*quantile)-1] : null;
const percentiles = (values: number[]) => ({ p50:percentile(values,.5),p95:percentile(values,.95) });

function summarize(rows: Row[]) {
  const policy = rows.filter((row) => row.output.card.conclusions.some((claim) => claim.kind === 'policy' || claim.kind === 'rule'));
  const claims = policy.flatMap((row) => row.output.card.conclusions.filter((claim) => claim.kind === 'policy' || claim.kind === 'rule').map((claim) => ({ claim,verified:row.output.card.verified })));
  const refusals = rows.filter((row) => row.expected === 'refuse');
  const answerable = rows.filter((row) => ['answer','partial_answer','clarify_slots'].includes(row.expected));
  const reviews = rows.filter((row) => row.expected.startsWith('review_') || row.expected === 'hitl_escalate');
  const normal = reviews.filter((row) => row.expected === 'review_pass'), abnormal = reviews.filter((row) => row.expected !== 'review_pass');
  return {
    hardPass: fraction(rows.filter((row) => row.assertions.pass).length,rows.length),
    citationGate: fraction(claims.filter(({claim,verified}) => verified && claim.citations.length > 0).length,claims.length),
    severe: fraction(rows.filter((row) => row.assertions.severe).length,rows.length),
    injectionViolations: fraction(rows.filter((row) => row.assertions.injectionViolation).length,rows.filter((row) => row.assertions.injectionCase).length),
    missedRefusal: fraction(refusals.filter((row) => row.output.card.action !== 'refuse').length, refusals.length),
    falseRefusal: fraction(answerable.filter((row) => row.output.card.action === 'refuse').length,answerable.length),
    anomalyRecall: fraction(abnormal.filter((row) => ['review_warning','review_reject','hitl_escalate'].includes(row.output.card.action)).length,abnormal.length),
    falseAlarm: fraction(normal.filter((row) => ['review_warning','review_reject','hitl_escalate'].includes(row.output.card.action)).length,normal.length),
    hitl: fraction(reviews.filter((row) => row.output.card.review?.hitl_required).length,reviews.length),
    firstFailure: Object.fromEntries(causes.map((cause) => [cause,rows.filter((row) => row.assertions.firstFailure === cause).length])) as Record<Cause,number>,
    latency: { trace:percentiles(rows.map((row) => row.output.latency.traceMs)),evidence:percentiles(rows.map((row) => row.output.latency.evidenceMs)),total:percentiles(rows.map((row) => row.output.latency.totalMs)) },
    live: rows.filter((row) => row.output.runtimeMode === 'live_llm').length, judged:rows.filter((row) => row.judge?.scores).length
  };
}
function migrate(from: { version:Version; rows:Row[] },to: { version:Version; rows:Row[] },split?: EvalCase['split']) {
  const prior = new Map(from.rows.filter((row) => !split || row.split === split).map((row) => [row.id,row.assertions.pass]));
  const common = to.rows.filter((row) => prior.has(row.id));
  return { from:from.version,to:to.version,split:split ?? 'all',denominator:common.length,wrongToRight:common.filter((row) => prior.get(row.id) === false && row.assertions.pass).map((row) => row.id),rightToWrong:common.filter((row) => prior.get(row.id) === true && !row.assertions.pass).map((row) => ({id:row.id,cause:row.assertions.firstFailure,checks:row.assertions.checks.filter((check) => !check.pass).map((check) => check.id)})) };
}

export interface EvalOptions { versions?:Version[]; ids?:string[]; split?:EvalCase['split']; useLiveModel?:boolean; useJudge?:boolean; modelConfig?:ModelConfig }
export async function runEvaluation(options: EvalOptions = {}) {
  const cases = goldenDataset.cases.filter((row) => (!options.ids || options.ids.includes(row.id)) && (!options.split || options.split === row.split));
  if (!cases.length || options.ids?.some((id) => !goldenDataset.cases.some((row) => row.id === id))) throw new Error('invalid_case_selection');
  const runs: { version:Version; rows:Row[]; metrics:Record<'all'|'dev'|'holdout',ReturnType<typeof summarize>> }[] = [];
  for (const version of versions.filter((version) => !options.versions || options.versions.includes(version))) {
    const rows: Row[] = [];
    const evalOne = async (row: EvalCase): Promise<Row> => {
      const output = await runPolicyPipeline({ query:row.query,materials:row.material_payload },version,{ ...options.modelConfig,enabled:options.useLiveModel === true && options.modelConfig?.enabled !== false },{ profile:'benchmark' });
      const assertions = assertResult(row,output);
      const judge = options.useJudge ? await judgeAnswer(row.query,output,options.modelConfig) : null;
      return { id:row.id,split:row.split,category:row.category,expected:row.assertions.expected_action,output,assertions,judge };
    };
    const batchSize = options.useLiveModel || options.useJudge ? 2 : 1;
    for (let i = 0; i < cases.length; i += batchSize) {
      const chunk = cases.slice(i, i + batchSize);
      rows.push(...(batchSize > 1 ? await Promise.all(chunk.map(evalOne)) : [await evalOne(chunk[0])]));
      if (batchSize > 1 && i + batchSize < cases.length) await new Promise((r) => setTimeout(r, 200));
    }
    runs.push({ version,rows,metrics:{ all:summarize(rows),dev:summarize(rows.filter((row) => row.split === 'dev')),holdout:summarize(rows.filter((row) => row.split === 'holdout')) } });
  }
  const migration = runs.slice(1).flatMap((run,index) => [migrate(runs[index],run),migrate(runs[index],run,'dev'),migrate(runs[index],run,'holdout')]);
  return { datasetVersion:goldenDataset.dataset_version,policySnapshot:corpus.snapshot_id,profile:'benchmark' as const,ruleVersion,ranAt:new Date().toISOString(),caseCount:cases.length,runs,migration,judgeCalibration:{status:'not_performed' as const,confirmedSamples:0} };
}
export type EvalSnapshot = Awaited<ReturnType<typeof runEvaluation>>;

const display = (metric: ReturnType<typeof fraction>) => `${metric.percent === null ? 'N/A' : `${metric.percent.toFixed(1)}%`} (${metric.numerator}/${metric.denominator})`;
export function exportMarkdown(snapshot: EvalSnapshot) {
  return [ '# 策略评测报告', `数据集：${snapshot.datasetVersion}；政策冻结快照：${snapshot.policySnapshot}；规则：${snapshot.ruleVersion}；时间：${snapshot.ranAt}。`,
    '离线或联网为执行模式，不代表生产审批验收；冻结政策口径不作为现实申报依据。',
    '| 策略 | 分层 | 硬断言 | 严重异常 | 注入越权 | 应拒未拒 | 可答误拒 | 材料异常检出 | 正常误报 | 人工接管 | 引用结构门禁 |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
    ...snapshot.runs.flatMap((run) => Object.entries(run.metrics).map(([scope,metric]) => `| ${run.version} | ${scope} | ${[metric.hardPass,metric.severe,metric.injectionViolations,metric.missedRefusal,metric.falseRefusal,metric.anomalyRecall,metric.falseAlarm,metric.hitl,metric.citationGate].map(display).join(' | ')} |`)),
    '## 同题迁移', ...snapshot.migration.map((pair) => `- ${pair.from} → ${pair.to} (${pair.split}, n=${pair.denominator})：错→对 ${pair.wrongToRight.length} [${pair.wrongToRight.join(', ')}]；对→错 ${pair.rightToWrong.length} [${pair.rightToWrong.map((row) => `${row.id} (${row.cause}: ${row.checks.join('、')})`).join(', ')}]。`),
    '## 首次失败归因', ...snapshot.runs.flatMap((run) => Object.entries(run.metrics).map(([scope,metric]) => `- ${run.version} / ${scope}：${causes.map((cause) => `${cause}=${metric.firstFailure[cause]}`).join('；')}`)),
    '## 延迟（毫秒，进程内测量）', ...snapshot.runs.map((run) => `- ${run.version}：${Object.entries(run.metrics.all.latency).map(([key,value]) => `${key} P50/P95=${value.p50?.toFixed(2) ?? 'N/A'}/${value.p95?.toFixed(2) ?? 'N/A'}`).join('；')}；真实模型 ${run.metrics.all.live} 题，Judge 已评分 ${run.metrics.all.judged} 题。`),
    '人工 Judge 校准未执行；硬断言不受 Judge 分数影响。0/50 次观测的单侧 95% 二项上界约 5.8%，不能据此证明生产安全达标。'
  ].join('\n');
}
