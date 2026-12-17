'use client';

import React, { useEffect, useState } from 'react';
import { Overlay } from '../ui/Overlay';
import type { Presence } from '../ui/usePresence';
import { CheckCircle2, Loader2, Play, Sparkles, X, XCircle } from 'lucide-react';
import type { EvalCase } from '../../lib/eval/assertions';
import type { EvalSnapshot } from '../../lib/eval/runner';
import type { Version } from '../../lib/types';

interface EvalDetailDrawerProps {
  presence: Presence;
  returnFocusRef: React.RefObject<HTMLElement | null>;
  onBusyChange: (busy: boolean) => void;
  evalCase: EvalCase | null;
  snapshot: EvalSnapshot | null;
  onClose: () => void;
  onRerunSingle: (caseId: string, useLiveModel: boolean, useJudge: boolean) => Promise<void>;
  hasLiveConfig: boolean;
}

export function EvalDetailDrawer({
  evalCase,
  presence, returnFocusRef, onBusyChange,
  snapshot,
  onClose,
  onRerunSingle,
  hasLiveConfig,
}: EvalDetailDrawerProps) {
  const [rerunning, setRerunning] = useState(false);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);
  useEffect(() => onBusyChange(rerunning), [rerunning, onBusyChange]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);
  useEffect(() => { if (!evalCase) setFailure(null); }, [evalCase]);

  if (!evalCase || !snapshot) return null;

  const versions: Version[] = ['v1', 'v2', 'v3'];
  const rowsByVersion = Object.fromEntries(
    versions.map((v) => [
      v,
      snapshot.runs.find((r) => r.version === v)?.rows.find((row) => row.id === evalCase.id),
    ]),
  );

  async function triggerSingle(live: boolean, judge: boolean) {
    if (!evalCase || rerunning || presence.phase === 'exiting') return;
    setFailure(null);
    setRerunning(true);
    try {
      await onRerunSingle(evalCase.id, live, judge);
    } catch (error) {
      setFailure({ id: evalCase.id, message: error instanceof Error ? error.message : '单题复跑失败' });
    } finally {
      setRerunning(false);
    }
  }

  return (
    <Overlay presence={presence} kind="drawer" layer="detail" label={`评测用例详情 ${evalCase.id}`}
      onClose={onClose} panelClassName="max-w-[680px]" returnFocusRef={returnFocusRef}>
      {/* Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-stone-200 px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-gov-sidebar px-2 py-0.5 font-mono text-[11px] font-bold text-white">
              {evalCase.id}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                evalCase.split === 'holdout'
                  ? 'bg-[#EEF6F4] text-gov-brand ring-1 ring-gov-brand/25'
                  : 'bg-stone-100 text-stone-600'
              }`}
            >
              {evalCase.split === 'holdout' ? '冻结留出集 Holdout' : '调优集 Dev'}
            </span>
            <span className="rounded bg-stone-100 px-2 py-0.5 font-mono text-[10.5px] text-stone-600">
              预期动作：{evalCase.assertions.expected_action}
            </span>
          </div>
          <h3 className="mt-1.5 text-[15px] font-semibold text-stone-900">{evalCase.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          data-overlay-close
          aria-label="关闭详情抽屉"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-900"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
        {/* Prompt & Expected Constraints */}
        <div className="rounded-xl border border-stone-200/90 bg-gov-paper p-4">
          <div className="text-[11px] font-semibold text-stone-500">测试输入问题</div>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-stone-900">{evalCase.query}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {evalCase.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-white px-2 py-0.5 text-[10.5px] font-medium text-stone-600 ring-1 ring-stone-200"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Single-Case Live Rerun Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gov-brand/25 bg-[#EEF6F4]/60 px-4 py-3">
          <div className="text-[12px] text-gov-brandDeep">
            <strong className="font-semibold">单题深度验证：</strong>
            可单独调用已接入的 LLM 对本题执行 v1/v2/v3 对比及 4 维盲评打分
          </div>
          <button
            type="button"
            disabled={rerunning}
            onClick={() => triggerSingle(hasLiveConfig, hasLiveConfig)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gov-brand px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm hover:bg-gov-brandDeep disabled:opacity-60"
          >
            {rerunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasLiveConfig ? (
              <Sparkles className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {hasLiveConfig ? '实时 LLM + Judge 单题实测' : '单题重新复跑'}
          </button>
        </div>

        {failure && failure.id === evalCase.id && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">{failure.message}</p>}

        {/* Side-by-Side v1 / v2 / v3 Output & Assertions */}
        <div className="space-y-3.5">
          {versions.map((v) => {
            const row = rowsByVersion[v];
            if (!row) return (
              <div key={v} className="rounded-xl border border-gov-border bg-gov-paper p-4 text-[12px] text-stone-600">
                <strong className="mr-2 uppercase text-gov-sidebar">{v}</strong>本次快照无该题记录
              </div>
            );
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
                    <span className="rounded bg-gov-sidebar px-2 py-0.5 font-mono text-[11px] font-bold text-white">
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
                    <span className="font-mono text-[11px] text-stone-500">
                      实测动作：{row.output.card.action}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-stone-400 tabular-nums">
                    {row.output.latency.totalMs.toFixed(1)} ms
                  </span>
                </div>

                <p className="mt-2.5 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-[12.5px] leading-relaxed text-stone-700">
                  {row.output.card.text || '（无输出正文）'}
                </p>

                {/* Citations */}
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-stone-400">命中锚点：</span>
                  {row.output.card.citations.length > 0 ? (
                    row.output.card.citations.map((c) => (
                      <span
                        key={c.anchor_id}
                        className="rounded bg-gov-brandSoft px-1.5 py-0.5 font-mono text-[10px] text-gov-brandDeep"
                      >
                        {c.anchor_id}
                      </span>
                    ))
                  ) : (
                    <span className="text-stone-400">无</span>
                  )}
                </div>

                {/* Deterministic Assertion Checks */}
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-stone-100 pt-2.5">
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
                  <div className="mt-3 rounded-lg border border-gov-bronze/35 bg-gov-bronzeSoft p-2.5 text-[11.5px] text-gov-ink">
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
      <div className="flex shrink-0 items-center justify-end border-t border-stone-200 bg-stone-50 px-6 py-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-gov-sidebar px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-stone-800"
        >
          关闭详情
        </button>
      </div>
    </Overlay>
  );
}
