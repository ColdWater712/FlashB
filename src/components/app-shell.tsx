"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { signOut } from "@/app/login/actions";
import { IconCalendar, IconHistory, IconList, IconLogout, IconMenu, IconRepeat, IconSettings, IconX, Logo } from "./icons";

const NAV = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Jadwal", icon: IconCalendar },
  { href: "/tasks", label: "Tugas", shortLabel: "Tugas", icon: IconList },
  { href: "/routines", label: "Jadwal Tetap", shortLabel: "Tetap", icon: IconRepeat },
  { href: "/history", label: "Riwayat", shortLabel: "Riwayat", icon: IconHistory },
  { href: "/settings", label: "Pengaturan", shortLabel: "Akun", icon: IconSettings },
];

export function AppShell({
  user,
  sidebar,
  children,
}: {
  user: { name: string; email: string };
  sidebar?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const panel = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center gap-2 px-5 text-[16px] font-semibold leading-none text-ink">
        <Logo size={22} />
        <span>FlashB</span>
      </div>
      <nav aria-label="Navigasi utama" className="px-3">
        <ul className="space-y-1">
          {NAV.map(({ href, label, icon: I }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex h-9 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[14px] transition-colors ${
                    active ? "bg-blue-tint font-medium text-blue-deep" : "text-slate hover:bg-hairline-soft hover:text-ink"
                  }`}
                >
                  <I size={16} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-6 min-h-0 flex-1 overflow-y-auto px-3 pb-4">{sidebar}</div>
      <div className="pb-safe flex items-center gap-2 border-t border-hairline px-4 py-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue-tint text-[13px] font-medium text-blue-deep" aria-hidden="true">
          {(user.name || user.email).slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-medium text-ink">{user.name || "Akun saya"}</span>
          <span className="block truncate text-[12px] text-slate-soft">{user.email}</span>
        </span>
        <form action={signOut}>
          <button type="submit" title="Keluar" aria-label="Keluar" className="grid size-8 place-items-center rounded-[var(--radius-control)] text-slate-soft hover:bg-hairline-soft hover:text-ink">
            <IconLogout size={16} />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="hidden w-[260px] shrink-0 border-r border-hairline bg-mist lg:block">{panel}</aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/60" aria-label="Tutup menu" onClick={() => setOpen(false)} />
          <aside className="drawer-in absolute inset-y-0 left-0 w-[280px] border-r border-hairline bg-mist shadow-[var(--shadow-pop)]">
            <button onClick={() => setOpen(false)} aria-label="Tutup menu" className="absolute right-3 top-4 grid size-8 place-items-center rounded-[var(--radius-control)] text-slate hover:bg-hairline-soft">
              <IconX />
            </button>
            {panel}
          </aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileMenuContext.Provider value={() => setOpen(true)}>{children}</MobileMenuContext.Provider>
        <nav aria-label="Navigasi ponsel" className="pb-safe shrink-0 border-t border-hairline bg-mist lg:hidden">
          <ul className="grid grid-cols-5">
            {NAV.map(({ href, shortLabel, icon: I }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] transition-colors ${
                      active ? "font-semibold text-blue-deep" : "text-slate-soft active:text-ink"
                    }`}
                  >
                    <I size={19} />
                    <span className="truncate">{shortLabel}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}

const MobileMenuContext = createContext<() => void>(() => {});

export function MobileMenuButton() {
  const openMenu = useContext(MobileMenuContext);
  return (
    <button onClick={openMenu} aria-label="Buka menu" className="grid size-9 place-items-center rounded-[var(--radius-control)] text-slate hover:bg-hairline-soft lg:hidden">
      <IconMenu size={18} />
    </button>
  );
}
