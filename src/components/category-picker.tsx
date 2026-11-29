"use client";

import { useState, useTransition } from "react";
import { createCategory, deleteCategory, updateCategory } from "@/app/(app)/(pages)/actions";
import { CATEGORY_COLORS, type Category } from "@/lib/types";
import { IconCheck, IconPencil, IconPlus, IconTrash } from "./icons";
import { Button, Notice } from "./ui";

export function CategoryDot({ color, size = 8 }: { color: string; size?: number }) {
  return <span className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: color }} aria-hidden="true" />;
}

/** Pilih kategori untuk jadwal tetap, atau buat kategori baru di tempat. */
export function CategoryPicker({
  categories,
  value,
  onChange,
  onCreated,
}: {
  categories: Category[];
  value: string | null;
  onChange: (id: string | null) => void;
  onCreated: (c: Category) => void;
}) {
  const [creating, setCreating] = useState(false);

  return (
    <fieldset>
      <legend className="text-[13px] font-medium">Kategori</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        <Pill selected={value === null} onClick={() => onChange(null)}>
          Tanpa kategori
        </Pill>
        {categories.map((c) => (
          <Pill key={c.id} selected={value === c.id} onClick={() => onChange(c.id)}>
            <CategoryDot color={c.color} />
            {c.name}
          </Pill>
        ))}
        {!creating && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border border-dashed border-hairline px-3 text-[13px] text-slate transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <IconPlus size={13} /> Kategori baru
          </button>
        )}
      </div>
      {creating && (
        <CategoryEditor
          taken={categories.map((c) => c.name.toLowerCase())}
          usedColors={categories.map((c) => c.color)}
          onCancel={() => setCreating(false)}
          onSaved={(c) => {
            setCreating(false);
            onCreated(c);
            onChange(c.id);
          }}
        />
      )}
    </fieldset>
  );
}

function Pill({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-control)] border px-3 text-[13px] font-medium transition-colors ${
        selected ? "border-blue bg-blue-tint text-blue-deep" : "border-hairline text-slate hover:bg-surface-hover hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

/** Form kecil nama + warna. Dipakai untuk membuat dan mengubah kategori. */
export function CategoryEditor({
  initial,
  taken,
  usedColors = [],
  onCancel,
  onSaved,
}: {
  initial?: Category;
  taken: string[];
  /** Warna yang sudah dipakai; kategori baru memakai warna pertama yang belum terpakai. */
  usedColors?: string[];
  onCancel: () => void;
  onSaved: (c: Category) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(
    initial?.color ?? CATEGORY_COLORS.find((c) => !usedColors.includes(c)) ?? CATEGORY_COLORS[taken.length % CATEGORY_COLORS.length],
  );
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function save() {
    const n = name.trim();
    if (!n) return setError("Isi nama kategori.");
    if (taken.includes(n.toLowerCase()) && n.toLowerCase() !== initial?.name.toLowerCase()) return setError("Kategori dengan nama itu sudah ada.");
    setError("");
    start(async () => {
      if (initial) {
        const r = await updateCategory({ id: initial.id, name: n, color });
        if (!r.ok) return setError(r.error);
        onSaved({ ...initial, name: n, color });
      } else {
        const r = await createCategory({ name: n, color });
        if (!r.ok) return setError(r.error);
        onSaved(r.category);
      }
    });
  }

  return (
    <div className="mt-2.5 rounded-[var(--radius-control)] border border-hairline bg-paper p-3">
      <div className="flex items-center gap-2">
        <CategoryDot color={color} size={10} />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              save();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              onCancel();
            }
          }}
          maxLength={40}
          autoFocus
          aria-label="Nama kategori"
          placeholder="mis. Organisasi, Les, Keluarga"
          className="h-8 min-w-0 flex-1 rounded-[6px] border border-hairline bg-surface px-2.5 text-[13.5px] text-ink placeholder:text-faint focus:border-blue focus:outline-none"
        />
      </div>
      <div role="radiogroup" aria-label="Warna" className="mt-2.5 flex flex-wrap gap-1.5">
        {CATEGORY_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={color === c}
            aria-label={`Warna ${c}`}
            onClick={() => setColor(c)}
            className={`grid size-7 place-items-center rounded-full border-2 transition-transform ${color === c ? "scale-110 border-ink" : "border-transparent hover:scale-105"}`}
            style={{ background: c }}
          >
            {color === c && <IconCheck size={13} className="text-[#0b0d11]" />}
          </button>
        ))}
      </div>
      {error && (
        <div className="mt-2.5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Batal
        </Button>
        <Button type="button" size="sm" variant="primary" onClick={save} loading={pending}>
          {initial ? "Simpan" : "Buat kategori"}
        </Button>
      </div>
    </div>
  );
}

/** Kelola kategori: ubah nama/warna atau hapus. */
export function CategoryManager({ categories, onChange }: { categories: Category[]; onChange: (next: Category[], message?: string) => void }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  return (
    <section aria-labelledby="cat-title" className="rounded-[var(--radius-card)] border border-hairline bg-surface p-4">
      <h2 id="cat-title" className="text-[15px] font-semibold">
        Kategori
      </h2>
      <p className="mt-1 text-[13px] text-slate-soft">Warna kategori tampil sebagai titik di jadwal tetap dan di kalender.</p>
      <ul className="mt-3 space-y-1">
        {categories.map((c) =>
          editing === c.id ? (
            <li key={c.id}>
              <CategoryEditor
                initial={c}
                taken={categories.map((x) => x.name.toLowerCase())}
                onCancel={() => setEditing(null)}
                onSaved={(u) => {
                  setEditing(null);
                  onChange(categories.map((x) => (x.id === u.id ? u : x)), "Kategori disimpan.");
                }}
              />
            </li>
          ) : (
            <li key={c.id} className="group flex items-center gap-1.5 rounded-[6px] px-2 py-1.5 hover:bg-surface-hover">
              <CategoryDot color={c.color} size={10} />
              <button type="button" onClick={() => setEditing(c.id)} className="min-w-0 flex-1 truncate text-left text-[13px] text-ink" title="Ubah nama atau warna">
                {c.name}
              </button>
              <button
                type="button"
                onClick={() => setEditing(c.id)}
                title="Ubah"
                aria-label={`Ubah kategori ${c.name}`}
                className="grid size-7 place-items-center rounded-[6px] text-slate-soft opacity-100 transition-colors hover:bg-hairline-soft hover:text-ink sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
              >
                <IconPencil size={14} />
              </button>
              <button
                type="button"
                disabled={pending}
                title="Hapus"
                aria-label={`Hapus kategori ${c.name}`}
                onClick={() => {
                  if (!confirm(`Hapus kategori "${c.name}"? Jadwal tetap di dalamnya tidak dihapus, hanya menjadi tanpa kategori.`)) return;
                  start(async () => {
                    const r = await deleteCategory(c.id);
                    if (!r.ok) return setError(r.error);
                    onChange(
                      categories.filter((x) => x.id !== c.id),
                      r.message,
                    );
                  });
                }}
                className="grid size-7 place-items-center rounded-[6px] text-slate-soft opacity-100 transition-colors hover:bg-red-tint hover:text-red-deep sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
              >
                <IconTrash size={14} />
              </button>
            </li>
          ),
        )}
      </ul>
      {categories.length === 0 && editing !== "new" && <p className="mt-2 text-[13px] text-faint">Belum ada kategori.</p>}
      {editing === "new" ? (
        <CategoryEditor
          taken={categories.map((x) => x.name.toLowerCase())}
          usedColors={categories.map((x) => x.color)}
          onCancel={() => setEditing(null)}
          onSaved={(c) => {
            setEditing(null);
            onChange([...categories, c], `Kategori "${c.name}" dibuat.`);
          }}
        />
      ) : (
        <Button type="button" size="sm" className="mt-2" onClick={() => setEditing("new")}>
          <IconPlus size={13} /> Kategori baru
        </Button>
      )}
      {error && (
        <div className="mt-2.5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </section>
  );
}
