'use client';

import { useSyncExternalStore } from 'react';

let query: MediaQueryList | undefined;

function getQuery() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    query ??= window.matchMedia('(prefers-reduced-motion: reduce)');
  }
  return query;
}

function subscribe(notify: () => void) {
  const media = getQuery();
  if (!media) return () => {};
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
  }
  media.addListener?.(notify);
  return () => media.removeListener?.(notify);
}

const getSnapshot = () => getQuery()?.matches ?? false;
const getServerSnapshot = () => true;

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
