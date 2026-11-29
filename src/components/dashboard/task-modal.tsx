"use client";

import { useState } from "react";
import { addDays, fmtTime, localDate, zonedToUtc, parseHM } from "@/lib/time";
import { PRIORITY_LABEL, type Category, type Priority, type Task } from "@/lib/types";
import { CategoryPicker } from "../category-picker";
import { Button, Field, inputClass, Modal, Notice } from "../ui";
import type { Result, TaskPayload } from "./api";

type Submit = (task: TaskPayload) => Promise<Result<unknown>>;

/** Modal tambah/ubah tugas. Tanpa `initial` = tugas baru. */
export function TaskModal({
  open,
  onClose,
  onSaved,
  submit,
  tz,
  today,
  initial,
  categories,
  onCategoryCreated,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (title: string) => void;
  submit: Submit;
  tz: string;
  today: string;
  initial?: Task | null;
  categories?: Category[] | null;
  onCategoryCreated?: (c: Category) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={initial ? "Ubah tugas" : "Tambah tugas"}>
      {open && (
        <TaskForm
          key={initial?.id ?? "new"}
          onClose={onClose}
          onSaved={onSaved}
          submit={submit}
          tz={tz}
          today={today}
          initial={initial ?? null}
          categories={categories ?? null}
          onCategoryCreated={onCategoryCreated}
        />
      )}
    </Modal>
  );
}

function TaskForm({
  onClose,
  onSaved,
  submit: send,
  tz,
  today,
  initial,
  categories,
  onCategoryCreated,
}: {
  onClose: () => void;
  onSaved: (title: string) => void;
  submit: Submit;
  tz: string;
  today: string;
  initial: Task | null;
  categories: Category[] | null;
  onCategoryCreated?: (c: Category) => void;
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [splittable, setSplittable] = useState(initial?.is_splittable ?? false);
  const [categoryId, setCategoryId] = useState<string | null>(initial?.category_id ?? null);
  const dl = initial ? Date.parse(initial.deadline) : null;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get("title") ?? "").trim();
    const minutes = Number(f.get("hours") || 0) * 60 + Number(f.get("minutes") || 0);
    const date = String(f.get("date") ?? "");
    const time = String(f.get("time") ?? "");
    if (!title) return setError("Isi judul tugas.");
    if (minutes < 5) return setError("Durasi minimal 5 menit.");
    if (!date || !time) return setError("Isi tanggal dan jam deadline.");
    const deadline = zonedToUtc(date, parseHM(time), tz);
    if (deadline <= Date.now()) return setError("Deadline harus di masa depan.");
    setError("");
    setSaving(true);
    const res = await send({
      title,
      description: String(f.get("description") ?? ""),
      target_duration_minutes: minutes,
      priority: f.get("priority") as Priority,
      deadline: new Date(deadline).toISOString(),
      is_splittable: splittable,
      min_chunk_minutes: Number(f.get("chunk") || 30),
      ...(categories ? { category_id: categoryId } : {}),
    });
    setSaving(false);
    if (!res.ok) return setError(res.error);
    onSaved(title);
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="space-y-4 px-5 py-4">
        <Field label="Judul">
          <input name="title" required autoFocus maxLength={120} defaultValue={initial?.title} className={inputClass} placeholder="mis. Laporan Akhir Basis Data" />
        </Field>
        {categories && (
          <CategoryPicker
            categories={categories}
            value={categoryId}
            onChange={setCategoryId}
            onCreated={(c) => onCategoryCreated?.(c)}
          />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Durasi (jam)">
            <input name="hours" type="number" min={0} max={24} defaultValue={initial ? Math.floor(initial.target_duration_minutes / 60) : 1} className={`${inputClass} tabular`} />
          </Field>
          <Field label="Durasi (menit)">
            <input name="minutes" type="number" min={0} max={59} step={5} defaultValue={initial ? initial.target_duration_minutes % 60 : 0} className={`${inputClass} tabular`} />
          </Field>
        </div>
        <Field label="Prioritas">
          <select name="priority" defaultValue={initial?.priority ?? "MEDIUM"} className={inputClass}>
            {(["CRITICAL", "HIGH", "MEDIUM", "LOW"] as Priority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <Field label="Tanggal deadline">
            <input name="date" type="date" min={today} defaultValue={dl ? localDate(dl, tz) : addDays(today, 2)} className={`${inputClass} tabular`} />
          </Field>
          <Field label="Jam">
            <input name="time" type="time" defaultValue={dl ? fmtTime(dl, tz) : "23:59"} className={`${inputClass} tabular`} />
          </Field>
        </div>
        <div className="rounded-[var(--radius-control)] border border-hairline px-3 py-2">
          <label className="flex items-start gap-2 text-[13px] leading-5">
            <input type="checkbox" checked={splittable} onChange={(e) => setSplittable(e.target.checked)} className="mt-0.5 size-4 accent-[var(--color-blue)]" />
            <span>
              <span className="font-medium">Boleh dipecah beberapa sesi</span>
              <span className="block text-[12px] leading-4 text-slate-soft">Dipakai saat slot kosong terpotong-potong</span>
            </span>
          </label>
          {splittable && (
            <Field label="Durasi minimal per sesi" className="mt-3 pl-6">
              <select name="chunk" defaultValue={String(initial?.min_chunk_minutes ?? 30)} className={inputClass}>
                {[15, 30, 45, 60, 90].map((m) => (
                  <option key={m} value={m}>
                    {m} menit
                  </option>
                ))}
              </select>
            </Field>
          )}
        </div>
        <Field label="Catatan (opsional)">
          <textarea name="description" rows={2} maxLength={1000} defaultValue={initial?.description} className={inputClass} />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      <div className="flex justify-end gap-2 border-t border-hairline px-5 py-3">
        <Button type="button" variant="ghost" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" variant="primary" loading={saving}>
          {initial ? "Simpan perubahan" : "Simpan tugas"}
        </Button>
      </div>
    </form>
  );
}
