"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { CategoryDot } from "@/components/category-picker";
import { httpApi } from "@/components/dashboard/api";
import { TaskModal } from "@/components/dashboard/task-modal";
import { IconAlert, IconCheck, IconPencil, IconPlus, IconTrash, IconWand } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { Button, Toast } from "@/components/ui";
import { urgency } from "@/lib/engine/core";
import { fmtDuration, fmtStamp } from "@/lib/time";
import { PRIORITY_LABEL, PRIORITY_VALUE, type Category, type Task } from "@/lib/types";
import { deleteTask, setTaskDone, updateTask } from "../actions";

const FILTERS = [
  { v: "all", label: "Semua" },
  { v: "unscheduled", label: "Belum dijadwalkan" },
  { v: "scheduled", label: "Terjadwal" },
  { v: "done", label: "Selesai" },
];
const SORTS = [
  { v: "urgency", label: "Urgensi" },
  { v: "deadline", label: "Deadline terdekat" },
  { v: "priority", label: "Prioritas" },
];

export function TasksClient({
  tasks,
  scheduledIds,
  categories: initialCategories,
  tz,
  today,
  now,
  status,
  sort,
}: {
  tasks: Task[];
  scheduledIds: string[];
  categories: Category[];
  tz: string;
  today: string;
  now: number;
  status: string;
  sort: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const [modal, setModal] = useState<Task | "new" | null>(null);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const scheduled = useMemo(() => new Set(scheduledIds), [scheduledIds]);

  const state = (t: Task) =>
    t.status === "DONE" ? "done" : scheduled.has(t.id) ? "scheduled" : t.status === "DEADLINE_AT_RISK" || Date.parse(t.deadline) < now ? "risk" : "unscheduled";

  const rows = useMemo(() => {
    const list = tasks.filter((t) => {
      const s = state(t);
      if (status === "all") return true;
      if (status === "unscheduled") return s === "unscheduled" || s === "risk";
      return s === status;
    });
    const cmp: Record<string, (a: Task, b: Task) => number> = {
      urgency: (a, b) => urgency(b, b.remaining_minutes, now) - urgency(a, a.remaining_minutes, now),
      deadline: (a, b) => Date.parse(a.deadline) - Date.parse(b.deadline),
      priority: (a, b) => PRIORITY_VALUE[b.priority] - PRIORITY_VALUE[a.priority] || Date.parse(a.deadline) - Date.parse(b.deadline),
    };
    return list.sort((a, b) => (a.status === "DONE" ? 1 : 0) - (b.status === "DONE" ? 1 : 0) || (cmp[sort] ?? cmp.urgency)(a, b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, status, sort, scheduled, now]);

  const setParam = (key: string, value: string) => {
    const p = new URLSearchParams({ status, sort });
    p.set(key, value);
    start(() => router.replace(`${pathname}?${p.toString()}`, { scroll: false }));
  };

  const act = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) setToast({ tone: "error", text: r.error ?? "Gagal." });
      else if (r.message) setToast({ tone: "ok", text: r.message });
    });

  const openCount = tasks.filter((t) => state(t) === "unscheduled" || state(t) === "risk").length;

  return (
    <>
      <PageHeader title="Tugas" description="Semua target beserta durasi, prioritas, dan deadline.">
        <Link
          href="/dashboard?autogen=1"
          aria-disabled={openCount === 0}
          className={`inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-surface px-3.5 text-[14px] font-medium hover:bg-surface-hover ${openCount === 0 ? "pointer-events-none opacity-55" : ""}`}
        >
          <IconWand size={15} /> Jadwalkan semua
        </Link>
        <Button variant="primary" onClick={() => setModal("new")}>
          <IconPlus size={15} /> Tambah tugas baru
        </Button>
      </PageHeader>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1120px] px-3 py-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Filter status" className="flex flex-wrap gap-1 rounded-[var(--radius-control)] border border-hairline p-0.5">
              {FILTERS.map((f) => (
                <button
                  key={f.v}
                  role="tab"
                  aria-selected={status === f.v}
                  onClick={() => setParam("status", f.v)}
                  className={`h-7 rounded-[6px] px-2.5 text-[13px] font-medium ${status === f.v ? "bg-blue-tint text-blue-deep" : "text-slate hover:text-ink"}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-[13px] text-slate">
              Urutkan
              <select
                value={sort}
                onChange={(e) => setParam("sort", e.target.value)}
                className="h-8 rounded-[var(--radius-control)] border border-hairline bg-surface px-2 text-[13px] text-ink focus:border-blue focus:outline-none"
              >
                {SORTS.map((s) => (
                  <option key={s.v} value={s.v}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className={`mt-4 overflow-hidden rounded-[var(--radius-card)] border border-hairline transition-opacity ${pending ? "opacity-70" : ""}`}>
            {rows.length === 0 ? (
              <div className="px-4 py-10 text-center text-[14px] text-slate">
                {tasks.length === 0 ? "Belum ada tugas. Tambahkan target pertama Anda dengan durasi dan deadline." : "Tidak ada tugas untuk filter ini."}
              </div>
            ) : (
              <table className="w-full text-left text-[13.5px]">
                <thead className="bg-surface text-[12px] text-slate-soft">
                  <tr>
                    <th className="w-10 px-3 py-2.5 font-medium">
                      <span className="sr-only">Selesai</span>
                    </th>
                    <th className="px-2 py-2.5 font-medium">Tugas</th>
                    <th className="hidden px-2 py-2.5 font-medium md:table-cell">Prioritas</th>
                    <th className="hidden px-2 py-2.5 font-medium sm:table-cell">Durasi</th>
                    <th className="px-2 py-2.5 font-medium">Deadline</th>
                    <th className="hidden px-2 py-2.5 font-medium lg:table-cell">Status</th>
                    <th className="w-24 px-3 py-2.5">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {rows.map((t) => {
                    const s = state(t);
                    const isDone = s === "done";
                    const cat = t.category_id ? catById.get(t.category_id) : undefined;
                    return (
                      <tr key={t.id} className={`group hover:bg-surface/60 ${isDone ? "text-faint" : ""}`}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={isDone}
                            onChange={(e) => act(() => setTaskDone(t.id, e.target.checked))}
                            aria-label={`Tandai "${t.title}" ${isDone ? "belum selesai" : "selesai"}`}
                            className="size-4 accent-[var(--color-blue)]"
                          />
                        </td>
                        <td className="px-2 py-2.5">
                          <span className="inline-flex items-center gap-1.5">
                            {cat && <CategoryDot color={cat.color} />}
                            <span className={`font-medium ${isDone ? "line-through" : "text-ink"}`}>{t.title}</span>
                          </span>
                          {cat && <span className="ml-1.5 text-[12px] text-slate-soft">{cat.name}</span>}
                          {t.is_splittable && <span className="ml-1.5 text-[12px] text-slate-soft">· boleh dipecah</span>}
                          <span className="tabular block text-[12px] text-slate-soft md:hidden">
                            {PRIORITY_LABEL[t.priority]} · {fmtDuration(t.remaining_minutes)}
                          </span>
                        </td>
                        <td className="hidden px-2 py-2.5 md:table-cell">
                          <PriorityPill p={t.priority} />
                        </td>
                        <td className="tabular hidden px-2 py-2.5 sm:table-cell">
                          {fmtDuration(t.remaining_minutes)}
                          {t.remaining_minutes !== t.target_duration_minutes && <span className="text-slate-soft"> / {fmtDuration(t.target_duration_minutes)}</span>}
                        </td>
                        <td className="tabular px-2 py-2.5">{fmtStamp(Date.parse(t.deadline), tz)}</td>
                        <td className="hidden px-2 py-2.5 lg:table-cell">
                          <StatusLabel s={s} />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <span className="inline-flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => setModal(t)}
                              title="Ubah"
                              aria-label={`Ubah ${t.title}`}
                              className="grid size-8 place-items-center rounded-[6px] text-slate transition-colors hover:bg-surface-hover hover:text-ink"
                            >
                              <IconPencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => confirm(`Hapus "${t.title}" beserta blok jadwalnya? Tindakan ini tidak bisa dibatalkan.`) && act(() => deleteTask(t.id))}
                              title="Hapus"
                              aria-label={`Hapus ${t.title}`}
                              className="grid size-8 place-items-center rounded-[6px] text-slate transition-colors hover:bg-red-tint hover:text-red-deep"
                            >
                              <IconTrash size={15} />
                            </button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <TaskModal
        open={modal !== null}
        initial={modal === "new" ? null : modal}
        onClose={() => setModal(null)}
        tz={tz}
        today={today}
        categories={categories}
        onCategoryCreated={(c) => setCategories((cs) => [...cs, c])}
        submit={async (payload) => {
          if (modal === "new" || modal === null) {
            const r = await httpApi.addTask(payload);
            if (r.ok) router.refresh();
            return r;
          }
          const r = await updateTask({ id: modal.id, ...payload });
          return r.ok ? { ok: true, data: r.message } : { ok: false, error: r.error };
        }}
        onSaved={(title) => {
          setToast({ tone: "ok", text: modal === "new" ? `"${title}" ditambahkan.` : `"${title}" disimpan.` });
          setModal(null);
        }}
      />
      {toast && <Toast tone={toast.tone} text={toast.text} onClose={() => setToast(null)} />}
    </>
  );
}

function PriorityPill({ p }: { p: Task["priority"] }) {
  const c = { CRITICAL: "bg-red-tint text-red-deep", HIGH: "bg-blue-tint text-blue-deep", MEDIUM: "bg-surface-hover text-slate", LOW: "bg-surface text-slate-soft" }[p];
  return <span className={`rounded-[6px] px-2 py-0.5 text-[12px] font-medium ${c}`}>{PRIORITY_LABEL[p]}</span>;
}

function StatusLabel({ s }: { s: string }) {
  if (s === "done") return <span className="inline-flex items-center gap-1 text-[12.5px] text-slate-soft"><IconCheck size={13} /> Selesai</span>;
  if (s === "scheduled") return <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-green"><IconCheck size={13} /> Terjadwal</span>;
  if (s === "risk") return <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-red-deep"><IconAlert size={13} /> Deadline terancam</span>;
  return <span className="text-[12.5px] text-slate">Belum dijadwalkan</span>;
}
