'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface FloatingBubbleProps {
  id: string;
  triggerRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  maxWidth: number;
  placement?: 'above' | 'right';
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
  children: React.ReactNode;
}

export function FloatingBubble({
  id, triggerRef, onClose, maxWidth, placement = 'above', onPointerEnter, onPointerLeave, children,
}: FloatingBubbleProps) {
  const bubbleRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const trigger = triggerRef.current;
    const bubble = bubbleRef.current;
    if (!trigger || !bubble) return;
    const gap = 8;
    const margin = 12;
    let frame = 0;
    const position = () => {
      frame = 0;
      const anchor = trigger.getBoundingClientRect();
      if (!trigger.isConnected || !anchor.width || !anchor.height
        || anchor.bottom <= 0 || anchor.top >= window.innerHeight
        || trigger.closest('[inert], [aria-hidden="true"], [data-phase="exiting"]')
        || getComputedStyle(trigger).visibility !== 'visible') {
        onClose();
        return;
      }
      for (let parent = trigger.parentElement; parent; parent = parent.parentElement) {
        if (/auto|scroll|hidden|clip/.test(getComputedStyle(parent).overflowY)) {
          const rect = parent.getBoundingClientRect();
          if (anchor.bottom <= rect.top || anchor.top >= rect.bottom) { onClose(); return; }
        }
      }

      const width = Math.min(maxWidth, window.innerWidth - 2 * margin);
      bubble.style.width = placement === 'right' ? 'max-content' : `${width}px`;
      bubble.style.maxWidth = `${width}px`;
      bubble.style.maxHeight = 'none';
      const naturalHeight = bubble.scrollHeight + 2;
      const above = Math.max(0, anchor.top - gap - margin);
      const below = Math.max(0, window.innerHeight - anchor.bottom - gap - margin);
      const useAbove = naturalHeight <= above || above > below;
      const available = placement === 'right' ? window.innerHeight - 2 * margin : useAbove ? above : below;
      bubble.style.maxHeight = `${available}px`;
      const { width: measuredWidth, height } = bubble.getBoundingClientRect();
      const rawLeft = placement === 'right' ? anchor.right + gap : anchor.left + (anchor.width - measuredWidth) / 2;
      const rawTop = placement === 'right'
        ? anchor.top + (anchor.height - height) / 2
        : useAbove ? anchor.top - gap - height : anchor.bottom + gap;
      bubble.style.left = `${Math.max(margin, Math.min(rawLeft, window.innerWidth - measuredWidth - margin))}px`;
      bubble.style.top = `${Math.max(margin, Math.min(rawTop, window.innerHeight - height - margin))}px`;
      bubble.style.visibility = 'visible';
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(position); };
    position();
    const observer = new MutationObserver(position);
    for (let node: HTMLElement | null = trigger; node; node = node.parentElement) {
      observer.observe(node, { attributes: true, attributeFilter: ['inert', 'aria-hidden', 'data-phase', 'data-active', 'data-collapsed', 'hidden', 'class'] });
    }
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    resize?.observe(trigger);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
    };
  }, [triggerRef, onClose, maxWidth, placement]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={bubbleRef}
      id={id}
      role="tooltip"
      style={{ visibility: 'hidden' }}
      className={`fixed overflow-y-auto overscroll-contain ${placement === 'right' ? 'gov-nav-tip pointer-events-none z-[120]' : 'z-[130]'}`}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onClick={(event) => event.stopPropagation()}
    >
      <div className={`animate-tooltip-in bg-gov-sidebar text-left text-[11.5px] leading-relaxed text-white ${placement === 'right' ? 'rounded-md px-2 py-1 shadow-sm' : 'rounded-xl border border-white/10 px-3.5 py-2.5 shadow-xl'}`}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

interface InfoTooltipProps {
  title?: string;
  content: React.ReactNode;
  ariaLabel?: string;
  maxWidth?: number;
}

export function InfoTooltip({ title, content, ariaLabel = '查看概念说明', maxWidth = 310 }: InfoTooltipProps) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const exit = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const open = !dismissed && (hover || focused || pinned);

  const dismiss = useCallback(() => {
    clearTimeout(exit.current);
    setHover(false);
    setFocused(false);
    setPinned(false);
    setDismissed(true);
  }, []);

  useEffect(() => () => clearTimeout(exit.current), []);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && !triggerRef.current?.contains(target)
        && !document.getElementById(id)?.contains(target)) dismiss();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      dismiss();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open, id, dismiss]);

  const enter = () => {
    clearTimeout(exit.current);
    setDismissed(false);
    setHover(true);
  };
  const leave = () => {
    clearTimeout(exit.current);
    exit.current = setTimeout(() => setHover(false), 140);
  };

  return (
    <span className="relative inline-flex shrink-0 items-center align-middle">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(event) => { if (event.pointerType !== 'touch') enter(); }}
        onPointerLeave={leave}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) {
            setDismissed(false);
            setFocused(true);
          }
        }}
        onBlur={() => setFocused(false)}
        onClick={(event) => {
          event.stopPropagation();
          if (pinned) dismiss();
          else {
            setDismissed(false);
            setPinned(true);
          }
        }}
        className="inline-flex h-[15px] w-[15px] shrink-0 cursor-help items-center justify-center rounded-full border border-stone-300/90 bg-gov-paper font-sans text-[10px] font-bold leading-none text-stone-500 transition-colors hover:border-gov-brand hover:bg-gov-brandSoft hover:text-gov-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gov-brand/25"
      >
        ?
      </button>
      {open && (
        <FloatingBubble id={id} triggerRef={triggerRef} maxWidth={maxWidth} onClose={dismiss}
          onPointerEnter={enter} onPointerLeave={leave}>
          {title && <div className="mb-1 font-semibold">{title}</div>}
          <div className="space-y-1 text-[11px] leading-relaxed text-stone-300">{content}</div>
        </FloatingBubble>
      )}
    </span>
  );
}
