'use client';

import React, { useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  locale?: boolean;
  className?: string;
  animateOnMount?: boolean;
  active?: boolean;
  minDecimals?: number;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 520,
  prefix = '',
  suffix = '',
  locale = false,
  className,
  animateOnMount = false,
  active = true,
  minDecimals = decimals,
}: AnimatedNumberProps) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(() => animateOnMount && active && !reduce && durationMs > 0 ? 0 : value);
  const current = useRef(display);

  useLayoutEffect(() => {
    const from = current.current;
    const update = (next: number) => {
      current.current = next;
      setDisplay(next);
    };
    if (from === value || !active || reduce || durationMs <= 0) {
      update(value);
      return;
    }

    const startTime = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - startTime) / durationMs));
      update(progress === 1 ? value : from + (value - from) * (1 - (1 - progress) ** 4));
      if (progress < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, active, reduce, durationMs]);

  const format = (number: number) =>
    prefix + number.toLocaleString(locale ? 'zh-CN' : 'en-US', {
      useGrouping: locale,
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: decimals,
    }) + suffix;

  return (
    <span className={`tabular-nums ${className ?? ''}`}>
      <span aria-hidden="true" className="print:hidden">{format(!active || reduce ? value : display)}</span>
      <span className="sr-only print:not-sr-only">{format(value)}</span>
    </span>
  );
}
