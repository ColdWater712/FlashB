import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/icons";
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
        <div className="flex items-center gap-2 text-[16px] font-semibold leading-none text-ink">
          <Logo size={22} />
          <span>FlashB</span>
        </div>
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-12">
          <Suspense fallback={<div className="h-[400px]" aria-busy="true" />}>
            <LoginBody searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="text-[12px] leading-4 text-faint">Waktu ditampilkan dalam zona waktu Anda (default Asia/Jakarta)</p>
      </section>
      <LoginShowcase />
    </main>
  );
}

async function LoginBody({ searchParams }: { searchParams: Promise<{ mode?: string; next?: string; error?: string }> }) {
  const params = await searchParams;
  const mode = params.mode === "daftar" ? "daftar" : "masuk";
  return (
    <>
      <h1 className="text-[28px] font-medium leading-[1.15] tracking-[-0.015em] text-balance text-ink">
        {mode === "daftar" ? "Buat akun FlashB" : "Masuk ke FlashB"}
      </h1>
      <p className="mt-2 text-[15px] leading-[1.5] text-slate">
        {mode === "daftar"
          ? "Susun minggu Anda sekali, biarkan FlashB menggeser jadwal saat ada kegiatan mendadak"
          : "Lanjutkan jadwal minggu ini dari tempat Anda berhenti"}
      </p>
      {!isSupabaseConfigured && (
        <p role="status" className="mt-6 rounded-[var(--radius-control)] border border-amber-line bg-amber-tint px-4 py-3 text-[13px] leading-5 text-amber-ink">
          Supabase belum terhubung. Salin <code className="font-mono">.env.example</code> menjadi{" "}
          <code className="font-mono">.env.local</code>, isi URL dan kunci proyek Supabase, lalu jalankan ulang server.
        </p>
      )}
      {params.error === "konfirmasi" && (
        <p role="alert" className="mt-6 rounded-[var(--radius-control)] border border-red bg-red-tint px-4 py-3 text-[13px] leading-5 text-red-deep">
          Tautan konfirmasi tidak valid atau sudah kedaluwarsa. Daftar ulang atau masuk jika akun sudah aktif.
        </p>
      )}
      <AuthForm key={mode} mode={mode} next={params.next ?? ""} />
    </>
  );
}
