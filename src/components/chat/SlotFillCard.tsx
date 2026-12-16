'use client';

import React, { useState } from 'react';
import { ArrowRight, ClipboardList } from 'lucide-react';
import type { CalculationInput, Slot } from '../../lib/types';

interface SlotFillCardProps {
  slots: Slot[];
  originalQuery: string;
  disabled?: boolean;
  onSubmit: (query: string, calculation: CalculationInput) => void;
}

const ENUM_LABELS: Record<string, string> = {
  first: '首次认定',
  renewal: '重新认定',
  none: '暂未认定',
};

export function SlotFillCard({
  slots,
  originalQuery,
  disabled,
  onSubmit,
}: SlotFillCardProps) {
  const [values, setValues] = useState<Record<string, string | boolean>>(() => {
    const initial: Record<string, string | boolean> = {};
    for (const slot of slots) {
      if (slot.type === 'boolean') initial[slot.name] = true;
      else if (slot.type === 'enum') initial[slot.name] = slot.options?.[0] ?? 'first';
      else initial[slot.name] = '';
    }
    return initial;
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const isHte = slots.some((s) => s.name.startsWith('hte.'));
    const isRd = slots.some((s) => s.name.startsWith('rd.'));
    const isGiant = slots.some((s) => s.name === 'firstGiant');
    const isReserve = slots.some((s) => s.name === 'reserveQualified');

    const summaryParts: string[] = [];
    for (const slot of slots) {
      const val = values[slot.name];
      if (slot.type === 'boolean') {
        summaryParts.push(`${slot.label}：${val ? '是' : '否'}`);
      } else if (slot.type === 'enum') {
        summaryParts.push(`${slot.label}：${ENUM_LABELS[String(val)] ?? String(val)}`);
      } else if (String(val).trim() !== '') {
        summaryParts.push(`${slot.label}：${val}${slot.unit ?? ''}`);
      }
    }

    const num = (key: string) => {
      const raw = values[key];
      if (raw === undefined || String(raw).trim() === '') return undefined;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
    };
    const bool = (key: string) => (typeof values[key] === 'boolean' ? (values[key] as boolean) : undefined);

    let calculation: CalculationInput;
    if (isHte) {
      const hasIncubation = slots.some((s) => s.name === 'hte.ownershipPercent');
      calculation = {
        kind: hasIncubation ? 'incubation' : 'hte',
        hte: {
          recognition: values['hte.recognition'] as 'first' | 'renewal' | 'none' | undefined,
          priorRdWan: num('hte.priorRdWan'),
          municipalValid: bool('hte.municipalValid'),
          parentValid: bool('hte.parentValid'),
          subsidiaryFirst: bool('hte.subsidiaryFirst'),
          ownershipPercent: num('hte.ownershipPercent'),
        },
        includeDistrict: /翔安|区级/.test(originalQuery),
      };
    } else if (isRd) {
      const rdFromQuery = originalQuery.match(/(?:今年|当年|本年)?研发(?:花了|投入|费用)?\s*(\d+(?:\.\d+)?)\s*万/);
      calculation = {
        kind: 'rd',
        rd: {
          aboveScaleIndustry: bool('rd.aboveScaleIndustry'),
          annualRevenueWan: num('rd.annualRevenueWan'),
          timelyDeduction: bool('rd.timelyDeduction'),
          priorRdWan: num('rd.priorRdWan'),
          currentRdWan: num('rd.currentRdWan') ?? (rdFromQuery ? Number(rdFromQuery[1]) : undefined),
          nonTaxRdWan: num('rd.nonTaxRdWan'),
          doublingPlan: bool('rd.doublingPlan'),
        },
      };
    } else if (isGiant || isReserve) {
      calculation = {
        kind: isGiant ? 'sme_giant' : 'sme_reserve',
        firstGiant: bool('firstGiant'),
        reserveQualified: bool('reserveQualified'),
      };
    } else {
      calculation = {
        kind: 'portfolio',
        estimatedInclusiveRdWan: num('estimatedInclusiveRdWan'),
        competingRdWan: num('competingRdWan'),
        sameExpense: bool('sameExpense'),
      };
    }

    onSubmit(`${originalQuery}（已补充参数：${summaryParts.join('；')}）`, calculation);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="my-3 overflow-hidden rounded-xl border border-blue-200/90 bg-gradient-to-b from-[#F8FBFF] to-white shadow-sm"
    >
      <div className="flex items-center justify-between border-b border-blue-100 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-[#1D4ED8]" />
          <span className="text-[12px] font-semibold text-slate-900">
            请补充企业关键画像参数（避免盲猜金额）
          </span>
        </div>
        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
          Generative UI
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
        {slots.map((slot) => (
          <div key={slot.name} className="space-y-1.5">
            <label className="block text-[11px] font-medium text-slate-700">
              {slot.label}
              {slot.unit && <span className="ml-1 text-slate-400">({slot.unit})</span>}
            </label>
            {slot.type === 'boolean' ? (
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-inset ring-slate-200">
                {[
                  { label: '是 / 符合', val: true },
                  { label: '否 / 未达', val: false },
                ].map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setValues((prev) => ({ ...prev, [slot.name]: opt.val }))}
                    className={`rounded-md px-3 py-1 text-[12px] font-medium transition ${
                      values[slot.name] === opt.val
                        ? 'bg-white text-blue-800 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : slot.type === 'enum' ? (
              <div className="flex flex-wrap gap-1.5">
                {(slot.options ?? []).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setValues((prev) => ({ ...prev, [slot.name]: opt }))}
                    className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition ${
                      values[slot.name] === opt
                        ? 'border-blue-600 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {ENUM_LABELS[opt] ?? opt}
                  </button>
                ))}
              </div>
            ) : (
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  value={String(values[slot.name] ?? '')}
                  onChange={(e) => setValues((prev) => ({ ...prev, [slot.name]: e.target.value }))}
                  placeholder={`请输入${slot.label}`}
                  className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-3 pr-12 font-mono text-[13px] text-slate-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 tabular-nums"
                />
                {slot.unit && (
                  <span className="pointer-events-none absolute right-3 top-2 text-[11px] font-medium text-slate-400">
                    {slot.unit}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <button
          type="submit"
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1E3A8A] disabled:opacity-60"
        >
          提交企业参数 · 立即精准测算
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </form>
  );
}
