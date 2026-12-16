'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  PlugZap,
  RotateCcw,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { ClientModelSettings } from '../types';
import { DEFAULT_CLIENT_SETTINGS, toModelConfig } from '../types';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: ClientModelSettings;
  onChange: (next: ClientModelSettings) => void;
  onStatusChange: (status: 'idle' | 'ok' | 'offline') => void;
}

const PROVIDER_PRESETS = [
  {
    name: 'DeepSeek 官方（默认）',
    baseUrl: 'https://api.deepseek.com/v1',
    chatModel: 'deepseek-chat',
  },
  {
    name: 'DeepSeek Reasoner',
    baseUrl: 'https://api.deepseek.com/v1',
    chatModel: 'deepseek-reasoner',
  },
  {
    name: '通义千问 DashScope',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    chatModel: 'qwen-plus',
  },
  {
    name: '硅基流动 SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn/v1',
    chatModel: 'deepseek-ai/DeepSeek-V3',
  },
];

interface TestFeedback {
  loading: boolean;
  ok?: boolean;
  message?: string;
}

export function SettingsDrawer({
  open,
  onClose,
  settings,
  onChange,
  onStatusChange,
}: SettingsDrawerProps) {
  const [showKey, setShowKey] = useState(false);
  const [tests, setTests] = useState<Record<'chat' | 'judge' | 'vision' | 'embedding', TestFeedback>>({
    chat: { loading: false },
    judge: { loading: false },
    vision: { loading: false },
    embedding: { loading: false },
  });

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const update = (patch: Partial<ClientModelSettings>) => onChange({ ...settings, ...patch });

  async function runTest(role: 'chat' | 'judge' | 'vision' | 'embedding') {
    setTests((prev) => ({ ...prev, [role]: { loading: true } }));
    try {
      const modelConfig = toModelConfig(settings);
      const res = await fetch('/api/settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, modelConfig }),
      });
      const data = await res.json();
      if (data.ok) {
        if (role === 'chat') onStatusChange('ok');
        setTests((prev) => ({
          ...prev,
          [role]: {
            loading: false,
            ok: true,
            message: `连通成功 · ${data.model} · ${Math.round(data.latencyMs)} ms`,
          },
        }));
      } else {
        if (role === 'chat') onStatusChange('offline');
        setTests((prev) => ({
          ...prev,
          [role]: {
            loading: false,
            ok: false,
            message: data.error
              ? `连接失败（${data.error}）· 请检查 Key、模型名或网关白名单`
              : data.runtimeExplanation || '未检测到有效凭据，当前将使用本地确定性规则引擎运行',
          },
        }));
      }
    } catch {
      if (role === 'chat') onStatusChange('offline');
      setTests((prev) => ({
        ...prev,
        [role]: { loading: false, ok: false, message: '请求服务异常，请确认本地服务已启动' },
      }));
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex justify-end bg-slate-900/45"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex h-full w-full max-w-[496px] flex-col border-l border-slate-200 bg-white shadow-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="模型与安全网关配置"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-[16px] font-semibold text-slate-900">模型与安全网关配置</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">
              DeepSeek 优先 · 支持 OpenAI 兼容网关及独立盲评裁判 / 视觉模型
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭配置抽屉"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Security Banner */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3.5 text-[12px] leading-relaxed text-blue-950">
            <div className="flex items-center gap-1.5 font-semibold text-blue-900">
              <Lock className="h-3.5 w-3.5 text-blue-700" />
              <span>零泄漏安全边界说明</span>
            </div>
            <p className="mt-1 text-blue-800/90">
              服务端优先读取 <code className="rounded bg-white/80 px-1 py-0.5 font-mono text-[11px]">.env.local</code>；
              此处填入的 Key 仅驻留当前浏览器内存并通过请求头转发，不写入代码仓库或日志。白名单域名默认支持
              DeepSeek、通义千问、硅基流动、OpenAI、OpenRouter。
            </p>
          </div>

          {/* Master Switch */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div>
              <div className="text-[13px] font-semibold text-slate-900">启用实时大模型联调</div>
              <div className="text-[11px] text-slate-500">
                关闭后强制使用本地确定性规则与混合检索（零网络外发）
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const nextEnabled = !settings.enabled;
                update({ enabled: nextEnabled });
                if (!nextEnabled) onStatusChange('offline');
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
                settings.enabled ? 'bg-[#1D4ED8]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition mt-0.5 ${
                  settings.enabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Primary Chat Model (DeepSeek Default) */}
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-slate-900">1. 主对话与 Critic 模型</h3>
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                DeepSeek 优先
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PROVIDER_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    update({ baseUrl: preset.baseUrl, chatModel: preset.chatModel })
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  API Base URL
                </label>
                <input
                  type="text"
                  value={settings.baseUrl}
                  onChange={(e) => update({ baseUrl: e.target.value })}
                  placeholder="https://api.deepseek.com/v1"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[12px] text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  API Key（留空则自动回退读取服务端 .env.local）
                </label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={settings.apiKey}
                    onChange={(e) => update({ apiKey: e.target.value })}
                    placeholder="sk-..."
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-9 font-mono text-[12px] text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  对话模型名称
                </label>
                <input
                  type="text"
                  value={settings.chatModel}
                  onChange={(e) => update({ chatModel: e.target.value })}
                  placeholder="deepseek-chat"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[12px] text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => runTest('chat')}
                  disabled={tests.chat.loading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-medium text-white shadow-sm transition hover:bg-[#1E3A8A] disabled:opacity-60"
                >
                  {tests.chat.loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <PlugZap className="h-3.5 w-3.5" />
                  )}
                  测试主模型连通性
                </button>
                {tests.chat.message && (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                      tests.chat.ok ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {tests.chat.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="max-w-[230px] truncate" title={tests.chat.message}>
                      {tests.chat.message}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Optional Independent Judge Model */}
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[13px] font-semibold text-slate-900">
                  2. 独立盲评裁判模型（可选）
                </h3>
                <p className="text-[11px] text-slate-500">
                  跨模型家族盲评防自夸；关闭时默认复用主模型
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.judgeEnabled}
                onChange={(e) => update({ judgeEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </div>
            {settings.judgeEnabled && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <input
                  type="text"
                  value={settings.judgeBaseUrl}
                  onChange={(e) => update({ judgeBaseUrl: e.target.value })}
                  placeholder="Judge Base URL"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[12px]"
                />
                <input
                  type="password"
                  value={settings.judgeApiKey}
                  onChange={(e) => update({ judgeApiKey: e.target.value })}
                  placeholder="Judge API Key"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[12px]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings.judgeModel}
                    onChange={(e) => update({ judgeModel: e.target.value })}
                    placeholder="如 qwen-max / gpt-4o"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => runTest('judge')}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    测试
                  </button>
                </div>
                {tests.judge.message && (
                  <p className={`text-[11px] ${tests.judge.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {tests.judge.message}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Optional Vision Model */}
          <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[13px] font-semibold text-slate-900">
                  3. 多模态视觉模型 VLM（可选）
                </h3>
                <p className="text-[11px] text-slate-500">
                  未配置时：图片走浏览器 Canvas 红章预检 + DeepSeek 文本解析
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.visionEnabled}
                onChange={(e) => update({ visionEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </div>
            {settings.visionEnabled && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <input
                  type="text"
                  value={settings.visionBaseUrl}
                  onChange={(e) => update({ visionBaseUrl: e.target.value })}
                  placeholder="如 https://dashscope.aliyuncs.com/compatible-mode/v1"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[12px]"
                />
                <input
                  type="password"
                  value={settings.visionApiKey}
                  onChange={(e) => update({ visionApiKey: e.target.value })}
                  placeholder="Vision API Key"
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[12px]"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings.visionModel}
                    onChange={(e) => update({ visionModel: e.target.value })}
                    placeholder="如 qwen-vl-max / gpt-4o"
                    className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => runTest('vision')}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] font-medium text-slate-700 hover:bg-slate-50"
                  >
                    测试
                  </button>
                </div>
                {tests.vision.message && (
                  <p className={`text-[11px] ${tests.vision.ok ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {tests.vision.message}
                  </p>
                )}
              </div>
            )}
          </section>

          <div className="flex items-start gap-2 rounded-lg bg-amber-50/70 p-3 text-[11px] text-amber-900 ring-1 ring-amber-200/70">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>
              提示：由于 DeepSeek 官方接口为纯文本模型，内置混合检索默认采用纯 TS 语义向量 + BM25 RRF 融合，无需额外申请 Embedding Key 即可全功能运行。
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={() => {
              onChange(DEFAULT_CLIENT_SETTINGS);
              onStatusChange('idle');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-200/70"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            恢复默认
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-[12px] font-semibold text-white transition hover:bg-slate-800"
          >
            应用并返回工作台
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
