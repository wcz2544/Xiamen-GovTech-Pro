'use client';

import React, { useEffect, useMemo, useState } from 'react';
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
  type UserRoleView,
  type WorkspaceTab,
} from '../components/types';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('policy');
  const [roleView, setRoleView] = useState<UserRoleView>('enterprise');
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

  const anchorCount = useMemo(
    () => (policyData?.policies ?? []).reduce((sum, p) => sum + p.clauses.length, 0),
    [policyData],
  );

  const activeModelLabel = settings.enabled
    ? settings.apiKey.trim()
      ? settings.chatModel || 'deepseek-chat'
      : 'DeepSeek / 本地引擎'
    : '纯本地规则模式';

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F4F6FA]">
      {/* Left Enterprise Navigation Rail */}
      <AppSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        policyCount={policyData?.policies.length ?? 9}
        anchorCount={anchorCount || 30}
        settings={settings}
        connectionStatus={connectionStatus}
      />

      {/* Right Main Canvas */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar
          activeTab={activeTab}
          roleView={roleView}
          onChangeRoleView={setRoleView}
          version={version}
          onChangeVersion={setVersion}
          connectionStatus={connectionStatus}
          activeModelLabel={activeModelLabel}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        <main className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-5">
          {activeTab === 'policy' && (
            <PolicyWorkspace
              policies={policyData?.policies ?? []}
              batchRules={policyData?.batch_rules ?? []}
              diffs={policyData?.diffs ?? []}
              version={version}
              roleView={roleView}
              settings={settings}
            />
          )}

          {activeTab === 'prereview' && (
            <PrereviewWorkspace settings={settings} roleView={roleView} />
          )}

          {activeTab === 'eval' && <EvalWorkspace settings={settings} />}
        </main>
      </div>

      {/* DeepSeek & Multi-Model Security Settings Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={setSettings}
        onStatusChange={setConnectionStatus}
      />
    </div>
  );
}
