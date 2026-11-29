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
    <aside aria-label="Cara kerja FlashB" className="relative isolate flex flex-col overflow-hidden bg-mist max-lg:h-[300px] lg:sticky lg:top-0 lg:h-dvh">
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
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,13,17,0.25)_0%,rgba(11,13,17,0.55)_55%,rgba(11,13,17,0.92)_100%)] lg:bg-[linear-gradient(90deg,rgba(11,13,17,0.85)_0%,rgba(11,13,17,0.35)_45%,rgba(11,13,17,0.6)_100%)]" />

      <div className="flex flex-1 flex-col justify-end p-5 sm:p-8 lg:p-12">
        <div className="max-w-[460px] max-lg:hidden">
          <p className="text-[30px] font-semibold leading-tight tracking-tight text-balance text-white">
            Minggu sudah tersusun, lalu ada rapat mendadak?
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-[#d5dae2]">
            Tekan satu tombol. FlashB memindahkan tugas yang tertabrak ke slot kosong tanpa melewati deadline, dan Anda melihat perubahannya dulu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setStep(reduced ? 3 : 1)}
          className="group mt-6 w-full max-w-[460px] rounded-[12px] border border-white/10 bg-[#101318]/80 p-4 text-left shadow-[var(--shadow-pop)] backdrop-blur-md transition-colors hover:border-white/20 max-lg:hidden"
          aria-label="Putar ulang demo penjadwalan ulang"
        >
          <div className="flex items-center justify-between text-[12px] text-slate-soft">
            <span className="tabular">Sel 1 – Rab 2 Des</span>
            <span className="opacity-0 transition-opacity group-hover:opacity-100">Klik untuk putar ulang</span>
          </div>
          <div className="relative mt-3 grid h-[148px] grid-cols-2 gap-2">
            {["Selasa", "Rabu"].map((d) => (
              <div key={d} className="rounded-[8px] border border-hairline-soft bg-paper/60 px-2 pt-1.5 text-[11.5px] text-slate-soft">
                {d}
              </div>
            ))}
            <Chip className="left-[2%] top-[22%] w-[46%] bg-fixed text-slate" label="Kuliah RPL" time="08:00–10:00" />
            <Chip className="left-[52%] top-[22%] w-[46%] bg-fixed text-slate" label="Kuliah Basis Data" time="08:00–10:00" />
            {/* Kegiatan mendadak */}
            <Chip
              className={`left-[2%] top-[58%] w-[46%] bg-red-tint text-red-deep ring-1 ring-red transition-all duration-500 ${sudden ? "scale-100 opacity-100" : "scale-90 opacity-0"}`}
              label="Rapat dosen"
              time="10:00–12:00 · mendadak"
              strong
            />
            {/* Tugas yang bergeser */}
            <Chip
              className={`w-[46%] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                moved ? "left-[52%] top-[58%] bg-amber-tint text-amber-ink ring-1 ring-amber-line" : "left-[2%] top-[58%] bg-blue-tint text-blue-deep"
              } ${sudden && !moved ? "translate-x-1 opacity-60" : ""}`}
              label="Laporan Akhir"
              time={moved ? "10:30–12:30 · dipindah" : "10:00–12:00"}
            />
          </div>
          <p
            className={`mt-3 flex items-center gap-2 text-[13px] font-medium transition-opacity duration-500 ${safe ? "text-green opacity-100" : "text-slate-soft opacity-70"}`}
            aria-live="polite"
          >
            <span className={`size-2 rounded-full ${safe ? "bg-green" : sudden ? "bg-red" : "bg-faint"}`} aria-hidden="true" />
            {safe ? "Semua deadline aman · Laporan Akhir selesai sebelum Rab 23:59" : sudden ? "Rapat dosen bertabrakan dengan Laporan Akhir…" : "Minggu ini sesuai rencana"}
          </p>
        </button>

        <div className="mt-4 flex items-center justify-between gap-3 text-[11.5px] text-[#aeb5bf]">
          <span>Video: Mixkit · data demo contoh</span>
          <button
            type="button"
            onClick={toggleVideo}
            className="rounded-[6px] border border-white/15 bg-black/30 px-2 py-1 text-[#d5dae2] backdrop-blur hover:bg-black/50"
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
    <span className={`absolute h-[34%] overflow-hidden rounded-[6px] px-2 py-1 text-[11.5px] leading-tight ${className}`}>
      <span className={`block truncate ${strong ? "font-semibold" : "font-medium"}`}>{label}</span>
      <span className="tabular block truncate opacity-80">{time}</span>
    </span>
  );
}
