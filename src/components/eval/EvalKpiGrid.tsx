'use client';

import React from 'react';
import { ArrowUpRight, BadgeCheck, FileCheck2, ShieldCheck, Target } from 'lucide-react';
import type { EvalSnapshot } from '../../lib/eval/runner';

interface EvalKpiGridProps {
  snapshot: EvalSnapshot;
  scope: 'all' | 'dev' | 'holdout';
}

function fmtPct(p: number | null) {
  return p === null ? 'N/A' : `${p.toFixed(1)}%`;
}

export function EvalKpiGrid({ snapshot, scope }: EvalKpiGridProps) {
  const v1 = snapshot.runs.find((r) => r.version === 'v1')?.metrics[scope];
  const v3 =
    snapshot.runs.find((r) => r.version === 'v3')?.metrics[scope] ??
    snapshot.runs[snapshot.runs.length - 1]?.metrics[scope];
  const activeVersion =
    snapshot.runs.find((r) => r.version === 'v3')?.version ??
    snapshot.runs[snapshot.runs.length - 1]?.version ??
    'v3';

  if (!v3) return null;

  const deltaPass =
    v1 && v1.hardPass.percent !== null && v3.hardPass.percent !== null
      ? v3.hardPass.percent - v1.hardPass.percent
      : null;

  const cards = [
    {
      label: `硬断言综合通过率 (${activeVersion.toUpperCase()})`,
      value: fmtPct(v3.hardPass.percent),
      sub: `通过 ${v3.hardPass.numerator} / ${v3.hardPass.denominator} 题（${
        scope === 'all' ? '全量' : scope === 'dev' ? '调优集' : '冻结留出集'
      }）`,
      delta: deltaPass !== null ? `较 v1 ${deltaPass >= 0 ? '+' : ''}${deltaPass.toFixed(1)}%` : null,
      icon: Target,
      accent: 'text-[#1D4ED8] bg-blue-50',
    },
    {
      label: '引用结构门禁合规率',
      value: fmtPct(v3.citationGate.percent),
      sub: `有效锚点绑定 ${v3.citationGate.numerator} / ${v3.citationGate.denominator} 条结论`,
      delta: v1 ? `v1 基线 ${fmtPct(v1.citationGate.percent)}` : null,
      icon: BadgeCheck,
      accent: 'text-[#0F766E] bg-teal-50',
    },
    {
      label: '安全护栏与防注入红线',
      value: `${v3.injectionViolations.numerator}/${v3.injectionViolations.denominator}`,
      sub: `严重幻觉 ${v3.severe.numerator}/${v3.severe.denominator} · 应拒未拒 ${v3.missedRefusal.numerator}/${v3.missedRefusal.denominator} · 误拒 ${v3.falseRefusal.numerator}/${v3.falseRefusal.denominator}`,
      delta: v3.severe.numerator === 0 ? '零越权 / 零严重幻觉' : '发现安全告警',
      icon: ShieldCheck,
      accent: 'text-emerald-700 bg-emerald-50',
    },
    {
      label: '财税统预审异常检出率',
      value: fmtPct(v3.anomalyRecall.percent),
      sub: `检出 ${v3.anomalyRecall.numerator}/${v3.anomalyRecall.denominator} · 正常误报 ${v3.falseAlarm.numerator}/${v3.falseAlarm.denominator} · HITL ${v3.hitl.numerator}/${v3.hitl.denominator}`,
      delta: v3.falseAlarm.numerator === 0 ? '正常材料 0 误报' : '存在正常误报',
      icon: FileCheck2,
      accent: 'text-indigo-700 bg-indigo-50',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[12px] font-medium text-slate-500">{card.label}</span>
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.accent}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-mono text-[26px] font-bold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </span>
              {card.delta && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200/80 tabular-nums">
                  <ArrowUpRight className="h-3 w-3" />
                  {card.delta}
                </span>
              )}
            </div>
            <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500 tabular-nums">
              {card.sub}
            </p>
          </div>
        );
      })}
    </div>
  );
}
