'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  History,
  Printer,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import type { DocKey, MaterialOverride, MaterialPackage, ReviewResult } from '../../lib/types';

interface HitlChecklistPanelProps {
  materials: MaterialPackage;
  review: ReviewResult;
  overrides: MaterialOverride[];
  auditLogs: { at: string; summary: string }[];
  busy: boolean;
  onApplyOverride: (override: MaterialOverride, note: string) => void;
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
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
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
    cls: 'bg-slate-100 text-slate-600 ring-slate-200',
  },
};

export function HitlChecklistPanel({
  materials,
  review,
  overrides,
  auditLogs,
  busy,
  onApplyOverride,
  onResetOverrides,
}: HitlChecklistPanelProps) {
  const [statFixWan, setStatFixWan] = useState<string>('');
  const [filingFixDate, setFilingFixDate] = useState<string>('2026-05-20');

  function exportReport() {
    const lines = [
      `# 鹭政企智办 · 申报材料预审意见与补正报告`,
      ``,
      `- **申报主体**：${materials.entity_name}`,
      `- **所属行业 / 规上**：${materials.industry ?? '未标注'} / ${materials.is_above_scale ? '规上企业' : '待核实'}`,
      `- **预审结论**：${review.action}`,
      `- **结论摘要**：${review.text}`,
      `- **财税统金额（万元）**：审计 ${review.amounts_wan.audit ?? '无'} ｜ 税务 A107012 ${review.amounts_wan.tax ?? '无'} ｜ 统计 107-2 ${review.amounts_wan.statistics ?? '无'} ｜ 最大差额 ${review.max_diff_wan ?? 'N/A'} 万元`,
      `- **签章观察 / 汇算时点**：${review.stamp_ok ? '齐全' : '异常/待核'} ｜ ${review.filing_date ?? '未提取'}`,
      ``,
      `## 问题与补正清单`,
      ...(review.issues.length
        ? review.issues.map((i) => `- [${i.severity.toUpperCase()}] ${i.message}`)
        : ['- 未检出阻断性异常，可进入窗口受理复核。']),
      ``,
      `## HITL 人工复核留痕`,
      ...(auditLogs.length
        ? auditLogs.map((l) => `- ${l.at}：${l.summary}`)
        : ['- 暂无人工覆写记录。']),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `预审报告_${materials.entity_name}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Verdict & Export Action Banner */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ring-1 ring-inset ${
                  review.action === 'review_pass'
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : review.action === 'review_reject'
                      ? 'bg-rose-50 text-rose-700 ring-rose-200'
                      : 'bg-amber-50 text-amber-800 ring-amber-200'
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
            <p className="mt-2.5 text-[13px] leading-relaxed text-slate-700">{review.text}</p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={exportReport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1E3A8A]"
            >
              <Download className="h-3.5 w-3.5" />
              导出预审报告
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" />
              打印 / PDF
            </button>
          </div>
        </div>

        {/* Issues List */}
        {review.issues.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              系统检出问题与整改清单（{review.issues.length} 项）
            </div>
            {review.issues.map((issue, idx) => (
              <div
                key={`${issue.code}-${idx}`}
                className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
                  issue.severity === 'reject'
                    ? 'border-rose-200/80 bg-rose-50/60 text-rose-950'
                    : 'border-amber-200/80 bg-amber-50/60 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span
                    className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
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

      {/* HITL Interactive Override & Re-Calculation Panel */}
      <div className="rounded-2xl border border-blue-200/80 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Edit3 className="h-4 w-4 text-[#1D4ED8]" />
            <h4 className="text-[13.5px] font-semibold text-slate-900">
              人机协同（HITL）人工复核覆写与实时重算
            </h4>
            <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
              修改后自动重跑全套规则
            </span>
          </div>
          {overrides.length > 0 && (
            <button
              type="button"
              onClick={onResetOverrides}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              <RefreshCw className="h-3 w-3" />
              撤销全部覆写 ({overrides.length})
            </button>
          )}
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Quick Action 1: Reconcile 107-2 amount */}
          <div className="rounded-xl border border-slate-200/85 bg-[#F8FAFC] p-3">
            <div className="text-[11.5px] font-semibold text-slate-800">
              ① 核对并更新统计 107-2 金额
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              如已确认企业附口径调节表或更正统计表，可更新为核定万元值
            </p>
            <div className="mt-2.5 flex gap-1.5">
              <input
                type="number"
                step="any"
                value={statFixWan}
                onChange={(e) => setStatFixWan(e.target.value)}
                placeholder={String(review.amounts_wan.tax ?? 520)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[12px] tabular-nums outline-none focus:border-blue-600"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const val = Number(statFixWan || review.amounts_wan.tax || 520);
                  if (!Number.isFinite(val)) return;
                  onApplyOverride(
                    {
                      doc: 'stat_107_2',
                      changes: {
                        present: true,
                        stamp_status: 'official_company_seal_matched',
                        rd_amount_raw: val,
                        unit: '万元',
                      },
                    },
                    `人工复核确认统计 107-2 调整后口径为 ${val} 万元（已核对调节表/补交盖章件）`,
                  );
                }}
                className="shrink-0 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-50"
              >
                应用重算
              </button>
            </div>
          </div>

          {/* Quick Action 2: Confirm Seal Corrected */}
          <div className="rounded-xl border border-slate-200/85 bg-[#F8FAFC] p-3">
            <div className="text-[11.5px] font-semibold text-slate-800">
              ② 确认补盖企业公章
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              企业现场补交加盖公章的申报表与承诺书后一键核销签章告警
            </p>
            <div className="mt-2.5 flex gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onApplyOverride(
                    {
                      doc: 'application_form',
                      changes: {
                        present: true,
                        stamp_status: 'official_company_seal_matched',
                        stamp_entity: materials.entity_name,
                      },
                    },
                    '人工核验：申报表已补盖匹配的企业公章',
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
                    '人工核验：承诺书已补盖匹配的企业公章',
                  );
                }}
                className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11.5px] font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                标记申报表 & 承诺书公章已补全
              </button>
            </div>
          </div>

          {/* Quick Action 3: Confirm Official Filing Date */}
          <div className="rounded-xl border border-slate-200/85 bg-[#F8FAFC] p-3">
            <div className="text-[11.5px] font-semibold text-slate-800">
              ③ 核定正式汇算清缴日期
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              核验电子税务局原始申报回执日期后覆写重算时点合规性
            </p>
            <div className="mt-2.5 flex gap-1.5">
              <input
                type="date"
                value={filingFixDate}
                onChange={(e) => setFilingFixDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[11.5px]"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onApplyOverride(
                    {
                      doc: 'tax_return_a107012',
                      changes: {
                        filing_date: filingFixDate,
                        filing_event_type: 'annual_settlement_with_rd_deduction',
                      },
                    },
                    `人工核验电子税务局回执，核定正式申报日为 ${filingFixDate}`,
                  )
                }
                className="shrink-0 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-[11.5px] font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
              >
                核定
              </button>
            </div>
          </div>
        </div>

        {/* 7-Document Pre-fill Matrix */}
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/80">
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="px-3.5 py-2">申报要件清单（7项）</th>
                <th className="px-3.5 py-2">合规要求</th>
                <th className="px-3.5 py-2">提交状态</th>
                <th className="px-3.5 py-2">签章 / 关键抽取字段</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(Object.keys(DOC_META) as DocKey[]).map((key) => {
                const doc = materials.docs[key];
                const present = doc?.present === true;
                return (
                  <tr key={key} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">
                      {DOC_META[key].name}
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-500">{DOC_META[key].req}</td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          present
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {present ? '已提交' : '缺失'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11.5px] text-slate-600">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {doc?.stamp_status && (
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${
                              STAMP_LABELS[doc.stamp_status]?.cls ??
                              'bg-slate-100 text-slate-600 ring-slate-200'
                            }`}
                          >
                            {STAMP_LABELS[doc.stamp_status]?.label ?? doc.stamp_status}
                          </span>
                        )}
                        {doc?.rd_amount_raw !== undefined && doc?.rd_amount_raw !== null && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 tabular-nums">
                            研发额 {doc.rd_amount_raw.toLocaleString('zh-CN')} {doc.unit ?? '万元'}
                          </span>
                        )}
                        {!doc?.stamp_status &&
                          (doc?.rd_amount_raw === undefined || doc?.rd_amount_raw === null) && (
                            <span className="text-slate-400">—</span>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Audit Trail */}
        {auditLogs.length > 0 && (
          <div className="mt-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <History className="h-3.5 w-3.5 text-blue-600" />
              人工复核操作留痕（HITL Audit Log）
            </div>
            <ul className="mt-1.5 space-y-1 text-[11.5px] text-slate-600">
              {auditLogs.map((log, i) => (
                <li key={i} className="flex items-center gap-2">
                  <ClipboardCheck className="h-3 w-3 shrink-0 text-emerald-600" />
                  <span className="font-mono text-[10.5px] text-slate-400">{log.at}</span>
                  <span>{log.summary}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
