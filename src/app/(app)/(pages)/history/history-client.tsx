"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { httpApi } from "@/components/dashboard/api";
import { IconArrowRight, IconBolt, IconUndo, IconWand } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { Button, Toast } from "@/components/ui";
import { fmtStamp, fmtTime } from "@/lib/time";
import type { RescheduleLog } from "@/lib/types";

export function HistoryClient({ logs, tz, from, to }: { logs: RescheduleLog[]; tz: string; from: string; to: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<string | null>(logs[0]?.id ?? null);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const latestActive = logs.find((l) => !l.undone_at)?.id;
  const range = (i: { start: string; end: string }) => `${fmtStamp(Date.parse(i.start), tz)}–${fmtTime(Date.parse(i.end), tz)}`;

  function filter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const p = new URLSearchParams();
    for (const k of ["from", "to"]) if (f.get(k)) p.set(k, String(f.get(k)));
    start(() => router.replace(`${pathname}${p.size ? `?${p}` : ""}`));
  }

  function rollback(id: string) {
    if (!confirm("Kembalikan timeline ke kondisi sebelum penyesuaian ini?")) return;
    start(async () => {
      const r = await httpApi.undo(id);
      setToast(r.ok ? { tone: "ok", text: "Timeline dipulihkan." } : { tone: "error", text: r.error });
      if (r.ok) router.refresh();
    });
  }

  return (
    <>
      <PageHeader title="Riwayat" description="Setiap penyesuaian jadwal oleh FlashB, beserta alasannya." />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[820px] px-3 py-4 sm:px-5">
          <form onSubmit={filter} className="flex flex-wrap items-end gap-2">
            <label className="text-[12.5px] text-slate">
              Dari
              <input name="from" type="date" defaultValue={from} className="tabular mt-1 block h-8 rounded-[var(--radius-control)] border border-hairline bg-surface px-2 text-[13px] text-ink" />
            </label>
            <label className="text-[12.5px] text-slate">
              Sampai
              <input name="to" type="date" defaultValue={to} className="tabular mt-1 block h-8 rounded-[var(--radius-control)] border border-hairline bg-surface px-2 text-[13px] text-ink" />
            </label>
            <Button size="sm" type="submit">
              Terapkan filter
            </Button>
            {(from || to) && (
              <Button size="sm" variant="ghost" type="button" onClick={() => start(() => router.replace(pathname))}>
                Hapus filter
              </Button>
            )}
          </form>

          {logs.length === 0 ? (
            <p className="mt-10 text-center text-[14px] text-slate">
              Belum ada penyesuaian{from || to ? " pada rentang ini" : ""}. Riwayat muncul setelah Anda menyusun jadwal otomatis atau memasukkan kegiatan mendadak.
            </p>
          ) : (
            <ol className={`mt-5 space-y-2 transition-opacity ${pending ? "opacity-60" : ""}`}>
              {logs.map((log) => {
                const isOpen = open === log.id;
                const undone = Boolean(log.undone_at);
                return (
                  <li key={log.id} className={`rounded-[var(--radius-card)] border border-hairline bg-surface ${undone ? "opacity-60" : ""}`}>
                    <div className="flex items-start gap-3 px-4 py-3">
                      <span
                        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${log.kind === "SUDDEN" ? "bg-red-tint text-red-deep" : "bg-blue-tint text-blue-deep"}`}
                        aria-hidden="true"
                      >
                        {log.kind === "SUDDEN" ? <IconBolt size={14} /> : <IconWand size={14} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-semibold">
                          {log.kind === "SUDDEN" ? "Kegiatan mendadak" : "Penyusunan otomatis"}
                          <span className="tabular font-normal text-slate-soft"> · {fmtStamp(Date.parse(log.created_at), tz)}</span>
                          {undone && <span className="ml-2 rounded-[6px] bg-surface-hover px-1.5 py-0.5 text-[11.5px] font-medium text-slate">Dibatalkan</span>}
                        </p>
                        <p className="mt-0.5 text-[13.5px] leading-snug text-slate">{log.ai_summary}</p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <Button size="sm" variant="ghost" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : log.id)}>
                          {isOpen ? "Tutup" : "Lihat detail"}
                        </Button>
                        {log.id === latestActive && (
                          <Button size="sm" onClick={() => rollback(log.id)} disabled={pending}>
                            <IconUndo size={14} /> Pulihkan
                          </Button>
                        )}
                      </div>
                    </div>
                    {isOpen && (
                      <ul className="divide-y divide-hairline border-t border-hairline">
                        {log.changes_diff.moves.length === 0 && <li className="px-4 py-2.5 text-[13px] text-slate-soft">Tidak ada blok lain yang berubah.</li>}
                        {log.changes_diff.moves.map((m, i) => (
                          <li key={i} className="px-4 py-2.5 text-[13px]">
                            <span className="font-medium">{m.title}</span>
                            <span className="tabular mt-0.5 flex flex-wrap items-center gap-1.5 text-slate">
                              {m.from ? <s className="text-slate-soft">{range(m.from)}</s> : <span className="text-slate-soft">Baru</span>}
                              <IconArrowRight size={13} aria-label="menjadi" />
                              {m.to ? m.to.map(range).join(" + ") : <span className="font-medium text-red-deep">dikeluarkan (deadline terancam)</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          <p className="mt-6 text-[12.5px] text-slate-soft">Hanya penyesuaian terakhir yang bisa dipulihkan, agar perubahan yang lebih baru tidak tertimpa.</p>
        </div>
      </div>
      {toast && <Toast tone={toast.tone} text={toast.text} onClose={() => setToast(null)} />}
    </>
  );
}
