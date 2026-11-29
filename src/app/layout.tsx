import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FlashB", template: "%s · FlashB" },
  description: "Asisten penjadwalan 1–7 hari yang menyusun ulang jadwal saat ada kegiatan mendadak.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
