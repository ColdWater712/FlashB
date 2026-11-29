import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Pengaturan" };

export default function Page() {
  return <ComingSoon title="Pengaturan" description="Mode AI, jeda istirahat antar tugas, dan tes koneksi AI. Halaman ini dibangun di tahap berikutnya." />;
}
