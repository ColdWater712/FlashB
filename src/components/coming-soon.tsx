import Link from "next/link";
import { MobileMenuButton } from "./app-shell";

/** Halaman yang belum dibangun pada tahap ini (DPPL §6.3 C–F). */
export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-hairline px-3 sm:px-5">
        <MobileMenuButton />
        <h1 className="text-[18px] font-semibold tracking-tight">{title}</h1>
      </header>
      <div className="flex flex-1 items-start justify-center overflow-y-auto px-6 py-16">
        <div className="max-w-[440px]">
          <h2 className="text-[16px] font-semibold">Halaman ini belum tersedia</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-slate">{description}</p>
          <Link href="/dashboard" className="mt-5 inline-flex h-9 items-center rounded-[var(--radius-control)] bg-blue px-3.5 text-[14px] font-medium text-white hover:bg-blue-deep">
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    </>
  );
}
