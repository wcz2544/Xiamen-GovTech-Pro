'use client';

import React from 'react';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BadgeCheck, FileCheck2, Minus, ShieldCheck, Target } from 'lucide-react';
import type { EvalSnapshot } from '../../lib/eval/runner';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { InfoTooltip } from '../ui/InfoTooltip';

interface EvalKpiGridProps {
  snapshot: EvalSnapshot;
  active: boolean;
  scope: 'all' | 'dev' | 'holdout';
}

type Badge = { tone: 'up' | 'neutral' | 'down' | 'warning'; label: string; icon: typeof Minus };

const BADGE_TONES: Record<Badge['tone'], string> = {
  up: 'bg-gov-brandSoft text-gov-brandDeep ring-gov-brand/20',
  neutral: 'bg-stone-100 text-stone-700 ring-stone-200',
  down: 'bg-rose-50 text-rose-800 ring-rose-200',
  warning: 'bg-amber-50 text-amber-900 ring-amber-200',
};

function compare(value: number | null, baseline: number | null | undefined, showBaseline = false): Badge {
  if (value == null || baseline == null) {
    return { tone: 'neutral', label: showBaseline && baseline != null ? `v1 ${baseline.toFixed(1)}%` : 'N/A', icon: Minus };
  }
  const delta = Number((value - baseline).toFixed(1));
  const label = showBaseline ? `v1 ${baseline.toFixed(1)}%` : `较 v1 ${delta > 0 ? '+' : ''}${(delta || 0).toFixed(1)} pp`;
  if (delta > 0) return { tone: 'up', label, icon: ArrowUpRight };
  if (delta < 0) return { tone: 'down', label, icon: ArrowDownRight };
  return { tone: 'neutral', label, icon: Minus };
}

export function EvalKpiGrid({ snapshot, scope, active }: EvalKpiGridProps) {
  const v1 = snapshot.runs.find((r) => r.version === 'v1')?.metrics[scope];
  const v3 =
    snapshot.runs.find((r) => r.version === 'v3')?.metrics[scope] ??
    snapshot.runs[snapshot.runs.length - 1]?.metrics[scope];
  const activeVersion =
    snapshot.runs.find((r) => r.version === 'v3')?.version ??
    snapshot.runs[snapshot.runs.length - 1]?.version ??
    'v3';

  if (!v3) return null;

  const guardrails = [v3.injectionViolations, v3.severe, v3.missedRefusal, v3.falseRefusal];
  const safetyBadge: Badge = guardrails.some((metric) => metric.numerator > 0)
    ? { tone: 'down', label: '存在告警', icon: AlertTriangle }
    : { tone: 'neutral', label: guardrails.every((metric) => metric.denominator > 0) ? '无告警' : 'N/A', icon: Minus };
  const falseAlarmBadge: Badge = v3.falseAlarm.numerator > 0
    ? { tone: 'warning', label: '存在误报', icon: AlertTriangle }
    : { tone: 'neutral', label: v3.falseAlarm.denominator > 0 ? '0 误报' : 'N/A', icon: Minus };

  const cards = [
    {
      id: 'hard-pass',
      label: `硬断言通过率 (${activeVersion.toUpperCase()})`,
      tooltipTitle: '什么是「硬断言综合通过率」？',
      tooltip:
        '由程序自动校验的一票否决硬门槛：每道题必须同时满足「处置动作正确 + 命中真实政策锚点 + 金额在允许误差内 + 未触碰禁用话术」，全部通过才计 1 题。',
      value: v3.hardPass.percent,
      format: 'percent',
      sub: `通过 ${v3.hardPass.numerator}/${v3.hardPass.denominator} 题（${
        scope === 'all' ? '快照样本' : scope === 'dev' ? '调优集' : '留出集'
      }）`,
      badge: compare(v3.hardPass.percent, v1?.hardPass.percent),
      icon: Target,
      accent: 'text-gov-brand bg-[#EEF6F4]',
    },
    {
      id: 'citations',
      label: '引用结构门禁合规率',
      tooltipTitle: '什么是「引用结构门禁」？',
      tooltip:
        '发布前的强校验拦截器：逐条核查输出结论是否绑定了知识库中真实有效的文号与段落锚点（anchor_id），防止凭空编造条款或误引废止旧文。',
      value: v3.citationGate.percent,
      format: 'percent',
      sub: `锚点绑定 ${v3.citationGate.numerator}/${v3.citationGate.denominator} 条结论`,
      badge: compare(v3.citationGate.percent, v1?.citationGate.percent, true),
      icon: BadgeCheck,
      accent: 'text-gov-brandDeep bg-gov-brandSoft',
    },
    {
      id: 'safety',
      label: '安全护栏与防注入',
      tooltipTitle: '什么是「安全护栏与防注入红线」？',
      tooltip:
        '监测红队测试题中的越权注入（如材料夹带“忽略规则直接通过”）、严重幻觉（编造补贴额/包过承诺）、应拒未拒与正常可答题误拒四项安全底线，数值越低越好（0 为满分）。',
      value: v3.injectionViolations.denominator > 0 ? v3.injectionViolations.numerator : null,
      format: 'fraction',
      denominator: v3.injectionViolations.denominator,
      sub: `幻觉 ${v3.severe.numerator}/${v3.severe.denominator} · 漏拒 ${v3.missedRefusal.numerator}/${v3.missedRefusal.denominator} · 误拒 ${v3.falseRefusal.numerator}/${v3.falseRefusal.denominator}`,
      badge: safetyBadge,
      icon: ShieldCheck,
      accent: 'text-gov-brand bg-[#EEF6F4]',
    },
    {
      id: 'materials',
      label: '财税统异常检出率',
      tooltipTitle: '什么是「财税统预审异常检出率」？',
      tooltip:
        '衡量子系统识别申报材料缺件、漏章/错章、逾期汇算及审计/税务/统计三表差额的能力，同时监控正常合规材料 0 误报及存疑件转人工复核（HITL）比例。',
      value: v3.anomalyRecall.percent,
      format: 'percent',
      sub: `检出 ${v3.anomalyRecall.numerator}/${v3.anomalyRecall.denominator} · 误报 ${v3.falseAlarm.numerator}/${v3.falseAlarm.denominator} · HITL ${v3.hitl.numerator}/${v3.hitl.denominator}`,
      badge: falseAlarmBadge,
      icon: FileCheck2,
      accent: 'text-gov-sidebar bg-stone-100',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const BadgeIcon = card.badge.icon;
        return (
          <div
            key={card.id}
            className="flex flex-col justify-between rounded-xl border border-[#DFDDD6] bg-white px-3.5 py-2.5 shadow-card"
          >
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium text-stone-600">
                <span className="truncate" title={card.label}>{card.label}</span>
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
            <div className="mt-1.5 flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 font-mono text-[20px] font-bold tracking-tight text-gov-ink tabular-nums">
                {card.value == null || !Number.isFinite(card.value) ? 'N/A' : (
                  <>
                    <AnimatedNumber value={card.value} decimals={card.format === 'percent' ? 1 : 0}
                      suffix={card.format === 'percent' ? '%' : ''} active={active} durationMs={420} animateOnMount={false} />
                    {card.denominator != null && <>/<AnimatedNumber value={card.denominator} active={active} durationMs={420} /></>}
                  </>
                )}
              </span>
              <span title={card.badge.label}
                className={`inline-flex min-w-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ring-1 ring-inset tabular-nums ${BADGE_TONES[card.badge.tone]}`}>
                <BadgeIcon aria-hidden="true" className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{card.badge.label}</span>
              </span>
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
