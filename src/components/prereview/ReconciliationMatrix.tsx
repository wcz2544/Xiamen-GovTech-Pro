'use client';

import React, { useCallback, useEffect, useId, useState } from 'react';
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

import { AnimatedNumber } from '../ui/AnimatedNumber';

interface ReconciliationMatrixProps {
  active: boolean;
  materials: MaterialPackage;
  review: ReviewResult;
}

type AmountKey = keyof ReviewResult['amounts_wan'];
type PairKey = keyof ReviewResult['differences_wan'];

const PAIRS = [
  { key: 'audit_tax', cards: ['audit', 'tax'], label: '财务审计 ↔ 税务 A107012' },
  { key: 'tax_statistics', cards: ['tax', 'statistics'], label: '税务 A107012 ↔ 统计 107-2' },
  { key: 'audit_statistics', cards: ['audit', 'statistics'], label: '财务审计 ↔ 统计 107-2' },
] as const satisfies readonly { key: PairKey; cards: readonly AmountKey[]; label: string }[];

function fmtWan(value: number | null | undefined, active: boolean) {
  if (value == null || !Number.isFinite(value)) return '未提取';
  return (
    <>
      <AnimatedNumber value={value} locale decimals={2} minDecimals={0} durationMs={420} active={active} />
      <span className="ml-1 text-[12px] font-semibold">万元</span>
    </>
  );
}

export function ReconciliationMatrix({ active, materials, review }: ReconciliationMatrixProps) {
  const { amounts_wan, differences_wan, max_diff_wan } = review;
  const taxDoc = materials.docs.tax_return_a107012;
  const statDoc = materials.docs.stat_107_2;
  const auditDoc = materials.docs.audit_report;

  const hasVariance = max_diff_wan !== null && max_diff_wan > 0;

  const id = useId();
  const [hoverPair, setHoverPair] = useState<PairKey | null>(null);
  const [focusPair, setFocusPair] = useState<PairKey | null>(null);
  const [pinnedPair, setPinnedPair] = useState<PairKey | null>(null);
  const clearPairs = useCallback(() => {
    setHoverPair(null);
    setFocusPair(null);
    setPinnedPair(null);
  }, []);
  useEffect(clearPairs, [active, materials, clearPairs]);
  const selected = active ? PAIRS.find((pair) => pair.key === (hoverPair ?? focusPair ?? pinnedPair)) : undefined;
  useEffect(() => {
    if (!selected) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) clearPairs();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [selected, clearPairs]);

  const cards = [
    { key: 'audit', title: '财务口径 · 专项审计报告', document: auditDoc, empty: '未提供',
      tone: 'border-gov-border bg-gov-paper text-gov-ink', badge: <FileSpreadsheet className="h-4 w-4 shrink-0 text-stone-500" /> },
    { key: 'tax', title: '税务口径 · 纳税申报表 A107012', document: taxDoc, empty: '未提取',
      tone: 'border-gov-brand/35 bg-gov-brandSoft text-gov-brandDeep', badge: <span className="shrink-0 rounded bg-gov-brand px-1.5 py-0.5 text-[10px] font-semibold text-white">主基数</span> },
    { key: 'statistics', title: '统计口径 · 研发活动表 107-2', document: statDoc, empty: '缺失 / 未提供',
      tone: hasVariance ? 'border-amber-400/80 bg-amber-50/55 text-amber-950' : 'border-gov-border bg-gov-paper text-gov-ink',
      badge: <span className="shrink-0 rounded bg-stone-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-stone-700">107-2</span> },
  ] as const;

  return (
    <div className="space-y-4">
      {/* Main 3-Table Financial Reconciliation Card */}
      <div className="overflow-hidden rounded-2xl border border-[#DFDDD6] bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E5DF] bg-[#FAF9F6] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gov-sidebar text-[#99F6E4]">
              <Scale className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-[#1C1917]">
                「财 · 税 · 统」三表研发费用交叉勾稽矩阵
              </h3>
              <p className="text-[11px] text-stone-500">
                自动归一化元/万元单位，核对主体与年度口径；差额仅触发口径预警，不武断判定造假
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[12px] font-semibold ring-1 ring-inset tabular-nums ${
              max_diff_wan === null
                ? 'bg-stone-100 text-stone-600 ring-stone-200'
                : hasVariance
                  ? 'bg-amber-50 text-amber-900 ring-amber-300'
                  : 'bg-[#EEF6F4] text-gov-brand ring-gov-brand/25'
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

        <div className="grid grid-cols-1 gap-3.5 p-5 md:grid-cols-3 md:grid-rows-[auto_auto_auto]">
          {cards.map((card) => {
            const members: readonly AmountKey[] = selected?.cards ?? [];
            const amount = amounts_wan[card.key];
            const original = card.document?.rd_amount_raw;
            return (
              <div key={card.key} id={`${id}-${card.key}`}
                className={`gov-amount-card grid min-w-0 grid-rows-[auto_auto_auto] gap-2 rounded-xl border p-4 md:row-span-3 md:grid-rows-subgrid ${card.tone} ${selected
                  ? members.includes(card.key) ? 'ring-2 ring-inset ring-gov-brand/35' : 'opacity-45'
                  : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-semibold">{card.title}</span>
                  {card.badge}
                </div>
                <div className="flex items-baseline font-mono text-[22px] font-bold tracking-tight tabular-nums">
                  {fmtWan(amount, active)}
                </div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-t border-gov-border pt-2 text-[11px] text-stone-600">
                  <span>{card.key === 'tax' ? '原始填报（自动换算）' : '原始填报'}</span>
                  <span className="font-mono tabular-nums">
                    {original != null && Number.isFinite(original) ? `${original.toLocaleString('zh-CN')} ${card.document?.unit ?? '万元'}` : card.empty}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2 border-t border-gov-border bg-gov-paper px-5 py-3 text-[11.5px] sm:grid-cols-3">
          {PAIRS.map((pair) => {
            const value = differences_wan[pair.key];
            const available = value != null && Number.isFinite(value);
            return (
              <button type="button" key={pair.key}
                aria-controls={pair.cards.map((key) => `${id}-${key}`).join(' ')}
                aria-pressed={pinnedPair === pair.key}
                onPointerEnter={(event) => { if (event.pointerType !== 'touch') setHoverPair(pair.key); }}
                onPointerLeave={() => setHoverPair((key) => key === pair.key ? null : key)}
                onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) setFocusPair(pair.key); }}
                onBlur={() => setFocusPair((key) => key === pair.key ? null : key)}
                onClick={(event) => {
                  if ((event.nativeEvent as PointerEvent).pointerType === 'touch' || event.detail === 0) {
                    setPinnedPair((key) => key === pair.key ? null : pair.key);
                  }
                }}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left transition-colors ${selected?.key === pair.key
                  ? 'border-gov-brand bg-gov-brandSoft font-semibold text-gov-brandDeep'
                  : 'border-gov-border bg-white text-stone-600'}`}>
                <span className="inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="h-3 w-3 shrink-0 text-stone-500" />
                  {pair.label}
                </span>
                <span className={`shrink-0 font-mono font-semibold tabular-nums ${!available ? 'text-stone-500' : value > 0 ? 'text-amber-800' : 'text-gov-brand'}`}>
                  {!available ? '—' : value === 0 ? '0 万元' : `Δ ${value} 万元`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Non-Accusatory Accounting Reconciliation Note */}
        {hasVariance && (
          <div className="flex items-start gap-2.5 border-t border-amber-300/70 bg-amber-50/80 px-5 py-3 text-[12px] leading-relaxed text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <strong>专业口径调节提示（非造假判定）：</strong>
              检测到三表研发费用原始差额 <strong>{max_diff_wan} 万元</strong>。企业会计准则、税法加计扣除口径（财税〔2015〕119号）与统计 107-2 报表口径可能因
              <strong>委托境外研发限额、折旧摊销口径、其他相关费用 10% 上限或研发辅助账调整</strong>
              产生合法差异。请由授权复核人员在下方查验调节表并按合规流程提交核定。
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Stamp & 5.31 Filing Deadline Verification Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#DFDDD6] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  review.stamp_ok === true
                    ? 'bg-[#EEF6F4] text-gov-brand'
                    : review.stamp_ok === false
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-800'
                }`}
              >
                <Stamp className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-[13px] font-semibold text-[#1C1917]">企业公章合规观察</h4>
                <p className="text-[11px] text-stone-500">核验签章位置、章型与主体名称匹配</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                review.stamp_ok === true
                  ? 'bg-[#EEF6F4] text-gov-brand ring-gov-brand/25'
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
          <p className="mt-3 rounded-lg bg-[#FAF9F6] px-3 py-2 text-[11.5px] leading-relaxed text-stone-600">
            系统区分「企业公章」「财务专用章」「缺失」与「扫描模糊」；<strong>印章物理真伪与法律效力固定交由人工或有权机构最终核验</strong>。
          </p>
        </div>

        <div className="rounded-2xl border border-[#DFDDD6] bg-white p-4 shadow-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  review.deadline_ok === true
                    ? 'bg-[#EEF6F4] text-gov-brand'
                    : review.deadline_ok === false
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-800'
                }`}
              >
                <CalendarCheck2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-[13px] font-semibold text-[#1C1917]">5·31 汇算清缴时点核验</h4>
                <p className="text-[11px] text-stone-500">严区分正式申报日与导出打印日</p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                review.deadline_ok === true
                  ? 'bg-[#EEF6F4] text-gov-brand ring-gov-brand/25'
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
            <div className="rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2">
              <div className="text-stone-400">正式申报日（判定依据）</div>
              <div className="mt-0.5 font-mono font-semibold text-[#1C1917] tabular-nums">
                {review.filing_date ?? '未提取'}
              </div>
            </div>
            <div className="rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2">
              <div className="text-stone-400">报表导出打印日（不误判）</div>
              <div className="mt-0.5 font-mono font-medium text-stone-600 tabular-nums">
                {review.print_date ?? '无额外打印日'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
