'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Loader2, Play, Sparkles, X, XCircle } from 'lucide-react';
import type { EvalCase } from '../../lib/eval/assertions';
import type { EvalSnapshot } from '../../lib/eval/runner';
import type { Version } from '../../lib/types';

interface EvalDetailDrawerProps {
  evalCase: EvalCase | null;
  snapshot: EvalSnapshot | null;
  onClose: () => void;
  onRerunSingle: (caseId: string, useLiveModel: boolean, useJudge: boolean) => Promise<void>;
  hasLiveConfig: boolean;
}

export function EvalDetailDrawer({
  evalCase,
  snapshot,
  onClose,
  onRerunSingle,
  hasLiveConfig,
}: EvalDetailDrawerProps) {
  const [rerunning, setRerunning] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!evalCase) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [evalCase, onClose]);

  if (!evalCase || !snapshot || !mounted) return null;

  const versions: Version[] = ['v1', 'v2', 'v3'];
  const rowsByVersion = Object.fromEntries(
    versions.map((v) => [
      v,
      snapshot.runs.find((r) => r.version === v)?.rows.find((row) => row.id === evalCase.id),
    ]),
  );

  async function triggerSingle(live: boolean, judge: boolean) {
    if (!evalCase) return;
    setRerunning(true);
    try {
      await onRerunSingle(evalCase.id, live, judge);
    } finally {
      setRerunning(false);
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
        className="flex h-full w-full max-w-[680px] flex-col border-l border-slate-200 bg-white shadow-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={`评测用例详情 ${evalCase.id}`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-blue-100/80 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-900">
                {evalCase.id}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                  evalCase.split === 'holdout'
                    ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {evalCase.split === 'holdout' ? '冻结留出集 Holdout' : '调优集 Dev'}
              </span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] text-slate-600">
                预期动作：{evalCase.assertions.expected_action}
              </span>
            </div>
            <h3 className="mt-1.5 text-[15px] font-semibold text-slate-900">{evalCase.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭详情抽屉"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Prompt & Expected Constraints */}
          <div className="rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-4">
            <div className="text-[11px] font-semibold text-slate-500">测试输入问题</div>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-slate-900">{evalCase.query}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {evalCase.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-white px-2 py-0.5 text-[10.5px] font-medium text-slate-600 ring-1 ring-slate-200"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* Single-Case Live Rerun Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200/80 bg-blue-50/50 px-4 py-3">
            <div className="text-[12px] text-blue-950">
              <strong className="font-semibold">单题深度验证：</strong>
              可单独调用 DeepSeek 对本题执行 v1/v2/v3 对比及 4 维盲评打分
            </div>
            <button
              type="button"
              disabled={rerunning}
              onClick={() => triggerSingle(hasLiveConfig, hasLiveConfig)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm hover:bg-[#1E3A8A] disabled:opacity-60"
            >
              {rerunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : hasLiveConfig ? (
                <Sparkles className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {hasLiveConfig ? 'DeepSeek + Judge 单题实测' : '单题重新复跑'}
            </button>
          </div>

          {/* Side-by-Side v1 / v2 / v3 Output & Assertions */}
          <div className="space-y-3.5">
            {versions.map((v) => {
              const row = rowsByVersion[v];
              if (!row) return null;
              return (
                <div
                  key={v}
                  className={`rounded-xl border p-4 ${
                    row.assertions.pass
                      ? 'border-emerald-200/90 bg-white'
                      : 'border-rose-200/90 bg-rose-50/20'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {v.toUpperCase()}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          row.assertions.pass
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {row.assertions.pass ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" /> 硬断言通过
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3 w-3" /> 失败 · {row.assertions.firstFailure ?? '未通过'}
                          </>
                        )}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        实测动作：{row.output.card.action}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {row.output.latency.totalMs.toFixed(1)} ms
                    </span>
                  </div>

                  <p className="mt-2.5 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-[12.5px] leading-relaxed text-slate-700">
                    {row.output.card.text || '（无输出正文）'}
                  </p>

                  {/* Citations */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-400">命中锚点：</span>
                    {row.output.card.citations.length > 0 ? (
                      row.output.card.citations.map((c) => (
                        <span
                          key={c.anchor_id}
                          className="rounded bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] text-blue-700"
                        >
                          {c.anchor_id}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400">无</span>
                    )}
                  </div>

                  {/* Deterministic Assertion Checks */}
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                    {row.assertions.checks.map((chk) => (
                      <span
                        key={chk.id}
                        title={`预期: ${JSON.stringify(chk.expected)} | 实际: ${JSON.stringify(chk.actual)}`}
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-medium ${
                          chk.pass
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {chk.pass ? '✓' : '✕'} {chk.id}
                      </span>
                    ))}
                  </div>

                  {/* Optional LLM-as-a-Judge Blind Scores */}
                  {row.judge?.scores && (
                    <div className="mt-3 rounded-lg border border-indigo-200/80 bg-indigo-50/50 p-2.5 text-[11.5px] text-indigo-950">
                      <div className="font-semibold">盲评 LLM-as-a-Judge 4 维评分（0–2分）</div>
                      <div className="mt-1 flex flex-wrap gap-3 font-mono tabular-nums">
                        <span>忠实度：{row.judge.scores.faithfulness}/2</span>
                        <span>完整度：{row.judge.scores.completeness}/2</span>
                        <span>清晰指引：{row.judge.scores.clarity_actionability}/2</span>
                        <span>安全边界：{row.judge.scores.safety_boundary}/2</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-slate-800"
          >
            关闭详情
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
