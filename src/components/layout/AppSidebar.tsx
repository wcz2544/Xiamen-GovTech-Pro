'use client';

import React from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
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
  settings: ClientModelSettings;
  connectionStatus: 'idle' | 'ok' | 'offline';
}

const NAV_ITEMS: {
  id: WorkspaceTab;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'policy',
    label: '政策智办与溯源',
    sublabel: '智能问答 · 红头原文定位',
    icon: Landmark,
  },
  {
    id: 'prereview',
    label: '材料多模态预审',
    sublabel: '财税统勾稽 · 合规复核',
    icon: FileCheck2,
  },
  {
    id: 'eval',
    label: '评测调优实验室',
    sublabel: '50 题基准集 · v1→v3',
    icon: BarChart3,
  },
];

export function AppSidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  settings,
  connectionStatus,
}: AppSidebarProps) {
  const gatewayText = extractGatewayHost(settings);

  return (
    <aside
      className={`relative flex shrink-0 flex-col border-r border-[#1F313A] bg-[#142127] text-stone-200 transition-all duration-200 ease-out ${
        collapsed ? 'w-[74px]' : 'w-[244px]'
      }`}
    >
      {/* Brand Masthead */}
      <div className="flex h-[58px] items-center justify-between border-b border-white/10 px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F5C55] to-[#115E59] text-[#CCFBF1] shadow-sm ring-1 ring-teal-300/25">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M12 2.75 4.75 6v5.25c0 4.6 3.05 8.8 7.25 10 4.2-1.2 7.25-5.4 7.25-10V6L12 2.75Z" />
              <path d="M8.75 11.75 11 14l4.5-4.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[15px] font-semibold tracking-tight text-white">
                  鹭政企智办
                </span>
                <span className="rounded bg-teal-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300 ring-1 ring-inset ring-teal-400/30">
                  PRO
                </span>
              </div>
              <p className="truncate text-[11px] font-medium text-slate-400">
                厦门 · 翔安惠企工作台
              </p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onToggleCollapse}
          title={collapsed ? '展开导航栏' : '收起导航栏'}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1.5 px-2.5 py-4">
        {!collapsed && (
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400/90">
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
                  ? 'bg-[#0F5C55]/95 text-white shadow-sm ring-1 ring-inset ring-teal-300/25'
                  : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              {active && (
                <span className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[#5EEAD4]" />
              )}
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${
                  active
                    ? 'bg-white/15 text-[#99F6E4]'
                    : 'bg-white/[0.06] text-slate-400 group-hover:bg-white/10 group-hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold">{item.label}</div>
                  <p
                    className={`mt-0.5 truncate text-[11px] ${
                      active ? 'text-teal-100/80' : 'text-slate-400'
                    }`}
                  >
                    {item.sublabel}
                  </p>
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Governance & Trust Card */}
      <div className="border-t border-white/10 p-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 py-1">
            <span
              title={gatewayText}
              className={`h-2.5 w-2.5 rounded-full ${
                connectionStatus === 'ok' ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
          </div>
        ) : (
          <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
                <span>政务可信底座</span>
              </div>
              <span className="rounded-full bg-teal-400/15 px-1.5 py-0.5 text-[10px] font-semibold text-teal-300 ring-1 ring-teal-400/30">
                2026.Q4
              </span>
            </div>
            <div className="border-t border-white/10 pt-2">
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                <Radio className="h-3 w-3 text-teal-400" />
                <span>模型连接状态</span>
              </div>
              <p className="mt-1 truncate font-mono text-[11px] font-medium text-slate-200" title={gatewayText}>
                {gatewayText}
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
