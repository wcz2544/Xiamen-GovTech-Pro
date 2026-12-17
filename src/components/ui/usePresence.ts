'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

export type PresencePhase = 'closed' | 'entering' | 'open' | 'exiting';
export type Presence = { present: boolean; phase: PresencePhase };

export function usePresence(open: boolean, exitDurationMs = 170): Presence {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<PresencePhase>('closed');
  const current = useRef<PresencePhase>('closed');
  const generation = useRef(0);

  useLayoutEffect(() => {
    const sequence = ++generation.current;
    let first = 0;
    let second = 0;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const advance = (next: PresencePhase) => {
      if (generation.current !== sequence) return;
      current.current = next;
      setPhase(next);
    };

    if (reduce || exitDurationMs <= 0) {
      advance(open ? 'open' : 'closed');
    } else if (open) {
      if (current.current === 'closed' || current.current === 'entering') {
        advance('entering');
        first = requestAnimationFrame(() => {
          second = requestAnimationFrame(() => advance('open'));
        });
      } else {
        advance('open');
      }
    } else if (current.current !== 'closed') {
      advance('exiting');
      timeout = setTimeout(() => advance('closed'), exitDurationMs);
    }

    return () => {
      generation.current++;
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      clearTimeout(timeout);
    };
  }, [open, exitDurationMs, reduce]);

  return { present: phase !== 'closed', phase };
}
