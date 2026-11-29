import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DashboardSkeleton } from "@/components/dashboard/skeleton";
import { PreviewClient } from "./preview-client";

/** Pratinjau UI Dashboard dengan data contoh (sintetis), hanya saat `npm run dev`. Tidak butuh Supabase. */
export default function DevPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <PreviewClient />
    </Suspense>
  );
}
