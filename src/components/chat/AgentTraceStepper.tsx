'use client';

import React, { useId, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MinusCircle,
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
  const foldId = useId();
  const showSteps = expanded && (steps.length > 0 || !!streaming);

  return (
    <div className="mb-3 overflow-hidden rounded-xl border border-gov-border bg-gov-paper">
      <button
        type="button"
        aria-expanded={showSteps}
        aria-controls={foldId}
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left transition hover:bg-white/60"
      >
        <div className="flex flex-wrap items-center gap-2">
          <ChevronRight
            className={`h-3.5 w-3.5 text-stone-400 transition-transform duration-200 ${
              showSteps ? 'rotate-90 text-[#0E5A53]' : ''
            }`}
          />
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1C1917]">
            <Sparkles className="h-3 w-3 text-gov-brand" />
            Agent 执行轨迹
          </span>
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
              version === 'v3'
                ? 'bg-[#EEF6F4] text-gov-brand ring-1 ring-gov-brand/20'
                : version === 'v2'
                  ? 'bg-stone-100 text-stone-700'
                  : 'bg-stone-200 text-stone-700'
            }`}
          >
            {version.toUpperCase()}
          </span>
          {retrieval && (
            <span className="hidden items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-stone-600 ring-1 ring-inset ring-stone-200 sm:inline-flex">
              <Database className="h-2.5 w-2.5 text-stone-400" />
              {RETRIEVAL_LABELS[retrieval]}
            </span>
          )}
          {runtimeMode && (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium ${
                runtimeMode === 'live_llm'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200'
                  : 'bg-stone-100 text-stone-600 ring-1 ring-inset ring-stone-200'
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

        <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-stone-500 tabular-nums">
          <Timer className="h-3 w-3 text-stone-400" />
          {streaming ? (
            <span className="font-semibold text-[#0E5A53]">核验中…</span>
          ) : latency ? (
            <span>{latency.totalMs < 10 ? `${latency.totalMs.toFixed(1)}ms` : `${Math.round(latency.totalMs)}ms`}</span>
          ) : (
            <span>{steps.length} 步</span>
          )}
        </div>
      </button>

      <div id={foldId} data-expanded={showSteps} inert={!showSteps} aria-hidden={!showSteps} className="gov-accordion">
        <div>
          <div className="border-t border-gov-border bg-white px-3.5 py-2.5">
            <ol className="gov-trace">
              {steps.map((step, idx) => {
                const Icon = step.status === 'ok' ? CheckCircle2 : step.status === 'fallback' ? AlertTriangle : MinusCircle;
                const tone = step.status === 'ok' ? 'text-gov-brand' : step.status === 'fallback' ? 'text-amber-700' : 'text-stone-500';
                return (
                  <li key={`${step.id}-${idx}`} className="relative grid grid-cols-[16px_1fr_auto] items-start gap-2 pb-2 text-[11px] last:pb-0">
                    <Icon aria-hidden="true" className={`relative mt-px h-4 w-4 bg-white ${tone}`} />
                    <span className="text-stone-700">
                      {step.label}
                      {step.status !== 'ok' && <span className={`ml-2 text-[10px] ${tone}`}>{step.status === 'fallback' ? '降级兜底' : '跳过'}</span>}
                    </span>
                    <span className="font-mono text-[10px] text-stone-500 tabular-nums">
                      +{step.elapsedMs < 10 ? step.elapsedMs.toFixed(1) : Math.round(step.elapsedMs)}ms
                    </span>
                  </li>
                );
              })}
              {streaming && (
                <li className="relative grid grid-cols-[16px_1fr_auto] items-center gap-2 text-[11px] text-gov-brand">
                  <span className="relative mx-auto h-2 w-2 rounded-full bg-gov-brand">
                    <span className="gov-busy-ring absolute -inset-1 rounded-full bg-gov-brand" />
                  </span>
                  <span>核验中</span>
                </li>
              )}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
