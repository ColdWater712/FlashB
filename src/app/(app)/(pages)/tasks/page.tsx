import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Tugas" };

export default function Page() {
  return <ComingSoon title="Tugas" description="Kelola semua target dengan filter dan sortir. Untuk sekarang, tambah tugas dan lihat daftar target dari Dashboard." />;
}
