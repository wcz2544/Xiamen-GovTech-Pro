'use client';

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenText,
  CalendarDays,
  ExternalLink,
  GitCompareArrows,
  Layers,
  SearchCheck,
} from 'lucide-react';
import type { Hit, PolicyDiff } from '../../lib/types';
import type { BatchRule, PolicyWithClauses } from '../types';

import { useReducedMotion } from '../ui/useReducedMotion';

interface PolicyReaderPanelProps {
  active: boolean;
  policies: PolicyWithClauses[];
  batchRules: BatchRule[];
  diffs: PolicyDiff[];
  activeAnchorId: string | null;
  anchorPulseKey?: number;
  latestHits: Hit[];
  latestDiffs: PolicyDiff[];
  onSelectAnchor: (anchorId: string) => void;
}

type ReaderTab = 'reader' | 'hits' | 'batches';

const STATUS_BADGE = {
  active: { label: '现行有效', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  superseded: { label: '已修订 / 历史对照', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  expired: { label: '已废止', cls: 'bg-rose-50 text-rose-700 ring-rose-200' },
};

const PROJECT_NAMES: Record<string, string> = {
  hte_recognition: '国家级高新技术企业认定与孵化',
  sme_cultivation: '专精特新中小企业梯度培育',
  rd_subsidy: '厦门市企业研发费用补助',
  xiangan_match: '翔安区属地配套扶持',
};

export function PolicyReaderPanel({
  active,
  policies,
  batchRules,
  diffs,
  activeAnchorId,
  anchorPulseKey = 0,
  latestHits,
  latestDiffs,
  onSelectAnchor,
}: PolicyReaderPanelProps) {
  const [tab, setTab] = useState<ReaderTab>('reader');
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [showDiffDrawer, setShowDiffDrawer] = useState(false);
  const clauseRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const paperRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const requestSeq = useRef(0);
  const observed = useRef<{ id: string; pulse: number } | null>(null);
  const pending = useRef<{ id: string; docId: string; seq: number; instant: boolean } | null>(null);
  const cancelScroll = useRef<(() => void) | null>(null);
  const [request, setRequest] = useState(0);
  const [landedId, setLandedId] = useState<string | null>(null);
  const [pulseSeq, setPulseSeq] = useState<number | null>(null);

  function cancelPlacement() {
    pending.current = null;
    cancelScroll.current?.();
  }

  useLayoutEffect(() => {
    if (!activeAnchorId) {
      observed.current = null;
      pending.current = null;
      cancelScroll.current?.();
      setLandedId(null);
      return;
    }
    if (observed.current?.id === activeAnchorId && observed.current.pulse === anchorPulseKey) return;
    pending.current = null;
    cancelScroll.current?.();
    const owner = policies.find((policy) => policy.clauses.some((clause) => clause.anchor_id === activeAnchorId));
    if (!owner) return;
    observed.current = { id: activeAnchorId, pulse: anchorPulseKey };
    const seq = ++requestSeq.current;
    pending.current = { id: activeAnchorId, docId: owner.doc_version_id, seq, instant: !active };
    setSelectedDocId(owner.doc_version_id);
    setTab('reader');
    setRequest(seq);
  }, [activeAnchorId, anchorPulseKey, policies, active]);

  useLayoutEffect(() => {
    if (reduce || !active) setPulseSeq(null);
    if (!active && pending.current) pending.current.instant = true;
  }, [active, reduce]);

  useLayoutEffect(() => {
    const target = pending.current;
    const paper = paperRef.current;
    const clause = target ? clauseRefs.current[target.id] : null;
    if (!active || !target || target.seq !== request || tab !== 'reader' || selectedDocId !== target.docId
      || !paper || !clause || !paper.contains(clause) || !paper.clientHeight) return;

    let frame = 0;
    let top = 0;
    let previous = paper.scrollTop;
    let stableFrames = 0;
    let started = false;
    let finished = false;
    const startedAt = performance.now();
    const instant = reduce || target.instant;

    function stop() {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      paper!.removeEventListener('scrollend', settle);
      paper!.removeEventListener('wheel', interrupt);
      paper!.removeEventListener('touchmove', interrupt);
      if (cancelScroll.current === stop) cancelScroll.current = null;
      if (started && Math.abs(paper!.scrollTop - top) > 2) {
        paper!.scrollTo({ top: paper!.scrollTop, behavior: 'auto' });
      }
    }

    function interrupt() {
      if (pending.current === target) pending.current = null;
      stop();
    }

    function settle() {
      if (!started || finished || pending.current !== target || Math.abs(paper!.scrollTop - top) > 2) return;
      const rect = clause!.getBoundingClientRect();
      const boundary = paper!.getBoundingClientRect();
      if (rect.bottom <= boundary.top || rect.top >= boundary.bottom) return;
      pending.current = null;
      stop();
      setLandedId(target!.id);
      setPulseSeq(instant ? null : target!.seq);
    }

    function position() {
      if (pending.current !== target || finished) return;
      const boundary = paper!.getBoundingClientRect();
      const rect = clause!.getBoundingClientRect();
      const delta = rect.height > paper!.clientHeight
        ? (clause!.querySelector('h3')?.getBoundingClientRect().top ?? rect.top) - boundary.top - 16
        : rect.top - boundary.top - (paper!.clientHeight - rect.height) / 2;
      const next = Math.max(0, Math.min(paper!.scrollTop + delta, paper!.scrollHeight - paper!.clientHeight));
      if (started && Math.abs(next - top) < 1) return;
      top = next;
      started = true;
      stableFrames = 0;
      if (instant || Math.abs(paper!.scrollTop - top) <= 2) {
        paper!.scrollTo({ top, behavior: 'auto' });
        settle();
      } else {
        paper!.scrollTo({ top, behavior: 'smooth' });
      }
    }

    function check(now: number) {
      if (finished || pending.current !== target) return;
      if (!started) position();
      if (finished) return;
      const current = paper!.scrollTop;
      stableFrames = Math.abs(current - previous) < 1 ? stableFrames + 1 : 0;
      previous = current;
      if (stableFrames >= 2 || now - startedAt > 1800) settle();
      if (finished) return;
      if (now - startedAt > 1800) interrupt();
      else frame = requestAnimationFrame(check);
    }

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (started) position();
    });
    cancelScroll.current = stop;
    paper.addEventListener('scrollend', settle);
    paper.addEventListener('wheel', interrupt, { passive: true });
    paper.addEventListener('touchmove', interrupt, { passive: true });
    observer?.observe(paper);
    observer?.observe(clause);
    if (instant) position();
    if (!finished) frame = requestAnimationFrame(check);
    return stop;
  }, [active, reduce, request, selectedDocId, tab, policies]);

  const activePolicy = useMemo(() => {
    if (!policies.length) return null;
    return policies.find((p) => p.doc_version_id === selectedDocId) ?? policies[0];
  }, [policies, selectedDocId]);

  const relevantDiffs = useMemo(() => {
    const merged = [...latestDiffs, ...diffs];
    const unique = new Map(merged.map((d) => [`${d.old_anchor_id}->${d.new_anchor_id}`, d]));
    return [...unique.values()];
  }, [diffs, latestDiffs]);

  return (
    <section className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#DFDDD6] bg-white shadow-card">
      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-[#E7E5DF] bg-[#FAF9F6] px-2.5 py-2">
        <div className="flex min-w-0 items-center gap-0.5 rounded-lg bg-[#EFECE6] p-0.5 ring-1 ring-inset ring-[#DFDDD6]">
          {[
            { id: 'reader' as const, label: '红头原文', icon: BookOpenText },
            { id: 'hits' as const, label: `检索得分 (${latestHits.length})`, icon: SearchCheck },
            { id: 'batches' as const, label: '批次规则', icon: CalendarDays },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => { cancelPlacement(); setTab(item.id); }}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-white text-gov-brandDeep shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Icon className="h-3 w-3 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </div>

        {relevantDiffs.length > 0 && (
          <button
            type="button"
            onClick={() => setShowDiffDrawer((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
              showDiffDrawer
                ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 hover:bg-amber-100'
            }`}
          >
            <GitCompareArrows className="h-3 w-3 shrink-0" />
            Diff ({relevantDiffs.length})
          </button>
        )}
      </div>

      {/* Collapsible Diff Strip */}
      {showDiffDrawer && relevantDiffs.length > 0 && (
        <div className="border-b border-amber-200/80 bg-amber-50/60 px-4 py-3 space-y-2">
          <div className="text-[11px] font-semibold text-amber-950">新旧政策条款修订对照</div>
          {relevantDiffs.map((diff) => (
            <div
              key={`${diff.old_anchor_id}-${diff.new_anchor_id}`}
              className="rounded-lg border border-amber-200/80 bg-white/95 p-2.5 text-[11px]"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectAnchor(diff.old_anchor_id)}
                  className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-600 line-through hover:bg-stone-200"
                >
                  旧：{diff.old_anchor_id}
                </button>
                <span className="text-stone-400">→</span>
                <button
                  type="button"
                  onClick={() => onSelectAnchor(diff.new_anchor_id)}
                  className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                >
                  新：{diff.new_anchor_id}
                </button>
              </div>
              <p className="mt-1.5 text-stone-700 leading-relaxed">{diff.change}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: Digital Red-Header Policy Reader */}
      {tab === 'reader' && activePolicy && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Policy Selector Ribbon */}
          <div className="border-b border-[#ECEAE3] bg-white px-4 py-2.5">
            <select
              value={activePolicy.doc_version_id}
              onChange={(e) => { cancelPlacement(); setSelectedDocId(e.target.value); }}
              aria-label="切换浏览政策文件"
              className="w-full rounded-lg border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-medium text-stone-800 outline-none transition focus:border-gov-brand focus:bg-white focus:ring-2 focus:ring-gov-brand/15"
            >
              {policies.map((p) => (
                <option key={p.doc_version_id} value={p.doc_version_id}>
                  [{p.status === 'active' ? '现行' : '历史'}] {p.doc_number} · {p.doc_title}
                </option>
              ))}
            </select>
          </div>

          {/* Red-Header Document Body with Archival Paper Surface */}
          <div ref={paperRef} className="gov-paper-surface min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6">
            {/* Official Digital Red-Header Masthead */}
            <div className="mb-5 text-center">
              <div className="font-serif text-[18px] font-bold tracking-[0.16em] text-[#A82424]">
                {activePolicy.department}
              </div>
              <div className="mt-2 flex items-center justify-center gap-2.5">
                <span className="font-mono text-[12px] font-semibold text-stone-700">
                  {activePolicy.doc_number}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                    STATUS_BADGE[activePolicy.status].cls
                  }`}
                >
                  {STATUS_BADGE[activePolicy.status].label}
                </span>
              </div>
              <div className="gov-red-header-rule mt-3" />
              <h2 className="mt-4 font-serif text-[17px] font-bold leading-snug text-[#1C1917]">
                {activePolicy.doc_title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-stone-500">
                <span>适用区域：{activePolicy.region_scope}</span>
                {activePolicy.effective_date && (
                  <span className="font-mono tabular-nums">
                    生效日：{activePolicy.effective_date}
                  </span>
                )}
                {activePolicy.expiry_date && (
                  <span className="font-mono tabular-nums">
                    有效期至：{activePolicy.expiry_date}
                  </span>
                )}
                {activePolicy.source_url && (
                  <a
                    href={activePolicy.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-gov-brand hover:underline"
                  >
                    官方公开来源
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Structured Clauses */}
            <div className="gov-clause-list divide-y divide-stone-200/70 pb-6">
              {activePolicy.clauses.map((clause) => {
                const isCurrent = landedId === clause.anchor_id;
                const pulsing = isCurrent && pulseSeq !== null && active && !reduce;
                return (
                  <div key={clause.anchor_id}
                    ref={(element) => { clauseRefs.current[clause.anchor_id] = element; }}
                    data-current={isCurrent} data-pulse={pulsing}
                    className="gov-clause relative py-5 pl-5 pr-2"
                    onClick={() => {
                      if (!window.getSelection()?.toString()) onSelectAnchor(clause.anchor_id);
                    }}
                  >
                    {isCurrent && (
                      <div key={pulseSeq ?? 'settled'} data-pulse={pulsing} aria-hidden="true"
                        className="gov-clause-decoration pointer-events-none absolute inset-0">
                        <span className="gov-clause-mark absolute bottom-3.5 left-1 top-3.5 w-[3px]" />
                      </div>
                    )}
                    <div className="relative">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-2">
                          <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                            {clause.section_path}
                          </span>
                          <h3 className="text-[13px] font-semibold text-gov-ink">
                            <button type="button" aria-current={isCurrent ? 'true' : undefined}
                              className="text-left hover:text-gov-brand focus-visible:outline-gov-brand"
                              onClick={(event) => { event.stopPropagation(); onSelectAnchor(clause.anchor_id); }}>
                              {clause.title}
                            </button>
                          </h3>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span aria-hidden={!isCurrent} className={`gov-clause-note w-[78px] whitespace-nowrap text-right text-[10px] font-semibold text-[#7A561B] ${isCurrent ? '' : 'invisible'}`}>
                            [当前引用命中]
                          </span>
                          <span className="font-mono text-[10px] text-stone-500">{clause.anchor_id}</span>
                        </div>
                      </div>
                    <p className="mt-2.5 text-[13.5px] leading-[1.82] text-stone-700">
                      {clause.text}
                    </p>

                    {clause.table_rows && clause.table_rows.length > 0 && (
                      <div className="mt-3 overflow-x-auto rounded-lg border border-stone-200/80 bg-white">
                        <table className="w-full text-left text-[12px]">
                          <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-semibold text-stone-600">
                            <tr>
                              {Object.keys(clause.table_rows[0]).map((col) => (
                                <th key={col} className="px-3 py-1.5">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100 tabular-nums">
                            {clause.table_rows.map((row, idx) => (
                              <tr key={idx} className="hover:bg-stone-50/70">
                                {Object.keys(clause.table_rows![0]).map((col) => (
                                  <td key={col} className="px-3 py-1.5 font-medium text-stone-700">
                                    {row[col] ?? '—'}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Transparent Retrieval Scoring Inspector (Sorted High -> Low) */}
      {tab === 'hits' && (() => {
        const sortedHits = [...latestHits].sort((a, b) => b.score - a.score);
        const maxScore = Math.max(...sortedHits.map((h) => h.score), 0.0001);
        return (
          <div className="flex-1 overflow-y-auto p-4">
            {sortedHits.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <Layers className="h-9 w-9 text-stone-300" />
                <p className="mt-3 text-[13px] font-medium text-stone-600">暂无本轮检索命中记录</p>
                <p className="mt-1 text-[12px] text-stone-400">
                  在左侧发起任意政策提问，此处将按匹配得分由高到低展示召回依据
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-[11px] text-stone-600 ring-1 ring-inset ring-stone-200/70">
                  <span>
                    共召回 <strong className="font-mono text-stone-900">{sortedHits.length}</strong> 条候选证据（点击跳转红头原文）
                  </span>
                  <span className="font-medium text-gov-brand">按得分由高到低排序 ↓</span>
                </div>
                {sortedHits.map((hit, idx) => {
                  const isTop = idx === 0;
                  const pct = Math.min(100, Math.max(10, Math.round((hit.score / maxScore) * 100)));
                  return (
                    <div
                      key={`${hit.chunk_id}-${idx}`}
                      onClick={() => onSelectAnchor(hit.evidence.anchor_id)}
                      className={`cursor-pointer rounded-xl border p-3.5 transition ${
                        isTop
                          ? 'border-gov-brand bg-gradient-to-br from-[#EEF6F4] via-white to-[#FAF9F6] shadow-sm ring-1 ring-gov-brand/20 hover:border-gov-brandDeep'
                          : 'border-[#DFDDD6] bg-white hover:border-gov-brand/60 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold ${
                              isTop
                                ? 'bg-gov-brand text-white shadow-sm'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {isTop ? 'TOP 1 · 最高匹配' : `#${idx + 1}`}
                          </span>
                          <span
                            className={`truncate text-[12.5px] font-semibold ${
                              isTop ? 'text-gov-brandDeep' : 'text-[#1C1917]'
                            }`}
                          >
                            {hit.evidence.doc_number} · {hit.evidence.title}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                            isTop
                              ? 'bg-gov-sidebar text-[#99F6E4]'
                              : 'bg-[#EEF6F4] text-gov-brand'
                          }`}
                        >
                          {hit.score.toFixed(4)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-stone-500 tabular-nums">
                        <div className="flex flex-wrap items-center gap-3">
                          {hit.bm25 !== undefined && <span>BM25: {hit.bm25.toFixed(2)}</span>}
                          {hit.semantic !== undefined && <span>语义: {hit.semantic.toFixed(3)}</span>}
                        </div>
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                          {hit.chunk_type}
                        </span>
                      </div>
                      <div className={`mt-2 w-full overflow-hidden rounded-full bg-stone-100 ${isTop ? 'h-2' : 'h-1.5'}`}>
                        <div
                          className={`h-full rounded-full ${
                            isTop
                              ? 'bg-gradient-to-r from-gov-sidebar via-gov-brand to-[#0D9488]'
                              : 'bg-stone-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className={`mt-2 line-clamp-2 text-[12px] leading-relaxed ${isTop ? 'text-stone-800' : 'text-stone-600'}`}>
                        {hit.excerpt}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 3: Annual Batch Rules Matrix */}
      {tab === 'batches' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="rounded-xl border border-gov-brand/20 bg-[#EEF6F4]/70 p-3 text-[12px] text-gov-brandDeep">
            「政策文件现行有效」≠「当年受理批次已开放」。下表按项目与会计年度独立管控受理状态与官方入口。
          </div>
          {batchRules.map((rule, idx) => {
            const isClosed = rule.batch_window_status === 'closed';
            return (
              <div
                key={`${rule.project}-${rule.applicable_year}-${idx}`}
                className="rounded-xl border border-stone-200/90 bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-gov-brand tabular-nums">
                      {rule.applicable_year} 年度
                    </span>
                    <span className="text-[13px] font-semibold text-stone-900">
                      {PROJECT_NAMES[rule.project] ?? rule.project}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                      isClosed
                        ? 'bg-stone-100 text-stone-600 ring-stone-200'
                        : 'bg-amber-50 text-amber-800 ring-amber-200'
                    }`}
                  >
                    {isClosed ? '历史批次已关闭' : '以年度通知为准'}
                  </span>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-stone-600">{rule.rule}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-2 text-[11px] text-stone-500">
                  <span>
                    官方入口：<strong className="text-stone-700">{rule.portal}</strong>
                  </span>
                  {rule.filing_cutoff && (
                    <span className="font-mono tabular-nums">税务截点：{rule.filing_cutoff}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
