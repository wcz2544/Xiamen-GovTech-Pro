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
import { InfoTooltip } from '../ui/InfoTooltip';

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
      <div className="rounded-2xl border border-[#DFDDD6] bg-white p-5 shadow-card xl:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[14px] font-semibold text-slate-900">
              v1 → v2 → v3 多维度核心指标跃升对比（%）
            </h3>
            <InfoTooltip
              title="三代策略版本与图表维度说明"
              maxWidth={340}
              content={
                <>
                  <p><strong>• v1 基线：</strong>按固定字数粗切片 + 简单关键词检索，无计算器与护栏，容易切碎表格或漏查条文。</p>
                  <p><strong>• v2 混检：</strong>改用条款/表格三层父子索引 + BM25 与语义 RRF 融合，并过滤废止旧文。</p>
                  <p><strong>• v3 Agentic：</strong>新增意图路由、缺参反问、确定性补贴测算器、财税统勾稽与防注入/Critic 复核。</p>
                  <p className="pt-1 text-stone-400">横轴 5 项分别对应：50 题总通过率、35 题调优集（dev）、15 题冻结留出集（holdout）、申报材料异常检出率与引用锚点门禁合规率。</p>
                </>
              }
            />
          </div>
          <div className="flex items-center gap-2 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1">
              v1/v2/v3 架构差异
              <InfoTooltip
                title="如何看懂这组对比柱状图？"
                content="同一份政策语料与 50 道基准题下，柱子越高代表该版本表现越好。通过对比 v1→v2 可看出「检索与切片优化」的收益；对比 v2→v3 可看出「规则测算、预审引擎与安全护栏」的净收益。"
              />
            </span>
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
              <Bar dataKey="v1" name="v1 基线" fill="#A8A29E" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              <Bar dataKey="v2" name="v2 混检" fill="#1F4E5F" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
              <Bar dataKey="v3" name="v3 Agentic" fill="#0F5C55" radius={[5, 5, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Right: Badcase Root Cause Distribution & Same-Case Migration */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DFDDD6] bg-white p-5 shadow-card xl:col-span-5">
        <div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-[14px] font-semibold text-slate-900">
              Badcase 首次失败归因分布（E1–E7 题数）
            </h3>
            <InfoTooltip
              title="Badcase 与 E1–E7 归因代码说明"
              maxWidth={340}
              content={
                <>
                  <p><strong>Badcase</strong> 指未通过硬断言的错题。系统按上游到下游自动定位最先出错的环节（柱子越短越好，0 表示清零）：</p>
                  <p><strong>E1 切片截断：</strong>表格或长条款被切碎丢失条件</p>
                  <p><strong>E2 召回漏检：</strong>检索未命中目标政策条文</p>
                  <p><strong>E3 时效冲突：</strong>把已废止旧文当成现行政策</p>
                  <p><strong>E4 规则测算：</strong>金额公式、边界值或勾稽出错</p>
                  <p><strong>E5 视觉抽取：</strong>材料字段、日期或印章读取有误</p>
                  <p><strong>E6 生成引用：</strong>编造数字或未绑定有效段落锚点</p>
                  <p><strong>E7 护栏拒答：</strong>应拒未拒、正常题误拒或注入失守</p>
                </>
              }
            />
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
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
                <Bar dataKey="v1" name="v1 失败数" fill="#A8A29E" radius={[0, 4, 4, 0]} barSize={7} isAnimationActive={false} />
                <Bar dataKey="v2" name="v2 失败数" fill="#B45309" radius={[0, 4, 4, 0]} barSize={7} isAnimationActive={false} />
                <Bar dataKey="v3" name="v3 失败数" fill="#B91C1C" radius={[0, 4, 4, 0]} barSize={7} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Same-Question Migration Strip */}
        {scopeMigrations.length > 0 && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-700">
              <GitMerge className="h-3.5 w-3.5 text-[#0F5C55]" />
              <span>同题跃迁与回归透明追踪</span>
              <InfoTooltip
                title="什么是「错→对」与「对→错」回归？"
                content="逐题核对版本升级前后的变化：「错→对」是新版本净修复的题目数；「对→错」是旧版本原本答对、升级后反而答错的回归题，透明列示具体题号以防修东漏西。"
              />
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
