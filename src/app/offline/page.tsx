"use client";

import { Logo } from "@/components/icons";
import { Button } from "@/components/ui";

export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5 py-10 text-ink">
      <div className="w-full max-w-[380px] rounded-[var(--radius-card)] border border-hairline bg-surface p-6 text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-[12px] bg-mist">
          <Logo size={28} />
        </div>
        <h1 className="text-[18px] font-semibold tracking-tight">Sedang tidak terhubung</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-slate">
          FlashB membutuhkan koneksi internet untuk memuat dan menyinkronkan jadwal Anda. Periksa koneksi lalu coba lagi.
        </p>
        <div className="mt-5 flex justify-center">
          <Button variant="primary" onClick={() => window.location.reload()}>
            Coba lagi
          </Button>
        </div>
      </div>
    </main>
  );
}
