"use client";

import { useEffect, useRef } from "react";
import { IconX } from "./icons";

export const inputClass =
  "mt-2 block w-full rounded-[var(--radius-control)] border border-hairline bg-paper px-3 py-2 text-[14px] text-ink placeholder:text-faint transition-colors hover:border-faint focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue-tint disabled:bg-mist disabled:text-faint";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  loading?: boolean;
};

export function Button({ variant = "secondary", size = "md", loading, className = "", children, disabled, ...props }: ButtonProps) {
  const v = {
    primary: "bg-blue text-white hover:bg-blue-hover border-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
    danger: "bg-red text-white hover:bg-red-hover border-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
    secondary: "bg-surface text-ink border-hairline hover:bg-surface-hover",
    ghost: "bg-transparent text-slate border-transparent hover:bg-hairline-soft hover:text-ink",
  }[variant];
  const s = size === "sm" ? "h-8 px-3 text-[13px]" : "h-9 px-4 text-[14px]";
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[var(--radius-control)] border font-medium transition-colors active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55 ${v} ${s} ${className}`}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner() {
  return (
    <svg className="size-4 animate-spin" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block text-[13px] font-medium text-ink ${className}`}>
      {label}
      {children}
      {hint && <span className="mt-1 block text-[12px] font-normal text-slate-soft">{hint}</span>}
    </label>
  );
}

export function Notice({ tone, children }: { tone: "error" | "warn" | "ok" | "info"; children: React.ReactNode }) {
  const t = {
    error: "bg-red-tint text-red-deep",
    warn: "bg-amber-tint text-amber-ink",
    ok: "bg-green-tint text-green",
    info: "bg-surface-hover text-slate",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-[var(--radius-control)] px-3 py-2.5 text-[13px] leading-5 ${t}`}>
      {children}
    </div>
  );
}

/** Dialog modal berbasis <dialog> native (fokus terkunci, Esc menutup). */
export function Modal({ open, onClose, title, children, width = 480 }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; width?: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Fokus ke kolom isian pertama (bukan tombol tutup) agar bisa langsung mengetik.
      d.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea")?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-label={title}
      className="m-auto w-[calc(100%-2rem)] rounded-[12px] border border-hairline bg-surface p-0 text-ink shadow-[var(--shadow-pop)] backdrop:bg-black/60"
      style={{ maxWidth: width }}
    >
      {open && (
        <div>
          <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
            <h2 className="text-[16px] font-semibold">{title}</h2>
            <button onClick={onClose} aria-label="Tutup" className="grid size-8 place-items-center rounded-[var(--radius-control)] text-slate hover:bg-hairline-soft">
              <IconX />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** Panel samping kanan — kalender tetap terlihat di belakangnya untuk pratinjau perubahan. */
export function Drawer({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <aside
      role="dialog"
      aria-label={title}
      className="drawer-in fixed inset-y-0 right-0 z-30 flex w-full max-w-[420px] flex-col border-l border-hairline bg-surface shadow-[var(--shadow-pop)]"
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-hairline px-5">
        <h2 className="text-[16px] font-semibold">{title}</h2>
        <button onClick={onClose} aria-label="Tutup panel" className="grid size-8 place-items-center rounded-[var(--radius-control)] text-slate hover:bg-hairline-soft">
          <IconX />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      {footer && <div className="pb-safe flex shrink-0 flex-wrap justify-end gap-2 border-t border-hairline px-5 py-3">{footer}</div>}
    </aside>
  );
}

/** Notifikasi singkat di bawah layar. Hilang sendiri setelah 5 detik. */
export function Toast({ tone, text, onClose }: { tone: "ok" | "error"; text: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [text, onClose]);
  return (
    <div
      role="status"
      className="drawer-in fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-[var(--radius-control)] border border-hairline bg-surface-hover px-4 py-2.5 text-[13.5px] text-ink shadow-[var(--shadow-pop)] lg:bottom-6"
    >
      {tone === "error" && <IconAlertSmall />}
      {text}
      <button onClick={onClose} aria-label="Tutup notifikasi" className="text-slate-soft hover:text-ink">
        <IconX size={14} />
      </button>
    </div>
  );
}

function IconAlertSmall() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--color-red-deep)" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}
