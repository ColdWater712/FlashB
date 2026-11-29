import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Riwayat" };

export default function Page() {
  return <ComingSoon title="Riwayat" description="Riwayat lengkap penyesuaian jadwal dengan rollback. Untuk sekarang, penyesuaian terakhir bisa dilihat dan dibatalkan dari panel bawah Dashboard." />;
}
