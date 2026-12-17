'use client';

import React, { useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Presence } from './usePresence';

type OverlayProps = {
  presence: Presence;
  kind: 'drawer' | 'modal';
  layer: 'utility' | 'cases' | 'detail';
  label: string;
  onClose: () => void;
  covered?: boolean;
  panelClassName: string;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
};

type Layer = OverlayProps['layer'];
type Entry = {
  id: string;
  layer: Layer;
  panel: HTMLElement;
  root: HTMLElement;
  trigger: HTMLElement | null;
  state: React.RefObject<OverlayProps>;
};

const priorities = { utility: 100, cases: 90, detail: 110 };
const layers = { utility: 'z-[100]', cases: 'z-[90]', detail: 'z-[110]' };
const entries = new Map<string, Entry>();
let unlockShell: (() => void) | undefined;

function topLayer() {
  return [...entries.values()].reduce<Entry | undefined>(
    (top, entry) => !top || priorities[entry.layer] >= priorities[top.layer] ? entry : top,
    undefined,
  );
}

function canFocus(element: HTMLElement | null | undefined): element is HTMLElement {
  return !!element?.isConnected && !element.closest('[inert], [aria-hidden="true"]')
    && !element.matches(':disabled') && element.getClientRects().length > 0
    && getComputedStyle(element).visibility === 'visible';
}

function focusInitial(entry: Entry) {
  const close = entry.panel.querySelector<HTMLElement>('[data-overlay-close]');
  (canFocus(close) ? close : entry.panel).focus({ preventScroll: true });
}

function syncLayers() {
  const top = topLayer();
  for (const entry of entries.values()) {
    const interactive = entry === top && !entry.state.current.covered;
    entry.root.inert = !interactive;
    if (interactive) entry.panel.setAttribute('aria-modal', 'true');
    else entry.panel.removeAttribute('aria-modal');
  }
}

function keydown(event: KeyboardEvent) {
  const entry = topLayer();
  if (!entry || event.defaultPrevented || event.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat && !entry.state.current.covered && entry.state.current.presence.phase !== 'exiting') {
      entry.state.current.onClose();
    }
    return;
  }
  if (event.key !== 'Tab') return;
  const stops = [...entry.panel.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]',
  )].filter((element) => element.tabIndex >= 0 && canFocus(element));
  const index = stops.indexOf(document.activeElement as HTMLElement);
  if (index < 0 || (event.shiftKey ? index === 0 : index === stops.length - 1)) {
    event.preventDefault();
    (stops[event.shiftKey ? stops.length - 1 : 0] ?? entry.panel).focus({ preventScroll: true });
  }
}

function lockShell() {
  const shell = document.getElementById('gov-shell');
  const bodyOverflow = document.body.style.overflow;
  const wasInert = shell?.inert ?? false;
  if (shell) shell.inert = true;
  document.body.style.overflow = 'hidden';
  // Tooltips handle Escape in capture, before the top dialog handles it here.
  document.addEventListener('keydown', keydown);
  return () => {
    if (shell) shell.inert = wasInert;
    document.body.style.overflow = bodyOverflow;
    document.removeEventListener('keydown', keydown);
  };
}

export function Overlay(props: OverlayProps): React.ReactPortal | null {
  const { presence, kind, layer, label, covered, panelClassName, children } = props;
  const id = useId();
  const state = useRef(props);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const scrimPointer = useRef<number | null>(null);

  useLayoutEffect(() => {
    state.current = props;
    syncLayers();
  });

  useLayoutEffect(() => {
    if (!presence.present || !panel.current || !root.current) return;
    const entry: Entry = {
      id, layer, state, panel: panel.current, root: root.current,
      trigger: state.current.returnFocusRef?.current ?? (document.activeElement as HTMLElement | null),
    };
    if (!entries.size) unlockShell = lockShell();
    entries.set(id, entry);
    syncLayers();
    if (topLayer() === entry) focusInitial(entry);

    return () => {
      const wasTop = topLayer() === entry;
      entries.delete(id);
      if (!entries.size) {
        unlockShell?.();
        unlockShell = undefined;
      }
      syncLayers();
      const expectedTop = topLayer();
      if (!wasTop) return;
      queueMicrotask(() => {
        if (entries.has(id) || topLayer() !== expectedTop) return;
        const fallback = state.current.returnFocusRef?.current;
        const target = canFocus(entry.trigger) ? entry.trigger : fallback;
        if (canFocus(target) && (!expectedTop || expectedTop.panel.contains(target))) {
          target.focus({ preventScroll: true });
        } else if (expectedTop) {
          focusInitial(expectedTop);
        } else {
          document.querySelector<HTMLElement>('nav [aria-current="page"]')?.focus({ preventScroll: true });
        }
      });
    };
  }, [id, layer, presence.present]);

  if (!presence.present || typeof document === 'undefined') return null;
  const drawer = kind === 'drawer';
  return createPortal(
    <div
      ref={root}
      data-phase={presence.phase}
      data-layer={layer}
      className={`gov-overlay fixed inset-0 flex overflow-hidden ${layers[layer]} ${drawer ? 'justify-end' : 'items-center justify-center p-4'}`}
    >
      <div
        aria-hidden="true"
        className="gov-scrim absolute inset-0"
        onPointerDown={(event) => {
          scrimPointer.current = event.button === 0 ? event.pointerId : null;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }}
        onPointerCancel={() => { scrimPointer.current = null; }}
        onPointerUp={(event) => {
          const samePointer = scrimPointer.current === event.pointerId;
          scrimPointer.current = null;
          if (samePointer && document.elementFromPoint(event.clientX, event.clientY) === event.currentTarget
            && topLayer()?.id === id && !covered && presence.phase !== 'exiting') props.onClose();
        }}
      />
      <div className={`gov-panel-motion relative flex w-full min-h-0 flex-col ${drawer ? 'gov-drawer-motion h-full' : 'gov-modal-motion max-h-[88vh]'} ${panelClassName}`}>
        <div
          ref={panel}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          className={`gov-panel flex min-h-0 w-full flex-col overflow-hidden bg-white outline-none ${drawer ? 'h-full shadow-drawer' : 'max-h-[88vh] rounded-2xl shadow-modal'}`}
        >
          <div className="flex min-h-0 flex-1 flex-col" inert={presence.phase === 'exiting'}>
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
