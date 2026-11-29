import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { AuthForm } from "./auth-form";
import { LoginShowcase } from "./showcase";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string; error?: string }>;
}) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <section className="flex flex-col px-6 py-8 sm:px-12 lg:min-h-dvh">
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
      <div className="max-lg:order-first">
        <LoginShowcase />
      </div>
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
      <rect x="1" y="3" width="20" height="5" rx="2" fill="#2a5fc8" />
      <path d="M12.5 9.5 8 15h3.5l-1 4 4.5-5.5h-3.5z" fill="#fff" />
    </svg>
  );
}
