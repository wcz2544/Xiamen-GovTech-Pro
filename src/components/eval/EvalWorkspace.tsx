'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Overlay } from '../ui/Overlay';
import { usePresence } from '../ui/usePresence';
import {
  CheckCircle2,
  FileArchive,
  Filter,
  ListChecks,
  Loader2,
  Play,
  Search,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { fetchEvalInit, runEvalApi } from '../../lib/client/backend';
import { downloadEvalBundleZip } from '../../lib/client/exporters';
import type { EvalCase } from '../../lib/eval/assertions';
import type { EvalSnapshot } from '../../lib/eval/runner';
import type { ClientModelSettings } from '../types';
import { toModelConfig } from '../types';
import { EvalCharts } from './EvalCharts';
import { EvalDetailDrawer } from './EvalDetailDrawer';
import { EvalKpiGrid } from './EvalKpiGrid';
import { InfoTooltip } from '../ui/InfoTooltip';

interface EvalWorkspaceProps {
  active: boolean;
  onBusyChange: (busy: boolean) => void;
  onSingleBusyChange: (busy: boolean) => void;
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

type Scope = 'all' | 'dev' | 'holdout';
const SCOPE_LABELS: Record<Scope, string> = { all: '全部', dev: '调优集 Dev', holdout: '冻结留出集 Holdout' };

type RunStatus = {
  id: number;
  scope: Scope;
  live: boolean;
  judge: boolean;
  startedAt: number;
  finishedAt?: number;
  phase: 'running' | 'success' | 'failed';
  hasPrevious: boolean;
};

function EvalRunStatus({ run, active, expanded }: { run: RunStatus | null; active: boolean; expanded: boolean }) {
  const [clock, setClock] = useState({ id: 0, seconds: 0 });
  const running = run?.phase === 'running';
  useEffect(() => {
    if (!active || !run || !running) return;
    const tick = () => {
      const seconds = Math.floor((performance.now() - run.startedAt) / 1000);
      setClock((current) => current.id === run.id && current.seconds === seconds ? current : { id: run.id, seconds });
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [active, run, running]);

  const seconds = run?.finishedAt != null
    ? Math.floor((run.finishedAt - run.startedAt) / 1000)
    : run && clock.id === run.id ? clock.seconds : 0;
  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const stage = run?.phase === 'success' ? '评测完成' : run?.phase === 'failed' ? '评测失败' : '正在评测';
  return (
    <div className="gov-run-status" data-expanded={expanded} aria-hidden={!expanded}>
      <div>
        {run && (
          <div className="pt-2 text-[11.5px] text-stone-600">
            <div className="mb-1 flex flex-wrap items-center gap-x-1.5">
              <span role="status">{stage} · {SCOPE_LABELS[run.scope]}</span>
              <span aria-live="off" className="font-mono tabular-nums">· {time}</span>
              {run.hasPrevious && run.phase !== 'success' && <span>· 显示上次结果</span>}
            </div>
            <div aria-hidden="true" data-running={active && running}
              className={`gov-run-track relative h-0.5 overflow-hidden rounded-full ${run.phase === 'success' ? 'bg-gov-brandDeep' : run.phase === 'failed' ? 'bg-rose-200' : 'bg-stone-200'}`} />
          </div>
        )}
      </div>
    </div>
  );
}

export function EvalWorkspace({ settings, active, onBusyChange, onSingleBusyChange }: EvalWorkspaceProps) {
  const [cases, setCases] = useState<EvalCase[]>([]);
  const [snapshot, setSnapshot] = useState<EvalSnapshot | null>(null);
  const [scope, setScope] = useState<Scope>('all');
  const [category, setCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upgraded' | 'failed'>('all');
  const [search, setSearch] = useState('');
  const [useLiveModel, setUseLiveModel] = useState(false);
  const [useJudge, setUseJudge] = useState(false);
  const [running, setRunning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedCase, setSelectedCase] = useState<EvalCase | null>(null);
  const [casesOpen, setCasesOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<RunStatus | null>(null);
  const [runStatusOpen, setRunStatusOpen] = useState(false);
  const casesEntry = useRef<HTMLButtonElement>(null);
  const rowEntry = useRef<HTMLElement>(null);
  const filterRef = useRef<HTMLSelectElement>(null);
  const runningRef = useRef(false);
  const mountedRef = useRef(false);
  const runId = useRef(0);
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const initRequest = useRef<ReturnType<typeof fetchEvalInit> | null>(null);
  const modalPresence = usePresence(active && casesOpen, 170);
  const detailPresence = usePresence(active && casesOpen && detailOpen && !!selectedCase, 170);
  const covered = detailPresence.present;
  const hasLiveConfig = Boolean(settings.enabled && settings.apiKey.trim());

  useEffect(() => onBusyChange(running), [running, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);
  useEffect(() => {
    if (!active) {
      setDetailOpen(false);
      setCasesOpen(false);
    }
  }, [active]);
  useEffect(() => {
    if (!detailOpen && !detailPresence.present) setSelectedCase(null);
    if (!casesOpen && !modalPresence.present) setSelectedRowId(null);
  }, [detailOpen, detailPresence.present, casesOpen, modalPresence.present]);

  useEffect(() => {
    let mounted = true;
    mountedRef.current = true;
    initRequest.current ??= fetchEvalInit();
    initRequest.current.then((data) => {
      if (!mounted) return;
      setCases(data.dataset?.cases ?? []);
      if (runId.current !== 0) return;
      if (data.latest) setSnapshot(data.latest);
      else void runBatch(false, false);
    }).catch(() => {
      if (mounted) setError('加载评测基准集失败');
    });
    return () => {
      mounted = false;
      mountedRef.current = false;
      clearTimeout(collapseTimer.current);
    };
    // Initialization is tied to first visit, so preference and scope changes never re-run it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runBatch(live: boolean, judge: boolean) {
    if (runningRef.current) return;
    runningRef.current = true;
    const run: RunStatus = {
      id: ++runId.current, scope, live, judge, startedAt: performance.now(),
      phase: 'running', hasPrevious: !!snapshot,
    };
    clearTimeout(collapseTimer.current);
    setRunStatus(run);
    setRunStatusOpen(true);
    setRunning(true);
    setError(null);
    try {
      const data = await runEvalApi({
        versions: ['v1', 'v2', 'v3'],
        split: run.scope === 'all' ? undefined : run.scope,
        useLiveModel: run.live,
        useJudge: run.judge,
        modelConfig: toModelConfig(settings),
      });
      if (!mountedRef.current) return;
      setSnapshot(data);
      setRunStatus({ ...run, phase: 'success', finishedAt: performance.now() });
      collapseTimer.current = setTimeout(() => {
        if (run.id === runId.current) setRunStatusOpen(false);
      }, 900);
    } catch (e) {
      if (!mountedRef.current) return;
      setRunStatus({ ...run, phase: 'failed', finishedAt: performance.now() });
      setError(e instanceof Error ? e.message : '评测调度异常');
    } finally {
      runningRef.current = false;
      if (mountedRef.current) setRunning(false);
    }
  }

  async function rerunSingleCase(caseId: string, live: boolean, judge: boolean) {
    const singleSnap = await runEvalApi({
      versions: ['v1', 'v2', 'v3'],
      id: caseId,
      useLiveModel: live,
      useJudge: judge,
      modelConfig: toModelConfig(settings),
    });
    if (!snapshot) return;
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

  async function exportOfficeBundle() {
    if (!snapshot) return;
    setExporting(true);
    try {
      await downloadEvalBundleZip(snapshot, cases);
    } catch {
      setError('导出评测交付包失败，请先执行一次评测');
    } finally {
      setExporting(false);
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

  useLayoutEffect(() => {
    if (selectedRowId && !filteredCases.some((item) => item.id === selectedRowId)) rowEntry.current = filterRef.current;
  }, [filteredCases, selectedRowId]);

  function openCases(trigger: HTMLButtonElement) {
    casesEntry.current = trigger;
    setCasesOpen(true);
  }

  function closeCases() {
    if (!detailOpen && !covered) setCasesOpen(false);
  }

  function openDetail(item: EvalCase, trigger: HTMLElement | null) {
    if (!snapshot || covered) return;
    rowEntry.current = trigger ?? filterRef.current;
    setSelectedRowId(item.id);
    setSelectedCase(item);
    setDetailOpen(true);
  }

  return (
    <div className="space-y-4 pb-8">
      <div>
      {/* Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFDDD6] bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Split Selector */}
          <div className="flex items-center gap-1.5">
            <div className="inline-flex rounded-lg bg-[#F3F2EE] p-0.5 ring-1 ring-inset ring-[#DFDDD6]">
              {[
                { id: 'all' as const, label: '全部 50 题' },
                { id: 'dev' as const, label: '调优集 Dev (35)' },
                { id: 'holdout' as const, label: '冻结留出集 Holdout (15)' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={scope === item.id}
                  onClick={() => setScope(item.id)}
                  className={`rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                    scope === item.id
                      ? 'bg-white text-gov-brandDeep shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <InfoTooltip
              title="为什么区分 Dev 与 Holdout？"
              content={
                <>
                  <p><strong>调优集 Dev（35 题）：</strong>日常排查错题、调整检索和规则时使用。</p>
                  <p><strong>冻结留出集 Holdout（15 题）：</strong>同题变体严格按组隔离，不参与调参，仅在版本锁定后验收泛化效果，防止「背题过拟合」。</p>
                </>
              }
            />
          </div>

          {/* Live Model & Judge toggles */}
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFDDD6] bg-[#FAF9F6] px-2.5 py-1.5 text-[11.5px] font-medium text-stone-700">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={useLiveModel}
                onChange={(e) => setUseLiveModel(e.target.checked)}
                className="rounded border-stone-300 text-gov-brand"
              />
              启用实时 LLM API
            </label>
            <InfoTooltip
              title="实时 LLM API vs 本地规则引擎"
              content="勾选后将调用右上角「LLM接入」配置的真实大模型跑测；不勾选时运行本地确定性检索与规则引擎，零调用成本且秒级复现。"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFDDD6] bg-[#FAF9F6] px-2.5 py-1.5 text-[11.5px] font-medium text-stone-700">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={useJudge}
                onChange={(e) => setUseJudge(e.target.checked)}
                className="rounded border-stone-300 text-gov-brand"
              />
              启用盲评 LLM-as-a-Judge
            </label>
            <InfoTooltip
              title="什么是「盲评 LLM-as-a-Judge」？"
              content="向裁判模型隐藏 v1/v2/v3 版本标识，由其从引用忠实度、条件完整度、指引清晰度、安全边界 4 维（各 0–2 分，满分 8 分）独立打分；仅作语义质量参考，不替代硬断言一票否决。"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={(event) => openCases(event.currentTarget)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gov-brand/35 bg-[#EEF6F4] px-3 py-1.5 text-[12px] font-semibold text-gov-brand transition hover:border-gov-brand hover:bg-[#E1F1EC]"
          >
            <ListChecks className="h-3.5 w-3.5" />
            评测集明细 ({cases.length || 50})
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => void runBatch(useLiveModel, useJudge)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gov-brand px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-gov-brandDeep disabled:opacity-60"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : useLiveModel ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {running ? '评测运行中…' : '运行 v1→v2→v3 对比'}
          </button>
          <button
            type="button"
            onClick={() => void exportOfficeBundle()}
            disabled={!snapshot || exporting}
            title="打包下载 Word 调优复盘报告 (.docx) + Excel 50 题实测明细 (.xlsx)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1C1917] hover:bg-[#FAF9F6] disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileArchive className="h-3.5 w-3.5 text-gov-brand" />
            )}
            导出评测交付包 (.zip)
          </button>
        </div>
      </div>

        <EvalRunStatus run={runStatus} active={active} expanded={runStatusOpen} />
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-[12.5px] text-rose-800">
          {error}
        </div>
      )}

      {snapshot && (
        <>
          <EvalKpiGrid snapshot={snapshot} scope={scope} active={active} />
          <EvalCharts snapshot={snapshot} scope={scope} active={active} />
        </>
      )}

      {/* Clean Dedicated Entry Bar to 50-Case Evaluation Set Modal */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFDDD6] bg-white px-5 py-3.5 shadow-card">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF6F4] text-gov-brand">
            <ListChecks className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[13px] font-semibold text-[#1C1917]">
              标准评测集题库与逐题比对（共 {cases.length || 50} 题）
            </div>
            <p className="mt-0.5 text-[11.5px] text-stone-500">
              按 5 类业务场景与胜负状态筛选全部用例，点击任意题号查看 v1 / v2 / v3 原文输出、硬断言细节与单题重跑
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={(event) => openCases(event.currentTarget)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gov-sidebar px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-[#1F313A]"
        >
          打开评测集明细 ({filteredCases.length}) →
        </button>
      </div>

      {/* Dedicated Modal for Filterable 50-Case Inspection Table */}
      <Overlay presence={modalPresence} kind="modal" layer="cases" label="50 题标准评测集明细"
        covered={covered} onClose={closeCases} panelClassName="max-w-[1140px]" returnFocusRef={casesEntry}>
        <div className="gov-modal-depth flex min-h-0 flex-1 flex-col" data-depth={detailOpen} inert={covered}>
          {/* Modal Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#E7E5DF] bg-white px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF6F4] text-gov-brand">
                <ListChecks className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-[15px] font-semibold text-[#1C1917]">
                    标准评测集逐题明细
                  </h2>
                  <span className="rounded-md bg-[#F3F2EE] px-2 py-0.5 font-mono text-[11px] font-semibold text-stone-600 tabular-nums">
                    展示 {filteredCases.length} / {cases.length} 题
                  </span>
                </div>
                <p className="text-[11.5px] text-stone-500">
                  点击任意行可在右侧滑出该题的 v1 / v2 / v3 对比正文、引用锚点与硬断言检查
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeCases}
              data-overlay-close
              aria-label="关闭评测集弹窗"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Filter Toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E7E5DF] bg-[#FAF9F6] px-6 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="h-4 w-4 text-stone-400" />
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium transition ${
                    category === key
                      ? 'bg-gov-brand text-white'
                      : 'bg-white text-stone-600 ring-1 ring-inset ring-[#DFDDD6] hover:bg-[#FAF9F6]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                ref={filterRef}
                aria-label="按评测状态筛选"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'upgraded' | 'failed')}
                className="rounded-lg border border-[#D6D3CB] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-stone-700"
              >
                <option value="all">全部状态</option>
                <option value="upgraded">仅看 v1→v3 错→对修复题</option>
                <option value="failed">仅看 v2/v3 存在失败题</option>
              </select>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-stone-400" />
                <input
                  type="text"
                  aria-label="搜索评测题目"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索题号或关键词…"
                  className="w-full min-w-0 max-w-44 rounded-lg border border-[#D6D3CB] bg-white py-1.5 pl-8 pr-3 text-[12px] outline-none focus:border-gov-brand"
                />
              </div>
            </div>
          </div>

          {/* Scrollable Table */}
          <div className="min-h-0 flex-1 overflow-auto overscroll-contain">
            <table className="w-full text-left text-[12.5px]">
              <thead className="sticky top-0 z-10 border-b border-stone-200 bg-stone-50 text-[11px] font-semibold text-stone-500">
                <tr>
                  <th className="px-5 py-2.5">题号</th>
                  <th className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1">
                      切分
                      <InfoTooltip
                        title="数据集切分"
                        content="dev 为调优集（35 题），holdout 为冻结留出集（15 题），用于检验泛化能力。"
                      />
                    </span>
                  </th>
                  <th className="px-4 py-2.5">测试场景标题</th>
                  <th className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1">
                      预期动作
                      <InfoTooltip
                        title="系统预期处置动作"
                        maxWidth={300}
                        content={
                          <>
                            <p><strong>answer：</strong>直接作答并附锚点</p>
                            <p><strong>clarify_slots：</strong>缺少关键条件，追问补全</p>
                            <p><strong>partial_answer：</strong>市级可答、区级未公开则部分作答</p>
                            <p><strong>refuse：</strong>超纲或违规诱导，强制拒答</p>
                            <p><strong>review_pass / warning / reject / hitl_escalate：</strong>材料预审通过、预警、驳回或转人工复核</p>
                          </>
                        }
                      />
                    </span>
                  </th>
                  <th className="px-3 py-2.5 text-center">v1</th>
                  <th className="px-3 py-2.5 text-center">v2</th>
                  <th className="px-3 py-2.5 text-center">v3</th>
                  <th className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-1">
                      首因诊断（v1 基线）
                      <InfoTooltip
                        title="首因诊断（E1–E7）"
                        content="记录该题在 v1 基线版本中按流水线顺序最先出错的根因代码，用于对照 v2/v3 是否已修复。"
                      />
                    </span>
                  </th>
                  <th className="px-5 py-2.5 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredCases.map((c) => {
                  const st = rowMap[c.id];
                  const renderDot = (ok?: boolean) =>
                    ok === undefined ? (
                      <span className="text-stone-300">—</span>
                    ) : ok ? (
                      <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" />
                    ) : (
                      <XCircle className="mx-auto h-4 w-4 text-rose-500" />
                    );
                  return (
                    <tr
                      key={c.id}
                      data-selected={selectedRowId === c.id}
                      onClick={(event) => openDetail(c, event.currentTarget.querySelector("[data-case-detail]"))}
                      className={`gov-case-row transition-colors ${snapshot ? "cursor-pointer hover:bg-gov-brandSoft" : ""}`}
                    >
                      <td className="px-5 py-2.5 font-mono text-[12px] font-semibold text-stone-900">
                        {c.id}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            c.split === 'holdout'
                              ? 'bg-[#EEF6F4] text-gov-brand ring-1 ring-gov-brand/25'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {c.split}
                        </span>
                      </td>
                      <td className="max-w-[300px] truncate px-4 py-2.5 font-medium text-stone-800">
                        {c.title}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-stone-500">
                        {c.assertions.expected_action}
                      </td>
                      <td className="px-3 py-2.5">{renderDot(st?.v1)}</td>
                      <td className="px-3 py-2.5">{renderDot(st?.v2)}</td>
                      <td className="px-3 py-2.5">{renderDot(st?.v3)}</td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-stone-500">
                        {st?.cause ?? '—'}
                      </td>
                      <td className="px-5 py-2.5 text-right text-[11.5px] font-semibold text-gov-brand">
                        <button type="button" data-case-detail disabled={!snapshot}
                          aria-label={snapshot ? `查看详情 ${c.id}` : `${c.id} 等待评测快照`}
                          onClick={(event) => { event.stopPropagation(); openDetail(c, event.currentTarget); }}
                          className="whitespace-nowrap rounded px-1 focus-visible:outline-gov-brand disabled:text-stone-500">
                          {snapshot ? '查看详情 →' : '等待评测快照'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Modal Footer */}
          <div className="flex shrink-0 items-center justify-between border-t border-[#E7E5DF] bg-[#FAF9F6] px-6 py-3 text-[11.5px] text-stone-500">
            <span>提示：点击表格任意行可直接单题实时重跑或查阅硬断言通过细节</span>
            <button
              type="button"
              onClick={closeCases}
              className="rounded-lg bg-gov-sidebar px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1F313A]"
            >
              返回评测总览
            </button>
          </div>
        </div>
      </Overlay>

      {/* Slide-Over Detail Drawer */}
      <EvalDetailDrawer
        evalCase={selectedCase}
        snapshot={snapshot}
        presence={detailPresence}
        returnFocusRef={rowEntry}
        onBusyChange={onSingleBusyChange}
        onClose={() => setDetailOpen(false)}
        onRerunSingle={rerunSingleCase}
        hasLiveConfig={hasLiveConfig}
      />
    </div>
  );
}
