'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileUp,
  Image as ImageIcon,
  Loader2,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { analyzeSealImageInBrowser, type SealVisualAnalysis } from '../../lib/client/sealPreview';
import type { MaterialOverride } from '../../lib/types';
import type {
  ClientModelSettings,
  PrereviewApiResponse,
  PresetMaterialCase,
  UserRoleView,
} from '../types';
import { toModelConfig } from '../types';
import { HitlChecklistPanel } from './HitlChecklistPanel';
import { ReconciliationMatrix } from './ReconciliationMatrix';

interface PrereviewWorkspaceProps {
  settings: ClientModelSettings;
  roleView: UserRoleView;
}

const PRESET_BADGES: Record<string, { badge: string; cls: string; desc: string }> = {
  'case-pass': {
    badge: '正常合规标杆',
    cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    desc: '元/万元自动换算一致 · 5·18按期汇算 · 全套盖公章',
  },
  'case-stamp-late': {
    badge: '缺章 + 逾期 + 缺表',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200',
    desc: '漏盖公章/财务章误代 · 6·05逾期汇算 · 缺失107-2',
  },
  'case-3table-diff': {
    badge: '财税统差额 140 万',
    cls: 'bg-amber-50 text-amber-800 ring-amber-200',
    desc: '审计520万 / 税务520万 / 统计380万 · 演示 HITL 重算',
  },
};

export function PrereviewWorkspace({ settings, roleView }: PrereviewWorkspaceProps) {
  const [presets, setPresets] = useState<PresetMaterialCase[]>([]);
  const [activeCaseId, setActiveCaseId] = useState<string>('case-3table-diff');
  const [result, setResult] = useState<PrereviewApiResponse | null>(null);
  const [overrides, setOverrides] = useState<MaterialOverride[]>([]);
  const [auditLogs, setAuditLogs] = useState<{ at: string; summary: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [sealAnalysis, setSealAnalysis] = useState<SealVisualAnalysis | null>(null);
  const [customText, setCustomText] = useState('');
  const [sourceMode, setSourceMode] = useState<'preset' | 'file' | 'text'>('preset');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetch('/api/prereview')
      .then((r) => r.json())
      .then((data) => {
        setPresets(data.cases ?? []);
      })
      .catch(() => undefined);
    void runPreset('case-3table-diff', []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function runPreset(caseId: string, nextOverrides: MaterialOverride[]) {
    setBusy(true);
    setError(null);
    setSourceMode('preset');
    setActiveCaseId(caseId);
    try {
      const res = await fetch('/api/prereview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseId,
          overrides: nextOverrides,
          modelConfig: toModelConfig(settings),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '预审失败');
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '请求失败');
    } finally {
      setBusy(false);
    }
  }

  async function handleFileUpload(file: File) {
    setBusy(true);
    setError(null);
    setOverrides([]);
    setAuditLogs([]);
    setSourceMode('file');
    setActiveCaseId('');
    setUploadedFileName(file.name);
    setSealAnalysis(null);

    try {
      const isImage = file.type.startsWith('image/');
      let stampObservation: string | undefined;

      if (isImage) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('读取图片失败'));
          reader.readAsDataURL(file);
        });
        setUploadedPreviewUrl(dataUrl);
        const analysis = await analyzeSealImageInBrowser(dataUrl);
        setSealAnalysis(analysis);
        stampObservation = analysis.observationText;
      } else {
        setUploadedPreviewUrl(null);
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append(
        'options',
        JSON.stringify({
          stampObservation,
          useLiveModel: Boolean(settings.enabled && (settings.apiKey.trim() || settings.visionApiKey.trim())),
          modelConfig: toModelConfig(settings),
        }),
      );

      const res = await fetch('/api/prereview', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '文件解析失败');
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '上传预审失败');
    } finally {
      setBusy(false);
    }
  }

  async function runTextPrereview(nextOverrides: MaterialOverride[] = []) {
    if (!customText.trim()) return;
    setBusy(true);
    setError(null);
    setSourceMode('text');
    setActiveCaseId('');
    try {
      const res = await fetch('/api/prereview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: customText,
          overrides: nextOverrides,
          useLiveModel: Boolean(settings.enabled && settings.apiKey.trim()),
          modelConfig: toModelConfig(settings),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '文本解析失败');
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '解析失败');
    } finally {
      setBusy(false);
    }
  }

  async function applyHitlOverride(override: MaterialOverride, note: string) {
    const nextOverrides = [...overrides, override];
    const now = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setOverrides(nextOverrides);
    setAuditLogs((prev) => [{ at: now, summary: note }, ...prev]);

    if (sourceMode === 'preset' && activeCaseId) {
      await runPreset(activeCaseId, nextOverrides);
    } else if (result?.materials) {
      setBusy(true);
      try {
        const res = await fetch('/api/prereview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            materials: result.materials,
            overrides: nextOverrides,
          }),
        });
        const data = await res.json();
        if (res.ok) setResult(data);
      } finally {
        setBusy(false);
      }
    }
  }

  function clearUploadedSession() {
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
    setSealAnalysis(null);
    setCustomText('');
    setOverrides([]);
    setAuditLogs([]);
    void runPreset('case-pass', []);
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Top 3-Step Workflow Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-3 shadow-card">
        <div className="flex flex-wrap items-center gap-4 text-[12px]">
          {[
            { num: '01', label: '载入申报案件 / 上传材料', active: true },
            { num: '02', label: 'VLM 与规则引擎解析 · 财税统勾稽', active: Boolean(result) },
            { num: '03', label: '人工复核 HITL 覆写与报告导出', active: Boolean(result) },
          ].map((step, i) => (
            <div key={step.num} className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                  step.active ? 'bg-[#1D4ED8] text-white' : 'bg-slate-100 text-slate-400'
                }`}
              >
                {step.num}
              </span>
              <span className={step.active ? 'font-semibold text-slate-900' : 'text-slate-400'}>
                {step.label}
              </span>
              {i < 2 && <span className="hidden text-slate-300 sm:inline">→</span>}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
            {roleView === 'officer' ? '政务窗口预审模式' : '企业自查预检模式'}
          </span>
          {(uploadedFileName || customText) && (
            <button
              type="button"
              onClick={clearUploadedSession}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3 w-3" />
              一键清除本会话上传材料
            </button>
          )}
        </div>
      </div>

      {/* Case Presets + Multi-Modal Uploader Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: 3 Enterprise Preset Cases */}
        <div className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card xl:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-slate-900">
              一键载入厦门 / 翔安企业典型预审案件（3 套）
            </h3>
            <span className="text-[11px] text-slate-400">合成演示数据 · 免脱敏即可体验</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {presets.map((item) => {
              const meta = PRESET_BADGES[item.id] ?? {
                badge: item.label,
                cls: 'bg-slate-100 text-slate-700 ring-slate-200',
                desc: '',
              };
              const selected = sourceMode === 'preset' && activeCaseId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setOverrides([]);
                    setAuditLogs([]);
                    setUploadedPreviewUrl(null);
                    setUploadedFileName(null);
                    setSealAnalysis(null);
                    void runPreset(item.id, []);
                  }}
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                    selected
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 ring-2 ring-blue-600/15'
                      : 'border-slate-200/90 bg-[#FCFDFE] hover:border-blue-300 hover:bg-white'
                  }`}
                >
                  <div>
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${meta.cls}`}
                    >
                      {meta.badge}
                    </span>
                    <div className="mt-2 text-[12.5px] font-semibold text-slate-900">
                      {item.materials.entity_name}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{meta.desc}</p>
                  </div>
                  {selected && (
                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      当前已载入
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Multi-Modal File & Text Uploader */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-card xl:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-slate-900">
                上传真实 / 脱敏材料（PDF · 图片 · JSON · 文本）
              </h3>
              <span className="inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
                <Sparkles className="h-3 w-3" />
                支持红章 Canvas 预检
              </span>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="mt-2.5 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 transition hover:border-blue-400 hover:bg-blue-50/30"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#1D4ED8] shadow-sm ring-1 ring-slate-200">
                  <UploadCloud className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="text-[12.5px] font-semibold text-slate-800">
                    {uploadedFileName ? `已上传：${uploadedFileName}` : '点击选择申报表 PDF、税表或印章图片'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    请先遮盖敏感税号与联系方式 · 最大 6MB
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                选择文件
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.json,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileUpload(file);
                  e.target.value = '';
                }}
              />
            </div>

            {/* Quick Paste Box (great for testing Prompt Injection live!) */}
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="或粘贴材料 OCR 文本（如：企业名、A107012金额、汇算日期、或注入测试语句）"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[12px] outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
              />
              <button
                type="button"
                disabled={busy || !customText.trim()}
                onClick={() => {
                  setOverrides([]);
                  setAuditLogs([]);
                  void runTextPrereview([]);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <FileUp className="h-3.5 w-3.5" />
                文本预审
              </button>
            </div>
          </div>

          {sealAnalysis && (
            <div className="mt-2.5 flex items-center gap-2.5 rounded-lg border border-blue-200/80 bg-blue-50/50 p-2 text-[11px] text-blue-950">
              {uploadedPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={uploadedPreviewUrl}
                  alt="上传材料预览"
                  className="h-10 w-10 rounded object-cover ring-1 ring-slate-200"
                />
              ) : (
                <ImageIcon className="h-5 w-5 text-blue-600" />
              )}
              <span className="leading-snug">{sealAnalysis.observationText}</span>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12.5px] text-rose-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {busy && !result && (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white py-16 text-[13px] text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#1D4ED8]" />
          正在执行材料解析与「财税统」交叉勾稽规则…
        </div>
      )}

      {/* Results: 3-Table Reconciliation + HITL Checklist */}
      {result && (
        <div className="space-y-4 animate-fade-up">
          <ReconciliationMatrix materials={result.materials} review={result.review} />
          <HitlChecklistPanel
            materials={result.materials}
            review={result.review}
            overrides={overrides}
            auditLogs={auditLogs}
            busy={busy}
            onApplyOverride={(ov, note) => void applyHitlOverride(ov, note)}
            onResetOverrides={() => {
              setOverrides([]);
              setAuditLogs([]);
              if (sourceMode === 'preset' && activeCaseId) void runPreset(activeCaseId, []);
            }}
          />
        </div>
      )}
    </div>
  );
}
