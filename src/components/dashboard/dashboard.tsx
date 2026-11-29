"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { awakeWindows, freeMinutesByDate, subtract, toInterval, urgency } from "@/lib/engine/core";
import type { GenerateResult, SuddenPlan } from "@/lib/engine/schedule";
import { addDays, fmtDuration, fmtRange, fmtStamp, fmtTime, parseHM, zonedToUtc } from "@/lib/time";
import { PRIORITY_LABEL, type Category, type FixedOccurrence, type Profile, type RescheduleLog, type ScheduleBlock, type Task } from "@/lib/types";
import { AppShell, MobileMenuButton } from "../app-shell";
import { IconAlert, IconBolt, IconCalendar, IconCalendarOff, IconCheck, IconChevronLeft, IconChevronRight, IconLock, IconPencil, IconPlus, IconTrash, IconUndo, IconUnlock, IconWand, IconX } from "../icons";
import { Button, Drawer, Modal, Notice, Toast } from "../ui";
import { httpApi, type DashboardApi } from "./api";
import { SuddenPanel } from "./sudden-panel";
import { TaskModal } from "./task-modal";
import { WeekGrid, type GridItem } from "./week-grid";

export interface DashboardData {
  user: { name: string; email: string };
  profile: Profile;
  start: string;
  days: number;
  today: string;
  now: number;
  blocks: ScheduleBlock[];
  fixed: FixedOccurrence[];
  /** Kemunculan jadwal tetap yang diliburkan sekali. */
  skipped: FixedOccurrence[];
  categories: Category[];
  sudden: { start_time: string; end_time: string }[];
  tasks: Task[];
  latestLog: RescheduleLog | null;
  aiConfigured: boolean;
}

export function Dashboard({
  data,
  api = httpApi,
  onNavigate,
  autoGenerate = false,
  explicitView = false,
}: {
  data: DashboardData;
  api?: DashboardApi;
  onNavigate?: (start: string, days: number) => void;
  autoGenerate?: boolean;
  explicitView?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const { profile, start, days, today, now } = data;
  const tz = profile.timezone;
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => addDays(start, i)), [start, days]);

  const [taskModal, setTaskModal] = useState<Task | "new" | null>(null);
  const [suddenOpen, setSuddenOpen] = useState(false);
  const [suddenKey, setSuddenKey] = useState(0);
  const [suddenPreview, setSuddenPreview] = useState<SuddenPlan | null>(null);
  const [genOpen, setGenOpen] = useState(false);
  const [genPreview, setGenPreview] = useState<{ result: GenerateResult; summary: string } | null>(null);
  const [selected, setSelected] = useState<{ item: GridItem; rect: DOMRect } | null>(null);
  const [changesOpen, setChangesOpen] = useState(false);
  const [toast, setToast] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [categories, setCategories] = useState<Category[]>(data.categories);

  // "Jadwalkan semua" dari halaman Tugas membuka pratinjau penyusunan otomatis.
  const autoRan = useRef(false);
  useEffect(() => {
    if (!autoGenerate || autoRan.current) return;
    const t = setTimeout(() => {
      autoRan.current = true;
      void runGenerate();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerate]);

  const refresh = useCallback(() => startTransition(() => router.refresh()), [router]);
  const navigate = (s: string, d: number) => (onNavigate ? onNavigate(s, d) : startTransition(() => router.push(`/dashboard?start=${s}&view=${d}`)));

  // Di layar ponsel (< 640px), default ke tampilan 1 hari kecuali pengguna secara eksplisit memilih 7 hari.
  const mobileDefaulted = useRef(false);
  useEffect(() => {
    if (explicitView || days === 1 || mobileDefaulted.current) return;
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches) {
      mobileDefaulted.current = true;
      if (onNavigate) onNavigate(start, 1);
      else startTransition(() => router.replace(`/dashboard?start=${start}&view=1`));
    }
  }, [explicitView, days, start, onNavigate, router]);

  // Rentang jam grid: dari jam bangun sampai jam tidur (dibulatkan ke jam penuh).
  const dayStartMin = Math.floor(parseHM(profile.wake_time) / 60) * 60;
  let dayEndMin = Math.ceil(parseHM(profile.sleep_time) / 60) * 60;
  if (dayEndMin <= dayStartMin) dayEndMin += 1440;

  const tasksById = useMemo(() => new Map(data.tasks.map((t) => [t.id, t])), [data.tasks]);
  const rangeStart = zonedToUtc(start, 0, tz);
  const rangeEnd = zonedToUtc(addDays(start, days), 0, tz);

  const recentIds = useMemo(() => {
    const log = data.latestLog;
    if (!log || log.kind !== "SUDDEN" || now - Date.parse(log.created_at) > 36 * 3_600_000) return new Set<string>();
    return new Set([...log.changes_diff.before.map((b) => b.id), ...log.changes_diff.createdBlockIds]);
  }, [data.latestLog, now]);

  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const items = useMemo<GridItem[]>(() => {
    const list: GridItem[] = data.fixed.map((f) => ({
      key: `fx-${f.fixedId}-${f.start}`,
      title: f.title,
      start: f.start,
      end: f.end,
      tone: "fixed",
      fixed: true,
      fixedId: f.fixedId,
      date: f.date,
      color: f.categoryId ? catById.get(f.categoryId)?.color : undefined,
      category: f.categoryId ? catById.get(f.categoryId)?.name : undefined,
    }));
    for (const f of data.skipped) {
      list.push({ key: `sk-${f.fixedId}-${f.date}`, title: f.title, start: f.start, end: f.end, tone: "skipped", tag: "nonaktif", fixedId: f.fixedId, date: f.date });
    }
    const hidden = new Set<string>();
    if (suddenPreview) for (const m of [...suddenPreview.moves, ...suddenPreview.atRisk]) hidden.add(m.blockId);
    if (genPreview) for (const b of genPreview.result.removed) hidden.add(b.id);
    for (const b of data.blocks) {
      const i = toInterval(b);
      if (hidden.has(b.id)) continue;
      const tone =
        b.block_type === "SUDDEN" ? "sudden" : b.status === "DONE" ? "done" : recentIds.has(b.id) ? "moved" : "task";
      const taskCat = b.task_id ? tasksById.get(b.task_id)?.category_id : null;
      const cat = taskCat ? catById.get(taskCat) : undefined;
      list.push({
        key: b.id,
        blockId: b.id,
        title: b.title,
        start: i.start,
        end: i.end,
        tone,
        locked: b.is_locked && b.block_type === "TASK",
        tag: b.block_type === "SUDDEN" ? "Mendadak" : undefined,
        color: cat?.color,
        category: cat?.name,
      });
    }
    if (suddenPreview) {
      const ev = suddenPreview.event;
      list.push({ key: "pv-ev", title: ev.title, start: ev.start, end: ev.end, tone: "proposed-sudden", tag: "Mendadak · usulan" });
      for (const m of suddenPreview.moves) {
        list.push({ key: `pv-from-${m.blockId}`, title: m.title, start: m.from.start, end: m.from.end, tone: "ghost", tag: "sebelumnya" });
        m.to!.forEach((t, n) => list.push({ key: `pv-to-${m.blockId}-${n}`, title: m.title, start: t.start, end: t.end, tone: "moved", tag: "baru" }));
      }
      for (const m of suddenPreview.atRisk) {
        list.push({ key: `pv-risk-${m.blockId}`, title: m.title, start: m.from.start, end: m.from.end, tone: "risk", tag: "tidak muat" });
      }
    }
    if (genPreview) {
      genPreview.result.created.forEach((c, n) =>
        list.push({ key: `gen-${n}`, title: c.title, start: Date.parse(c.start_time), end: Date.parse(c.end_time), tone: "proposed", tag: "usulan" }),
      );
    }
    return list;
  }, [data.fixed, data.skipped, data.blocks, suddenPreview, genPreview, recentIds, catById, tasksById]);

  const freeByDate = useMemo(() => {
    const busy = [
      ...data.fixed,
      ...data.sudden.map(toInterval),
      ...data.blocks.filter((b) => b.status === "SCHEDULED").map(toInterval),
    ];
    const from = Math.max(rangeStart, now);
    return freeMinutesByDate(subtract(awakeWindows(profile, from, rangeEnd), busy), tz);
  }, [data.fixed, data.sudden, data.blocks, profile, rangeStart, rangeEnd, now, tz]);

  const targets = useMemo(
    () =>
      data.tasks
        .filter((t) => t.status !== "DONE")
        .sort((a, b) => urgency(b, b.remaining_minutes, now) - urgency(a, a.remaining_minutes, now)),
    [data.tasks, now],
  );
  const scheduledTaskIds = useMemo(
    () => new Set(data.blocks.filter((b) => b.task_id && b.status === "SCHEDULED" && Date.parse(b.end_time) > now).map((b) => b.task_id!)),
    [data.blocks, now],
  );

  async function runGenerate() {
    setSuddenOpen(false);
    setSuddenPreview(null);
    setGenOpen(true);
    setGenPreview(null);
    const res = await api.generate(start, days, false);
    if (!res.ok) {
      setGenOpen(false);
      return setToast({ tone: "error", text: res.error });
    }
    setGenPreview(res.data);
  }

  async function applyGenerate() {
    const res = await api.generate(start, days, true);
    if (!res.ok) return setToast({ tone: "error", text: res.error });
    setGenOpen(false);
    setGenPreview(null);
    setToast({ tone: "ok", text: "Jadwal baru diterapkan." });
    refresh();
  }

  async function blockAction(action: "done" | "lock" | "unlock" | "remove") {
    if (!selected?.item.blockId) return;
    const res = await api.blockAction(selected.item.blockId, action);
    setSelected(null);
    if (!res.ok) return setToast({ tone: "error", text: res.error });
    setToast({ tone: "ok", text: { done: "Ditandai selesai.", lock: "Slot dikunci. AI tidak akan menggesernya.", unlock: "Kunci dibuka.", remove: "Dikeluarkan dari timeline. Tugasnya tetap di daftar target." }[action] });
    refresh();
  }

  async function fixedAction(kind: "skip" | "restore") {
    const it = selected?.item;
    if (!it?.fixedId || !it.date) return;
    setSelected(null);
    const res = kind === "skip" ? await api.skipFixed(it.fixedId, it.date) : await api.restoreFixed(it.fixedId, it.date);
    if (!res.ok) return setToast({ tone: "error", text: res.error });
    setToast({ tone: "ok", text: kind === "skip" ? `${res.data} Tekan "Susun jadwal otomatis" untuk memakai slot kosongnya.` : res.data });
    refresh();
  }

  async function undo() {
    if (!data.latestLog) return;
    const res = await api.undo(data.latestLog.id);
    if (!res.ok) return setToast({ tone: "error", text: res.error });
    setToast({ tone: "ok", text: "Penyesuaian terakhir dibatalkan." });
    refresh();
  }

  async function removeTask(t: Task) {
    if (!confirm(`Hapus "${t.title}" beserta blok jadwalnya? Tindakan ini tidak bisa dibatalkan.`)) return;
    const res = await api.deleteTask(t.id);
    if (!res.ok) return setToast({ tone: "error", text: res.error });
    setToast({ tone: "ok", text: res.data });
    refresh();
  }

  const sidebar = (
    <section aria-labelledby="targets-title">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 id="targets-title" className="text-[12px] font-medium text-slate-soft">
          Daftar target
        </h2>
        <button onClick={() => setTaskModal("new")} className="grid size-7 place-items-center rounded-[6px] text-slate hover:bg-hairline-soft hover:text-ink" aria-label="Tambah tugas">
          <IconPlus size={15} />
        </button>
      </div>
      {targets.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-dashed border-hairline px-3 py-4 text-[13px] leading-5 text-slate">
          Belum ada target. Tambahkan tugas dengan durasi dan deadline, lalu biarkan FlashB menyusunnya.
          <Button size="sm" variant="secondary" className="mt-3" onClick={() => setTaskModal("new")}>
            <IconPlus size={14} /> Tambah tugas
          </Button>
        </div>
      ) : (
        <ul className="space-y-2">
          {targets.map((t) => {
            const risk = t.status === "DEADLINE_AT_RISK" && !scheduledTaskIds.has(t.id);
            const cat = t.category_id ? catById.get(t.category_id) : undefined;
            return (
              <li key={t.id} className="group rounded-[var(--radius-control)] border border-hairline bg-surface px-3 py-2 transition-colors hover:border-faint">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setTaskModal(t)}
                    className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-[13px] font-medium leading-5 text-ink"
                    title="Ubah tugas"
                  >
                    {cat && <span className="inline-block size-2 shrink-0 rounded-full" style={{ background: cat.color }} title={cat.name} aria-hidden="true" />}
                    <span className="truncate">{t.title}</span>
                  </button>
                  <PriorityDot priority={t.priority} />
                </div>
                <div className="tabular mt-0.5 text-[12px] leading-4 text-slate-soft">
                  {cat ? `${cat.name} · ` : ""}
                  {PRIORITY_LABEL[t.priority]} · {fmtDuration(t.remaining_minutes)} · DL {fmtStamp(Date.parse(t.deadline), tz)}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className={`flex items-center gap-1 text-[12px] font-medium leading-4 ${risk ? "text-red-deep" : scheduledTaskIds.has(t.id) ? "text-green" : "text-slate"}`}>
                    {risk ? <IconAlert size={12} /> : scheduledTaskIds.has(t.id) ? <IconCheck size={12} /> : null}
                    {risk ? "Deadline terancam" : scheduledTaskIds.has(t.id) ? "Terjadwal" : "Belum dijadwalkan"}
                  </span>
                  <span className="inline-flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => setTaskModal(t)}
                      title="Ubah"
                      aria-label={`Ubah ${t.title}`}
                      className="grid size-6 place-items-center rounded-[6px] text-slate-soft transition-colors hover:bg-surface-hover hover:text-ink"
                    >
                      <IconPencil size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTask(t)}
                      title="Hapus"
                      aria-label={`Hapus ${t.title}`}
                      className="grid size-6 place-items-center rounded-[6px] text-slate-soft transition-colors hover:bg-red-tint hover:text-red-deep"
                    >
                      <IconTrash size={13} />
                    </button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Button className="mt-3 w-full" onClick={runGenerate} disabled={targets.length === 0}>
        <IconWand size={15} /> Susun jadwal otomatis
      </Button>
    </section>
  );

  const log = data.latestLog;

  return (
    <AppShell user={data.user} sidebar={sidebar}>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-hairline px-3 sm:px-5">
        <MobileMenuButton />
        <h1 className="tabular mr-1 truncate text-[16px] font-medium text-ink sm:text-[18px]">{fmtRange(start, days)}</h1>
        <div className="hidden items-center gap-1 md:flex">
          <Button size="sm" variant="ghost" aria-label={days === 1 ? "Hari sebelumnya" : "Minggu sebelumnya"} onClick={() => navigate(addDays(start, -days), days)}>
            <IconChevronLeft />
          </Button>
          <Button size="sm" onClick={() => navigate(today, days)} disabled={start === today}>
            Hari ini
          </Button>
          <Button size="sm" variant="ghost" aria-label={days === 1 ? "Hari berikutnya" : "Minggu berikutnya"} onClick={() => navigate(addDays(start, days), days)}>
            <IconChevronRight />
          </Button>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div role="group" aria-label="Rentang tampilan" className="hidden rounded-[var(--radius-control)] border border-hairline p-0.5 sm:flex">
            {[1, 7].map((d) => (
              <button
                key={d}
                aria-pressed={days === d}
                onClick={() => navigate(start, d)}
                className={`h-7 rounded-[6px] px-2.5 text-[13px] font-medium transition-colors ${days === d ? "bg-blue-tint text-blue-deep" : "text-slate hover:text-ink"}`}
              >
                {d} hari
              </button>
            ))}
          </div>
          <span className="hidden sm:contents">
            <Button variant="primary" onClick={() => setTaskModal("new")}>
              <IconPlus size={15} /> Tambah tugas
            </Button>
          </span>
          <Button
            variant="danger"
            aria-label="Kegiatan mendadak"
            onClick={() => {
              setGenOpen(false);
              setGenPreview(null);
              setSuddenKey((k) => k + 1);
              setSuddenOpen(true);
            }}
          >
            <IconBolt size={15} />
            <span className="hidden sm:inline">Kegiatan mendadak</span>
            <span className="sm:hidden">Mendadak</span>
          </Button>
        </div>
      </header>

      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline bg-mist/60 px-3 py-1.5 md:hidden">
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" aria-label={days === 1 ? "Hari sebelumnya" : "Minggu sebelumnya"} onClick={() => navigate(addDays(start, -days), days)}>
            <IconChevronLeft />
          </Button>
          <Button size="sm" onClick={() => navigate(today, days)} disabled={start === today}>
            Hari ini
          </Button>
          <Button size="sm" variant="ghost" aria-label={days === 1 ? "Hari berikutnya" : "Minggu berikutnya"} onClick={() => navigate(addDays(start, days), days)}>
            <IconChevronRight />
          </Button>
        </div>
        <div className="flex items-center gap-1.5 sm:hidden">
          <div role="group" aria-label="Rentang tampilan" className="flex rounded-[var(--radius-control)] border border-hairline p-0.5">
            {[1, 7].map((d) => (
              <button
                key={d}
                aria-pressed={days === d}
                onClick={() => navigate(start, d)}
                className={`h-7 rounded-[6px] px-2 text-[12px] font-medium transition-colors ${days === d ? "bg-blue-tint text-blue-deep" : "text-slate"}`}
              >
                {d}H
              </button>
            ))}
          </div>
          <Button size="sm" variant="primary" onClick={() => setTaskModal("new")} aria-label="Tambah tugas">
            <IconPlus size={14} /> Tugas
          </Button>
        </div>
      </div>

      <div className={`flex min-h-0 flex-1 flex-col transition-opacity ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
        <WeekGrid
          tz={tz}
          dates={dates}
          today={today}
          now={now}
          dayStartMin={dayStartMin}
          dayEndMin={dayEndMin}
          items={items}
          freeByDate={freeByDate}
          onSelect={suddenPreview || genPreview ? undefined : (item, rect) => setSelected({ item, rect })}
        />
      </div>

      <footer className={`${log ? "flex" : "hidden sm:flex"} min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-hairline bg-mist px-3 py-2 sm:min-h-16 sm:px-5 sm:py-2.5`}>
        {log ? (
          <>
            <p className="min-w-0 flex-1 text-[13.5px] leading-snug">
              <span className="font-semibold">{log.kind === "SUDDEN" ? "Penyesuaian terakhir" : "Penyusunan terakhir"}</span>
              <span className="text-slate-soft"> · {fmtStamp(Date.parse(log.created_at), tz)}</span>
              <span className="block text-slate">{log.ai_summary}</span>
            </p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setChangesOpen(true)}>
                Lihat perubahan
              </Button>
              <Button size="sm" variant="ghost" onClick={undo}>
                <IconUndo size={14} /> Undo
              </Button>
            </div>
          </>
        ) : (
          <p className="text-[13.5px] text-slate">
            Saat ada acara tak terduga, tekan <b className="font-semibold text-ink">Kegiatan mendadak</b>. FlashB menggeser tugas yang tertabrak tanpa melewati deadline, dan Anda
            melihat perubahannya dulu.
            {!data.aiConfigured && <span className="text-slate-soft"> Kunci AI belum diisi, jadi penjelasan memakai ringkasan otomatis.</span>}
          </p>
        )}
      </footer>

      <TaskModal
        open={taskModal !== null}
        initial={taskModal === "new" ? null : taskModal}
        onClose={() => setTaskModal(null)}
        onSaved={(title) => {
          const isNew = taskModal === "new" || taskModal === null;
          setTaskModal(null);
          setToast({
            tone: "ok",
            text: isNew ? `"${title}" ditambahkan. Tekan "Susun jadwal otomatis" untuk menempatkannya.` : `"${title}" disimpan.`,
          });
          refresh();
        }}
        submit={async (payload) => {
          if (taskModal === "new" || taskModal === null) return api.addTask(payload);
          return api.updateTask(taskModal.id, payload);
        }}
        tz={tz}
        today={today}
        categories={categories}
        onCategoryCreated={(c) => setCategories((cs) => [...cs, c])}
      />

      <SuddenPanel
        key={suddenKey}
        open={suddenOpen}
        onClose={() => setSuddenOpen(false)}
        api={api}
        tz={tz}
        now={now}
        onPreview={setSuddenPreview}
        onApplied={() => {
          setSuddenOpen(false);
          setToast({ tone: "ok", text: "Jadwal baru diterapkan. Bisa dibatalkan lewat Undo." });
          refresh();
        }}
      />

      <Drawer
        open={genOpen}
        onClose={() => {
          setGenOpen(false);
          setGenPreview(null);
        }}
        title="Susun jadwal otomatis"
        footer={
          genPreview && (
            <>
              <Button variant="ghost" onClick={() => (setGenOpen(false), setGenPreview(null))}>
                Batal
              </Button>
              <Button variant="primary" onClick={applyGenerate} disabled={!genPreview.result.created.length}>
                Terapkan jadwal
              </Button>
            </>
          )
        }
      >
        {!genPreview ? (
          <p className="flex items-center gap-2 text-[14px] text-slate">Menghitung slot kosong…</p>
        ) : (
          <GeneratePreview data={genPreview} tz={tz} days={days} start={start} />
        )}
      </Drawer>

      {selected && (
        <BlockPopover
          item={selected.item}
          rect={selected.rect}
          tz={tz}
          block={data.blocks.find((b) => b.id === selected.item.blockId)}
          task={(() => {
            const b = data.blocks.find((x) => x.id === selected.item.blockId);
            return b?.task_id ? tasksById.get(b.task_id) : undefined;
          })()}
          onClose={() => setSelected(null)}
          onAction={blockAction}
          onFixed={fixedAction}
          onEditTask={(t) => {
            setSelected(null);
            setTaskModal(t);
          }}
        />
      )}

      <Modal open={changesOpen} onClose={() => setChangesOpen(false)} title="Detail perubahan" width={520}>
        {log && <ChangesList log={log} tz={tz} />}
      </Modal>

      {toast && <Toast tone={toast.tone} text={toast.text} onClose={() => setToast(null)} />}
    </AppShell>
  );
}

function PriorityDot({ priority }: { priority: Task["priority"] }) {
  const c = { CRITICAL: "bg-red", HIGH: "bg-blue", MEDIUM: "bg-blue-deep/70", LOW: "bg-faint" }[priority];
  return <span className={`mt-1.5 size-2 shrink-0 rounded-full ${c}`} title={`Prioritas ${PRIORITY_LABEL[priority]}`} aria-hidden="true" />;
}

function GeneratePreview({ data, tz, days, start }: { data: { result: GenerateResult; summary: string }; tz: string; days: number; start: string }) {
  const { result, summary } = data;
  const risk = result.warnings.filter((w) => w.kind === "DEADLINE_AT_RISK");
  const later = result.warnings.filter((w) => w.kind === "OUTSIDE_RANGE");
  return (
    <div className="space-y-4">
      <p className="text-[13.5px] text-slate">
        Usulan untuk {fmtRange(start, days)}. Blok bergaris putus-putus di kalender adalah usulan; blok yang terkunci dan yang sudah selesai tidak diubah.
      </p>
      {risk.length ? (
        <Notice tone="error">
          <span className="flex items-center gap-2 font-medium">
            <IconAlert size={16} /> {risk.length} tugas tidak muat sebelum deadline
          </span>
        </Notice>
      ) : (
        <Notice tone="ok">{summary}</Notice>
      )}
      {result.created.length > 0 && (
        <ul className="divide-y divide-hairline rounded-[var(--radius-card)] border border-hairline">
          {result.created.map((c, i) => (
            <li key={i} className="px-3 py-2 text-[13.5px]">
              <span className="font-medium">{c.title}</span>
              <span className="tabular block text-[12.5px] text-slate">
                {fmtStamp(Date.parse(c.start_time), tz)}–{fmtTime(Date.parse(c.end_time), tz)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {risk.map((w) => (
        <Notice key={w.taskId} tone="error">
          {w.message} Coba izinkan tugas dipecah, kurangi durasinya, atau perpanjang jam aktif di Rutinitas.
        </Notice>
      ))}
      {later.map((w) => (
        <Notice key={w.taskId} tone="info">
          {w.message}
        </Notice>
      ))}
    </div>
  );
}

function BlockPopover({
  item,
  rect,
  tz,
  block,
  task,
  onClose,
  onAction,
  onFixed,
  onEditTask,
}: {
  item: GridItem;
  rect: DOMRect;
  tz: string;
  block?: ScheduleBlock;
  task?: Task;
  onClose: () => void;
  onAction: (a: "done" | "lock" | "unlock" | "remove") => void;
  onFixed: (kind: "skip" | "restore") => void;
  onEditTask: (t: Task) => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const width = 288;
  const left = Math.min(Math.max(8, rect.right + 8), window.innerWidth - width - 8);
  const placeLeft = rect.right + 8 + width > window.innerWidth;
  const x = placeLeft ? Math.max(8, rect.left - width - 8) : left;
  const y = Math.min(Math.max(8, rect.top), window.innerHeight - 260);
  const isTask = block?.block_type === "TASK";

  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;

  return (
    <>
      <button className="fixed inset-0 z-40 cursor-default bg-black/50 sm:bg-transparent" aria-label="Tutup detail" onClick={onClose} />
      <div
        role="dialog"
        aria-label={item.title}
        className={
          isMobile
            ? "sheet-up pb-safe fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto rounded-t-[16px] border-t border-hairline bg-surface p-4 shadow-[var(--shadow-pop)]"
            : "fixed z-50 rounded-[var(--radius-card)] border border-hairline bg-surface p-3.5 shadow-[var(--shadow-pop)]"
        }
        style={isMobile ? undefined : { left: x, top: y, width }}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[14.5px] font-semibold leading-snug">{item.title}</h3>
          <button onClick={onClose} aria-label="Tutup" className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-[6px] text-slate hover:bg-hairline-soft">
            <IconX size={15} />
          </button>
        </div>
        <p className="tabular mt-0.5 text-[13px] text-slate">
          {fmtStamp(item.start, tz)}–{fmtTime(item.end, tz)}
        </p>
        {item.fixed && (
          <>
            {item.category && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-hairline px-2 py-0.5 text-[12px] text-slate">
                <span className="inline-block size-2 rounded-full" style={{ background: item.color }} aria-hidden="true" />
                {item.category}
              </p>
            )}
            <p className="mt-2 text-[13px] text-slate-soft">
              Jadwal tetap. Tidak digeser otomatis; ubah di{" "}
              <Link href="/routines" className="font-medium text-blue hover:underline">
                Jadwal Tetap
              </Link>
              .
            </p>
            <div className="mt-3 grid gap-1">
              <PopAction onClick={() => onFixed("skip")} icon={<IconCalendarOff size={15} />}>
                Nonaktifkan tanggal ini
              </PopAction>
              {item.fixedId && (
                <Link href={`/routines/${item.fixedId}/nonaktif`} className="flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-[13.5px] text-ink hover:bg-surface-hover">
                  <span className="text-slate">
                    <IconCalendar size={15} />
                  </span>
                  Pilih tanggal lain di kalender
                </Link>
              )}
            </div>
            <p className="mt-1 px-2 text-[12px] text-slate-soft">Mis. kelas dibatalkan. Minggu-minggu lainnya tetap berjalan.</p>
          </>
        )}
        {item.tone === "skipped" && (
          <>
            <p className="mt-2 text-[13px] text-slate-soft">Jadwal tetap ini nonaktif untuk tanggal ini saja. Slotnya bisa dipakai untuk tugas.</p>
            <div className="mt-3 grid gap-1">
              <PopAction onClick={() => onFixed("restore")} icon={<IconUndo size={15} />}>
                Aktifkan lagi
              </PopAction>
            </div>
          </>
        )}
        {block?.block_type === "SUDDEN" && <p className="mt-2 text-[13px] text-slate-soft">Kegiatan mendadak. Batalkan lewat Undo bila salah input.</p>}
        {task && (
          <p className="tabular mt-2 text-[12.5px] text-slate-soft">
            {PRIORITY_LABEL[task.priority]} · sisa {fmtDuration(task.remaining_minutes)} · DL {fmtStamp(Date.parse(task.deadline), tz)}
          </p>
        )}
        {isTask && block && (
          <div className="mt-3 grid gap-1">
            {task && (
              <PopAction onClick={() => onEditTask(task)} icon={<IconPencil size={15} />}>
                Ubah detail tugas
              </PopAction>
            )}
            {block.status !== "DONE" && (
              <PopAction onClick={() => onAction("done")} icon={<IconCheck size={15} />}>
                Tandai selesai
              </PopAction>
            )}
            <PopAction onClick={() => onAction(block.is_locked ? "unlock" : "lock")} icon={block.is_locked ? <IconUnlock size={15} /> : <IconLock size={15} />}>
              {block.is_locked ? "Buka kunci slot" : "Kunci slot"}
            </PopAction>
            {block.status !== "DONE" && (
              <PopAction onClick={() => onAction("remove")} icon={<IconX size={15} />}>
                Keluarkan dari timeline
              </PopAction>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function PopAction({ onClick, icon, children }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-[13.5px] text-ink hover:bg-surface-hover">
      <span className="text-slate">{icon}</span>
      {children}
    </button>
  );
}

function ChangesList({ log, tz }: { log: RescheduleLog; tz: string }) {
  const range = (i: { start: string; end: string }) => `${fmtStamp(Date.parse(i.start), tz)}–${fmtTime(Date.parse(i.end), tz)}`;
  return (
    <div className="space-y-3 px-5 py-4">
      <p className="text-[14px] leading-relaxed">{log.ai_summary}</p>
      <ul className="divide-y divide-hairline rounded-[var(--radius-card)] border border-hairline">
        {log.changes_diff.moves.map((m, i) => (
          <li key={i} className="px-3 py-2.5 text-[13.5px]">
            <span className="font-medium">{m.title}</span>
            <span className="tabular block text-[12.5px] text-slate">
              {m.from ? <s className="text-slate-soft">{range(m.from)}</s> : "Baru"}
              {" → "}
              {m.to ? m.to.map(range).join(" + ") : <span className="font-medium text-red-deep">dikeluarkan (deadline terancam)</span>}
            </span>
          </li>
        ))}
        {log.changes_diff.moves.length === 0 && <li className="px-3 py-2.5 text-[13.5px] text-slate">Tidak ada blok lain yang berubah.</li>}
      </ul>
    </div>
  );
}
