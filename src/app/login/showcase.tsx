"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Sisi kanan halaman masuk: video latar (Mixkit, lihat public/media/SOURCES.md)
 * dan demo interaktif penjadwalan ulang di atasnya. Data demo sintetis.
 */
export function LoginShowcase() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(true);
  const [step, setStep] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setReduced(mq.matches);
      if (mq.matches) {
        video.current?.pause();
        setPlaying(false);
        setStep(3);
      }
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Urutan demo: minggu normal → kegiatan mendadak masuk → tugas bergeser → deadline aman.
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => setStep((s) => (s + 1) % 5), step === 4 ? 2600 : 1500);
    return () => clearTimeout(t);
  }, [step, reduced]);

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

  const sudden = step >= 1;
  const moved = step >= 2;
  const safe = step >= 3;

  return (
    <aside
      aria-label="Cara kerja FlashB"
      className="relative isolate flex min-h-[420px] flex-col overflow-hidden border-t border-hairline bg-mist lg:sticky lg:top-0 lg:h-dvh lg:border-l lg:border-t-0"
    >
      <video
        ref={video}
        className="absolute inset-0 -z-20 size-full object-cover"
        src="/media/login-study-night.mp4"
        poster="/media/login-study-night.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
      />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,13,17,0.45)_0%,rgba(11,13,17,0.72)_50%,rgba(11,13,17,0.94)_100%)] lg:bg-[linear-gradient(90deg,rgba(11,13,17,0.88)_0%,rgba(11,13,17,0.45)_48%,rgba(11,13,17,0.72)_100%)]" />

      <div className="flex flex-1 flex-col justify-end p-6 sm:p-8 lg:p-12">
        <div className="max-w-[460px]">
          <p className="text-[24px] font-medium leading-[1.2] tracking-[-0.015em] text-balance text-ink sm:text-[32px]">
            Minggu sudah tersusun, lalu ada rapat mendadak?
          </p>
          <p className="mt-3 text-[15px] leading-6 text-slate">
            Tekan satu tombol. FlashB memindahkan tugas yang tertabrak ke slot kosong tanpa melewati deadline, dan Anda melihat perubahannya dulu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStep(reduced ? 3 : 1)}
          className="group mt-6 w-full max-w-[460px] rounded-[16px] border border-ink/10 bg-paper/85 p-4 text-left shadow-[var(--shadow-pop)] backdrop-blur-md transition-colors hover:border-ink/20"
          aria-label="Putar ulang demo penjadwalan ulang"
        >
          <div className="flex items-center justify-between text-[12px] leading-4 text-slate-soft">
            <span className="tabular">Sel 1 – Rab 2 Des</span>
            <span className="opacity-0 transition-opacity duration-200 group-hover:opacity-100">Klik untuk putar ulang</span>
          </div>
          <div className="relative mt-3 grid h-40 grid-cols-2 gap-2">
            {["Selasa", "Rabu"].map((d) => (
              <div key={d} className="rounded-[8px] border border-hairline-soft bg-paper/60 px-2 pt-2 text-[12px] leading-4 text-slate-soft">
                {d}
              </div>
            ))}
            <Chip className="left-2 top-[36px] w-[calc(50%-20px)] bg-fixed text-slate" label="Kuliah RPL" time="08:00–10:00" />
            <Chip className="left-[calc(50%+12px)] top-[36px] w-[calc(50%-20px)] bg-fixed text-slate" label="Kuliah Basis Data" time="08:00–10:00" />
            {/* Kegiatan mendadak */}
            <Chip
              className={`left-2 top-[96px] w-[calc(50%-20px)] bg-red-tint text-red-deep ring-1 ring-red transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                sudden ? "scale-100 opacity-100" : "scale-95 opacity-0"
              }`}
              label="Rapat dosen"
              time="10:00–12:00 · mendadak"
              strong
            />
            {/* Tugas yang bergeser (transform GPU, tanpa animasi properti layout) */}
            <Chip
              className={`left-2 top-[96px] w-[calc(50%-20px)] transition-[transform,opacity,background-color,color,box-shadow] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                moved
                  ? "translate-x-[calc(100%+24px)] bg-amber-tint text-amber-ink ring-1 ring-amber-line"
                  : sudden
                    ? "translate-x-1 bg-blue-tint text-blue-deep opacity-60"
                    : "translate-x-0 bg-blue-tint text-blue-deep"
              }`}
              label="Laporan Akhir"
              time={moved ? "10:30–12:30 · dipindah" : "10:00–12:00"}
            />
          </div>
          <p
            className={`mt-3 flex items-center gap-2 text-[13px] font-medium leading-5 transition-opacity duration-300 ${
              safe ? "text-green opacity-100" : "text-slate-soft opacity-80"
            }`}
            aria-live="polite"
          >
            <span className={`size-2 shrink-0 rounded-full ${safe ? "bg-green" : sudden ? "bg-red" : "bg-faint"}`} aria-hidden="true" />
            {safe ? "Semua deadline aman · Laporan Akhir selesai sebelum Rab 23:59" : sudden ? "Rapat dosen bertabrakan dengan Laporan Akhir…" : "Minggu ini sesuai rencana"}
          </p>
        </button>

        <div className="mt-4 flex items-center justify-between gap-3 text-[12px] leading-4 text-slate-soft">
          <span>Video: Mixkit · data demo contoh</span>
          <button
            type="button"
            onClick={toggleVideo}
            className="h-7 rounded-[6px] border border-ink/15 bg-mist/60 px-2.5 text-[12px] text-slate backdrop-blur transition-colors hover:bg-mist/85 hover:text-ink"
          >
            {playing ? "Jeda video" : "Putar video"}
          </button>
        </div>
      </div>
    </aside>
  );
}

function Chip({ className, label, time, strong }: { className: string; label: string; time: string; strong?: boolean }) {
  return (
    <span className={`absolute h-[52px] overflow-hidden rounded-[6px] px-2 py-1.5 text-[12px] leading-4 ${className}`}>
      <span className={`block truncate ${strong ? "font-semibold" : "font-medium"}`}>{label}</span>
      <span className="tabular block truncate opacity-80">{time}</span>
    </span>
  );
}
