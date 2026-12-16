'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarCheck2,
  CheckCircle2,
  FileSpreadsheet,
  HelpCircle,
  Scale,
  Stamp,
  XCircle,
} from 'lucide-react';
import type { MaterialPackage, ReviewResult } from '../../lib/types';

interface ReconciliationMatrixProps {
  materials: MaterialPackage;
  review: ReviewResult;
}

function fmtWan(v: number | null) {
  if (v === null || v === undefined) return '未提取';
  return `${v.toLocaleString('zh-CN', { maximumFractionDigits: 2 })} 万元`;
}

export function ReconciliationMatrix({ materials, review }: ReconciliationMatrixProps) {
  const { amounts_wan, differences_wan, max_diff_wan } = review;
  const taxDoc = materials.docs.tax_return_a107012;
  const statDoc = materials.docs.stat_107_2;
  const auditDoc = materials.docs.audit_report;

  const hasVariance = max_diff_wan !== null && max_diff_wan > 0;

  return (
    <div className="space-y-4">
      {/* Main 3-Table Financial Reconciliation Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#FAFBFC] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E3A8A] text-white">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-slate-900">
                「财 · 税 · 统」三表研发费用交叉勾稽矩阵
              </h3>
              <p className="text-[11px] text-slate-500">
                自动归一化元/万元单位，核对主体与年度口径；差额仅触发口径预警，不武断判定造假
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[12px] font-semibold ring-1 ring-inset tabular-nums ${
              max_diff_wan === null
                ? 'bg-slate-100 text-slate-600 ring-slate-200'
                : hasVariance
                  ? 'bg-amber-50 text-amber-800 ring-amber-200'
                  : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            }`}
          >
            {max_diff_wan === null ? (
              <>
                <HelpCircle className="h-3.5 w-3.5" />
                三表数据待补齐
              </>
            ) : hasVariance ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5" />
                最大原始差额 {max_diff_wan} 万元 · 口径预警
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                三表口径完全一致（差额 0 万元）
              </>
            )}
          </span>
        </div>

        {/* Three Horizontal Financial Metric Cards */}
        <div className="grid grid-cols-1 gap-3.5 p-5 md:grid-cols-3">
          {/* 1. Audit Report */}
          <div className="rounded-xl border border-slate-200/90 bg-[#FCFDFE] p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-500">财务口径 · 专项审计报告</span>
              <FileSpreadsheet className="h-4 w-4 text-blue-600" />
            </div>
            <div className="mt-2 font-mono text-[22px] font-bold tracking-tight text-slate-900 tabular-nums">
              {fmtWan(amounts_wan.audit)}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span>原始填报</span>
              <span className="font-mono text-slate-700 tabular-nums">
                {auditDoc?.rd_amount_raw !== undefined && auditDoc?.rd_amount_raw !== null
                  ? `${auditDoc.rd_amount_raw.toLocaleString('zh-CN')} ${auditDoc.unit ?? '万元'}`
                  : '未提供'}
              </span>
            </div>
          </div>

          {/* 2. Tax A107012 */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/25 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-blue-900">
                税务口径 · 纳税申报表 A107012
              </span>
              <span className="rounded bg-blue-100/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-blue-800">
                主基数
              </span>
            </div>
            <div className="mt-2 font-mono text-[22px] font-bold tracking-tight text-[#1E3A8A] tabular-nums">
              {fmtWan(amounts_wan.tax)}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-blue-100 pt-2 text-[11px] text-slate-500">
              <span>原始填报（自动换算）</span>
              <span className="font-mono font-medium text-blue-900 tabular-nums">
                {taxDoc?.rd_amount_raw !== undefined && taxDoc?.rd_amount_raw !== null
                  ? `${taxDoc.rd_amount_raw.toLocaleString('zh-CN')} ${taxDoc.unit ?? '万元'}`
                  : '未提取'}
              </span>
            </div>
          </div>

          {/* 3. Stat 107-2 */}
          <div
            className={`rounded-xl border p-4 ${
              hasVariance
                ? 'border-amber-300 bg-amber-50/40'
                : 'border-slate-200/90 bg-[#FCFDFE]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-600">
                统计口径 · 研发活动表 107-2
              </span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                107-2
              </span>
            </div>
            <div
              className={`mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums ${
                hasVariance ? 'text-amber-900' : 'text-slate-900'
              }`}
            >
              {fmtWan(amounts_wan.statistics)}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
              <span>原始填报</span>
              <span className="font-mono text-slate-700 tabular-nums">
                {statDoc?.rd_amount_raw !== undefined && statDoc?.rd_amount_raw !== null
                  ? `${statDoc.rd_amount_raw.toLocaleString('zh-CN')} ${statDoc.unit ?? '万元'}`
                  : '缺失 / 未提供'}
              </span>
            </div>
          </div>
        </div>

        {/* Pairwise Variance Ribbon */}
        <div className="grid grid-cols-1 gap-2 border-t border-slate-100 bg-slate-50/80 px-5 py-3 text-[11.5px] sm:grid-cols-3">
          {[
            { label: '财务审计 ↔ 税务 A107012', val: differences_wan.audit_tax },
            { label: '税务 A107012 ↔ 统计 107-2', val: differences_wan.tax_statistics },
            { label: '财务审计 ↔ 统计 107-2', val: differences_wan.audit_statistics },
          ].map((pair) => (
            <div
              key={pair.label}
              className="flex items-center justify-between rounded-lg border border-slate-200/70 bg-white px-3 py-1.5"
            >
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <ArrowLeftRight className="h-3 w-3 text-slate-400" />
                {pair.label}
              </span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  pair.val === null
                    ? 'text-slate-400'
                    : pair.val > 0
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                }`}
              >
                {pair.val === null ? '—' : pair.val === 0 ? '0 万元' : `Δ ${pair.val} 万元`}
              </span>
            </div>
          ))}
        </div>

        {/* Non-Accusatory Accounting Reconciliation Note */}
        {hasVariance && (
          <div className="flex items-start gap-2.5 border-t border-amber-200/80 bg-amber-50/80 px-5 py-3 text-[12px] leading-relaxed text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <strong>专业口径调节提示（非造假判定）：</strong>
              检测到三表研发费用原始差额 <strong>{max_diff_wan} 万元</strong>。企业会计准则、税法加计扣除口径（财税〔2015〕119号）与统计 107-2 报表口径可能因
              <strong>委托境外研发限额、折旧摊销口径、其他相关费用 10% 上限或研发辅助账调整</strong>
              产生合法差异。请在下方 HITL 复核面板核对口径调节表或修正填报值后重新校验。
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Stamp & 5.31 Filing Deadline Verification Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Stamp Verification */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  review.stamp_ok === true
                    ? 'bg-emerald-50 text-emerald-700'
                    : review.stamp_ok === false
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-700'
                }`}
              >
                <Stamp className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-[13px] font-semibold text-slate-900">企业公章合规观察</h4>
                <p className="text-[11px] text-slate-500">核验签章位置、章型与主体名称匹配</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                review.stamp_ok === true
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : review.stamp_ok === false
                    ? 'bg-rose-50 text-rose-700 ring-rose-200'
                    : 'bg-amber-50 text-amber-800 ring-amber-200'
              }`}
            >
              {review.stamp_ok === true ? (
                <>
                  <CheckCircle2 className="h-3 w-3" /> 签章齐全
                </>
              ) : review.stamp_ok === false ? (
                <>
                  <XCircle className="h-3 w-3" /> 签章异常 / 缺失
                </>
              ) : (
                <>
                  <HelpCircle className="h-3 w-3" /> 模糊待人工核实
                </>
              )}
            </span>
          </div>
          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-[11.5px] leading-relaxed text-slate-600">
            系统区分「企业公章」「财务专用章」「缺失」与「扫描模糊」；<strong>印章物理真伪与法律效力固定交由人工或有权机构最终核验</strong>。
          </p>
        </div>

        {/* 5.31 Tax Settlement Deadline Verification */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  review.deadline_ok === true
                    ? 'bg-emerald-50 text-emerald-700'
                    : review.deadline_ok === false
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-700'
                }`}
              >
                <CalendarCheck2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-[13px] font-semibold text-slate-900">5·31 汇算清缴时点核验</h4>
                <p className="text-[11px] text-slate-500">严区分正式申报日与导出打印日</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                review.deadline_ok === true
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : review.deadline_ok === false
                    ? 'bg-rose-50 text-rose-700 ring-rose-200'
                    : 'bg-amber-50 text-amber-800 ring-amber-200'
              }`}
            >
              {review.deadline_ok === true
                ? '按期完成'
                : review.deadline_ok === false
                  ? '逾期触发拦截'
                  : '凭证待核实'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5 text-[11.5px]">
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <div className="text-slate-400">正式申报日（判定依据）</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                {review.filing_date ?? '未提取'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2">
              <div className="text-slate-400">报表导出打印日（不误判）</div>
              <div className="mt-0.5 font-mono font-medium text-slate-600 tabular-nums">
                {review.print_date ?? '无额外打印日'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
