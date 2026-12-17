'use client';

import React from 'react';
import { MapPin, SlidersHorizontal } from 'lucide-react';
import type { Version } from '../../lib/types';
import type { WorkspaceTab } from '../types';

interface TopBarProps {
  activeTab: WorkspaceTab;
  version: Version;
  onChangeVersion: (v: Version) => void;
  connectionStatus: 'idle' | 'ok' | 'offline';
  activeModelLabel: string;
  isWorking: boolean;
  onOpenSettings: () => void;
}

const TAB_TITLES = {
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
  activeTab, version, onChangeVersion, connectionStatus, activeModelLabel, isWorking, onOpenSettings,
}: TopBarProps) {
  const statusColor = connectionStatus === 'ok' ? 'bg-emerald-600'
    : connectionStatus === 'offline' ? 'bg-amber-700' : 'bg-stone-400';
  const statusLabel = connectionStatus === 'ok' ? '已连接'
    : connectionStatus === 'offline' ? '连接失败' : '未测试';

  return (
    <header className="sticky top-0 z-20 flex h-[58px] shrink-0 items-center justify-between gap-2 border-b border-gov-border bg-gov-paper/90 px-2 backdrop-blur-xl sm:gap-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <h1 className="gov-title-stack min-w-0 text-[15px] font-semibold tracking-tight text-gov-ink">
          {Object.entries(TAB_TITLES).map(([id, title]) => (
            <span key={id} aria-hidden={id !== activeTab} className="truncate">{title}</span>
          ))}
        </h1>
        <span className="hidden shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-stone-700 ring-1 ring-inset ring-gov-border xl:inline-flex">
          <MapPin className="h-3 w-3 text-gov-brand" />
          厦门市 · 翔安区 / 同翔高新城
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {activeTab === 'policy' && (
          <div role="group" aria-label="策略版本" className="gov-version-switch relative rounded-xl bg-stone-200/60 p-0.5 ring-1 ring-inset ring-gov-border">
            <span aria-hidden="true" className="gov-version-thumb absolute inset-y-0.5 left-0.5 rounded-lg bg-white shadow-sm"
              style={{ transform: `translateX(${VERSIONS.findIndex((item) => item.id === version) * 100}%)` }} />
            {VERSIONS.map((item) => (
              <button key={item.id} type="button" title={item.hint} aria-label={`${item.label}，${item.hint}`}
                aria-pressed={version === item.id} onClick={() => onChangeVersion(item.id)}
                className={`relative rounded-lg px-1.5 py-1 text-[12px] font-semibold transition-colors sm:px-2.5 ${version === item.id ? 'text-gov-brandDeep' : 'text-stone-600 hover:text-gov-brand'}`}>
                <span className="sm:hidden">{item.id}</span><span className="hidden sm:inline">{item.label}</span>
              </button>
            ))}
          </div>
        )}
        <button type="button" onClick={onOpenSettings} aria-label={`${activeModelLabel}，${statusLabel}`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gov-border bg-white px-2 py-1.5 text-gov-ink shadow-sm transition-colors hover:border-gov-brand/60 hover:bg-gov-brandSoft hover:text-gov-brandDeep sm:px-3">
          <span aria-hidden="true" className={`relative h-2 w-2 shrink-0 rounded-full ${statusColor}`}>
            {isWorking && <span className={`gov-busy-ring absolute -inset-1 rounded-full ${statusColor}`} />}
          </span>
          <span className="hidden max-w-[140px] truncate text-[12px] font-semibold md:inline">{activeModelLabel}</span>
          <SlidersHorizontal className="h-3.5 w-3.5 text-stone-500" />
        </button>
      </div>
    </header>
  );
}
