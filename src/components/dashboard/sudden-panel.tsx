"use client";

import { useState } from "react";
import type { SuddenPlan } from "@/lib/engine/schedule";
import { fmtDuration, fmtStamp, fmtTime, localDate, localMinutes, hm, parseHM, zonedToUtc } from "@/lib/time";
import { PRIORITY_LABEL } from "@/lib/types";
import { IconAlert, IconArrowRight, IconShield, IconWand } from "../icons";
import { Button, Drawer, Field, inputClass, Notice } from "../ui";
import type { DashboardApi, SuddenPayload } from "./api";

type Form = { title: string; date: string; start: string; end: string; notes: string; override: boolean };

export function SuddenPanel({
  open,
  onClose,
  api,
  tz,
  now,
  onPreview,
  onApplied,
}: {
  open: boolean;
  onClose: () => void;
  api: DashboardApi;
  tz: string;
  now: number;
  onPreview: (plan: SuddenPlan | null) => void;
  onApplied: () => void;
}) {
  const startMin = Math.ceil(localMinutes(now, tz) / 30) * 30;
  const [form, setForm] = useState<Form>({
    title: "",
    date: localDate(now, tz),
    start: hm(startMin),
    end: hm(startMin + 60),
    notes: "",
    override: false,
  });
  const [tab, setTab] = useState<"form" | "text">("form");
  const [text, setText] = useState("");
  const [stage, setStage] = useState<"input" | "preview">("input");
  const [plan, setPlan] = useState<SuddenPlan | null>(null);
  const [explanation, setExplanation] = useState<{ text: string; provider: string | null } | null>(null);
  const [busy, setBusy] = useState<"" | "parse" | "analyze" | "apply">("");
  const [error, setError] = useState("");
  const [acceptRisk, setAcceptRisk] = useState(false);

  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  function payload(f: Form): SuddenPayload | string {
    if (!f.title.trim()) return "Isi judul kegiatan.";
    const s = parseHM(f.start);
    let e = parseHM(f.end);
    if (e <= s) e += 1440; // selesai lewat tengah malam
    const start = zonedToUtc(f.date, s, tz);
    const end = zonedToUtc(f.date, e, tz);
    if (end - start > 24 * 3_600_000) return "Kegiatan mendadak maksimal 24 jam.";
    return { title: f.title.trim(), notes: f.notes, start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(), override_fixed: f.override };
  }

  async function analyze(f = form) {
    const p = payload(f);
    if (typeof p === "string") return setError(p);
    setError("");
    setBusy("analyze");
    const res = await api.previewSudden(p);
    setBusy("");
    if (!res.ok) return setError(res.error);
    setPlan(res.data.plan);
    setExplanation(res.data.explanation);
    setAcceptRisk(false);
    setStage("preview");
    onPreview(res.data.plan.needsOverride ? null : res.data.plan);
  }

  async function parse() {
    setError("");
    setBusy("parse");
    const res = await api.parseSudden(text);
    setBusy("");
    if (!res.ok) return setError(res.error);
    set({ title: res.data.title, date: res.data.date, start: res.data.start, end: res.data.end });
    setTab("form");
  }

  async function apply() {
    const p = payload(form);
    if (typeof p === "string" || !plan) return;
    setBusy("apply");
    const res = await api.confirmSudden(p, explanation?.text ?? "", acceptRisk);
    setBusy("");
    if (!res.ok) return setError(res.error);
    onPreview(null);
    onApplied();
  }

  function backToEdit() {
    setStage("input");
    setPlan(null);
    onPreview(null);
  }

  function close() {
    onPreview(null);
    onClose();
  }

  const footer =
    stage === "input" ? (
      <>
        <Button variant="ghost" onClick={close}>
          Batal
        </Button>
        <Button variant="danger" onClick={() => analyze()} loading={busy === "analyze"} disabled={tab === "text"}>
          Analisis dampak
        </Button>
      </>
    ) : plan?.needsOverride ? (
      <>
        <Button variant="ghost" onClick={backToEdit}>
          Kembali edit
        </Button>
        <Button
          variant="danger"
          loading={busy === "analyze"}
          onClick={() => {
            const next = { ...form, override: true };
            setForm(next);
            analyze(next);
          }}
        >
          Timpa jadwal tetap & analisis
        </Button>
      </>
    ) : (
      <>
        <Button variant="ghost" onClick={backToEdit}>
          Kembali edit
        </Button>
        <Button variant="primary" onClick={apply} loading={busy === "apply"} disabled={!!plan?.atRisk.length && !acceptRisk}>
          Terapkan jadwal baru
        </Button>
      </>
    );

  return (
    <Drawer open={open} onClose={close} title={stage === "input" ? "Kegiatan mendadak" : "Pratinjau perubahan"} footer={footer}>
      {stage === "input" ? (
        <div className="space-y-4">
          <p className="text-[13.5px] leading-snug text-slate">
            Masukkan kegiatan yang baru muncul. FlashB mencari tugas yang tertabrak dan memindahkannya tanpa melewati deadline. Belum ada yang disimpan
            sampai Anda menyetujui.
          </p>
          <div role="tablist" aria-label="Cara input" className="grid grid-cols-2 rounded-[var(--radius-control)] bg-paper p-1 text-[13.5px]">
            {(
              [
                ["form", "Form cepat"],
                ["text", "Ketik bebas"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`rounded-[6px] py-1.5 font-medium transition-colors ${tab === id ? "bg-surface-hover text-ink shadow-[0_1px_2px_rgba(0,0,0,0.4)]" : "text-slate hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "text" ? (
            <div className="space-y-3">
              <Field label="Ceritakan kegiatannya" hint='Contoh: "Selasa jam 10 sampai 12 ada rapat mendadak sama dosen"'>
                <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={300} className={inputClass} autoFocus />
              </Field>
              <Button onClick={parse} loading={busy === "parse"} disabled={text.trim().length < 3}>
                <IconWand size={15} />
                Isi form dengan AI
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <Field label="Judul kegiatan">
                <input value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={120} className={inputClass} placeholder="mis. Rapat dosen pembimbing" autoFocus />
              </Field>
              <div className="grid grid-cols-[1fr_96px_96px] gap-2.5">
                <Field label="Tanggal">
                  <input type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} className={`${inputClass} tabular`} />
                </Field>
                <Field label="Mulai">
                  <input type="time" step={300} value={form.start} onChange={(e) => set({ start: e.target.value })} className={`${inputClass} tabular`} />
                </Field>
                <Field label="Selesai">
                  <input type="time" step={300} value={form.end} onChange={(e) => set({ end: e.target.value })} className={`${inputClass} tabular`} />
                </Field>
              </div>
              <Field label="Catatan (opsional)">
                <textarea value={form.notes} onChange={(e) => set({ notes: e.target.value })} rows={2} maxLength={500} className={inputClass} />
              </Field>
              <label className="flex items-start gap-2 text-[13px] leading-5">
                <input type="checkbox" checked={form.override} onChange={(e) => set({ override: e.target.checked })} className="mt-0.5 size-4 accent-[var(--color-red)]" />
                <span>
                  Boleh menimpa jadwal tetap jika bentrok
                  <span className="block text-[12px] leading-4 text-slate-soft">Mis. kelas dibatalkan demi rapat ini — hanya berlaku untuk jam kegiatan ini</span>
                </span>
              </label>
            </div>
          )}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      ) : plan ? (
        <Preview plan={plan} explanation={explanation} tz={tz} error={error} acceptRisk={acceptRisk} setAcceptRisk={setAcceptRisk} />
      ) : null}
    </Drawer>
  );
}

const REASON: Record<string, string> = {
  DIRECT: "Pindah ke slot kosong",
  PREEMPT: "Mengambil slot prioritas lebih rendah",
  BUMPED: "Digeser tugas yang lebih penting",
};

function Preview({
  plan,
  explanation,
  tz,
  error,
  acceptRisk,
  setAcceptRisk,
}: {
  plan: SuddenPlan;
  explanation: { text: string; provider: string | null } | null;
  tz: string;
  error: string;
  acceptRisk: boolean;
  setAcceptRisk: (v: boolean) => void;
}) {
  const ev = plan.event;
  const range = (i: { start: number; end: number }) => `${fmtStamp(i.start, tz)}–${fmtTime(i.end, tz)}`;

  if (plan.needsOverride) {
    return (
      <div className="space-y-4">
        <Notice tone="warn">
          <span className="flex gap-2">
            <IconAlert size={16} className="mt-0.5 shrink-0" />
            <span>
              <b className="font-semibold">&ldquo;{ev.title}&rdquo; bertabrakan dengan jadwal tetap.</b> Jadwal tetap tidak pernah digeser otomatis. Timpa hanya
              jika jadwal itu memang batal atau Anda tinggalkan.
            </span>
          </span>
        </Notice>
        <ul className="divide-y divide-hairline rounded-[var(--radius-card)] border border-hairline">
          {plan.fixedConflicts.map((f) => (
            <li key={f.fixedId + f.start} className="px-3 py-2.5 text-[13.5px]">
              <span className="font-medium">{f.title}</span>
              <span className="tabular block text-[12.5px] text-slate-soft">{range(f)}</span>
            </li>
          ))}
        </ul>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {plan.allSafe ? (
        <Notice tone="ok">
          <span className="flex items-center gap-2 font-medium">
            <IconShield size={16} /> Semua deadline aman
          </span>
        </Notice>
      ) : (
        <Notice tone="error">
          <span className="flex items-center gap-2 font-medium">
            <IconAlert size={16} /> Deadline terancam
          </span>
        </Notice>
      )}

      {explanation && (
        <div className="rounded-[var(--radius-card)] bg-paper px-3.5 py-3">
          <p className="text-[14px] leading-relaxed">{explanation.text}</p>
          <p className="mt-1.5 text-[12px] text-slate-soft">
            {explanation.provider ? `Penjelasan oleh AI (${explanation.provider === "gemini" ? "Gemini" : "Groq"}) · jam dihitung mesin FlashB` : "Ringkasan otomatis · AI tidak dipakai"}
          </p>
        </div>
      )}

      <section aria-label="Daftar perubahan">
        <h3 className="mb-2 text-[12.5px] font-semibold text-slate-soft">Perubahan</h3>
        <ul className="divide-y divide-hairline rounded-[var(--radius-card)] border border-hairline">
          <li className="flex gap-3 px-3 py-2.5">
            <span className="mt-1 size-2.5 shrink-0 rounded-full bg-red" aria-hidden="true" />
            <span className="min-w-0 text-[13.5px]">
              <span className="font-semibold">{ev.title}</span> <span className="text-[12px] font-medium text-red-deep">Mendadak · baru</span>
              <span className="tabular block text-[12.5px] text-slate">{range(ev)}</span>
              {plan.fixedConflicts.length > 0 && (
                <span className="block text-[12.5px] text-slate-soft">Menimpa: {plan.fixedConflicts.map((f) => f.title).join(", ")}</span>
              )}
            </span>
          </li>
          {plan.moves.map((m) => (
            <li key={m.blockId} className="flex gap-3 px-3 py-2.5">
              <span className="mt-1 size-2.5 shrink-0 rounded-full bg-amber-line" aria-hidden="true" />
              <span className="min-w-0 text-[13.5px]">
                <span className="font-semibold">{m.title}</span>{" "}
                <span className="text-[12px] text-slate-soft">
                  {PRIORITY_LABEL[m.priority]} · DL {fmtStamp(Date.parse(m.deadline), tz)}
                </span>
                <span className="tabular mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-slate">
                  <s className="text-slate-soft">{range(m.from)}</s>
                  <IconArrowRight size={13} className="text-amber-ink" aria-label="menjadi" />
                  <span className="font-medium text-amber-ink">{m.to!.map(range).join(" + ")}</span>
                </span>
                <span className="block text-[12px] text-slate-soft">
                  {REASON[m.reason]}
                  {m.related ? `: ${m.related}` : ""}
                </span>
              </span>
            </li>
          ))}
          {plan.moves.length === 0 && plan.atRisk.length === 0 && (
            <li className="px-3 py-2.5 text-[13.5px] text-slate">Tidak ada tugas yang tertabrak. Kegiatan masuk ke slot kosong.</li>
          )}
        </ul>
      </section>

      {(plan.lockedConflicts.length > 0 || plan.suddenConflicts.length > 0) && (
        <Notice tone="warn">
          Tetap bertabrakan karena dikunci atau sesama kegiatan mendadak:{" "}
          {[...plan.lockedConflicts, ...plan.suddenConflicts].map((c) => `"${c.title}"`).join(", ")}. Buka kunci blok itu bila ingin ikut digeser.
        </Notice>
      )}

      {plan.atRisk.length > 0 && (
        <section aria-label="Deadline terancam" className="rounded-[var(--radius-card)] border border-red px-3.5 py-3">
          <h3 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-red-deep">
            <IconAlert size={15} /> Tidak muat sebelum deadline
          </h3>
          <ul className="mt-1.5 space-y-1 text-[13.5px]">
            {plan.atRisk.map((m) => (
              <li key={m.blockId}>
                <span className="font-medium">{m.title}</span> ({fmtDuration((m.from.end - m.from.start) / 60_000)}) · DL{" "}
                <span className="tabular">{fmtStamp(Date.parse(m.deadline), tz)}</span>
              </li>
            ))}
          </ul>
          {plan.suggestions.length > 0 && (
            <>
              <h4 className="mt-3 text-[12.5px] font-semibold text-slate-soft">Saran</h4>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-[13px] text-slate">
                {plan.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </>
          )}
          <label className="mt-3 flex items-start gap-2.5 border-t border-hairline pt-3 text-[13px]">
            <input type="checkbox" checked={acceptRisk} onChange={(e) => setAcceptRisk(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-red)]" />
            <span>Tetap terapkan. Tugas di atas dikeluarkan dari timeline dan ditandai &ldquo;deadline terancam&rdquo; agar bisa saya atur sendiri.</span>
          </label>
        </section>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}
