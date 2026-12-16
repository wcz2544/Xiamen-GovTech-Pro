'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface InfoTooltipProps {
  title?: string;
  content: React.ReactNode;
  ariaLabel?: string;
  maxWidth?: number;
}

export function InfoTooltip({
  title,
  content,
  ariaLabel = '查看概念说明',
  maxWidth = 310,
}: InfoTooltipProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    placement: 'top',
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  function updatePosition() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margin = 12;
    const estHeight = 140;
    const placement: 'top' | 'bottom' =
      rect.top > estHeight + margin ? 'top' : 'bottom';
    const rawLeft = rect.left + rect.width / 2 - maxWidth / 2;
    const left = Math.max(margin, Math.min(window.innerWidth - maxWidth - margin, rawLeft));
    const top = placement === 'top' ? rect.top - 8 : rect.bottom + 8;
    setPos({ top, left, placement });
  }

  function handleOpen() {
    updatePosition();
    setOpen(true);
  }

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        onMouseEnter={handleOpen}
        onMouseLeave={() => setOpen(false)}
        onFocus={handleOpen}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          if (open) setOpen(false);
          else handleOpen();
        }}
        className="inline-flex h-[15px] w-[15px] shrink-0 cursor-help items-center justify-center rounded-full border border-stone-300/90 bg-[#FAF9F6] font-sans text-[10px] font-bold leading-none text-stone-500 transition hover:border-[#0F5C55] hover:bg-[#EEF6F4] hover:text-[#0F5C55] focus:outline-none focus:ring-2 focus:ring-[#0F5C55]/25"
      >
        ?
      </button>

      {open &&
        mounted &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              width: maxWidth,
              transform: pos.placement === 'top' ? 'translateY(-100%)' : 'none',
            }}
            className="pointer-events-none z-[120] rounded-xl border border-[#2B3E47] bg-[#142127] px-3.5 py-2.5 text-left text-[11.5px] leading-relaxed text-stone-200 shadow-xl"
          >
            {title && (
              <div className="mb-1 text-[11.5px] font-semibold text-white">{title}</div>
            )}
            <div className="space-y-1 text-[11px] leading-relaxed text-stone-300">{content}</div>
          </div>,
          document.body,
        )}
    </span>
  );
}
