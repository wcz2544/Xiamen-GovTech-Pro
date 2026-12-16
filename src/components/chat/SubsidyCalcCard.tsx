'use client';

import React from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Calculator,
  CalendarClock,
  CheckCircle2,
  MapPin,
  TrendingUp,
} from 'lucide-react';
import type { Calculation } from '../../lib/types';

interface SubsidyCalcCardProps {
  calculation: Calculation;
  onSelectAnchor: (anchorId: string) => void;
  anchorLabelMap: Record<string, string>;
}

export function SubsidyCalcCard({
  calculation,
  onSelectAnchor,
  anchorLabelMap,
}: SubsidyCalcCardProps) {
  const headlineWan = calculation.amount_wan;
  const eligible = calculation.eligible;

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[#0F5C55]/25 bg-white shadow-sm">
      {/* KPI Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DFDDD6] bg-gradient-to-r from-[#EEF6F4] via-white to-[#FAF9F6] px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#142127] text-[#99F6E4] shadow-sm">
            <Calculator className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[12px] font-semibold text-[#1C1917]">
                确定性规则测算明细
              </span>
              <span className="rounded bg-[#EEF6F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F5C55] ring-1 ring-[#0F5C55]/20">
                Tool 校验 · 零心算误差
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {calculation.district_pending
                ? '仅统计厦门市级已核验口径，翔安区级另行标注待确认'
                : '严格依据对应文号公式与上下限规则自动推算'}
            </p>
          </div>
        </div>

        <div className="text-right">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
            {calculation.district_pending ? '市级已核验预估' : '预估可享金额上限'}
          </div>
          <div className="mt-0.5 flex items-baseline justify-end gap-1">
            {headlineWan !== undefined ? (
              <>
                <span className="font-mono text-[26px] font-bold leading-none tracking-tight text-[#0B4640] tabular-nums">
                  {headlineWan}
                </span>
                <span className="text-[12px] font-semibold text-stone-600">万元</span>
              </>
            ) : (
              <span className="text-[14px] font-semibold text-amber-800">待补齐参数 / 核验</span>
            )}
          </div>
        </div>
      </div>

      {/* Four-Dimension Boundary Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2 text-[11px]">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ring-1 ring-inset ${
            eligible === true
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              : eligible === false
                ? 'bg-rose-50 text-rose-700 ring-rose-200'
                : 'bg-amber-50 text-amber-800 ring-amber-200'
          }`}
        >
          <BadgeCheck className="h-3 w-3" />
          资格判定：{eligible === true ? '符合已核验条件' : eligible === false ? '未达硬门槛' : '待补齐/待核'}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
          <CalendarClock className="h-3 w-3 text-slate-500" />
          批次状态：以当年度申报通知为准
        </span>
        {calculation.district_pending && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
            <MapPin className="h-3 w-3" />
            翔安区级配套：待主管部门确认（未计入合计）
          </span>
        )}
        {calculation.growth_percent !== undefined && (
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 font-mono font-medium text-teal-800 ring-1 ring-inset ring-teal-200 tabular-nums">
            <TrendingUp className="h-3 w-3" />
            同比增速 {calculation.growth_percent.toFixed(1)}%
          </span>
        )}
        {calculation.basis_wan !== undefined && (
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-mono font-medium text-slate-700 ring-1 ring-inset ring-slate-200 tabular-nums">
            有效测算基数 {calculation.basis_wan} 万元
          </span>
        )}
      </div>

      {/* Itemized Rows */}
      {calculation.items.length > 0 && (
        <div className="divide-y divide-slate-100 px-4 py-1">
          {calculation.items.map((item, idx) => (
            <div
              key={`${item.anchor_id}-${idx}`}
              className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
            >
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0F766E]" />
                <span className="font-medium text-slate-800">{item.name}</span>
                <button
                  type="button"
                  onClick={() => onSelectAnchor(item.anchor_id)}
                  className="rounded-md bg-[#EEF6F4] px-2 py-0.5 font-mono text-[10px] font-medium text-[#0F5C55] ring-1 ring-inset ring-[#0F5C55]/25 transition hover:bg-[#DFEFEA]"
                >
                  {anchorLabelMap[item.anchor_id] || item.anchor_id}
                </button>
              </div>
              <span className="shrink-0 font-mono text-[14px] font-semibold text-slate-900 tabular-nums">
                +{item.amount_wan} 万元
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Mutex / Caution Strip */}
      {(calculation.withheld_rd_wan !== undefined || calculation.district_pending) && (
        <div className="flex items-start gap-2 border-t border-amber-200/70 bg-amber-50/75 px-4 py-2.5 text-[11px] leading-relaxed text-amber-950">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <div>
            {calculation.withheld_rd_wan !== undefined && (
              <p>
                <strong>「就高不重复」查重提示：</strong>已获同口径市级专项 {calculation.existing_rd_wan ?? 0} 万元，
                本项普惠研发补助抵减 {calculation.withheld_rd_wan} 万元，严禁同一研发成本重复申领。
              </p>
            )}
            {calculation.district_pending && (
              <p>
                <strong>区级配套边界：</strong>翔安区级年度追加配套政策须以翔安区科技和工信商务局最新公开通知为准，系统拒绝估算并入市级总额。
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
