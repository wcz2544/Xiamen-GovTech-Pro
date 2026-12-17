'use client';

import React, { useId, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileArchive,
  History,
  Loader2,
  Lock,
  Paperclip,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
  XCircle,
} from 'lucide-react';
import {
  downloadPrereviewBundleZip,
  type HitlAuditEntry,
} from '../../lib/client/exporters';
import type { DocKey, MaterialOverride, MaterialPackage, ReviewResult } from '../../lib/types';

interface HitlChecklistPanelProps {
  materials: MaterialPackage;
  review: ReviewResult;
  overrides: MaterialOverride[];
  auditLogs: HitlAuditEntry[];
  busy: boolean;
  onApplyOverride: (override: MaterialOverride, entry: Omit<HitlAuditEntry, 'at'>) => void;
  onResetOverrides: () => void;
}

const DOC_META: Record<DocKey, { name: string; req: string }> = {
  application_form: { name: '企业研发费用补助申报表', req: '须加盖企业公章' },
  commitment_letter: { name: '申报真实性承诺书', req: '须加盖企业公章' },
  tax_return_a107012: { name: '企业所得税年报及 A107012', req: '5·31 前汇算享加计扣除' },
  tax_certificate: { name: '对应年度税务纳税证明', req: '须加盖公章' },
  stat_101_1: { name: '统计 101-1 基本情况表', req: '须加盖公章' },
  stat_107_2: { name: '统计 107-2 研发活动表', req: '须盖公章并勾稽口径' },
  audit_report: { name: '研发费用专项审计报告', req: '辅助勾稽三表口径' },
};

const STAMP_LABELS: Record<string, { label: string; cls: string }> = {
  official_company_seal_matched: {
    label: '企业公章匹配',
    cls: 'bg-[#EEF6F4] text-gov-brand ring-gov-brand/25',
  },
  missing_seal: {
    label: '漏盖企业公章',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  },
  finance_seal_only: {
    label: '误用财务专用章',
    cls: 'bg-amber-50 text-amber-800 ring-amber-200/80',
  },
  wrong_entity: {
    label: '印章主体不符',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200/80',
  },
  unreadable_blurry: {
    label: '扫描模糊待人工核验',
    cls: 'bg-amber-50 text-amber-800 ring-amber-200/80',
  },
  unknown: {
    label: '签章状态待核实',
    cls: 'bg-stone-100 text-stone-600 ring-stone-200',
  },
};

const LEGAL_BASIS_OPTIONS = [
  '已核验《财税统口径差异调节表》（委托境外研发/折旧差异）',
  '已核验统计局更正报表原件与盖章件',
  '已现场核验企业补盖公章的申报表与承诺书原件',
  '已核验电子税务局原始年度汇算清缴申报回执',
  '已由复审负责人审批同意口径调整并归档备查',
];

export function HitlChecklistPanel({
  materials,
  review,
  overrides,
  auditLogs,
  busy,
  onApplyOverride,
  onResetOverrides,
}: HitlChecklistPanelProps) {
  // Governance Gate 1: Reviewer Authorization
  const [unlocked, setUnlocked] = useState(false);
  const authTrigger = useRef<HTMLButtonElement>(null);
  const actionsId = useId();
  const authId = useId();
  const [showAuthBox, setShowAuthBox] = useState(false);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerRole, setReviewerRole] = useState('窗口初审员');
  const [pledgeChecked, setPledgeChecked] = useState(false);

  // Governance Gate 2: Mandatory Legal Basis + Rationale + Optional Evidence Attachment
  const [legalBasis, setLegalBasis] = useState(LEGAL_BASIS_OPTIONS[0]);
  const [rationale, setRationale] = useState('');
  const [evidenceFileName, setEvidenceFileName] = useState('');
  const evidenceInputRef = useRef<HTMLInputElement | null>(null);

  // Override input values
  const [statFixWan, setStatFixWan] = useState<string>('');
  const [filingFixDate, setFilingFixDate] = useState<string>('2026-05-20');
  const [exporting, setExporting] = useState(false);

  const canUnlock = reviewerName.trim().length >= 2 && pledgeChecked;
  const canCommitOverride = unlocked && rationale.trim().length >= 8;

  async function handleExportZip() {
    setExporting(true);
    try {
      await downloadPrereviewBundleZip(materials, review, auditLogs);
    } finally {
      setExporting(false);
    }
  }

  function submitOverride(override: MaterialOverride, actionDesc: string) {
    if (!canCommitOverride) return;
    onApplyOverride(override, {
      reviewer: reviewerName.trim(),
      role: reviewerRole,
      basis: legalBasis,
      evidenceRef: evidenceFileName || undefined,
      summary: `${actionDesc}（说明：${rationale.trim()}）`,
    });
    setRationale('');
    setEvidenceFileName('');
  }

  return (
    <div className="space-y-4">
      {/* Verdict & Office Archive Export Banner */}
      <div className="rounded-2xl border border-[#DFDDD6] bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ring-1 ring-inset ${
                  review.action === 'review_pass'
                    ? 'bg-[#EEF6F4] text-gov-brand ring-gov-brand/25'
                    : review.action === 'review_reject'
                      ? 'bg-rose-50 text-rose-700 ring-rose-200'
                      : 'bg-amber-50 text-amber-900 ring-amber-300'
                }`}
              >
                {review.action === 'review_pass' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : review.action === 'review_reject' ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                {review.action === 'review_pass'
                  ? '预审通过 · 建议受理'
                  : review.action === 'review_reject'
                    ? '预审驳回 · 存在阻断性缺漏'
                    : review.action === 'hitl_escalate'
                      ? '置信度兜底 · 移交人工复核'
                      : '预审预警 · 需核实口径或要件'}
              </span>
              {review.injection_detected && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                  <ShieldAlert className="h-3 w-3" />
                  已隔离材料内恶意诱导指令
                </span>
              )}
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-stone-700">{review.text}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportZip()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gov-brand px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-gov-brandDeep disabled:opacity-60"
              title="打包下载 Word 预审意见书 (.docx) + Excel 财税统勾稽明细 (.xlsx)"
            >
              {exporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileArchive className="h-3.5 w-3.5" />
              )}
              导出预审档案包 (.zip)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[12px] font-medium text-stone-700 hover:bg-[#FAF9F6]"
            >
              <Printer className="h-3.5 w-3.5" />
              打印 / PDF
            </button>
          </div>
        </div>
        <div className="mt-2 text-right text-[11px] text-stone-400">
          档案包含 Word 正式意见书（.docx）与多表 Excel 核验明细（.xlsx）
        </div>

        {/* Issues List */}
        {review.issues.length > 0 && (
          <div className="mt-3.5 space-y-2 border-t border-[#E7E5DF] pt-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              系统检出问题与整改清单（{review.issues.length} 项）
            </div>
            {review.issues.map((issue, idx) => (
              <div
                key={`${issue.code}-${idx}`}
                className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
                  issue.severity === 'reject'
                    ? 'border-rose-200/90 bg-rose-50/60 text-rose-950'
                    : 'border-amber-200/90 bg-amber-50/65 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      issue.severity === 'reject'
                        ? 'bg-rose-200/80 text-rose-900'
                        : 'bg-amber-200/80 text-amber-900'
                    }`}
                  >
                    {issue.severity === 'reject' ? '驳回项' : '预警项'}
                  </span>
                  <span>{issue.message}</span>
                </div>
                <span className="shrink-0 font-mono text-[10px] opacity-65">{issue.code}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* HITL Governance-Gated Override Panel */}
      <div className="rounded-2xl border border-[#DFDDD6] bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5DF] pb-3">
          <div className="flex items-center gap-2">
            <h4 className="text-[13.5px] font-semibold text-[#1C1917]">
              人机协同（HITL）人工复核覆写与合规留痕
            </h4>
            <span data-unlocked={unlocked} className={`gov-hitl-state inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${unlocked
              ? 'bg-gov-brandSoft text-gov-brandDeep ring-gov-brand/25'
              : 'bg-stone-50 text-stone-600 ring-stone-200'}`}>
              <span className="inline-flex w-3.5 shrink-0 justify-center">
                {unlocked ? <Unlock className="gov-mark-in h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              </span>
              {unlocked ? `已授权复核 · ${reviewerName.trim()}（${reviewerRole}）` : '只读锁定'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {overrides.length > 0 && (
              <button
                type="button"
                onClick={onResetOverrides}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-800"
              >
                <RefreshCw className="h-3 w-3" />
                撤销覆写 ({overrides.length})
              </button>
            )}
            <button type="button" ref={authTrigger}
              aria-controls={unlocked ? actionsId : authId} aria-expanded={unlocked || showAuthBox}
              onClick={() => {
                if (unlocked) {
                  authTrigger.current?.focus({ preventScroll: true });
                  setUnlocked(false);
                } else setShowAuthBox((value) => !value);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition-colors ${unlocked
                ? 'border border-gov-border bg-white text-stone-700 hover:bg-gov-paper'
                : 'bg-gov-sidebar text-white hover:bg-gov-brandDeep'}`}>
              {unlocked ? <Lock className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />}
              {unlocked ? '重新锁定' : '申请解锁复核权限'}
            </button>
          </div>
        </div>

        {/* Locked Notice or Authorization Gate Form */}
        <div data-expanded={!unlocked} inert={unlocked} aria-hidden={unlocked} className="gov-accordion gov-hitl-fold">
          <div>
          <div className="mt-3.5 rounded-xl border border-[#E7E5DF] bg-[#FAF9F6] p-4">
            <div className="flex items-start gap-2.5 text-[12px] text-stone-700">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold text-[#1C1917]">合规风控保护：人工覆写区默认只读锁定</p>
                <p className="mt-1 text-stone-600">
                  为防范未经授权擅自修改申报金额、签章状态或汇算时点，执行人工覆写前须完成<strong>复核人身份登记 + 合规责任承诺</strong>，并在每次修改时绑定<strong>法定依据与核查说明（≥ 8 字）</strong>，全部写入审计档案。
                </p>
              </div>
            </div>

            <div id={authId} data-expanded={!unlocked && showAuthBox} inert={unlocked || !showAuthBox}
              aria-hidden={unlocked || !showAuthBox} className="gov-accordion gov-hitl-fold">
              <div>
              <fieldset disabled={unlocked || !showAuthBox} className="mt-4 min-w-0 space-y-3 border-t border-[#E7E5DF] pt-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                      复核人姓名 / 工号 *
                    </label>
                    <input
                      type="text"
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      placeholder="例如：张明 · XM-XA-018"
                      className="w-full rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[12.5px] text-[#1C1917] outline-none focus:border-gov-brand focus:ring-2 focus:ring-gov-brand/15"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                      复核岗位角色 *
                    </label>
                    <select
                      value={reviewerRole}
                      onChange={(e) => setReviewerRole(e.target.value)}
                      className="w-full rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[12.5px] text-[#1C1917] outline-none focus:border-gov-brand"
                    >
                      <option value="窗口初审员">政务窗口初审员</option>
                      <option value="财务复核专员">财务口径复核专员</option>
                      <option value="复审负责人">科室复审负责人</option>
                    </select>
                  </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-200/80 bg-amber-50/50 p-2.5 text-[11.5px] text-amber-950">
                  <input
                    type="checkbox"
                    checked={pledgeChecked}
                    onChange={(e) => setPledgeChecked(e.target.checked)}
                    className="mt-0.5 rounded border-stone-300 text-gov-brand"
                  />
                  <span>
                    本人承诺已现场核验原始佐证文件或电子税务/统计回执，对本次人工复核覆写结论承担真实性与合规留痕责任。
                  </span>
                </label>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!canUnlock}
                    onClick={() => {
                      if (!canUnlock) return;
                      authTrigger.current?.focus({ preventScroll: true });
                      setUnlocked(true);
                      setShowAuthBox(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gov-brand px-4 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-gov-brandDeep disabled:cursor-not-allowed disabled:bg-stone-300"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    确认身份并解锁复核面板
                  </button>
                </div>
              </fieldset>
              </div>
            </div>
          </div>
          </div>
        </div>

        {/* Unlocked Governance Form + 3 Controlled Override Actions */}
        <div id={actionsId} data-expanded={unlocked} inert={!unlocked} aria-hidden={!unlocked} className="gov-accordion gov-hitl-fold">
          <div>
          <fieldset disabled={!unlocked} className="mt-3.5 min-w-0 space-y-3.5">
            {/* Mandatory Evidence & Rationale Gate */}
            <div className="rounded-xl border border-gov-brand/25 bg-[#EEF6F4]/50 p-3.5 space-y-2.5">
              <div className="text-[11.5px] font-semibold text-gov-brandDeep">
                覆写前置要件（必填：选择法定依据 + 填写 ≥ 8 字核查说明后方可触发下方操作）
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-stone-600">
                    法定复核依据 *
                  </label>
                  <select
                    value={legalBasis}
                    onChange={(e) => setLegalBasis(e.target.value)}
                    className="w-full rounded-lg border border-[#D6D3CB] bg-white px-2.5 py-1.5 text-[12px] text-[#1C1917] outline-none focus:border-gov-brand"
                  >
                    {LEGAL_BASIS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-stone-600">
                    关联佐证附件（选填，将记入审计台账）
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => evidenceInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[11.5px] font-medium text-stone-700 hover:bg-[#FAF9F6]"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-gov-brand" />
                      {evidenceFileName ? '更换佐证文件' : '上传调节表/回执截图'}
                    </button>
                    {evidenceFileName && (
                      <span className="truncate font-mono text-[11px] text-gov-brand">
                        {evidenceFileName}
                      </span>
                    )}
                    <input
                      ref={evidenceInputRef}
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setEvidenceFileName(f.name);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 flex items-center justify-between text-[11px] font-medium text-stone-600">
                  <span>具体核查理由与差异调节说明（至少 8 个字）*</span>
                  <span
                    className={`font-mono text-[10.5px] ${
                      rationale.trim().length >= 8 ? 'text-gov-brand' : 'text-amber-700'
                    }`}
                  >
                    {rationale.trim().length} / 8 字
                  </span>
                </label>
                <input
                  type="text"
                  value={rationale}
                  onChange={(e) => setRationale(e.target.value)}
                  placeholder="例如：已核对企业盖章版口径差异调节表，140万为委托境外研发与折旧摊销口径差异，符合归集规范"
                  className="w-full rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[12px] text-[#1C1917] outline-none focus:border-gov-brand focus:ring-2 focus:ring-gov-brand/15"
                />
              </div>
            </div>

            {/* 3 Controlled Actions */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] p-3">
                <div className="text-[11.5px] font-semibold text-[#1C1917]">
                  ① 核定统计 107-2 调节后金额
                </div>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  核验口径调节表或更正表后录入核定万元值
                </p>
                <div className="mt-2.5 flex gap-1.5">
                  <input
                    type="number"
                    step="any"
                    value={statFixWan}
                    onChange={(e) => setStatFixWan(e.target.value)}
                    placeholder={String(review.amounts_wan.tax ?? 520)}
                    className="w-full rounded-lg border border-[#D6D3CB] bg-white px-2.5 py-1.5 font-mono text-[12px] tabular-nums outline-none focus:border-gov-brand"
                  />
                  <button
                    type="button"
                    disabled={busy || !canCommitOverride}
                    onClick={() => {
                      const val = Number(statFixWan || review.amounts_wan.tax || 520);
                      if (!Number.isFinite(val)) return;
                      submitOverride(
                        {
                          doc: 'stat_107_2',
                          changes: {
                            present: true,
                            stamp_status: 'official_company_seal_matched',
                            rd_amount_raw: val,
                            unit: '万元',
                          },
                        },
                        `核定统计 107-2 调整口径为 ${val} 万元`,
                      );
                    }}
                    className="shrink-0 rounded-lg bg-gov-brand px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-gov-brandDeep disabled:cursor-not-allowed disabled:bg-stone-300"
                  >
                    提交核定
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] p-3">
                <div className="text-[11.5px] font-semibold text-[#1C1917]">
                  ② 核销企业公章缺失/章型异常
                </div>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  现场核验补盖公章原件后核销签章告警
                </p>
                <div className="mt-2.5">
                  <button
                    type="button"
                    disabled={busy || !canCommitOverride}
                    onClick={() => {
                      submitOverride(
                        {
                          doc: 'application_form',
                          changes: {
                            present: true,
                            stamp_status: 'official_company_seal_matched',
                            stamp_entity: materials.entity_name,
                          },
                        },
                        '核验申报表已补盖匹配公章',
                      );
                      onApplyOverride(
                        {
                          doc: 'commitment_letter',
                          changes: {
                            present: true,
                            stamp_status: 'official_company_seal_matched',
                            stamp_entity: materials.entity_name,
                          },
                        },
                        {
                          reviewer: reviewerName.trim(),
                          role: reviewerRole,
                          basis: legalBasis,
                          evidenceRef: evidenceFileName || undefined,
                          summary: `核验承诺书已补盖匹配公章（说明：${rationale.trim()}）`,
                        },
                      );
                    }}
                    className="w-full rounded-lg bg-gov-brand px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-gov-brandDeep disabled:cursor-not-allowed disabled:bg-stone-300"
                  >
                    确认申报表 & 承诺书公章已补全
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] p-3">
                <div className="text-[11.5px] font-semibold text-[#1C1917]">
                  ③ 核定正式汇算清缴日期
                </div>
                <p className="mt-0.5 text-[11px] text-stone-500">
                  核验电子税务局原始回执后覆写正式申报日
                </p>
                <div className="mt-2.5 flex gap-1.5">
                  <input
                    type="date"
                    value={filingFixDate}
                    onChange={(e) => setFilingFixDate(e.target.value)}
                    className="w-full rounded-lg border border-[#D6D3CB] bg-white px-2 py-1.5 font-mono text-[11.5px]"
                  />
                  <button
                    type="button"
                    disabled={busy || !canCommitOverride}
                    onClick={() =>
                      submitOverride(
                        {
                          doc: 'tax_return_a107012',
                          changes: {
                            filing_date: filingFixDate,
                            filing_event_type: 'annual_settlement_with_rd_deduction',
                          },
                        },
                        `核定正式汇算清缴申报日为 ${filingFixDate}`,
                      )
                    }
                    className="shrink-0 rounded-lg bg-gov-brand px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-gov-brandDeep disabled:cursor-not-allowed disabled:bg-stone-300"
                  >
                    核定
                  </button>
                </div>
              </div>
            </div>
          </fieldset>
          </div>
        </div>

        {/* 7-Document Pre-fill Matrix */}
        <div className="mt-4 overflow-hidden rounded-xl border border-[#E7E5DF]">
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-[#E7E5DF] bg-[#FAF9F6] text-[11px] font-semibold text-stone-600">
              <tr>
                <th className="px-3.5 py-2">申报要件清单（7项）</th>
                <th className="px-3.5 py-2">合规要求</th>
                <th className="px-3.5 py-2">提交状态</th>
                <th className="px-3.5 py-2">签章 / 关键抽取字段</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EEE8]">
              {(Object.keys(DOC_META) as DocKey[]).map((key) => {
                const doc = materials.docs[key];
                const present = doc?.present === true;
                return (
                  <tr key={key} className="hover:bg-[#FAF9F6]">
                    <td className="px-3.5 py-2.5 font-medium text-[#1C1917]">
                      {DOC_META[key].name}
                    </td>
                    <td className="px-3.5 py-2.5 text-stone-500">{DOC_META[key].req}</td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          present
                            ? 'bg-[#EEF6F4] text-gov-brand'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {present ? '已提交' : '缺失'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11.5px] text-stone-600">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {doc?.stamp_status && (
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${
                              STAMP_LABELS[doc.stamp_status]?.cls ??
                              'bg-stone-100 text-stone-600 ring-stone-200'
                            }`}
                          >
                            {STAMP_LABELS[doc.stamp_status]?.label ?? doc.stamp_status}
                          </span>
                        )}
                        {doc?.rd_amount_raw !== undefined && doc?.rd_amount_raw !== null && (
                          <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] font-medium text-stone-700 tabular-nums">
                            研发额 {doc.rd_amount_raw.toLocaleString('zh-CN')} {doc.unit ?? '万元'}
                          </span>
                        )}
                        {!doc?.stamp_status &&
                          (doc?.rd_amount_raw === undefined || doc?.rd_amount_raw === null) && (
                            <span className="text-stone-400">—</span>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Immutable HITL Audit Trail */}
        {auditLogs.length > 0 && (
          <div className="mt-3.5 rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1C1917]">
                <History className="h-3.5 w-3.5 text-gov-brand" />
                人工复核审计留痕（将同步归档至导出的 Word 与 Excel）
              </div>
              <span className="font-mono text-[10.5px] text-stone-500">共 {auditLogs.length} 条记录</span>
            </div>
            <ul className="mt-2 space-y-1.5 text-[11.5px] text-stone-700">
              {auditLogs.map((log, i) => (
                <li
                  key={i}
                  className="rounded-lg border border-[#E7E5DF] bg-white px-3 py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-gov-brandDeep">
                      <ClipboardCheck className="h-3.5 w-3.5 text-gov-brand" />
                      {log.reviewer}（{log.role}）
                    </span>
                    <span className="font-mono text-[10.5px] text-stone-400">{log.at}</span>
                  </div>
                  <div className="mt-1 text-stone-700">{log.summary}</div>
                  <div className="mt-1 flex flex-wrap gap-2 text-[10.5px] text-stone-500">
                    <span>依据：{log.basis}</span>
                    {log.evidenceRef && (
                      <span className="font-mono text-gov-brand">佐证：{log.evidenceRef}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
