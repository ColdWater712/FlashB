/** Kerangka saat data jadwal dimuat (Suspense fallback). */
export function DashboardSkeleton() {
  return (
    <div className="flex h-dvh overflow-hidden" aria-busy="true" aria-label="Memuat jadwal">
      <aside className="hidden w-[260px] shrink-0 border-r border-hairline bg-mist p-5 lg:block">
        <div className="h-5 w-24 rounded bg-hairline" />
        <div className="mt-8 space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="h-4 w-32 rounded bg-hairline-soft" />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-16 items-center border-b border-hairline px-5">
          <div className="h-5 w-48 rounded bg-hairline-soft" />
        </div>
        <div className="grid flex-1 grid-cols-7 divide-x divide-hairline-soft">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="p-3">
              <div className="mx-auto h-8 w-8 rounded-full bg-hairline-soft" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
