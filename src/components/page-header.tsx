import { MobileMenuButton } from "./app-shell";

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-hairline px-3 py-3 sm:px-5">
      <MobileMenuButton />
      <div className="min-w-0 flex-1">
        <h1 className="text-[18px] font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-[13px] text-slate-soft">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
