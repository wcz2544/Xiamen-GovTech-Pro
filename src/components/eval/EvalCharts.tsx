'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, GitMerge } from 'lucide-react';
import type { EvalSnapshot } from '../../lib/eval/runner';

interface EvalChartsProps {
  snapshot: EvalSnapshot;
  scope: 'all' | 'dev' | 'holdout';
}

const CAUSE_LABELS: Record<string, string> = {
  E1_CORPUS_OR_CHUNK: 'E1 切片截断',
  E2_RETRIEVAL_MISS: 'E2 召回漏检',
  E3_TEMPORAL_OR_CONFLICT: 'E3 时效冲突',
  E4_RULE_OR_CALC: 'E4 规则测算',
  E5_VLM_EXTRACTION: 'E5 视觉抽取',
  E6_GENERATION_HALLUCINATION: 'E6 生成引用',
  E7_GUARDRAIL_FAILURE: 'E7 护栏拒答',
};

export function EvalCharts({ snapshot, scope }: EvalChartsProps) {
  const byVersion = Object.fromEntries(snapshot.runs.map((r) => [r.version, r.metrics]));

  const comparisonData = [
    {
      name: '全量硬断言',
      v1: Number((byVersion.v1?.all.hardPass.percent ?? 0).toFixed(1)),
      v2: Number((byVersion.v2?.all.hardPass.percent ?? 0).toFixed(1)),
      v3: Number((byVersion.v3?.all.hardPass.percent ?? 0).toFixed(1)),
    },
    {
      name: '调优集 dev',
      v1: Number((byVersion.v1?.dev.hardPass.percent ?? 0).toFixed(1)),
      v2: Number((byVersion.v2?.dev.hardPass.percent ?? 0).toFixed(1)),
      v3: Number((byVersion.v3?.dev.hardPass.percent ?? 0).toFixed(1)),
    },
    {
      name: '留出集 holdout',
      v1: Number((byVersion.v1?.holdout.hardPass.percent ?? 0).toFixed(1)),
      v2: Number((byVersion.v2?.holdout.hardPass.percent ?? 0).toFixed(1)),
      v3: Number((byVersion.v3?.holdout.hardPass.percent ?? 0).toFixed(1)),
    },
    {
      name: '材料异常检出',
      v1: Number((byVersion.v1?.[scope].anomalyRecall.percent ?? 0).toFixed(1)),
      v2: Number((byVersion.v2?.[scope].anomalyRecall.percent ?? 0).toFixed(1)),
      v3: Number((byVersion.v3?.[scope].anomalyRecall.percent ?? 0).toFixed(1)),
    },
    {
      name: '引用门禁',
      v1: Number((byVersion.v1?.[scope].citationGate.percent ?? 0).toFixed(1)),
      v2: Number((byVersion.v2?.[scope].citationGate.percent ?? 0).toFixed(1)),
      v3: Number((byVersion.v3?.[scope].citationGate.percent ?? 0).toFixed(1)),
    },
  ];

  const causeData = Object.keys(CAUSE_LABELS).map((code) => ({
    name: CAUSE_LABELS[code],
    v1: byVersion.v1?.[scope].firstFailure[code as keyof typeof byVersion.v1.all.firstFailure] ?? 0,
    v2: byVersion.v2?.[scope].firstFailure[code as keyof typeof byVersion.v1.all.firstFailure] ?? 0,
    v3: byVersion.v3?.[scope].firstFailure[code as keyof typeof byVersion.v1.all.firstFailure] ?? 0,
  }));

  const scopeMigrations = snapshot.migration.filter((m) => m.split === scope);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Multi-Dimension Version Comparison Bar Chart */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card xl:col-span-7">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-[14px] font-semibold text-slate-900">
              v1 → v2 → v3 多维度核心指标跃升对比（%）
            </h3>
            <p className="text-[11px] text-slate-500">
              共享同一政策快照（{snapshot.policySnapshot}），显式隔离切片、混合检索与规则/Critic 收益
            </p>
          </div>
        </div>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '12px',
                  boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
              <Bar dataKey="v1" name="v1 基线" fill="#94A3B8" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              <Bar dataKey="v2" name="v2 混检" fill="#0284C7" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              <Bar dataKey="v3" name="v3 Agentic" fill="#1D4ED8" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Right: Badcase Root Cause Distribution & Same-Case Migration */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card xl:col-span-5">
        <div>
          <h3 className="text-[14px] font-semibold text-slate-900">
            Badcase 首次失败归因分布（E1–E7 题数）
          </h3>
          <p className="text-[11px] text-slate-500">
            按上游到下游确定性诊断，精准区分切片、召回、规则与生成责任
          </p>
          <div className="mt-3 h-[178px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={causeData}
                layout="vertical"
                margin={{ top: 0, right: 14, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10.5, fill: '#64748B' }} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={92}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="v1" name="v1 失败数" fill="#94A3B8" radius={[0, 4, 4, 0]} barSize={7} isAnimationActive={false} />
                <Bar dataKey="v2" name="v2 失败数" fill="#F59E0B" radius={[0, 4, 4, 0]} barSize={7} isAnimationActive={false} />
                <Bar dataKey="v3" name="v3 失败数" fill="#E11D48" radius={[0, 4, 4, 0]} barSize={7} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Same-Question Migration Strip */}
        {scopeMigrations.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
              <GitMerge className="h-3.5 w-3.5 text-[#1D4ED8]" />
              同题跃迁与回归透明追踪（绝不隐瞒退步）
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {scopeMigrations.map((m) => (
                <div
                  key={`${m.from}-${m.to}-${m.split}`}
                  className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2 text-[11.5px]"
                >
                  <div className="font-mono font-semibold text-slate-800">
                    {m.from.toUpperCase()} → {m.to.toUpperCase()}（n={m.denominator}）
                  </div>
                  <div className="mt-1 flex items-center gap-3 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      错→对 {m.wrongToRight.length}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 font-semibold ${
                        m.rightToWrong.length > 0 ? 'text-rose-700' : 'text-slate-400'
                      }`}
                    >
                      <ArrowDownRight className="h-3.5 w-3.5" />
                      对→错 {m.rightToWrong.length}
                    </span>
                  </div>
                  {m.rightToWrong.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10.5px] text-rose-700">
                      <span className="shrink-0">回归题：</span>
                      {m.rightToWrong.map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex whitespace-nowrap rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800 ring-1 ring-rose-200/80"
                        >
                          {r.id} · {r.cause?.split('_')[0] ?? 'FAIL'}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
