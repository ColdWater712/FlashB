"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Sisi kanan halaman masuk: suasana malam (video Mixkit, lihat public/media/SOURCES.md)
 * dengan potongan time-grid kalender FlashB nyata yang muncul dari tepi bawah.
 */
export function LoginShowcase() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (mq.matches) {
        video.current?.pause();
        setPlaying(false);
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  function toggleVideo() {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  }

  return (
    <aside
      aria-label="Pratinjau kalender FlashB"
      className="relative isolate flex min-h-[480px] flex-col justify-between overflow-hidden border-t border-hairline bg-mist px-6 pt-8 sm:px-10 sm:pt-10 lg:sticky lg:top-0 lg:h-dvh lg:border-l lg:border-t-0 lg:px-12 lg:pt-12"
    >
      <video
        ref={video}
        className="absolute inset-0 -z-20 size-full object-cover opacity-55"
        src="/media/login-study-night.mp4"
        poster="/media/login-study-night.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
      />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,13,17,0.72)_0%,rgba(11,13,17,0.58)_42%,rgba(11,13,17,0.96)_88%,#0b0d11_100%)]" />

      {/* Baris atas: kontrol video tenang di pojok kanan */}
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={toggleVideo}
          className="h-7 rounded-[6px] border border-hairline bg-mist/70 px-2.5 text-[12px] text-slate-soft transition-colors hover:border-faint hover:text-ink"
        >
          {playing ? "Jeda latar" : "Putar latar"}
        </button>
      </div>

      {/* Headline tenang di ruang lapang atas */}
      <div className="my-8 max-w-[460px] lg:my-auto">
        <p className="text-[24px] font-medium leading-[1.2] tracking-[-0.015em] text-balance text-ink sm:text-[32px]">
          Minggu sudah tersusun, lalu ada rapat mendadak?
        </p>
        <p className="mt-3 text-[15px] leading-6 text-slate">
          FlashB menggeser tugas yang tertabrak ke slot kosong sebelum deadline, lengkap dengan pratinjau sebelum diterapkan.
        </p>
      </div>

      {/* Potongan nyata time-grid kalender FlashB — naik dari tepi bawah panel */}
      <div
        aria-hidden="true"
        className="w-full max-w-[560px] overflow-hidden rounded-t-[14px] border border-b-0 border-hairline bg-paper shadow-[var(--shadow-pop)]"
      >
        {/* Header minggu */}
        <div className="flex items-center justify-between border-b border-hairline bg-mist px-4 py-2.5 text-[12px]">
          <span className="tabular font-medium text-ink">Desember 2026</span>
          <span className="tabular text-slate-soft">1 – 3 Des · WIB</span>
        </div>

        {/* Header kolom hari */}
        <div className="grid grid-cols-[48px_repeat(3,minmax(0,1fr))] border-b border-hairline text-[12px]">
          <div className="border-r border-hairline-soft" />
          <div className="flex items-baseline gap-1.5 border-r border-hairline-soft px-2.5 py-2">
            <span className="text-slate-soft">Sel</span>
            <span className="tabular inline-flex size-5 items-center justify-center rounded-full bg-blue text-[11px] font-medium text-white">1</span>
          </div>
          <div className="flex items-baseline gap-1.5 border-r border-hairline-soft px-2.5 py-2">
            <span className="text-slate-soft">Rab</span>
            <span className="tabular font-medium text-ink">2</span>
          </div>
          <div className="flex items-baseline gap-1.5 px-2.5 py-2">
            <span className="text-slate-soft">Kam</span>
            <span className="tabular font-medium text-ink">3</span>
          </div>
        </div>

        {/* Grid jam 08:00–13:00 (5 jam × 44px = 220px) */}
        <div className="relative grid h-[220px] grid-cols-[48px_repeat(3,minmax(0,1fr))]">
          {/* Sumbu jam */}
          <div className="tabular relative border-r border-hairline-soft text-right text-[11px] text-faint">
            {["08:00", "09:00", "10:00", "11:00", "12:00"].map((h, i) => (
              <span key={h} className="absolute right-2 -translate-y-1/2" style={{ top: i * 44 + 10 }}>
                {h}
              </span>
            ))}
          </div>

          {/* 3 kolom hari dengan garis jam tipis */}
          {[0, 1, 2].map((col) => (
            <div key={col} className={`relative ${col < 2 ? "border-r border-hairline-soft" : ""}`}>
              {[1, 2, 3, 4].map((row) => (
                <div key={row} className="absolute inset-x-0 border-t border-hairline-soft" style={{ top: row * 44 }} />
              ))}

              {/* Selasa: Kuliah RPL (08-10), Rapat dosen mendadak (10-12), bayangan slot lama (12-13) */}
              {col === 0 && (
                <>
                  <div className="absolute inset-x-1 top-[4px] h-[80px] rounded-[6px] border-l-2 border-slate-soft/60 bg-surface px-2 py-1.5">
                    <p className="truncate text-[12px] font-medium leading-4 text-ink">Kuliah RPL</p>
                    <p className="tabular mt-0.5 text-[11px] text-slate-soft">08:00–10:00</p>
                  </div>
                  <div className="absolute inset-x-1 top-[92px] h-[80px] rounded-[6px] border-l-2 border-red bg-red-tint/70 px-2 py-1.5">
                    <p className="truncate text-[12px] font-medium leading-4 text-ink">Rapat dosen</p>
                    <p className="tabular mt-0.5 text-[11px] text-red-deep">10:00–12:00</p>
                  </div>
                  <div className="absolute inset-x-1 top-[178px] h-[36px] rounded-[6px] border border-dashed border-hairline px-2 py-1">
                    <p className="truncate text-[11px] text-faint line-through">Laporan Akhir</p>
                  </div>
                </>
              )}

              {/* Rabu: Basis Data (08-10), Laporan Akhir dipindah rapi (10:30-12:30) */}
              {col === 1 && (
                <>
                  <div className="absolute inset-x-1 top-[4px] h-[80px] rounded-[6px] border-l-2 border-slate-soft/60 bg-surface px-2 py-1.5">
                    <p className="truncate text-[12px] font-medium leading-4 text-ink">Basis Data</p>
                    <p className="tabular mt-0.5 text-[11px] text-slate-soft">08:00–10:00</p>
                  </div>
                  <div className="absolute inset-x-1 top-[112px] h-[82px] rounded-[6px] border-l-2 border-blue bg-blue-wash px-2 py-1.5">
                    <p className="truncate text-[12px] font-medium leading-4 text-ink">Laporan Akhir</p>
                    <p className="tabular mt-0.5 text-[11px] text-blue-deep">10:30–12:30</p>
                  </div>
                </>
              )}

              {/* Kamis: Praktikum (09-11), slot kosong tenang */}
              {col === 2 && (
                <div className="absolute inset-x-1 top-[48px] h-[80px] rounded-[6px] border-l-2 border-slate-soft/60 bg-surface px-2 py-1.5">
                  <p className="truncate text-[12px] font-medium leading-4 text-ink">Praktikum</p>
                  <p className="tabular mt-0.5 text-[11px] text-slate-soft">09:00–11:00</p>
                </div>
              )}
            </div>
          ))}

          {/* Garis waktu sekarang (09:40) di kolom Selasa */}
          <div className="pointer-events-none absolute left-[48px] top-[76px] right-0 flex items-center">
            <span className="-ml-1 size-2 rounded-full bg-blue" />
            <span className="h-px flex-1 bg-blue/60" />
          </div>
        </div>

        {/* Strip ringkasan tenang (menyerupai strip bawah Dashboard FlashB) */}
        <div className="flex items-center justify-between gap-3 border-t border-hairline bg-mist px-4 py-2.5 text-[12px] text-slate">
          <span className="truncate">Laporan Akhir digeser ke Rab 10:30 · sebelum deadline</span>
          <span className="shrink-0 text-slate-soft">Bisa Undo</span>
        </div>
      </div>
    </aside>
  );
}
