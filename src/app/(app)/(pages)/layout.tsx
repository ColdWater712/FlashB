import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { DashboardSkeleton } from "@/components/dashboard/skeleton";
import { getUser } from "@/lib/supabase/server";

export default function PagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const { user } = await getUser();
  if (!user) redirect("/login");
  return <AppShell user={{ name: (user.user_metadata?.name as string) ?? "", email: user.email ?? "" }}>{children}</AppShell>;
}
