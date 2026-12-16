import type {
  Calculation,
  Card,
  Clause,
  Hit,
  MaterialPackage,
  ModelConfig,
  Policy,
  PolicyDiff,
  ReviewResult,
  RuntimeMode,
  Slot,
  Step,
  Version,
} from '../lib/types';

export type WorkspaceTab = 'policy' | 'prereview' | 'eval';
export type UserRoleView = 'enterprise' | 'officer';

export interface PolicyClauseView extends Clause {
  status: Policy['status'];
}

export interface PolicyWithClauses extends Omit<Policy, 'clauses'> {
  clauses: PolicyClauseView[];
}

export interface BatchRule {
  project: string;
  applicable_year: number;
  batch_window_status: string;
  doc_version_id: string;
  filing_cutoff?: string;
  opens_at?: string;
  closes_at?: string;
  portal: string;
  rule: string;
}

export interface PoliciesApiResponse {
  snapshot_id: string;
  verified_as_of: string;
  provenance_note: string;
  policies: PolicyWithClauses[];
  batch_rules: BatchRule[];
  diffs: PolicyDiff[];
  benchmark_diffs: PolicyDiff[];
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  query: string;
  version: Version;
  createdAt: string;
  streaming?: boolean;
  steps?: Step[];
  hits?: Hit[];
  slots?: Slot[];
  card?: Card;
  calculation?: Calculation;
  diff?: PolicyDiff[];
  runtimeMode?: RuntimeMode;
  runtimeExplanation?: string;
  retrieval?: 'keyword' | 'local_hybrid' | 'external_hybrid';
  injectionDetected?: boolean;
  latency?: { traceMs: number; evidenceMs: number; totalMs: number };
  error?: string;
}

export interface PresetMaterialCase {
  id: string;
  label: string;
  materials: MaterialPackage;
}

export interface PrereviewApiResponse {
  caseId?: string;
  ruleScope: string;
  runtimeMode: RuntimeMode;
  runtimeExplanation: string;
  method: string;
  injectionDetected: boolean;
  incomplete: boolean;
  materials: MaterialPackage;
  review: ReviewResult;
}

export interface ClientModelSettings {
  enabled: boolean;
  baseUrl: string;
  apiKey: string;
  chatModel: string;
  judgeEnabled: boolean;
  judgeBaseUrl: string;
  judgeApiKey: string;
  judgeModel: string;
  visionEnabled: boolean;
  visionBaseUrl: string;
  visionApiKey: string;
  visionModel: string;
  embeddingEnabled: boolean;
  embeddingBaseUrl: string;
  embeddingApiKey: string;
  embeddingModel: string;
}

export const DEFAULT_CLIENT_SETTINGS: ClientModelSettings = {
  enabled: true,
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  chatModel: 'deepseek-chat',
  judgeEnabled: false,
  judgeBaseUrl: 'https://api.deepseek.com/v1',
  judgeApiKey: '',
  judgeModel: 'deepseek-chat',
  visionEnabled: false,
  visionBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
  visionApiKey: '',
  visionModel: 'qwen-vl-max',
  embeddingEnabled: false,
  embeddingBaseUrl: 'https://api.siliconflow.cn/v1',
  embeddingApiKey: '',
  embeddingModel: 'BAAI/bge-m3',
};

export function toModelConfig(settings: ClientModelSettings): ModelConfig | undefined {
  if (!settings.enabled) return { enabled: false };
  const hasAnyKey = Boolean(
    settings.apiKey.trim() ||
      (settings.judgeEnabled && settings.judgeApiKey.trim()) ||
      (settings.visionEnabled && settings.visionApiKey.trim()) ||
      (settings.embeddingEnabled && settings.embeddingApiKey.trim()),
  );
  if (!hasAnyKey) return undefined;

  const config: ModelConfig = {
    enabled: true,
    baseUrl: settings.baseUrl.trim() || 'https://api.deepseek.com/v1',
    apiKey: settings.apiKey.trim() || undefined,
    chatModel: settings.chatModel.trim() || 'deepseek-chat',
    judgeModel: settings.judgeModel.trim() || settings.chatModel.trim() || 'deepseek-chat',
    timeoutMs: 12000,
  };

  if (settings.judgeEnabled && settings.judgeApiKey.trim()) {
    config.judge = {
      baseUrl: settings.judgeBaseUrl.trim() || undefined,
      apiKey: settings.judgeApiKey.trim(),
      model: settings.judgeModel.trim() || undefined,
    };
  }
  if (settings.visionEnabled && settings.visionApiKey.trim()) {
    config.vision = {
      baseUrl: settings.visionBaseUrl.trim() || undefined,
      apiKey: settings.visionApiKey.trim(),
      model: settings.visionModel.trim() || undefined,
    };
  }
  if (settings.embeddingEnabled && settings.embeddingApiKey.trim()) {
    config.embedding = {
      baseUrl: settings.embeddingBaseUrl.trim() || undefined,
      apiKey: settings.embeddingApiKey.trim(),
      model: settings.embeddingModel.trim() || undefined,
    };
  }
  return config;
}

export function extractGatewayHost(settings: ClientModelSettings): string {
  if (!settings.enabled) return '纯本地规则（零外发）';
  if (!settings.apiKey.trim()) return 'DeepSeek 网关 / 本地规则';
  try {
    return `${new URL(settings.baseUrl).hostname} · ${settings.chatModel || 'deepseek-chat'}`;
  } catch {
    return '自定义模型网关';
  }
}
