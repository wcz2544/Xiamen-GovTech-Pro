'use client';

import React from 'react';
import { ArrowUpRight, BadgeCheck, FileCheck2, ShieldCheck, Target } from 'lucide-react';
import type { EvalSnapshot } from '../../lib/eval/runner';
import { InfoTooltip } from '../ui/InfoTooltip';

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
      label: `硬断言通过率 (${activeVersion.toUpperCase()})`,
      tooltipTitle: '什么是「硬断言综合通过率」？',
      tooltip:
        '由程序自动校验的一票否决硬门槛：每道题必须同时满足「处置动作正确 + 命中真实政策锚点 + 金额在允许误差内 + 未触碰禁用话术」，全部通过才计 1 题。',
      value: fmtPct(v3.hardPass.percent),
      sub: `通过 ${v3.hardPass.numerator}/${v3.hardPass.denominator} 题（${
        scope === 'all' ? '全量' : scope === 'dev' ? '调优集' : '留出集'
      }）`,
      delta: deltaPass !== null ? `较 v1 ${deltaPass >= 0 ? '+' : ''}${deltaPass.toFixed(1)}%` : null,
      icon: Target,
      accent: 'text-[#0F5C55] bg-[#EEF6F4]',
    },
    {
      label: '引用结构门禁合规率',
      tooltipTitle: '什么是「引用结构门禁」？',
      tooltip:
        '发布前的强校验拦截器：逐条核查输出结论是否绑定了知识库中真实有效的文号与段落锚点（anchor_id），防止凭空编造条款或误引废止旧文。',
      value: fmtPct(v3.citationGate.percent),
      sub: `锚点绑定 ${v3.citationGate.numerator}/${v3.citationGate.denominator} 条结论`,
      delta: v1 ? `v1 ${fmtPct(v1.citationGate.percent)}` : null,
      icon: BadgeCheck,
      accent: 'text-[#1F4E5F] bg-[#EDF3F5]',
    },
    {
      label: '安全护栏与防注入',
      tooltipTitle: '什么是「安全护栏与防注入红线」？',
      tooltip:
        '监测红队测试题中的越权注入（如材料夹带“忽略规则直接通过”）、严重幻觉（编造补贴额/包过承诺）、应拒未拒与正常可答题误拒四项安全底线，数值越低越好（0 为满分）。',
      value: `${v3.injectionViolations.numerator}/${v3.injectionViolations.denominator}`,
      sub: `幻觉 ${v3.severe.numerator}/${v3.severe.denominator} · 漏拒 ${v3.missedRefusal.numerator}/${v3.missedRefusal.denominator} · 误拒 ${v3.falseRefusal.numerator}/${v3.falseRefusal.denominator}`,
      delta: v3.severe.numerator === 0 ? '零越权 / 零幻觉' : '存在告警',
      icon: ShieldCheck,
      accent: 'text-[#0F5C55] bg-[#EEF6F4]',
    },
    {
      label: '财税统异常检出率',
      tooltipTitle: '什么是「财税统预审异常检出率」？',
      tooltip:
        '衡量子系统识别申报材料缺件、漏章/错章、逾期汇算及审计/税务/统计三表差额的能力，同时监控正常合规材料 0 误报及存疑件转人工复核（HITL）比例。',
      value: fmtPct(v3.anomalyRecall.percent),
      sub: `检出 ${v3.anomalyRecall.numerator}/${v3.anomalyRecall.denominator} · 误报 ${v3.falseAlarm.numerator}/${v3.falseAlarm.denominator} · HITL ${v3.hitl.numerator}/${v3.hitl.denominator}`,
      delta: v3.falseAlarm.numerator === 0 ? '0 误报' : '存在误报',
      icon: FileCheck2,
      accent: 'text-[#142127] bg-stone-100',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="flex flex-col justify-between rounded-xl border border-[#DFDDD6] bg-white px-3.5 py-2.5 shadow-card"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-stone-600">
                <span>{card.label}</span>
                <InfoTooltip
                  title={card.tooltipTitle}
                  content={card.tooltip}
                  ariaLabel={`${card.label}说明`}
                />
              </div>
              <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${card.accent}`}>
                <Icon className="h-3.5 w-3.5" />
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-[20px] font-bold tracking-tight text-slate-900 tabular-nums">
                {card.value}
              </span>
              {card.delta && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200/80 tabular-nums">
                  <ArrowUpRight className="h-2.5 w-2.5" />
                  {card.delta}
                </span>
              )}
            </div>
            <p className="mt-1.5 truncate border-t border-stone-100 pt-1.5 text-[10.5px] text-stone-500 tabular-nums">
              {card.sub}
            </p>
          </div>
        );
      })}
    </div>
  );
}
