'use client';

import React from 'react';
import { MapPin, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { Version } from '../../lib/types';
import type { WorkspaceTab } from '../types';

interface TopBarProps {
  activeTab: WorkspaceTab;
  version: Version;
  onChangeVersion: (v: Version) => void;
  connectionStatus: 'idle' | 'ok' | 'offline';
  activeModelLabel: string;
  onOpenSettings: () => void;
}

const TAB_TITLES: Record<WorkspaceTab, string> = {
  policy: '政策智办与原文溯源',
  prereview: '申报材料多模态预审',
  eval: 'RAG / Agent 评测调优实验室',
};

const VERSIONS: { id: Version; label: string; hint: string }[] = [
  { id: 'v1', label: 'v1 基线', hint: '粗切片 + 简单关键词检索' },
  { id: 'v2', label: 'v2 混检', hint: '三层索引 + BM25/语义 RRF' },
  { id: 'v3', label: 'v3 Agentic', hint: '多跳 + 规则测算 + Critic 护栏' },
];

export function TopBar({
  activeTab,
  version,
  onChangeVersion,
  connectionStatus,
  activeModelLabel,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-[58px] shrink-0 items-center justify-between gap-4 border-b border-[#DFDDD6] bg-white/95 px-5 backdrop-blur-md">
      {/* Left: Title & Region */}
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="truncate text-[15px] font-semibold tracking-tight text-[#1C1917]">
          {TAB_TITLES[activeTab]}
        </h1>
        <span className="hidden items-center gap-1 rounded-full bg-[#F3F2EE] px-2.5 py-0.5 text-[11px] font-medium text-stone-700 ring-1 ring-inset ring-[#DFDDD6] sm:inline-flex">
          <MapPin className="h-3 w-3 text-[#0F5C55]" />
          厦门市 · 翔安区 / 同翔高新城
        </span>
      </div>

      {/* Right: Strategy Version Switch & LLM Integration Button */}
      <div className="flex shrink-0 items-center gap-2.5">
        {activeTab === 'policy' && (
          <div
            className="flex items-center rounded-lg bg-[#F3F2EE] p-0.5 ring-1 ring-inset ring-[#DFDDD6]"
            title="实时切换策略版本，可在现场对比同一问题在 v1 / v2 / v3 下的输出差异"
          >
            {VERSIONS.map((item) => {
              const active = version === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.hint}
                  onClick={() => onChangeVersion(item.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[12px] font-semibold transition ${
                    active
                      ? item.id === 'v3'
                        ? 'bg-[#0F5C55] text-white shadow-sm'
                        : item.id === 'v2'
                          ? 'bg-[#1F4E5F] text-white shadow-sm'
                          : 'bg-[#44403C] text-white shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {item.id === 'v3' && <Sparkles className="h-3 w-3" />}
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-2 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#1C1917] shadow-sm transition hover:border-[#0F5C55] hover:bg-[#EEF6F4] hover:text-[#0B4640]"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connectionStatus === 'ok'
                ? 'bg-emerald-600 ring-4 ring-emerald-500/20'
                : 'bg-amber-600 ring-4 ring-amber-500/20'
            }`}
          />
          <span className="max-w-[140px] truncate text-[12px] font-semibold">
            {activeModelLabel}
          </span>
          <SlidersHorizontal className="h-3.5 w-3.5 text-stone-400" />
        </button>
      </div>
    </header>
  );
}
