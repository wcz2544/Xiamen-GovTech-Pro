'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  Database,
  ShieldAlert,
  Sparkles,
  Timer,
} from 'lucide-react';
import type { RuntimeMode, Step, Version } from '../../lib/types';

interface AgentTraceStepperProps {
  steps: Step[];
  version: Version;
  retrieval?: 'keyword' | 'local_hybrid' | 'external_hybrid';
  runtimeMode?: RuntimeMode;
  injectionDetected?: boolean;
  latency?: { traceMs: number; evidenceMs: number; totalMs: number };
  streaming?: boolean;
}

const RETRIEVAL_LABELS = {
  keyword: 'v1 关键词匹配',
  local_hybrid: 'BM25 + 语义 RRF 融合',
  external_hybrid: 'BM25 + 外置向量 RRF',
};

export function AgentTraceStepper({
  steps,
  version,
  retrieval,
  runtimeMode,
  injectionDetected,
  latency,
  streaming,
}: AgentTraceStepperProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="mb-3 rounded-xl border border-slate-200/85 bg-[#F8FAFC] transition">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left"
      >
        <div className="flex flex-wrap items-center gap-2">
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1C1917]">
            <Sparkles className="h-3 w-3 text-[#0F5C55]" />
            Agent 执行轨迹
          </span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
              version === 'v3'
                ? 'bg-[#EEF6F4] text-[#0F5C55] ring-1 ring-[#0F5C55]/20'
                : version === 'v2'
                  ? 'bg-[#EDF3F5] text-[#1F4E5F]'
                  : 'bg-stone-200 text-stone-700'
            }`}
          >
            {version.toUpperCase()}
          </span>
          {retrieval && (
            <span className="hidden items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200 sm:inline-flex">
              <Database className="h-2.5 w-2.5 text-slate-400" />
              {RETRIEVAL_LABELS[retrieval]}
            </span>
          )}
          {runtimeMode && (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium ${
                runtimeMode === 'live_llm'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                  : 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200'
              }`}
            >
              <Cpu className="h-2.5 w-2.5" />
              {runtimeMode === 'live_llm' ? 'LLM 实时联调' : '本地确定性引擎'}
            </span>
          )}
          {injectionDetected && (
            <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
              <ShieldAlert className="h-2.5 w-2.5" />
              已拦截诱导注入
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
          <Timer className="h-3 w-3 text-slate-400" />
          {streaming ? (
            <span className="text-blue-600">核验中…</span>
          ) : latency ? (
            <span>{latency.totalMs < 10 ? `${latency.totalMs.toFixed(1)}ms` : `${Math.round(latency.totalMs)}ms`}</span>
          ) : (
            <span>{steps.length} 步</span>
          )}
        </div>
      </button>

      {expanded && steps.length > 0 && (
        <div className="border-t border-slate-200/75 px-3.5 py-2.5">
          <ol className="space-y-1.5">
            {steps.map((step, idx) => (
              <li key={`${step.id}-${idx}`} className="flex items-center justify-between gap-3 text-[11px]">
                <div className="flex items-center gap-2 text-slate-700">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      step.status === 'ok'
                        ? 'text-emerald-600'
                        : step.status === 'fallback'
                          ? 'text-amber-600'
                          : 'text-slate-400'
                    }`}
                  />
                  <span>{step.label}</span>
                  {step.status !== 'ok' && (
                    <span className="rounded bg-slate-200/80 px-1.5 py-0.2 text-[10px] text-slate-600">
                      {step.status === 'fallback' ? '降级兜底' : '跳过'}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                  +{step.elapsedMs < 10 ? step.elapsedMs.toFixed(1) : Math.round(step.elapsedMs)}ms
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
