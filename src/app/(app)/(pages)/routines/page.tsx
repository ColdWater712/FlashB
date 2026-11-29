import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Rutinitas" };

export default function Page() {
  return <ComingSoon title="Rutinitas" description="Atur jadwal tetap seperti kuliah, kerja, dan ibadah, beserta jam tidur dan jam fokus. Halaman ini dibangun di tahap berikutnya." />;
}
