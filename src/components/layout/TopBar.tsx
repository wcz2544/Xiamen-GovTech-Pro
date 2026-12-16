'use client';

import React from 'react';
import { Building2, MapPin, Shield, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { Version } from '../../lib/types';
import type { UserRoleView, WorkspaceTab } from '../types';

interface TopBarProps {
  activeTab: WorkspaceTab;
  roleView: UserRoleView;
  onChangeRoleView: (role: UserRoleView) => void;
  version: Version;
  onChangeVersion: (v: Version) => void;
  connectionStatus: 'idle' | 'ok' | 'offline';
  activeModelLabel: string;
  onOpenSettings: () => void;
}

const TAB_META: Record<WorkspaceTab, { title: string; desc: string }> = {
  policy: {
    title: '政策智办与原文溯源',
    desc: '四维适用边界核验 · 确定性补贴测算 · 红头文件段落级定位',
  },
  prereview: {
    title: '申报材料多模态预审',
    desc: '要件齐备性 · 签章与 5·31 汇算时点 · 财税统三表交叉勾稽 HITL',
  },
  eval: {
    title: 'RAG / Agent 评测调优实验室',
    desc: '50 题黄金评测集（35 调优 / 15 冻结留出）· 硬断言门禁与盲评 Judge',
  },
};

const VERSIONS: { id: Version; label: string; hint: string }[] = [
  { id: 'v1', label: 'v1 基线', hint: '粗切片 + 简单关键词检索' },
  { id: 'v2', label: 'v2 混检', hint: '三层索引 + BM25/语义 RRF' },
  { id: 'v3', label: 'v3 Agentic', hint: '多跳 + 规则测算 + Critic 护栏' },
];

export function TopBar({
  activeTab,
  roleView,
  onChangeRoleView,
  version,
  onChangeVersion,
  connectionStatus,
  activeModelLabel,
  onOpenSettings,
}: TopBarProps) {
  const meta = TAB_META[activeTab];

  return (
    <header className="sticky top-0 z-20 flex h-[58px] shrink-0 items-center justify-between gap-4 border-b border-slate-200/85 bg-white/85 px-5 backdrop-blur-md">
      {/* Left: Title & Region */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-slate-900">
              {meta.title}
            </h1>
            <span className="hidden items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200/80 xl:inline-flex">
              <MapPin className="h-3 w-3 text-[#1D4ED8]" />
              厦门市 · 翔安区 / 同翔高新城
            </span>
          </div>
          <p className="hidden truncate text-[11px] text-slate-500 lg:block">{meta.desc}</p>
        </div>
      </div>

      {/* Right: Perspective Switch, Strategy Version Switch, Model Config */}
      <div className="flex shrink-0 items-center gap-2.5">
        {/* Dual Perspective Switcher */}
        <div className="hidden items-center rounded-lg bg-slate-100/90 p-0.5 ring-1 ring-inset ring-slate-200/80 md:flex">
          <button
            type="button"
            onClick={() => onChangeRoleView('enterprise')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
              roleView === 'enterprise'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Building2 className="h-3.5 w-3.5 text-[#1D4ED8]" />
            企业经办视角
          </button>
          <button
            type="button"
            onClick={() => onChangeRoleView('officer')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium transition ${
              roleView === 'officer'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Shield className="h-3.5 w-3.5 text-[#0F766E]" />
            政务预审视角
          </button>
        </div>

        {/* Live Strategy Switcher (visible prominently in policy tab) */}
        {activeTab === 'policy' && (
          <div
            className="flex items-center rounded-lg bg-slate-100/90 p-0.5 ring-1 ring-inset ring-slate-200/80"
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
                        ? 'bg-[#1D4ED8] text-white shadow-sm'
                        : item.id === 'v2'
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'bg-slate-700 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.id === 'v3' && <Sparkles className="h-3 w-3" />}
                  {item.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Model Config Button */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white px-3 py-1.5 text-[12px] font-medium text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-900"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connectionStatus === 'ok'
                ? 'bg-emerald-500 ring-4 ring-emerald-500/20'
                : 'bg-amber-500 ring-4 ring-amber-500/20'
            }`}
          />
          <span className="max-w-[128px] truncate font-mono text-[11px]">{activeModelLabel}</span>
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
        </button>
      </div>
    </header>
  );
}
