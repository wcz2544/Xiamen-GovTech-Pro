'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
import type { EvalSnapshot } from '../../lib/eval/runner';
import { InfoTooltip } from '../ui/InfoTooltip';
import { useReducedMotion } from '../ui/useReducedMotion';
import type { Version } from '../../lib/types';

interface EvalChartsProps {
  snapshot: EvalSnapshot;
  active: boolean;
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

const VERSIONS = ['v1', 'v2', 'v3'] as const;
const VERSION_COLORS: Record<Version, string> = { v1: '#A8A29E', v2: '#58777A', v3: '#0E5A53' };
const VERSION_NAMES: Record<Version, string> = { v1: 'v1 基线', v2: 'v2 混检', v3: 'v3 Agentic' };
const SERIES: Record<Version, string> = { v1: 'gov-series-v1', v2: 'gov-series-v2', v3: 'gov-series-v3' };
type Scope = EvalChartsProps['scope'];
type Metric = EvalSnapshot['runs'][number]['metrics'][Scope];
type ChartRow = { name: string } & Record<Version, number | null>;
type Highlight = { version: Version; source: string };

function buildChartData(snapshot: EvalSnapshot, scope: Scope) {
  const byVersion = Object.fromEntries(snapshot.runs.map((run) => [run.version, run.metrics])) as
    Partial<Record<Version, EvalSnapshot['runs'][number]['metrics']>>;
  const row = (name: string, range: Scope, read: (metrics: Metric) => number | null): ChartRow => {
    const values = VERSIONS.map((version) => {
      const metrics = byVersion[version]?.[range];
      return metrics ? read(metrics) : null;
    });
    return { name, v1: values[0], v2: values[1], v3: values[2] };
  };
  const percent = (value: number | null) => value == null ? null : Number(value.toFixed(1));
  const hardPassRow = (name: string, range: Scope) => row(name, range, (metrics) => percent(metrics.hardPass.percent));
  const comparisonData = [
    hardPassRow(snapshot.caseCount === 50 ? '全量硬断言' : `快照硬断言 (${snapshot.caseCount}题)`, 'all'),
    hardPassRow('调优集 dev', 'dev'),
    hardPassRow('留出集 holdout', 'holdout'),
    row('材料异常检出', scope, (metrics) => percent(metrics.anomalyRecall.percent)),
    row('引用门禁', scope, (metrics) => percent(metrics.citationGate.percent)),
  ];
  const causeData = Object.entries(CAUSE_LABELS).map(([code, label]) =>
    row(label, scope, (metrics) => metrics.hardPass.denominator > 0
      ? metrics.firstFailure[code as keyof Metric['firstFailure']]
      : null),
  );
  const sampleCounts = [...new Set(snapshot.runs.map((run) => run.metrics[scope].hardPass.denominator))].sort((a, b) => a - b);
  return {
    comparisonData, causeData, sampleCounts,
    hasMissing: [...comparisonData, ...causeData].some((item) => VERSIONS.some((version) => item[version] == null)),
  };
}

interface VersionLegendProps {
  source: string;
  onHighlight: (source: string, slot: 'pointer' | 'focus', version: Version | null) => void;
  onPin: (version: Version) => void;
  onClear: () => void;
}

function VersionLegend({ source, onHighlight, onPin, onClear }: VersionLegendProps) {
  return (
    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 pt-2 text-[11px] text-stone-700" role="group" aria-label="版本图例">
      {VERSIONS.map((version) => {
        const origin = `${source}-legend-${version}`;
        return (
          <button key={version} type="button" className="inline-flex items-center gap-1.5 rounded focus-visible:outline-gov-brand"
            onPointerEnter={(event) => { if (event.pointerType !== 'touch') onHighlight(origin, 'pointer', version); }}
            onPointerLeave={() => onHighlight(origin, 'pointer', null)}
            onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) onHighlight(origin, 'focus', version); }}
            onBlur={() => onHighlight(origin, 'focus', null)}
            onClick={(event) => { if ((event.nativeEvent as PointerEvent).pointerType === 'touch' || event.detail === 0) onPin(version); }}
            onKeyDown={(event) => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) onClear(); }}>
            <span aria-hidden="true" data-version={version} className="gov-series-swatch h-2.5 w-2.5 rounded-sm" style={{ background: VERSION_COLORS[version] }} />
            {VERSION_NAMES[version]}
          </button>
        );
      })}
    </div>
  );
}

export function EvalCharts({ snapshot, scope, active }: EvalChartsProps) {
  const reduce = useReducedMotion();
  const { comparisonData, causeData, sampleCounts, hasMissing } = useMemo(() => buildChartData(snapshot, scope), [snapshot, scope]);
  const newData = useRef<{ data: typeof comparisonData; animate: boolean } | null>(null);
  const animate = active && !reduce && (newData.current?.data !== comparisonData || newData.current.animate);
  useLayoutEffect(() => {
    // Recharts restarts an interrupted interpolation when its animation prop becomes true again.
    newData.current = { data: comparisonData, animate };
  }, [comparisonData, animate]);

  const [highlightedVersion, setHighlightedVersion] = useState<Version | null>(null);
  const sources = useRef<{ pointer: Highlight | null; focus: Highlight | null; pinned: Version | null }>({
    pointer: null, focus: null, pinned: null,
  });
  const update = useCallback(() => {
    const { pointer, focus, pinned } = sources.current;
    setHighlightedVersion(pointer?.version ?? focus?.version ?? pinned);
  }, []);
  const onHighlight = useCallback((source: string, slot: 'pointer' | 'focus', version: Version | null) => {
    if (version) sources.current[slot] = { version, source };
    else if (sources.current[slot]?.source === source) sources.current[slot] = null;
    update();
  }, [update]);
  const onPin = useCallback((version: Version) => {
    sources.current.pinned = sources.current.pinned === version ? null : version;
    update();
  }, [update]);
  const onClear = useCallback(() => {
    sources.current = { pointer: null, focus: null, pinned: null };
    update();
  }, [update]);
  useEffect(onClear, [snapshot, scope, active, onClear]);
  useEffect(() => {
    if (!highlightedVersion || !active) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) onClear();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [active, highlightedVersion, onClear]);

  const renderComparisonLegend = useCallback(() =>
    <VersionLegend source="comparison" onHighlight={onHighlight} onPin={onPin} onClear={onClear} />,
  [onHighlight, onPin, onClear]);
  const renderCauseLegend = useCallback(() =>
    <VersionLegend source="cause" onHighlight={onHighlight} onPin={onPin} onClear={onClear} />,
  [onHighlight, onPin, onClear]);

  const bars = (chart: 'comparison' | 'cause') => VERSIONS.map((version) => {
    const source = `${chart}-bar-${version}`;
    return (
      <Bar key={version} dataKey={version} name={VERSION_NAMES[version]} fill={VERSION_COLORS[version]} className={SERIES[version]}
        radius={chart === 'comparison' ? [5, 5, 0, 0] : [0, 4, 4, 0]}
        maxBarSize={chart === 'comparison' ? 24 : undefined} barSize={chart === 'cause' ? 8 : undefined}
        isAnimationActive={animate} animationBegin={0} animationDuration={480} animationEasing="ease-out" activeBar={false}
        onMouseEnter={() => onHighlight(source, 'pointer', version)}
        onMouseLeave={() => onHighlight(source, 'pointer', null)}
      />
    );
  });

  return (
    <div data-highlight={active ? highlightedVersion ?? undefined : undefined} className="gov-eval-charts grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Multi-Dimension Version Comparison Bar Chart */}
      <div className="min-w-0 rounded-2xl border border-gov-border bg-white p-5 shadow-card xl:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[14px] font-semibold text-stone-900">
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
                  <p className="pt-1 text-stone-400">横轴 5 项分别对应：快照样本总通过率、调优集（dev）、冻结留出集（holdout）、申报材料异常检出率与引用锚点门禁合规率。</p>
                </>
              }
            />
          </div>
          <div className="flex items-center gap-2 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1">
              v1/v2/v3 架构差异
              <InfoTooltip
                title="如何看懂这组对比柱状图？"
                content="同一份政策语料与相同样本范围下，柱子越高代表该版本表现越好。通过对比 v1→v2 可看出「检索与切片优化」的收益；对比 v2→v3 可看出「规则测算、预审引擎与安全护栏」的净收益。"
              />
            </span>
          </div>
        </div>
        <p className="mb-1 text-[11px] text-stone-600">快照 {snapshot.caseCount} 题 · 当前范围各版本实测 {sampleCounts.join(" / ")} 题{hasMissing ? " · N/A 表示无可用样本" : ""}</p>
        <div className="h-[260px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={comparisonData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#57534E' }} axisLine={{ stroke: '#E7E5E4' }} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#78716C' }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip
                isAnimationActive={active && !reduce}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E7E5E4',
                  borderRadius: '12px',
                  boxShadow: '0 8px 24px rgba(28,25,23,0.08)',
                  fontSize: '12px',
                }}
              />
              <Legend content={renderComparisonLegend} />
              {bars('comparison')}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Right: Badcase Root Cause Distribution */}
      <div className="flex min-w-0 flex-col rounded-2xl border border-gov-border bg-white p-5 shadow-card xl:col-span-5">
        <div className="mb-3">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[14px] font-semibold text-stone-900">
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
          <p className="mt-0.5 text-[11px] text-stone-500">
            按上游到下游定位首次失败 · 当前范围各版本实测 {sampleCounts.join(' / ')} 题{hasMissing ? ' · N/A 表示无可用样本' : ''}
          </p>
        </div>
        <div className="h-[252px] min-h-[252px] w-full min-w-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={causeData}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 6, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E5E4" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#78716C' }} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="name"
                width={94}
                tick={{ fontSize: 11, fill: '#57534E' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                isAnimationActive={active && !reduce}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E7E5E4',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Legend content={renderCauseLegend} />
              {bars('cause')}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
