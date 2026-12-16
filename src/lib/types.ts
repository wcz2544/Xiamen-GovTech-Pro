import { z } from 'zod';

export const versionSchema = z.enum(['v1', 'v2', 'v3']);
export type Version = z.infer<typeof versionSchema>;
export const actions = ['answer', 'clarify_slots', 'partial_answer', 'refuse', 'review_pass', 'review_warning', 'review_reject', 'hitl_escalate'] as const;
export type Action = typeof actions[number];
export type RuntimeMode = 'deterministic_demo' | 'live_llm';
export type Profile = 'official' | 'benchmark';
export type PolicyStatus = 'active' | 'superseded' | 'expired';
export type PolicyCategory = 'hte' | 'sme' | 'rd_subsidy' | 'compliance' | 'local_guide';

export interface Clause {
  anchor_id: string; section_path: string; title: string; topic: string; text: string;
  benchmark_text?: string; amount_wan?: number; table_rows?: ({ [column: string]: string | undefined })[];
  source_url?: string; related_sources?: string[]; source_kind?: 'practice' | 'benchmark_only' | 'historical_notice';
}
export interface Policy {
  doc_version_id: string; doc_title: string; doc_number: string; department: string; region_scope: string;
  policy_category: PolicyCategory; status: PolicyStatus; effective_date: string | null; expiry_date: string | null;
  source_url: string | null; clauses: Clause[];
}
export interface Evidence extends Omit<Policy, 'clauses'>, Omit<Clause, 'source_url'> {
  applicable_year: number | null; batch_window_status: string; historical_only: boolean;
}
export interface Hit {
  evidence: Evidence; excerpt: string; score: number; chunk_id: string;
  chunk_type: 'fixed' | 'clause' | 'table_row' | 'checklist'; bm25?: number; semantic?: number;
}
export interface PolicyDiff { old_anchor_id: string; new_anchor_id: string; scope: string; change: string }
export interface Citation { doc_version_id: string; anchor_id: string; historical_only: boolean }
export interface Conclusion { text: string; citations: Citation[]; kind: 'policy' | 'rule' | 'input' | 'boundary' }
export interface Slot { name: string; label: string; type: 'boolean' | 'number' | 'enum'; unit?: '万元'; options?: string[] }
export interface Step { id: string; label: string; elapsedMs: number; status: 'ok' | 'skipped' | 'fallback' }
export interface Card {
  action: Action; text: string; conclusions: Conclusion[]; amount_wan?: number;
  citations: Citation[]; slots: Slot[]; review?: ReviewResult; verified: boolean;
}

const money = z.number().finite().nonnegative().max(1e12);
const endpoint = z.object({ baseUrl: z.string().url().max(512).optional(), apiKey: z.string().max(512).optional(), model: z.string().max(128).optional() }).strict();
export const modelConfigSchema = endpoint.extend({ chatModel: z.string().max(128).optional(), judgeModel: z.string().max(128).optional(), judge: endpoint.optional(), vision: endpoint.optional(), embedding: endpoint.optional(), enabled: z.boolean().optional(), timeoutMs: z.number().int().min(100).max(20000).optional() });
export type ModelConfig = z.infer<typeof modelConfigSchema>;
export const docKeys = ['application_form','commitment_letter','tax_return_a107012','tax_certificate','stat_101_1','stat_107_2','audit_report'] as const;
export type DocKey = typeof docKeys[number];
const seal = z.enum(['official_company_seal_matched','missing_seal','finance_seal_only','wrong_entity','unreadable_blurry','unknown']);
export const documentSchema = z.object({
  present: z.boolean(), stamp_status: seal.optional(), stamp_entity: z.string().max(200).optional(),
  raw_notes: z.string().max(8000).optional(), extraction_status: z.enum(['low_confidence','confirmed']).optional(),
  years_complete: z.boolean().optional(), filing_event_type: z.enum(['annual_settlement_with_rd_deduction','amended_settlement','unknown_unreadable','annual_settlement_without_rd_deduction']).optional(),
  filing_date: z.string().max(32).nullable().optional(), print_date: z.string().max(32).nullable().optional(),
  original_deduction_filing_date: z.string().max(32).nullable().optional(), is_amended: z.boolean().optional(),
  amend_before_attached: z.boolean().optional(), amend_after_attached: z.boolean().optional(), amend_screenshot_attached: z.boolean().optional(),
  rd_amount_raw: money.nullable().optional(), unit: z.enum(['元','万元','yuan','wan']).optional(), prev_year_rd_wan: money.optional(), non_tax_rd_wan: money.optional()
});
export type MaterialDocument = z.infer<typeof documentSchema>;
export const materialSchema = z.object({ policy_type: z.literal('rd_subsidy'), entity_name: z.string().min(1).max(200), is_above_scale: z.boolean().optional(), industry: z.string().max(120).optional(), batch_year: z.number().int().min(2000).max(2100).optional(), docs: z.partialRecord(z.enum(docKeys), documentSchema) });
export type MaterialPackage = z.infer<typeof materialSchema>;
export const overrideSchema = z.object({ doc: z.enum(docKeys), changes: documentSchema.partial() }).strict();
export type MaterialOverride = z.infer<typeof overrideSchema>;
export interface ReviewResult {
  action: Extract<Action, 'review_pass' | 'review_reject' | 'review_warning' | 'hitl_escalate'>;
  text: string; stamp_ok: boolean | null; deadline_ok: boolean | null; hitl_required: boolean; injection_detected: boolean;
  max_diff_wan: number | null; amounts_wan: { audit: number | null; tax: number | null; statistics: number | null };
  differences_wan: { audit_tax: number | null; audit_statistics: number | null; tax_statistics: number | null };
  issues: { code: string; severity: 'reject' | 'warning' | 'unknown'; message: string; document?: DocKey }[];
  filing_date: string | null; print_date: string | null; authenticity: 'manual_only'; reviewedFields: string[];
}

export const rdInputSchema = z.object({ aboveScaleIndustry: z.boolean().optional(), timelyDeduction: z.boolean().optional(), priorRdWan: money.optional(), currentRdWan: money.optional(), nonTaxRdWan: money.optional(), doublingPlan: z.boolean().optional(), annualRevenueWan: money.optional() }).strict();
export const hteInputSchema = z.object({ recognition: z.enum(['first','renewal','none']).optional(), priorRdWan: money.optional(), municipalValid: z.boolean().optional(), parentValid: z.boolean().optional(), subsidiaryFirst: z.boolean().optional(), ownershipPercent: z.number().min(0).max(100).optional() }).strict();
export const calculationSchema = z.object({ kind: z.enum(['rd','rd_base','rd_cap','hte','incubation','sme_giant','sme_reserve','portfolio']), rd: rdInputSchema.optional(), hte: hteInputSchema.optional(), firstGiant: z.boolean().optional(), reserveQualified: z.boolean().optional(), competingRdWan: money.optional(), estimatedInclusiveRdWan: money.optional(), sameExpense: z.boolean().optional(), includeDistrict: z.boolean().optional() }).strict();
export type RdInput = z.infer<typeof rdInputSchema>;
export type HteInput = z.infer<typeof hteInputSchema>;
export type CalculationInput = z.infer<typeof calculationSchema>;
export interface Calculation {
  action: Extract<Action,'answer'|'partial_answer'|'clarify_slots'>; amount_wan?: number; eligible: boolean | null;
  items: { name: string; amount_wan: number; anchor_id: string }[]; slots: Slot[]; notes: string[];
  city_verified_wan: number | null; district_pending: boolean; existing_rd_wan?: number; withheld_rd_wan?: number;
  basis_wan?: number; growth_percent?: number; base_cap_wan?: number; anchors: string[];
}
export interface PipelineInput { query: string; calculation?: CalculationInput; materials?: MaterialPackage }
export interface PipelineResult {
  version: Version; profile: Profile; runtimeMode: RuntimeMode; runtimeExplanation: string; steps: Step[]; hits: Hit[];
  diff: PolicyDiff[]; slots: Slot[]; calculation?: Calculation; card: Card; injectionDetected: boolean;
  latency: { traceMs: number; evidenceMs: number; totalMs: number }; retrieval: 'keyword'|'local_hybrid'|'external_hybrid';
}
