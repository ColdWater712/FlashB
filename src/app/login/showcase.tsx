/**
 * Sisi kanan halaman masuk: suasana malam (video Mixkit, lihat public/media/SOURCES.md)
 * dengan headline yang terpusat simetris.
 */
export function LoginShowcase() {
  return (
    <aside
      aria-label="Pratinjau kalender FlashB"
      className="relative isolate flex min-h-[520px] flex-col justify-center overflow-hidden border-t border-hairline bg-mist px-6 py-10 sm:px-10 sm:py-12 lg:sticky lg:top-0 lg:h-dvh lg:border-l lg:border-t-0 lg:px-12"
    >
      <video
        className="pointer-events-none absolute inset-0 -z-20 size-full object-cover opacity-55"
        src="/media/login-study-night.mp4"
        poster="/media/login-study-night.jpg"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(11,13,17,0.72)_0%,rgba(11,13,17,0.58)_42%,rgba(11,13,17,0.96)_88%,#0b0d11_100%)]" />

      {/* Headline dan pratinjau kalender terpusat secara vertikal agar simetris dengan form kiri */}
      <div className="mx-auto w-full max-w-[520px] text-center">
        <p className="text-[24px] font-medium leading-[1.2] tracking-[-0.015em] text-balance text-ink sm:text-[32px]">
          Minggu sudah tersusun, lalu ada rapat mendadak?
        </p>
        <p className="mx-auto mt-3 max-w-[460px] text-[15px] leading-6 text-slate">
          FlashB menggeser tugas yang tertabrak ke slot kosong sebelum deadline, lengkap dengan pratinjau sebelum diterapkan.
        </p>
      </div>

    </aside>
  );
}
