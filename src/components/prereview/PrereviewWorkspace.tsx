'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileUp,
  Image as ImageIcon,
  Loader2,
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
  settings: ClientModelSettings;
}

const PRESET_BADGES: Record<string, { badge: string; cls: string; desc: string }> = {
  'case-pass': {
    badge: '正常合规标杆',
    cls: 'bg-[#EEF6F4] text-[#0F5C55] ring-[#0F5C55]/25',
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

export function PrereviewWorkspace({ settings }: PrereviewWorkspaceProps) {
  const [presets, setPresets] = useState<PresetMaterialCase[]>([]);
  const [activeCaseId, setActiveCaseId] = useState<string>('');
  const [result, setResult] = useState<PrereviewApiResponse | null>(null);
  const [overrides, setOverrides] = useState<MaterialOverride[]>([]);
  const [auditLogs, setAuditLogs] = useState<HitlAuditEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [sealAnalysis, setSealAnalysis] = useState<SealVisualAnalysis | null>(null);
  const [customText, setCustomText] = useState('');
  const [sourceMode, setSourceMode] = useState<'none' | 'preset' | 'file' | 'text'>('none');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);
    fetchPrereviewPresets()
      .then((cases) => setPresets(cases))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  async function runPreset(caseId: string, nextOverrides: MaterialOverride[]) {
    setBusy(true);
    setError(null);
    setSourceMode('preset');
    setActiveCaseId(caseId);
    try {
      const data = await runPrereviewApi({
        caseId,
        overrides: nextOverrides,
        modelConfig: toModelConfig(settings),
      });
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

      const data = await runPrereviewApi({
        file,
        stampObservation,
        useLiveModel: Boolean(settings.enabled && (settings.apiKey.trim() || settings.visionApiKey.trim())),
        modelConfig: toModelConfig(settings),
      });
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
      const data = await runPrereviewApi({
        text: customText,
        overrides: nextOverrides,
        useLiveModel: Boolean(settings.enabled && settings.apiKey.trim()),
        modelConfig: toModelConfig(settings),
      });
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : '解析失败');
    } finally {
      setBusy(false);
    }
  }

  async function applyHitlOverride(
    override: MaterialOverride,
    entry: Omit<HitlAuditEntry, 'at'>,
  ) {
    const nextOverrides = [...overrides, override];
    const now = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setOverrides(nextOverrides);
    setAuditLogs((prev) => [{ at: now, ...entry }, ...prev]);

    if (sourceMode === 'preset' && activeCaseId) {
      await runPreset(activeCaseId, nextOverrides);
    } else if (result?.materials) {
      setBusy(true);
      try {
        const data = await runPrereviewApi({
          materials: result.materials,
          overrides: nextOverrides,
        });
        setResult(data);
      } finally {
        setBusy(false);
      }
    }
  }

  function clearCurrentSession() {
    setResult(null);
    setSourceMode('none');
    setActiveCaseId('');
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
    setSealAnalysis(null);
    setCustomText('');
    setOverrides([]);
    setAuditLogs([]);
    setError(null);
  }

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
                  step.active ? 'bg-[#0F5C55] text-white' : 'bg-stone-100 text-stone-400'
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F5C55]/30 bg-[#EEF6F4] px-3 py-1.5 text-[12px] font-semibold text-[#0F5C55] transition hover:border-[#0F5C55] hover:bg-[#E1F1EC]"
          >
            <Compass className="h-3.5 w-3.5" />
            演示案件与教程
          </button>

          {result && (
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
          <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF6F4] px-2.5 py-1 text-[11px] font-semibold text-[#0F5C55] ring-1 ring-inset ring-[#0F5C55]/20">
            <Sparkles className="h-3 w-3" />
            支持红章 Canvas 预检
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          {/* File Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFileUpload(file);
            }}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-[#C7C4BA] bg-[#FAF9F6] px-4 py-3.5 transition hover:border-[#0F5C55] hover:bg-[#EEF6F4]/40 lg:col-span-7"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#0F5C55] shadow-sm ring-1 ring-[#DFDDD6]">
                <UploadCloud className="h-5 w-5" />
              </div>
              <div>
                <div className="text-[13px] font-semibold text-[#1C1917]">
                  {uploadedFileName
                    ? `已上传：${uploadedFileName}`
                    : '点击选择申报表 PDF、纳税申报表或盖章扫描图片'}
                </div>
                <div className="mt-0.5 text-[11.5px] text-stone-500">
                  请先遮盖敏感税号与联系方式 · 支持最大 6MB 文件
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-[#142127] px-3 py-1.5 text-[11.5px] font-semibold text-white transition hover:bg-[#1F313A]">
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

          {/* Quick Text / OCR Paste Input */}
          <div className="flex items-center gap-2 rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] px-3.5 py-2.5 lg:col-span-5">
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="或粘贴材料 OCR 文本（如企业名、A107012 金额、汇算日期）"
              className="min-w-0 flex-1 rounded-lg border border-[#D6D3CB] bg-white px-3 py-2 text-[12px] text-[#1C1917] outline-none focus:border-[#0F5C55] focus:ring-2 focus:ring-[#0F5C55]/15"
            />
            <button
              type="button"
              disabled={busy || !customText.trim()}
              onClick={() => {
                setOverrides([]);
                setAuditLogs([]);
                void runTextPrereview([]);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F5C55] px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-[#0B4640] disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              <FileUp className="h-3.5 w-3.5" />
              文本预审
            </button>
          </div>
        </div>

        {sealAnalysis && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#0F5C55]/25 bg-[#EEF6F4]/60 p-2.5 text-[11.5px] text-[#0B4640]">
            {uploadedPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={uploadedPreviewUrl}
                alt="上传材料预览"
                className="h-11 w-11 rounded-lg object-cover ring-1 ring-[#DFDDD6]"
              />
            ) : (
              <ImageIcon className="h-5 w-5 text-[#0F5C55]" />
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

      {busy && !result && (
        <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-[#DFDDD6] bg-white py-16 text-[13px] text-stone-500">
          <Loader2 className="h-5 w-5 animate-spin text-[#0F5C55]" />
          正在执行材料解析与「财税统」交叉勾稽规则…
        </div>
      )}

      {/* Pre-Flight Professional Reference View when no material uploaded yet */}
      {!result && !busy && (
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CB] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#0F5C55] transition hover:border-[#0F5C55] hover:bg-[#EEF6F4]"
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
                    <Icon className="h-3.5 w-3.5 shrink-0 text-[#0F5C55]/80" />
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
      {result && (
        <div className="space-y-4 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFDDD6] bg-[#FAF9F6] px-4 py-2.5 text-[12px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#1C1917]">当前核验主体：{result.materials.entity_name}</span>
              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600 ring-1 ring-[#DFDDD6]">
                {sourceMode === 'preset' ? '演示案件' : sourceMode === 'file' ? '上传材料解析' : '文本结构化解析'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="text-[11.5px] font-semibold text-[#0F5C55] hover:underline"
            >
              切换其他演示案件 →
            </button>
          </div>
          <ReconciliationMatrix materials={result.materials} review={result.review} />
          <HitlChecklistPanel
            materials={result.materials}
            review={result.review}
            overrides={overrides}
            auditLogs={auditLogs}
            busy={busy}
            onApplyOverride={(ov, entry) => void applyHitlOverride(ov, entry)}
            onResetOverrides={() => {
              setOverrides([]);
              setAuditLogs([]);
              if (sourceMode === 'preset' && activeCaseId) void runPreset(activeCaseId, []);
            }}
          />
        </div>
      )}

      {/* Dedicated Demo Cases & Tutorial Drawer (Portal, Opaque White) */}
      {guideOpen &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex justify-end bg-stone-900/45"
            onClick={(e) => {
              if (e.target === e.currentTarget) setGuideOpen(false);
            }}
          >
            <div
              className="flex h-full w-full max-w-[540px] flex-col border-l border-[#DFDDD6] bg-white shadow-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="演示案件与使用教程"
            >
              <div className="flex items-center justify-between border-b border-[#E7E5DF] px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF6F4] text-[#0F5C55]">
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
                  aria-label="关闭演示抽屉"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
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
                      const selected = sourceMode === 'preset' && activeCaseId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setGuideOpen(false);
                            setOverrides([]);
                            setAuditLogs([]);
                            setUploadedPreviewUrl(null);
                            setUploadedFileName(null);
                            setSealAnalysis(null);
                            void runPreset(item.id, []);
                          }}
                          className={`flex w-full flex-col justify-between rounded-xl border p-4 text-left transition ${
                            selected
                              ? 'border-[#0F5C55] bg-[#EEF6F4]/60 ring-2 ring-[#0F5C55]/15'
                              : 'border-[#DFDDD6] bg-white hover:border-[#0F5C55] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${meta.cls}`}
                            >
                              {meta.badge}
                            </span>
                            {selected ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F5C55]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                当前已载入
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-[#0F5C55]">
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

              <div className="flex items-center justify-end border-t border-[#E7E5DF] bg-[#FAF9F6] px-6 py-3">
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  className="rounded-lg bg-[#142127] px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1F313A]"
                >
                  返回预审工作台
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
