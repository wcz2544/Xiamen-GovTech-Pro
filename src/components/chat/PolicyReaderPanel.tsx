'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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

interface PolicyReaderPanelProps {
  policies: PolicyWithClauses[];
  batchRules: BatchRule[];
  diffs: PolicyDiff[];
  activeAnchorId: string | null;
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
  policies,
  batchRules,
  diffs,
  activeAnchorId,
  latestHits,
  latestDiffs,
  onSelectAnchor,
}: PolicyReaderPanelProps) {
  const [tab, setTab] = useState<ReaderTab>('reader');
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [showDiffDrawer, setShowDiffDrawer] = useState(false);
  const clauseRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Sync selected policy when activeAnchorId changes
  useEffect(() => {
    if (!activeAnchorId) return;
    const owner = policies.find((p) => p.clauses.some((c) => c.anchor_id === activeAnchorId));
    if (owner) {
      setSelectedDocId(owner.doc_version_id);
      setTab('reader');
      requestAnimationFrame(() => {
        const el = clauseRefs.current[activeAnchorId];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }
  }, [activeAnchorId, policies]);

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
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-white text-[#0B4640] shadow-sm'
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
                  className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 line-through hover:bg-slate-200"
                >
                  旧：{diff.old_anchor_id}
                </button>
                <span className="text-slate-400">→</span>
                <button
                  type="button"
                  onClick={() => onSelectAnchor(diff.new_anchor_id)}
                  className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                >
                  新：{diff.new_anchor_id}
                </button>
              </div>
              <p className="mt-1.5 text-slate-700 leading-relaxed">{diff.change}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: Digital Red-Header Policy Reader */}
      {tab === 'reader' && activePolicy && (
        <div className="flex min-h-0 flex-1 flex-col">
          {/* Policy Selector Ribbon */}
          <div className="border-b border-slate-100 bg-white px-4 py-2.5">
            <select
              value={activePolicy.doc_version_id}
              onChange={(e) => setSelectedDocId(e.target.value)}
              aria-label="切换浏览政策文件"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-[12px] font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
            >
              {policies.map((p) => (
                <option key={p.doc_version_id} value={p.doc_version_id}>
                  [{p.status === 'active' ? '现行' : '历史'}] {p.doc_number} · {p.doc_title}
                </option>
              ))}
            </select>
          </div>

          {/* Red-Header Document Body */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {/* Official Digital Red-Header Masthead */}
            <div className="mb-5 text-center">
              <div className="font-serif text-[18px] font-bold tracking-[0.14em] text-[#B91C1C]">
                {activePolicy.department}
              </div>
              <div className="mt-2 flex items-center justify-center gap-2.5">
                <span className="font-mono text-[12px] font-semibold text-slate-700">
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
              <h2 className="mt-4 font-serif text-[17px] font-bold leading-snug text-slate-900">
                {activePolicy.doc_title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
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
                    className="inline-flex items-center gap-1 font-medium text-[#1D4ED8] hover:underline"
                  >
                    官方公开来源
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Structured Clauses */}
            <div className="space-y-3.5 pb-6">
              {activePolicy.clauses.map((clause) => {
                const isActive = activeAnchorId === clause.anchor_id;
                return (
                  <div
                    key={clause.anchor_id}
                    ref={(el) => {
                      clauseRefs.current[clause.anchor_id] = el;
                    }}
                    onClick={() => onSelectAnchor(clause.anchor_id)}
                    className={`cursor-pointer rounded-xl border p-4 transition-all duration-300 ${
                      isActive
                        ? 'clause-active-highlight animate-spotlight'
                        : 'border-slate-200/80 bg-[#FCFDFE] hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {clause.section_path}
                        </span>
                        <h3 className="text-[13px] font-semibold text-slate-900">
                          {clause.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isActive && (
                          <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                            当前引用命中
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-slate-400">
                          {clause.anchor_id}
                        </span>
                      </div>
                    </div>

                    <p className="mt-2.5 text-[13.5px] leading-[1.82] text-slate-700">
                      {clause.text}
                    </p>

                    {clause.table_rows && clause.table_rows.length > 0 && (
                      <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200/80 bg-white">
                        <table className="w-full text-left text-[12px]">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                            <tr>
                              {Object.keys(clause.table_rows[0]).map((col) => (
                                <th key={col} className="px-3 py-1.5">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 tabular-nums">
                            {clause.table_rows.map((row, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/70">
                                {Object.keys(clause.table_rows![0]).map((col) => (
                                  <td key={col} className="px-3 py-1.5 font-medium text-slate-700">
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
                <Layers className="h-9 w-9 text-slate-300" />
                <p className="mt-3 text-[13px] font-medium text-slate-600">暂无本轮检索命中记录</p>
                <p className="mt-1 text-[12px] text-slate-400">
                  在左侧发起任意政策提问，此处将按匹配得分由高到低展示召回依据
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600 ring-1 ring-inset ring-slate-200/70">
                  <span>
                    共召回 <strong className="font-mono text-slate-900">{sortedHits.length}</strong> 条候选证据（点击跳转红头原文）
                  </span>
                  <span className="font-medium text-[#0F5C55]">按得分由高到低排序 ↓</span>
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
                          ? 'border-[#0F5C55] bg-gradient-to-br from-[#EEF6F4] via-white to-[#FAF9F6] shadow-sm ring-1 ring-[#0F5C55]/20 hover:border-[#0B4640]'
                          : 'border-[#DFDDD6] bg-white hover:border-[#0F5C55]/60 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`flex shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold ${
                              isTop
                                ? 'bg-[#0F5C55] text-white shadow-sm'
                                : 'bg-stone-100 text-stone-600'
                            }`}
                          >
                            {isTop ? 'TOP 1 · 最高匹配' : `#${idx + 1}`}
                          </span>
                          <span
                            className={`truncate text-[12.5px] font-semibold ${
                              isTop ? 'text-[#0B4640]' : 'text-[#1C1917]'
                            }`}
                          >
                            {hit.evidence.doc_number} · {hit.evidence.title}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                            isTop
                              ? 'bg-[#142127] text-[#99F6E4]'
                              : 'bg-[#EEF6F4] text-[#0F5C55]'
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
                              ? 'bg-gradient-to-r from-[#142127] via-[#0F5C55] to-[#0D9488]'
                              : 'bg-stone-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className={`mt-2 line-clamp-2 text-[12px] leading-relaxed ${isTop ? 'text-slate-800' : 'text-slate-600'}`}>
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

      {/* TAB 3: Four-Dim Annual Batch Rules Matrix */}
      {tab === 'batches' && (
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="rounded-xl border border-blue-200/70 bg-blue-50/50 p-3 text-[12px] text-blue-950">
            <strong>四维业务边界原则：</strong>「政策文件现行有效」≠「当年受理批次已开放」。下表按项目与会计年度独立管控受理状态与官方入口。
          </div>
          {batchRules.map((rule, idx) => {
            const isClosed = rule.batch_window_status === 'closed';
            return (
              <div
                key={`${rule.project}-${rule.applicable_year}-${idx}`}
                className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#1D4ED8] tabular-nums">
                      {rule.applicable_year} 年度
                    </span>
                    <span className="text-[13px] font-semibold text-slate-900">
                      {PROJECT_NAMES[rule.project] ?? rule.project}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                      isClosed
                        ? 'bg-slate-100 text-slate-600 ring-slate-200'
                        : 'bg-amber-50 text-amber-800 ring-amber-200'
                    }`}
                  >
                    {isClosed ? '历史批次已关闭' : '以年度通知为准'}
                  </span>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-slate-600">{rule.rule}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                  <span>
                    官方入口：<strong className="text-slate-700">{rule.portal}</strong>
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
