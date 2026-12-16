'use client';

import React from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Database,
  FileCheck2,
  Landmark,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import type { ClientModelSettings, WorkspaceTab } from '../types';
import { extractGatewayHost } from '../types';

interface AppSidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  policyCount: number;
  anchorCount: number;
  settings: ClientModelSettings;
  connectionStatus: 'idle' | 'ok' | 'offline';
}

const NAV_ITEMS: {
  id: WorkspaceTab;
  label: string;
  sublabel: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'policy',
    label: '政策智办与溯源',
    sublabel: 'Agentic RAG · 红头高亮',
    badge: '双栏',
    icon: Landmark,
  },
  {
    id: 'prereview',
    label: '材料多模态预审',
    sublabel: '财税统勾稽 · HITL 闭环',
    badge: '三表',
    icon: FileCheck2,
  },
  {
    id: 'eval',
    label: '评测调优实验室',
    sublabel: '50 题黄金集 · v1→v3',
    badge: 'Evals',
    icon: BarChart3,
  },
];

export function AppSidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  policyCount,
  anchorCount,
  settings,
  connectionStatus,
}: AppSidebarProps) {
  const gatewayText = extractGatewayHost(settings);

  return (
    <aside
      className={`relative flex flex-col border-r border-slate-200/90 bg-white transition-all duration-200 ease-out shrink-0 ${
        collapsed ? 'w-[74px]' : 'w-[244px]'
      }`}
    >
      {/* Brand Masthead */}
      <div className="flex h-[58px] items-center justify-between border-b border-slate-200/80 px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#1E3A8A] via-[#1D4ED8] to-[#0F766E] text-white shadow-sm ring-1 ring-blue-900/10">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M12 2.75 4.75 6v5.25c0 4.6 3.05 8.8 7.25 10 4.2-1.2 7.25-5.4 7.25-10V6L12 2.75Z" />
              <path d="M8.75 11.75 11 14l4.5-4.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[15px] font-semibold tracking-tight text-slate-900">
                  鹭政企智办
                </span>
                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200/80">
                  PRO
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-slate-500">
                厦门 · 翔安惠企引擎
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? '展开导航栏' : '收起导航栏'}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 px-2.5 py-4">
        {!collapsed && (
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            核心工作台
          </div>
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              title={collapsed ? `${item.label} · ${item.sublabel}` : undefined}
              className={`group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-all ${
                active
                  ? 'bg-[#EFF6FF] text-[#1E3A8A] shadow-[inset_0_0_0_1px_rgba(29,78,216,0.16)]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[#1D4ED8]" />
              )}
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-500 group-hover:bg-white group-hover:text-slate-800 group-hover:shadow-sm'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-[13px] font-semibold">{item.label}</span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                        active
                          ? 'bg-blue-100/90 text-blue-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.sublabel}</p>
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Governance & Trust Card */}
      <div className="border-t border-slate-200/80 p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 py-1">
            <span
              title={`政策快照：${policyCount}份政策 / ${anchorCount}锚点`}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-600 ring-1 ring-slate-200"
            >
              <Database className="h-4 w-4" />
            </span>
            <span
              title={gatewayText}
              className={`h-2.5 w-2.5 rounded-full ${
                connectionStatus === 'ok' ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
          </div>
        ) : (
          <div className="space-y-2.5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                <span>政务可信底座</span>
              </div>
              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                2026.Q4
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>已同步政策语料</span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {policyCount} 份 / {anchorCount} 锚点
              </span>
            </div>
            <div className="border-t border-slate-200/70 pt-2">
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                <Radio className="h-3 w-3 text-blue-600" />
                <span>数据外发透明目的地</span>
              </div>
              <p className="mt-1 truncate font-mono text-[11px] font-medium text-slate-700" title={gatewayText}>
                {gatewayText}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
