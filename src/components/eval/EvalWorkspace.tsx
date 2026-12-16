'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Filter,
  Loader2,
  Play,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { EvalCase } from '../../lib/eval/assertions';
import type { EvalSnapshot } from '../../lib/eval/runner';
import type { ClientModelSettings } from '../types';
import { toModelConfig } from '../types';
import { EvalCharts } from './EvalCharts';
import { EvalDetailDrawer } from './EvalDetailDrawer';
import { EvalKpiGrid } from './EvalKpiGrid';

interface EvalWorkspaceProps {
  settings: ClientModelSettings;
}

const CATEGORY_LABELS: Record<string, string> = {
  all: '全部类别',
  clause_citation: '条款与引用',
  eligibility_calc: '资格与测算',
  temporal_conflict: '历史与冲突',
  material_prereview: '财税统预审',
  guardrail_refusal: '护栏与注入',
};

export function EvalWorkspace({ settings }: EvalWorkspaceProps) {
  const [cases, setCases] = useState<EvalCase[]>([]);
  const [snapshot, setSnapshot] = useState<EvalSnapshot | null>(null);
  const [scope, setScope] = useState<'all' | 'dev' | 'holdout'>('all');
  const [category, setCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upgraded' | 'failed'>('all');
  const [search, setSearch] = useState('');
  const [useLiveModel, setUseLiveModel] = useState(false);
  const [useJudge, setUseJudge] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCase, setSelectedCase] = useState<EvalCase | null>(null);

  const hasLiveConfig = Boolean(settings.enabled && settings.apiKey.trim());

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch('/api/eval');
        const data = await res.json();
        if (!active) return;
        setCases(data.dataset?.cases ?? []);
        if (data.latest) {
          setSnapshot(data.latest);
        } else {
          await runBatch(false, false);
        }
      } catch {
        if (active) setError('加载评测基准集失败');
      }
    }
    void init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runBatch(live: boolean, judge: boolean) {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch('/api/eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          versions: ['v1', 'v2', 'v3'],
          split: scope === 'all' ? undefined : scope,
          useLiveModel: live,
          useJudge: judge,
          modelConfig: toModelConfig(settings),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '评测执行失败');
      setSnapshot(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '评测调度异常');
    } finally {
      setRunning(false);
    }
  }

  async function rerunSingleCase(caseId: string, live: boolean, judge: boolean) {
    const res = await fetch('/api/eval', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        versions: ['v1', 'v2', 'v3'],
        id: caseId,
        useLiveModel: live,
        useJudge: judge,
        modelConfig: toModelConfig(settings),
      }),
    });
    const singleSnap: EvalSnapshot = await res.json();
    if (!res.ok || !snapshot) return;
    // Merge single-case rerun into current snapshot cleanly for drawer inspection
    setSnapshot((prev) => {
      if (!prev) return singleSnap;
      return {
        ...prev,
        runs: prev.runs.map((run) => {
          const freshRun = singleSnap.runs.find((r) => r.version === run.version);
          const freshRow = freshRun?.rows.find((r) => r.id === caseId);
          if (!freshRow) return run;
          return {
            ...run,
            rows: run.rows.map((r) => (r.id === caseId ? freshRow : r)),
          };
        }),
      };
    });
  }

  async function exportMarkdownReport() {
    try {
      const res = await fetch('/api/eval?format=markdown');
      if (!res.ok) return;
      const md = await res.text();
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `鹭政企智办_评测调优报告_${new Date().toISOString().slice(0, 10)}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('导出报告失败，请先执行一次评测');
    }
  }

  const rowMap = useMemo(() => {
    const map: Record<string, { v1?: boolean; v2?: boolean; v3?: boolean; cause?: string | null; ms?: number }> = {};
    if (!snapshot) return map;
    for (const run of snapshot.runs) {
      for (const row of run.rows) {
        map[row.id] ??= {};
        map[row.id][run.version] = row.assertions.pass;
        if (run.version === 'v1' && !row.assertions.pass) {
          map[row.id].cause = row.assertions.firstFailure;
        }
        if (run.version === 'v3') {
          map[row.id].ms = row.output.latency.totalMs;
          if (!row.assertions.pass) map[row.id].cause = row.assertions.firstFailure;
        }
      }
    }
    return map;
  }, [snapshot]);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      if (scope !== 'all' && c.split !== scope) return false;
      if (category !== 'all' && c.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!c.id.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q) && !c.query.toLowerCase().includes(q)) {
          return false;
        }
      }
      const st = rowMap[c.id];
      if (statusFilter === 'upgraded') return st?.v1 === false && st?.v3 === true;
      if (statusFilter === 'failed') return st?.v3 === false || st?.v2 === false;
      return true;
    });
  }, [cases, scope, category, search, statusFilter, rowMap]);

  return (
    <div className="space-y-4 pb-8">
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Split Selector */}
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 ring-1 ring-inset ring-slate-200/80">
            {[
              { id: 'all' as const, label: '全部 50 题' },
              { id: 'dev' as const, label: '调优集 Dev (35)' },
              { id: 'holdout' as const, label: '冻结留出集 Holdout (15)' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setScope(item.id)}
                className={`rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                  scope === item.id
                    ? 'bg-white text-[#1E3A8A] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Live Model & Judge toggles */}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700">
            <input
              type="checkbox"
              checked={useLiveModel}
              onChange={(e) => setUseLiveModel(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            启用真实 DeepSeek API
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700">
            <input
              type="checkbox"
              checked={useJudge}
              onChange={(e) => setUseJudge(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            启用盲评 LLM-as-a-Judge
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={running}
            onClick={() => void runBatch(useLiveModel, useJudge)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#1E3A8A] disabled:opacity-60"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : useLiveModel ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {running ? '评测运行中…' : '运行 v1→v2→v3 全量对比'}
          </button>
          <button
            type="button"
            onClick={() => void exportMarkdownReport()}
            disabled={!snapshot}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            导出调优报告 (.md)
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[12.5px] text-rose-800">
          {error}
        </div>
      )}

      {snapshot && (
        <>
          <EvalKpiGrid snapshot={snapshot} scope={scope} />
          <EvalCharts snapshot={snapshot} scope={scope} />
        </>
      )}

      {/* Filterable 50-Case Inspection Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#FAFBFC] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-slate-400" />
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium transition ${
                  category === key
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'upgraded' | 'failed')}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-slate-700"
            >
              <option value="all">全部状态</option>
              <option value="upgraded">仅看 v1→v3 错→对修复题</option>
              <option value="failed">仅看 v2/v3 存在失败题</option>
            </select>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索题号或关键词…"
                className="w-44 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-[12px] outline-none focus:border-blue-600"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12.5px]">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-2.5">题号</th>
                <th className="px-4 py-2.5">切分</th>
                <th className="px-4 py-2.5">测试场景标题</th>
                <th className="px-4 py-2.5">预期动作</th>
                <th className="px-3 py-2.5 text-center">v1</th>
                <th className="px-3 py-2.5 text-center">v2</th>
                <th className="px-3 py-2.5 text-center">v3</th>
                <th className="px-4 py-2.5">首因诊断（v1 基线）</th>
                <th className="px-4 py-2.5 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCases.map((c) => {
                const st = rowMap[c.id];
                const renderDot = (ok?: boolean) =>
                  ok === undefined ? (
                    <span className="text-slate-300">—</span>
                  ) : ok ? (
                    <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" />
                  ) : (
                    <XCircle className="mx-auto h-4 w-4 text-rose-500" />
                  );
                return (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedCase(c)}
                    className="cursor-pointer transition hover:bg-blue-50/40"
                  >
                    <td className="px-4 py-2.5 font-mono text-[12px] font-semibold text-slate-900">
                      {c.id}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.split === 'holdout'
                            ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {c.split}
                      </span>
                    </td>
                    <td className="max-w-[300px] truncate px-4 py-2.5 font-medium text-slate-800">
                      {c.title}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                      {c.assertions.expected_action}
                    </td>
                    <td className="px-3 py-2.5">{renderDot(st?.v1)}</td>
                    <td className="px-3 py-2.5">{renderDot(st?.v2)}</td>
                    <td className="px-3 py-2.5">{renderDot(st?.v3)}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                      {st?.cause ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-[11.5px] font-semibold text-[#1D4ED8]">
                      查看详情 →
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Detail Drawer */}
      <EvalDetailDrawer
        evalCase={selectedCase}
        snapshot={snapshot}
        onClose={() => setSelectedCase(null)}
        onRerunSingle={rerunSingleCase}
        hasLiveConfig={hasLiveConfig}
      />
    </div>
  );
}
