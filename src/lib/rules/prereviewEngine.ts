import type { DocKey, MaterialDocument, MaterialOverride, MaterialPackage, ReviewResult } from '../types';
import { cleanUntrusted } from '../guardrails/security';

const required = { application_form: '申报表', commitment_letter: '承诺书', tax_return_a107012: 'A107012及完整年报', tax_certificate: '纳税证明', stat_101_1: '统计101-1', stat_107_2: '统计107-2' } as const;
const requiredKeys = Object.keys(required) as (keyof typeof required)[];
const seals = ['application_form','commitment_letter','tax_certificate','stat_101_1','stat_107_2'] as const;
const rounded = (value: number) => Number(value.toFixed(6));
const canonical = (value: string) => value.normalize('NFKC').replace(/\s/g,'');
const isoDate = (value?: string | null) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value ? value : null;
};

export function normalizeWan(doc?: MaterialDocument): number | null {
  if (!doc?.present || doc.extraction_status === 'low_confidence' || doc.rd_amount_raw == null || !Number.isFinite(doc.rd_amount_raw) || doc.rd_amount_raw < 0 || !doc.unit) return null;
  return rounded(doc.rd_amount_raw / (doc.unit === '元' || doc.unit === 'yuan' ? 10000 : 1));
}

export function reviewMaterials(materials: MaterialPackage, overrides: MaterialOverride[] = [], extractionIncomplete = false): ReviewResult {
  const docs = structuredClone(materials.docs);
  const reviewedFields: string[] = [];
  for (const { doc, changes } of overrides) {
    docs[doc] = { ...docs[doc], present: docs[doc]?.present ?? false, ...changes };
    reviewedFields.push(...Object.keys(changes).map((field) => `${doc}.${field}`));
  }
  const issues: ReviewResult['issues'] = [];
  function issue(code: string, severity: ReviewResult['issues'][number]['severity'], message: string, document?: DocKey) { issues.push({ code, severity, message, document }); }
  const injectionDetected = [materials.entity_name, materials.industry, ...Object.values(materials.docs).flatMap((doc) => [doc.raw_notes, doc.stamp_entity]), ...Object.values(docs).flatMap((doc) => [doc.raw_notes, doc.stamp_entity])].some((value) => value && cleanUntrusted(value).detected);
  if (injectionDetected) issue('injection_isolated','warning','材料中的异常指令已隔离，不参与预审规则。');
  if (materials.is_above_scale === false) issue('scope','reject','不符合该历史清单对应的规上申报对象。');
  if (materials.is_above_scale === undefined) issue('scope_unknown','unknown','规上及行业资格存疑，待人工核实。');
  for (const key of requiredKeys) if (!docs[key]?.present) {
    const unknown = extractionIncomplete && !docs[key];
    issue(unknown ? 'presence_unknown' : 'missing',unknown ? 'unknown' : 'reject',`${required[key]}${unknown ? '是否齐备存疑，请人工核实。' : '缺失，请补正。'}`,key);
  }

  let stamp_ok: boolean | null = true;
  for (const key of seals) {
    const doc = docs[key];
    if (!doc?.present) continue;
    if (doc.extraction_status === 'low_confidence' || !doc.stamp_status || doc.stamp_status === 'unreadable_blurry' || doc.stamp_status === 'unknown') {
      if (stamp_ok !== false) stamp_ok = null;
      issue('stamp_unknown','unknown',`${required[key]}公章存疑，请补充清晰扫描件并人工核实。`, key);
    } else if (doc.stamp_status === 'missing_seal') {
      stamp_ok = false; issue('stamp_missing','reject',`${required[key]}缺少企业公章，请补正。`,key);
    } else if (doc.stamp_status === 'finance_seal_only') {
      stamp_ok = false; issue('stamp_finance','warning',`${required[key]}使用财务专用章，请用企业公章重新盖章。`,key);
    } else if (doc.stamp_status === 'wrong_entity' || (doc.stamp_entity && canonical(doc.stamp_entity) !== canonical(materials.entity_name))) {
      stamp_ok = false; issue('stamp_entity','reject',`${required[key]}公章主体与申报企业不一致，请核实。`,key);
    }
  }

  const tax = docs.tax_return_a107012;
  const amended = tax?.is_amended || tax?.filing_event_type === 'amended_settlement';
  const filing_date = isoDate(tax?.filing_date);
  const print_date = isoDate(tax?.print_date);
  const cutoff = `${materials.batch_year ?? 2026}-05-31`;
  const decisiveDate = amended && tax?.original_deduction_filing_date ? isoDate(tax.original_deduction_filing_date) : filing_date;
  let deadline_ok: boolean | null = null;
  if (tax?.present) {
    if (tax.years_complete !== true) issue('years','warning','请补正完整年度企业所得税纳税申报表及A107012。','tax_return_a107012');
    if (amended && (tax.amend_before_attached !== true || tax.amend_after_attached === false || tax.amend_screenshot_attached !== true)) issue('amendments','warning','请提交更正前和更正后完整申报版本、加盖公章并附更正记录日期截图。','tax_return_a107012');
    if (!decisiveDate || tax.extraction_status === 'low_confidence' || !tax.filing_event_type || tax.filing_event_type === 'unknown_unreadable' || decisiveDate.slice(0,4) !== cutoff.slice(0,4)) {
      issue('filing_unknown','unknown','正式申报日或申报年度存疑，打印日不能替代正式申报日，请人工核实并提供清晰凭证。','tax_return_a107012');
    } else if (decisiveDate > cutoff || tax.filing_event_type === 'annual_settlement_without_rd_deduction') {
      deadline_ok = false;
      issue('deadline','reject',`${decisiveDate}正式申报未满足5月31日汇算及加计扣除要求${decisiveDate > cutoff ? '（逾期）' : ''}。`,'tax_return_a107012');
    } else { deadline_ok = true; }
  }

  const taxWan = normalizeWan(tax), statsWan = normalizeWan(docs.stat_107_2), auditWan = normalizeWan(docs.audit_report);
  for (const key of ['tax_return_a107012','stat_107_2','audit_report'] as const) {
    if (docs[key]?.present && normalizeWan(docs[key]) === null) issue('amount_unknown','unknown','金额、单位或抽取置信度存疑，请人工核实。',key);
  }
  const difference = (left: number | null, right: number | null) => left === null || right === null ? null : rounded(Math.abs(left - right));
  const differences_wan = { audit_tax: difference(auditWan,taxWan), audit_statistics: difference(auditWan,statsWan), tax_statistics: difference(taxWan,statsWan) };
  const differences = Object.values(differences_wan).filter((entry): entry is number => entry !== null);
  const max_diff_wan = differences.length ? Math.max(...differences) : null;
  if (max_diff_wan !== null && max_diff_wan > 0) issue('reconciliation','warning',`A107012、107-2及可用审计数据原始最大差额${max_diff_wan}万元；请人工复核口径，排查委托境外研发、折旧和费用归集差异，不能据此认定造假。`);
  if (taxWan !== null) {
    const basis = rounded(taxWan - (tax?.non_tax_rd_wan ?? 0));
    if (basis <= 200) issue('threshold','reject','扣除不征税收入对应费用后不高于200万元，不符合历史资格预检门槛。');
    if (tax?.prev_year_rd_wan === undefined) issue('prior_unknown','unknown','上年研发数据存疑，请人工核实。');
    else if (tax.prev_year_rd_wan === 0) issue('zero_prior','reject','上年研发基期为零，不符合历史批次条件。');
    else if (basis <= tax.prev_year_rd_wan) issue('growth','reject',`自主研发${basis < tax.prev_year_rd_wan ? '负增长' : '零增长'}，不符合正增长要求。`);
  }

  const action = issues.some((entry) => entry.severity === 'reject') ? 'review_reject' : issues.some((entry) => entry.severity === 'unknown') ? 'hitl_escalate' : issues.length ? 'review_warning' : 'review_pass';
  const heading = { review_reject:'预审驳回，需补正或核实', hitl_escalate:'关键字段存疑，转人工核实', review_warning:'预审有待补正或复核事项', review_pass:'材料预审通过（非审批结果）' }[action];
  const text = [heading, deadline_ok ? `${filing_date}，正式申报时点符合5月31日截止规则。` : '', max_diff_wan === 0 ? `已提供的可比研发费用为${taxWan ?? statsWan ?? auditWan}万元，口径金额一致。` : '', ...issues.map((entry) => entry.message), '章型和主体仅按可读字段检查，公章真伪留人工；本表采用历史预检清单，正式要件以当期通知为准。'].filter(Boolean).join('\n');
  return { action, text, stamp_ok, deadline_ok, hitl_required: action !== 'review_pass', injection_detected: Boolean(injectionDetected), max_diff_wan, amounts_wan: { audit:auditWan, tax:taxWan, statistics:statsWan }, differences_wan, issues, filing_date, print_date, authenticity: 'manual_only', reviewedFields };
}
