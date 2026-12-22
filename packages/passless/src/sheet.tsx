"use client";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";

export function Sheet({
  children,
  style,
  title,
  openLabel,
  closeLabel,
}: {
  children: ReactNode;
  style: CSSProperties;
  title: string;
  openLabel: string;
  closeLabel: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<{ y: number; time: number } | undefined>(undefined);
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    const viewport = window.visualViewport;
    function fit() {
      if (!viewport) return;
      el.style.setProperty("--pl-height", viewport.height + "px");
      el.style.setProperty(
        "--pl-bottom",
        Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + "px",
      );
    }
    fit();
    viewport?.addEventListener("resize", fit);
    viewport?.addEventListener("scroll", fit);
    return () => {
      viewport?.removeEventListener("resize", fit);
      viewport?.removeEventListener("scroll", fit);
    };
  }, []);
  function close() {
    const el = dialog.current!;
    if (closing) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.close();
      el.style.removeProperty("--pl-drag");
      return;
    }
    setClosing(true);
    setTimeout(() => {
      el.close();
      el.style.removeProperty("--pl-drag");
      setClosing(false);
    }, 210);
  }
  return (
    <div className="pl-root" style={style}>
      <button
        className="pl-primary"
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          const el = dialog.current!;
          el.showModal();
          if (matchMedia("(min-width:641px)").matches)
            el.querySelector("input")?.focus();
        }}
      >
        {openLabel} <span aria-hidden="true">↗</span>
      </button>
      <dialog
        ref={dialog}
        className="pl-dialog"
        aria-label={title}
        data-closing={closing}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="pl-sheet">
          <div
            className="pl-grip"
            aria-hidden="true"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current = { y: e.clientY, time: performance.now() };
              dialog.current!.dataset.dragging = "true";
            }}
            onPointerMove={(e) => {
              if (start.current)
                dialog.current!.style.setProperty(
                  "--pl-drag",
                  Math.max(0, e.clientY - start.current.y) + "px",
                );
            }}
            onLostPointerCapture={(e) => {
              if (!start.current) return;
              const dy = e.clientY - start.current.y;
              const speed =
                dy / Math.max(1, performance.now() - start.current.time);
              start.current = undefined;
              const el = dialog.current!;
              delete el.dataset.dragging;
              if (dy > 90 || (dy > 30 && speed > 0.5)) close();
              else el.style.removeProperty("--pl-drag");
            }}
          />
          <button
            type="button"
            className="pl-close"
            aria-label={closeLabel}
            onClick={close}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path
                d="m3 3 10 10M13 3 3 13"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
          {children}
        </div>
      </dialog>
    </div>
  );
}
