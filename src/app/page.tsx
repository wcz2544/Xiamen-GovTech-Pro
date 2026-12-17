'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { Version } from '../lib/types';
import { PolicyWorkspace } from '../components/chat/PolicyWorkspace';
import { EvalWorkspace } from '../components/eval/EvalWorkspace';
import { AppSidebar } from '../components/layout/AppSidebar';
import { SettingsDrawer } from '../components/layout/SettingsDrawer';
import { TopBar } from '../components/layout/TopBar';
import { PrereviewWorkspace } from '../components/prereview/PrereviewWorkspace';
import { fetchPoliciesData } from '../lib/client/backend';
import {
  DEFAULT_CLIENT_SETTINGS,
  type ClientModelSettings,
  type PoliciesApiResponse,
  type WorkspaceTab,
} from '../components/types';

const TABS = ['policy', 'prereview', 'eval'] as const;
type ActivitySource = WorkspaceTab | 'single' | 'test';
const NO_POLICIES: PoliciesApiResponse['policies'] = [];
const NO_RULES: PoliciesApiResponse['batch_rules'] = [];
const NO_DIFFS: PoliciesApiResponse['diffs'] = [];

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('policy');
  const [visited, setVisited] = useState<Record<WorkspaceTab, boolean>>({ policy: true, prereview: false, eval: false });
  const [activity, setActivity] = useState<Record<ActivitySource, boolean>>({
    policy: false, prereview: false, eval: false, single: false, test: false,
  });
  const onActivityChange = useCallback((source: ActivitySource, busy: boolean) => {
    setActivity((previous) => previous[source] === busy ? previous : { ...previous, [source]: busy });
  }, []);
  const onPolicyBusy = useCallback((busy: boolean) => onActivityChange('policy', busy), [onActivityChange]);
  const onPrereviewBusy = useCallback((busy: boolean) => onActivityChange('prereview', busy), [onActivityChange]);
  const onEvalBusy = useCallback((busy: boolean) => onActivityChange('eval', busy), [onActivityChange]);
  const onSingleBusy = useCallback((busy: boolean) => onActivityChange('single', busy), [onActivityChange]);
  const onTestBusy = useCallback((busy: boolean) => onActivityChange('test', busy), [onActivityChange]);

  const [version, setVersion] = useState<Version>('v3');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<ClientModelSettings>(DEFAULT_CLIENT_SETTINGS);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'ok' | 'offline'>('idle');
  const [policyData, setPolicyData] = useState<PoliciesApiResponse | null>(null);

  useEffect(() => {
    fetchPoliciesData()
      .then((data: PoliciesApiResponse) => setPolicyData(data))
      .catch(() => undefined);
  }, []);

  const activeModelLabel =
    settings.enabled && settings.apiKey.trim() && settings.chatModel
      ? `LLM接入 · ${settings.chatModel}`
      : 'LLM接入';

  const isWorking = Object.values(activity).some(Boolean);

  function selectTab(tab: WorkspaceTab) {
    if (tab === activeTab) return;
    setVisited((previous) => previous[tab] ? previous : { ...previous, [tab]: true });
    setActiveTab(tab);
  }

  function renderWorkspace(tab: WorkspaceTab, active: boolean) {
    switch (tab) {
      case 'policy':
        return <PolicyWorkspace active={active} onBusyChange={onPolicyBusy}
          policies={policyData?.policies ?? NO_POLICIES} batchRules={policyData?.batch_rules ?? NO_RULES}
          diffs={policyData?.diffs ?? NO_DIFFS} version={version} settings={settings} />;
      case 'prereview':
        return <PrereviewWorkspace active={active} onBusyChange={onPrereviewBusy} settings={settings} />;
      case 'eval':
        return <EvalWorkspace active={active} onBusyChange={onEvalBusy}
          onSingleBusyChange={onSingleBusy} settings={settings} />;
    }
  }

  return (
    <div id="gov-shell" className="gov-atmosphere flex h-screen w-full overflow-hidden">
      {/* Left Enterprise Navigation Rail */}
      <AppSidebar
        activeTab={activeTab}
        onSelectTab={selectTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        settings={settings}
        connectionStatus={connectionStatus}
        isWorking={isWorking}
      />

      {/* Right Main Canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          activeTab={activeTab}
          version={version}
          onChangeVersion={setVersion}
          connectionStatus={connectionStatus}
          isWorking={isWorking}
          activeModelLabel={activeModelLabel}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
          {TABS.filter((tab) => visited[tab]).map((tab) => {
            const active = tab === activeTab;
            return (
              <section key={tab} data-active={active} aria-hidden={!active} inert={!active}
                className="gov-workspace-slot absolute inset-0 min-h-0 min-w-0 overflow-y-auto p-4 lg:p-5">
                {renderWorkspace(tab, active)}
              </section>
            );
          })}
        </main>
      </div>

      {/* LLM Integration & Security Gateway Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        onStatusChange={setConnectionStatus}
        onBusyChange={onTestBusy}
      />
    </div>
  );
}
