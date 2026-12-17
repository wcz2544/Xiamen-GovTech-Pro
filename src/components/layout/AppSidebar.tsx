'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight, FileCheck2, Landmark, ShieldCheck } from 'lucide-react';
import { extractGatewayHost, type ClientModelSettings, type WorkspaceTab } from '../types';
import { FloatingBubble } from '../ui/InfoTooltip';

interface AppSidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  settings: ClientModelSettings;
  connectionStatus: 'idle' | 'ok' | 'offline';
  isWorking: boolean;
}

const NAV_ITEMS = [
  { id: 'policy', label: '政策智办与溯源', sublabel: '智能问答 · 红头原文定位', icon: Landmark },
  { id: 'prereview', label: '材料多模态预审', sublabel: '财税统勾稽 · 合规复核', icon: FileCheck2 },
  { id: 'eval', label: '评测调优实验室', sublabel: '50 题基准集 · v1→v3', icon: BarChart3 },
] as const;

export function AppSidebar({
  activeTab, onSelectTab, collapsed, onToggleCollapse, settings, connectionStatus, isWorking,
}: AppSidebarProps) {
  const gatewayText = extractGatewayHost(settings);
  const tipId = useId();
  const tipAnchor = useRef<HTMLElement | null>(null);
  const [tip, setTip] = useState<WorkspaceTab | null>(null);
  const clearTip = useCallback(() => setTip(null), []);
  useEffect(clearTip, [activeTab, collapsed, clearTip]);
  useEffect(() => {
    if (!tip || !collapsed) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) clearTip();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [tip, collapsed, clearTip]);

  const statusColor = connectionStatus === 'ok' ? 'bg-emerald-400'
    : connectionStatus === 'offline' ? 'bg-amber-400' : 'bg-stone-400';
  const statusLabel = connectionStatus === 'ok' ? '已连接'
    : connectionStatus === 'offline' ? '连接失败' : '未测试';
  const tipItem = NAV_ITEMS.find((item) => item.id === tip);

  return (
    <aside data-collapsed={collapsed} className="gov-rail gov-sidebar-surface relative flex shrink-0 flex-col border-r border-white/[0.08] text-stone-200 shadow-[4px_0_24px_rgba(12,21,26,0.14)]">
      <div className="flex h-[58px] items-center border-b border-white/[0.08] px-1.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gov-brand text-teal-100 ring-1 ring-inset ring-teal-200/25">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className={`gov-rail-label flex-1 ${collapsed ? '' : 'pl-2.5'}`} aria-hidden={collapsed}>
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[15px] font-semibold tracking-tight text-white">鹭政企智办</span>
            <span className="rounded bg-gov-bronze/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#E7C98A]">PRO</span>
          </div>
          <p className="truncate text-[11px] font-medium text-stone-400">厦门 · 翔安惠企工作台</p>
        </div>
        <button type="button" onClick={() => { clearTip(); onToggleCollapse(); }}
          aria-label={collapsed ? '展开导航栏' : '收起导航栏'} aria-expanded={!collapsed}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-white/10 hover:text-white">
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 px-2.5 py-4" aria-label="核心工作台">
        <div aria-hidden={collapsed} className="gov-rail-label px-2 pb-1 text-[11px] font-semibold tracking-wider text-stone-400">核心工作台</div>
        {NAV_ITEMS.map(({ id, label, sublabel, icon: Icon }) => {
          const active = activeTab === id;
          const showTip = (button: HTMLButtonElement) => {
            if (!collapsed) return;
            tipAnchor.current = button.querySelector<HTMLElement>('[data-nav-icon]') ?? button;
            setTip(id);
          };
          return (
            <button key={id} type="button" aria-label={label} aria-current={active ? 'page' : undefined}
              aria-describedby={collapsed && tip === id ? tipId : undefined}
              onClick={() => { clearTip(); onSelectTab(id); }}
              onPointerEnter={(event) => { if (event.pointerType !== 'touch') showTip(event.currentTarget); }}
              onPointerLeave={clearTip}
              onFocus={(event) => showTip(event.currentTarget)} onBlur={clearTip}
              className={`group relative flex w-full items-center rounded-xl px-2.5 py-2.5 text-left transition-colors ${active ? 'bg-gov-brand text-white ring-1 ring-inset ring-teal-200/25' : 'text-stone-300 hover:bg-white/[0.06] hover:text-white'}`}>
              {active && <span className="absolute bottom-2.5 left-0 top-2.5 w-[3px] rounded-r-full bg-teal-300" />}
              <span data-nav-icon className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${active ? 'bg-white/15 text-teal-200' : 'bg-white/[0.06] text-stone-400 group-hover:text-white'}`}>
                <Icon className="h-4 w-4" />
              </span>
              <span aria-hidden={collapsed} className="gov-rail-label ml-3 flex-1">
                <span className="block truncate text-[13px] font-semibold">{label}</span>
                <span className={`mt-0.5 block truncate text-[11px] ${active ? 'text-teal-100/80' : 'text-stone-400'}`}>{sublabel}</span>
              </span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="rounded-xl border border-white/[0.09] bg-white/[0.04] p-2">
          <div aria-hidden={collapsed} className="gov-rail-label flex items-center justify-between gap-1 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-teal-300" />政务可信底座</span>
            <span className="rounded-full bg-gov-bronze/20 px-1.5 py-0.5 text-[10px] text-[#E7C98A]">2026.Q4</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 border-t border-white/[0.08] pt-2 text-[10px] text-stone-400">
            <span role="img" aria-label={statusLabel} className={`relative h-2 w-2 shrink-0 rounded-full ${statusColor}`}>
              {isWorking && <span className={`gov-busy-ring absolute -inset-1 rounded-full ${statusColor}`} />}
            </span>
            <span aria-hidden={collapsed} className="gov-rail-label">模型连接状态</span>
          </div>
          <p aria-hidden={collapsed} title={collapsed ? undefined : gatewayText} className="gov-rail-label mt-1 truncate font-mono text-[11px]">{gatewayText}</p>
        </div>
      </div>

      {collapsed && tipItem && (
        <FloatingBubble id={tipId} triggerRef={tipAnchor} onClose={clearTip} placement="right" maxWidth={250}>
          {tipItem.label} · {tipItem.sublabel}
        </FloatingBubble>
      )}
    </aside>
  );
}
