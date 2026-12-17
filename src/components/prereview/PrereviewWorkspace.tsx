'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Overlay } from '../ui/Overlay';
import { usePresence } from '../ui/usePresence';
import { useReducedMotion } from '../ui/useReducedMotion';
import {
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileUp,
  Image as ImageIcon,
  Scale,
  ShieldAlert,
  Sparkles,
  Stamp,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { fetchPrereviewPresets, runPrereviewApi } from '../../lib/client/backend';
import type { HitlAuditEntry } from '../../lib/client/exporters';
import { analyzeSealImageInBrowser, type SealVisualAnalysis } from '../../lib/client/sealPreview';
import type { MaterialOverride } from '../../lib/types';
import type {
  ClientModelSettings,
  PrereviewApiResponse,
  PresetMaterialCase,
} from '../types';
import { toModelConfig } from '../types';
import { HitlChecklistPanel } from './HitlChecklistPanel';
import { ReconciliationMatrix } from './ReconciliationMatrix';

interface PrereviewWorkspaceProps {
  active: boolean;
  onBusyChange: (busy: boolean) => void;
  settings: ClientModelSettings;
}

const PRESET_BADGES: Record<string, { badge: string; cls: string; desc: string }> = {
  'case-pass': {
    badge: '正常合规标杆',
    cls: 'bg-[#EEF6F4] text-gov-brand ring-gov-brand/25',
    desc: '元/万元自动换算一致 · 5·18 按期汇算 · 全套盖公章',
  },
  'case-stamp-late': {
    badge: '缺章 + 逾期 + 缺表',
    cls: 'bg-rose-50 text-rose-700 ring-rose-200',
    desc: '漏盖公章/财务章误代 · 6·05 逾期汇算 · 缺失 107-2',
  },
  'case-3table-diff': {
    badge: '财税统差额 140 万',
    cls: 'bg-amber-50 text-amber-900 ring-amber-300',
    desc: '审计 520 万 / 税务 520 万 / 统计 380 万 · 口径差异预警',
  },
};

const PREFLIGHT_DOCS = [
  { name: '企业研发费用补助申报表', seal: '须加盖企业公章', note: '系统填报导出扫描件，确保公章名称与企业全称一致' },
  { name: '申报真实性承诺书', seal: '须加盖企业公章', note: '不可使用财务专用章或合同章替代' },
  { name: '企业所得税年度纳税申报表（含 A107012）', seal: '电子税局导出 PDF', note: '须于 5 月 31 日前完成汇算清缴；更正申报须附前后版本及日期截图' },
  { name: '对应年度税务纳税证明', seal: '税务部门出具并盖章', note: '核验申报年度实际纳税与企业存续状态' },
  { name: '统计 101-1 基本情况表', seal: '须加盖企业公章', note: '统计一套表系统打印件，核验规上工业/规上软信身份' },
  { name: '统计 107-2 研发活动表', seal: '须加盖企业公章', note: '与税务 A107012 及审计报告执行三表交叉勾稽' },
  { name: '研发费用专项审计报告', seal: '事务所签章', note: '用于辅助核对三表口径差异与高企研发归集一致性' },
];

export function PrereviewWorkspace({ settings, active, onBusyChange }: PrereviewWorkspaceProps) {
  const [presets, setPresets] = useState<PresetMaterialCase[]>([]);
  const [activeCaseId, setActiveCaseId] = useState<string>('');
  const [result, setResult] = useState<PrereviewApiResponse | null>(null);
  const [overrides, setOverrides] = useState<MaterialOverride[]>([]);
  const [auditLogs, setAuditLogs] = useState<HitlAuditEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [sealAnalysis, setSealAnalysis] = useState<SealVisualAnalysis | null>(null);
  const [customText, setCustomText] = useState('');
  const [sourceMode, setSourceMode] = useState<'none' | 'preset' | 'file' | 'text'>('none');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [filePhase, setFilePhase] = useState<'idle' | 'read' | 'seal' | 'review' | 'done'>('idle');
  const [dragActive, setDragActive] = useState(false);
  const [operation, setOperation] = useState<'preset' | 'text' | 'override' | null>(null);
  const [previousResult, setPreviousResult] = useState(false);
  const [resultSource, setResultSource] = useState<'preset' | 'file' | 'text'>('preset');
  const [resultOpen, setResultOpen] = useState(false);
  const dragDepthRef = useRef(0);
  const request = useRef(0);
  const busyRef = useRef(false);
  const overrideList = useRef<MaterialOverride[]>([]);
  const guidePresence = usePresence(active && guideOpen);
  const reduce = useReducedMotion();
  const hasResult = result !== null;

  useEffect(() => {
    fetchPrereviewPresets().then(setPresets).catch(() => undefined);
  }, []);
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);
  useEffect(() => {
    const reset = () => { dragDepthRef.current = 0; setDragActive(false); };
    if (!active) {
      setGuideOpen(false);
      reset();
      return;
    }
    window.addEventListener('blur', reset);
    window.addEventListener('dragend', reset);
    return () => {
      window.removeEventListener('blur', reset);
      window.removeEventListener('dragend', reset);
    };
  }, [active]);

  useLayoutEffect(() => {
    if (!hasResult || !active || reduce) {
      setResultOpen(hasResult);
      return;
    }
    const frame = requestAnimationFrame(() => setResultOpen(true));
    return () => cancelAnimationFrame(frame);
  }, [hasResult, active, reduce]);

  function resetDrag() {
    dragDepthRef.current = 0;
    setDragActive(false);
  }

  function resetFile() {
    setFilePhase('idle');
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
    setSealAnalysis(null);
    resetDrag();
  }

  function beginOperation(kind: typeof operation, newSource: boolean) {
    const id = ++request.current;
    busyRef.current = true;
    setBusy(true);
    setOperation(kind);
    setError(null);
    if (newSource) {
      setPreviousResult(hasResult);
      overrideList.current = [];
      setOverrides([]);
      setAuditLogs([]);
      resetFile();
    }
    return id;
  }

  function finishOperation(id: number) {
    if (request.current !== id) return;
    busyRef.current = false;
    setBusy(false);
    setOperation(null);
  }

  function publishResult(id: number, data: PrereviewApiResponse, source: typeof resultSource) {
    if (request.current !== id) return false;
    setResult(data);
    setResultSource(source);
    setPreviousResult(false);
    return true;
  }

  async function runPreset(caseId: string, nextOverrides: MaterialOverride[], recalculation = false) {
    if (!recalculation && busyRef.current) return;
    const id = beginOperation(recalculation ? 'override' : 'preset', !recalculation);
    setSourceMode('preset');
    setActiveCaseId(caseId);
    try {
      const data = await runPrereviewApi({
        caseId,
        overrides: nextOverrides,
        modelConfig: toModelConfig(settings),
      });
      publishResult(id, data, 'preset');
    } catch (e) {
      if (request.current === id) setError(e instanceof Error ? e.message : '请求失败');
    } finally {
      finishOperation(id);
    }
  }

  async function handleFileUpload(file: File) {
    if (busyRef.current) return;
    const id = beginOperation(null, true);
    setSourceMode('file');
    setActiveCaseId('');
    setUploadedFileName(file.name);

    try {
      let stampObservation: string | undefined;
      if (file.type.startsWith('image/')) {
        setFilePhase('read');
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('读取图片失败'));
          reader.readAsDataURL(file);
        });
        if (request.current !== id) return;
        setUploadedPreviewUrl(dataUrl);
        setFilePhase('seal');
        const analysis = await analyzeSealImageInBrowser(dataUrl);
        if (request.current !== id) return;
        setSealAnalysis(analysis);
        stampObservation = analysis.observationText;
      }

      setFilePhase('review');
      const data = await runPrereviewApi({
        file,
        stampObservation,
        useLiveModel: Boolean(settings.enabled && (settings.apiKey.trim() || settings.visionApiKey.trim())),
        modelConfig: toModelConfig(settings),
      });
      if (publishResult(id, data, 'file')) setFilePhase('done');
    } catch (e) {
      if (request.current === id) {
        setFilePhase('idle');
        setError(e instanceof Error ? e.message : '上传预审失败');
      }
    } finally {
      finishOperation(id);
    }
  }

  async function runTextPrereview() {
    if (!customText.trim() || busyRef.current) return;
    const id = beginOperation('text', true);
    setSourceMode('text');
    setActiveCaseId('');
    try {
      const data = await runPrereviewApi({
        text: customText,
        overrides: [],
        useLiveModel: Boolean(settings.enabled && settings.apiKey.trim()),
        modelConfig: toModelConfig(settings),
      });
      publishResult(id, data, 'text');
    } catch (e) {
      if (request.current === id) setError(e instanceof Error ? e.message : '解析失败');
    } finally {
      finishOperation(id);
    }
  }

  async function applyHitlOverride(override: MaterialOverride, entry: Omit<HitlAuditEntry, 'at'>) {
    const nextOverrides = [...overrideList.current, override];
    overrideList.current = nextOverrides;
    const now = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setOverrides(nextOverrides);
    setAuditLogs((prev) => [{ at: now, ...entry }, ...prev]);

    if (sourceMode === 'preset' && activeCaseId) {
      await runPreset(activeCaseId, nextOverrides, true);
    } else if (result?.materials) {
      const id = beginOperation('override', false);
      try {
        const data = await runPrereviewApi({ materials: result.materials, overrides: nextOverrides });
        publishResult(id, data, resultSource);
      } catch (e) {
        if (request.current === id) setError(e instanceof Error ? e.message : '复核重算失败');
      } finally {
        finishOperation(id);
      }
    }
  }

  function clearCurrentSession() {
    finishOperation(request.current);
    request.current++;
    setResult(null);
    setPreviousResult(false);
    setResultOpen(false);
    setSourceMode('none');
    setActiveCaseId('');
    resetFile();
    setCustomText('');
    overrideList.current = [];
    setOverrides([]);
    setAuditLogs([]);
    setError(null);
  }

  const fileParsing = filePhase === 'read' || filePhase === 'seal' || filePhase === 'review';
  const dropState = fileParsing ? 'parsing' : dragActive ? 'drag' : filePhase === 'done' ? 'done' : 'idle';
  const fileStatus = {
    idle: '', read: '正在读取图片', seal: '正在预检印章', review: '正在解析材料并核验',
    done: result?.incomplete ? '核验完成 · 仍需补充' : '核验完成',
  }[filePhase];
  const otherStatus = operation === 'preset' ? '载入演示案件' : operation === 'text' ? '解析文本'
    : operation === 'override' ? '复核重算中' : '';

  return (
    <div className="space-y-4 pb-8">
      {/* Top 3-Step Workflow Bar + Dedicated Demo/Guide Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFDDD6] bg-white px-5 py-3 shadow-card">
        <div className="flex flex-wrap items-center gap-4 text-[12px]">
          {[
            { num: '01', label: '上传申报材料 / 粘贴解析文本', active: true },
            { num: '02', label: '智能抽取与财税统三表勾稽', active: Boolean(result) },
            { num: '03', label: '授权人工复核与档案包导出', active: Boolean(result) },
          ].map((step, i) => (
            <div key={step.num} className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                  step.active ? 'bg-gov-brand text-white' : 'bg-stone-100 text-stone-400'
                }`}
              >
                {step.num}
              </span>
              <span className={step.active ? 'font-semibold text-[#1C1917]' : 'text-stone-400'}>
                {step.label}
              </span>
              {i < 2 && <span className="hidden text-stone-300 sm:inline">→</span>}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gov-brand/30 bg-[#EEF6F4] px-3 py-1.5 text-[12px] font-semibold text-gov-brand transition hover:border-gov-brand hover:bg-[#E1F1EC]"
          >
            <Compass className="h-3.5 w-3.5" />
            演示案件与教程
          </button>

          {(result || busy) && (
            <button
              type="button"
              onClick={clearCurrentSession}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              清空当前案件
            </button>
          )}
        </div>
      </div>

      {/* Primary Top Module: Full-Width Material Upload & Parsing Workbench */}
      <div className="rounded-2xl border border-[#DFDDD6] bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-semibold text-[#1C1917]">
              上传真实 / 脱敏材料（PDF · 图片 · JSON · 文本）
            </h3>
            <p className="mt-0.5 text-[11.5px] text-stone-500">
              支持直接拖拽上传申报表、税表或印章图片，或粘贴 OCR 结构化文本快速发起三表交叉预审
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF6F4] px-2.5 py-1 text-[11px] font-semibold text-gov-brand ring-1 ring-inset ring-gov-brand/20">
            <Sparkles className="h-3 w-3" />
            支持红章 Canvas 预检
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          {/* File Dropzone */}
          <div
            data-state={dropState}
            aria-busy={fileParsing}
            onDragEnter={(event) => {
              if (!event.dataTransfer.types.includes('Files')) return;
              event.preventDefault();
              if (busyRef.current) return;
              dragDepthRef.current++;
              setDragActive(true);
            }}
            onDragLeave={(event) => {
              if (!event.dataTransfer.types.includes('Files')) return;
              dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
              if (!dragDepthRef.current) setDragActive(false);
            }}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes('Files')) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = busyRef.current ? 'none' : 'copy';
            }}
            onDrop={(event) => {
              event.preventDefault();
              resetDrag();
              const file = event.dataTransfer.files[0];
              if (file) void handleFileUpload(file);
            }}
            className={`gov-dropzone flex items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-3.5 transition-colors lg:col-span-7 ${dropState === 'drag' ? 'border-gov-brand bg-gov-brandSoft' : 'border-gov-border bg-gov-paper'}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className={`gov-upload-icon relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white text-gov-brand shadow-sm ring-1 ring-gov-border ${active && fileParsing ? 'gov-scan-frame' : ''}`}>
                {fileParsing && uploadedPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={uploadedPreviewUrl} alt="上传材料预览" className="h-full w-full object-cover" />
                ) : filePhase === 'done' ? <CheckCircle2 className="gov-mark-in h-5 w-5" />
                  : fileParsing ? <FileUp className="h-5 w-5" /> : <UploadCloud className="h-5 w-5" />}
              </div>
              <div className="min-w-0">
                <p className="break-all text-[13px] font-semibold text-gov-ink">
                  {uploadedFileName ?? '选择或拖入申报表 PDF、纳税申报表或盖章扫描图片'}
                </p>
                <p className="mt-0.5 text-[11.5px] text-stone-500">请先遮盖敏感税号与联系方式 · 支持最大 6MB 文件</p>
              </div>
            </div>
            <button type="button" disabled={busy} onClick={() => fileInputRef.current?.click()}
              className="shrink-0 rounded-lg bg-gov-sidebar px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-gov-brandDeep disabled:opacity-50">
              选择文件
            </button>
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

          {/* Quick Text / OCR Paste Input */}
          <div className="flex items-center gap-2 rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] px-3.5 py-2.5 lg:col-span-5">
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="或粘贴材料 OCR 文本（如企业名、A107012 金额、汇算日期）"
              className="min-w-0 flex-1 rounded-lg border border-[#D6D3CB] bg-white px-3 py-2 text-[12px] text-[#1C1917] outline-none focus:border-gov-brand focus:ring-2 focus:ring-gov-brand/15"
            />
            <button
              type="button"
              disabled={busy || !customText.trim()}
              onClick={() => void runTextPrereview()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gov-brand px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-gov-brandDeep disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              <FileUp className="h-3.5 w-3.5" />
              文本预审
            </button>
          </div>
        </div>

        <div role="status" className={fileStatus || otherStatus ? 'mt-2 text-[11.5px] font-medium text-gov-brandDeep' : 'sr-only'}>
          {otherStatus || fileStatus}
        </div>

        {sealAnalysis && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-gov-brand/25 bg-[#EEF6F4]/60 p-2.5 text-[11.5px] text-gov-brandDeep">
            {uploadedPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={uploadedPreviewUrl}
                alt="上传材料预览"
                className="h-11 w-11 rounded-lg object-cover ring-1 ring-[#DFDDD6]"
              />
            ) : (
              <ImageIcon className="h-5 w-5 text-gov-brand" />
            )}
            <span className="leading-snug">{sealAnalysis.observationText}</span>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12.5px] text-rose-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Pre-Flight Professional Reference View when no material uploaded yet */}
      {!result && (
        <div className="space-y-3.5">
          {/* Standard 7-Document Preparation Guide Table (Primary focus) */}
          <div className="overflow-hidden rounded-2xl border border-[#DFDDD6] bg-white shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5DF] bg-[#FAF9F6] px-5 py-3.5">
              <div>
                <h4 className="text-[13.5px] font-semibold text-[#1C1917]">
                  申报前备料自查速查表（厦门市企业研发费用补助标准 7 项要件）
                </h4>
                <p className="text-[11px] text-stone-500">
                  上传材料后此处将自动切换为完整的「财·税·统」勾稽矩阵与合规复核台
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-gov-brand transition hover:border-gov-brand hover:bg-[#EEF6F4]"
              >
                <Compass className="h-3.5 w-3.5" />
                暂未备齐材料？载入演示案件体验 →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-[#E7E5DF] bg-[#FAF9F6] text-[11px] font-semibold text-stone-500">
                  <tr>
                    <th className="px-5 py-2.5">序号</th>
                    <th className="px-4 py-2.5">申报要件名称</th>
                    <th className="px-4 py-2.5">签章 / 形式要求</th>
                    <th className="px-4 py-2.5">高频退件核查要点</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EEE8]">
                  {PREFLIGHT_DOCS.map((doc, idx) => (
                    <tr key={doc.name} className="hover:bg-[#FAF9F6]">
                      <td className="px-5 py-2.5 font-mono text-[11px] font-semibold text-stone-400">
                        0{idx + 1}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[#1C1917]">{doc.name}</td>
                      <td className="px-4 py-2.5">
                        <span className="rounded-md bg-[#F3F2EE] px-2 py-0.5 text-[11px] font-medium text-stone-700">
                          {doc.seal}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-stone-600">{doc.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Compact Low-Profile 4 Compliance Dimensions Strip (Below Table) */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                icon: ClipboardList,
                title: '7 项要件齐备核验',
                desc: '核查申报表、承诺书、A107012、纳税证明与统计表缺件。',
              },
              {
                icon: Stamp,
                title: '公章与章型识别',
                desc: '区分公章、财务章与漏章模糊；物理真伪由人工核定。',
              },
              {
                icon: CalendarCheck2,
                title: '5·31 汇算时点判定',
                desc: '区分正式申报日与打印导出日，避免打印日期误驳。',
              },
              {
                icon: Scale,
                title: '财税统三表交叉勾稽',
                desc: '元/万元自动归一化，差额提示合法调节项并支持 HITL。',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-xl border border-[#E7E5DF] bg-[#FAF9F6]/85 px-3 py-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-gov-brand/80" />
                    <h4 className="text-[11.5px] font-semibold text-stone-700">{card.title}</h4>
                  </div>
                  <p className="mt-1 text-[10.5px] leading-snug text-stone-500">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Populated Results: 3-Table Reconciliation + Governance-Gated HITL Panel */}
      <div data-expanded={resultOpen} className={`gov-accordion gov-result-fold ${result ? "" : "!mt-0"}`}>
        <div>
      {result && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] px-4 py-2.5 text-[12px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#1C1917]">{previousResult ? '上一份结果' : '当前核验主体'}：{result.materials.entity_name}</span>
              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600 ring-1 ring-[#DFDDD6]">
                {resultSource === 'preset' ? '演示案件' : resultSource === 'file' ? '上传材料解析' : '文本结构化解析'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="text-[11.5px] font-semibold text-gov-brand hover:underline"
            >
              切换其他演示案件 →
            </button>
          </div>
          <div className="space-y-4" inert={previousResult}>
          <ReconciliationMatrix active={active && !previousResult} materials={result.materials} review={result.review} />
          <HitlChecklistPanel
            materials={result.materials}
            review={result.review}
            overrides={overrides}
            auditLogs={auditLogs}
            busy={busy}
            onApplyOverride={(ov, entry) => void applyHitlOverride(ov, entry)}
            onResetOverrides={() => {
              overrideList.current = [];
              setOverrides([]);
              setAuditLogs([]);
              if (sourceMode === 'preset' && activeCaseId) void runPreset(activeCaseId, [], true);
            }}
          />
          </div>
        </div>
      )}

        </div>
      </div>

      {/* Dedicated Demo Cases & Tutorial Drawer (Portal, Opaque White) */}
      <Overlay presence={guidePresence} kind="drawer" layer="utility" label="演示案件与使用教程"
        onClose={() => setGuideOpen(false)} panelClassName="max-w-[540px]">
        <div className="flex shrink-0 items-center justify-between border-b border-[#E7E5DF] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF6F4] text-gov-brand">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-[#1C1917]">演示案件与预审教程</h2>
              <p className="text-[11.5px] text-stone-500">
                选择典型厦门 / 翔安企业案件包体验三表勾稽与授权 HITL 复核
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            data-overlay-close
            aria-label="关闭演示抽屉"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
          <section className="space-y-2">
            <div className="text-[12px] font-semibold text-[#1C1917]">使用流程说明</div>
            <div className="rounded-xl border border-[#E7E5DF] bg-[#FAF9F6] p-3.5 text-[12px] leading-relaxed text-stone-600 space-y-1.5">
              <p><strong>1. 材料载入：</strong>真实业务请在主页面顶部上传脱敏文件或粘贴文本；体验测试可在下方任选 1 套企业案件。</p>
              <p><strong>2. 三表勾稽：</strong>系统自动完成元/万元换算、5·31 时点核对、公章观察及财税统差额计算。</p>
              <p><strong>3. 合规复核与归档：</strong>如需人工调整口径，须先登记复核人身份解锁、填写法定依据与核查说明后提交，随后可一键导出含 Word 意见书与 Excel 明细的 <code className="font-mono">.zip</code> 档案包。</p>
            </div>
          </section>

          <section className="space-y-2.5">
            <div className="text-[12px] font-semibold text-[#1C1917]">
              一键载入典型预审案件（3 套）
            </div>
            <div className="space-y-2.5">
              {presets.map((item) => {
                const meta = PRESET_BADGES[item.id] ?? {
                  badge: item.label,
                  cls: 'bg-stone-100 text-stone-700 ring-stone-200',
                  desc: '',
                };
                const selected = result && resultSource === 'preset' && !previousResult && activeCaseId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (busyRef.current) return;
                      setGuideOpen(false);
                      void runPreset(item.id, []);
                    }}
                    className={`flex w-full flex-col justify-between rounded-xl border p-4 text-left transition ${
                      selected
                        ? 'border-gov-brand bg-[#EEF6F4]/60 ring-2 ring-gov-brand/15'
                        : 'border-[#DFDDD6] bg-white hover:border-gov-brand hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${meta.cls}`}
                      >
                        {meta.badge}
                      </span>
                      {selected ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gov-brand">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          当前已载入
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-gov-brand">
                          点击载入 →
                        </span>
                      )}
                    </div>
                    <div className="mt-2 text-[13.5px] font-semibold text-[#1C1917]">
                      {item.materials.entity_name}
                    </div>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-stone-500">
                      {meta.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <div className="flex shrink-0 items-center justify-end border-t border-[#E7E5DF] bg-[#FAF9F6] px-6 py-3">
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="rounded-lg bg-gov-sidebar px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1F313A]"
          >
            返回预审工作台
          </button>
        </div>
      </Overlay>
    </div>
  );
}
