import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthForm } from "./auth-form";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string; error?: string }>;
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
          <Logo />
          FlashB
        </div>
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-12">
          <Suspense fallback={<div className="h-[420px]" aria-busy="true" />}>
            <LoginBody searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="text-[12.5px] text-faint">Waktu ditampilkan dalam zona waktu Anda (default Asia/Jakarta).</p>
      </section>
      <WeekPreview />
    </main>
  );
}

async function LoginBody({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string; error?: string }> }) {
  const params = await searchParams;
  const mode = params.mode === "daftar" ? "daftar" : "masuk";
  return (
    <>
      <h1 className="text-[26px] font-semibold tracking-tight text-balance">
        {mode === "daftar" ? "Buat akun FlashB" : "Masuk ke FlashB"}
      </h1>
      <p className="mt-2 text-[15px] text-slate">
        {mode === "daftar"
          ? "Susun minggu Anda sekali, lalu biarkan FlashB menggeser jadwal saat ada kegiatan mendadak."
          : "Lanjutkan jadwal minggu ini dari tempat Anda berhenti."}
      </p>
      {!isSupabaseConfigured && (
        <p role="status" className="mt-6 rounded-[var(--radius-control)] border border-amber-line bg-amber-tint px-3.5 py-3 text-[13.5px] text-amber-ink">
          Supabase belum terhubung. Salin <code className="font-mono">.env.example</code> menjadi{" "}
          <code className="font-mono">.env.local</code>, isi URL dan kunci proyek Supabase, lalu jalankan ulang server.
        </p>
      )}
      {params.error === "konfirmasi" && (
        <p role="alert" className="mt-6 rounded-[var(--radius-control)] border border-red bg-red-tint px-3.5 py-3 text-[13.5px] text-red-deep">
          Tautan konfirmasi tidak valid atau sudah kedaluwarsa. Daftar ulang atau masuk jika akun sudah aktif.
        </p>
      )}
      <AuthForm key={mode} mode={mode} next={params.next ?? ""} />
    </>
  );
}

function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
      <rect x="1" y="3" width="20" height="18" rx="4" fill="var(--color-blue)" />
      <rect x="1" y="3" width="20" height="5" rx="2" fill="var(--color-blue-deep)" />
      <path d="M12.5 9.5 8 15h3.5l-1 4 4.5-5.5h-3.5z" fill="#fff" />
    </svg>
  );
}

/** Pratinjau statis minggu contoh: menunjukkan cara kerja penjadwalan ulang. Data sintetis. */
function WeekPreview() {
  const days = ["Sen 30", "Sel 1", "Rab 2", "Kam 3", "Jum 4"];
  type Chip = { day: number; start: number; len: number; label: string; kind: "fixed" | "task" | "sudden" | "moved" };
  const chips: Chip[] = [
    { day: 0, start: 0, len: 4, label: "Kuliah Basis Data", kind: "fixed" },
    { day: 1, start: 0, len: 4, label: "Kuliah RPL", kind: "fixed" },
    { day: 2, start: 0, len: 4, label: "Kuliah Basis Data", kind: "fixed" },
    { day: 3, start: 0, len: 4, label: "Kuliah Statistika", kind: "fixed" },
    { day: 0, start: 5, len: 4, label: "Riset Jurnal", kind: "task" },
    { day: 1, start: 4, len: 4, label: "Rapat dosen pembimbing", kind: "sudden" },
    { day: 2, start: 5, len: 5, label: "Laporan Akhir · dipindah dari Sel", kind: "moved" },
    { day: 0, start: 10, len: 4, label: "Coding Tugas Besar", kind: "task" },
    { day: 1, start: 10, len: 4, label: "Coding Tugas Besar", kind: "task" },
    { day: 3, start: 9, len: 4, label: "Belajar UI", kind: "task" },
    { day: 4, start: 6, len: 4, label: "Shift kerja", kind: "fixed" },
  ];
  const style: Record<Chip["kind"], string> = {
    fixed: "bg-fixed text-slate",
    task: "bg-blue-tint text-blue-deep",
    sudden: "bg-red-tint text-red-deep font-semibold",
    moved: "bg-amber-tint text-amber-ink ring-1 ring-amber-line",
  };
  return (
    <aside aria-label="Contoh minggu yang disusun FlashB" className="hidden border-l border-hairline bg-mist p-10 lg:flex lg:flex-col lg:justify-center">
      <div className="mx-auto w-full max-w-[640px]">
        <p className="text-[13px] font-medium text-slate-soft">Contoh minggu · 30 Nov – 4 Des 2026</p>
        <div className="mt-3 overflow-hidden rounded-[var(--radius-card)] border border-hairline bg-paper">
          <div className="grid grid-cols-[44px_repeat(5,1fr)] border-b border-hairline text-[12px] text-slate-soft">
            <span />
            {days.map((d, i) => (
              <span key={d} className={`px-2 py-2 ${i === 1 ? "font-semibold text-blue" : ""}`}>{d}</span>
            ))}
          </div>
          <div className="relative grid grid-cols-[44px_repeat(5,1fr)]" style={{ gridTemplateRows: "repeat(14, 22px)" }}>
            {Array.from({ length: 7 }, (_, h) => (
              <span key={h} className="tabular col-start-1 border-t border-hairline-soft px-1.5 text-[10.5px] text-faint" style={{ gridRow: `${h * 2 + 1} / span 2` }}>
                {String(8 + h).padStart(2, "0")}:00
              </span>
            ))}
            {chips.map((c, i) =>
              (
                <span
                  key={i}
                  className={`m-[2px] overflow-hidden rounded-[var(--radius-chip)] px-1.5 py-1 text-[11px] leading-tight ${style[c.kind]}`}
                  style={{ gridColumn: c.day + 2, gridRow: `${c.start + 1} / span ${c.len}` }}
                >
                  {c.label}
                </span>
              ),
            )}
          </div>
        </div>
        <p className="mt-4 max-w-[52ch] text-[14px] leading-relaxed text-slate">
          Rapat mendadak Selasa 10:00 menggeser <b className="font-semibold text-ink">Laporan Akhir</b> ke Rabu 10:30, masih sebelum
          deadline Rabu 23:59. Anda melihat perubahannya dulu, baru menyetujuinya.
        </p>
      </div>
    </aside>
  );
}
