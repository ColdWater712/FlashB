import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "FlashB", template: "%s · FlashB" },
  description: "Asisten penjadwalan 1–7 hari yang menyusun ulang jadwal saat ada kegiatan mendadak.",
  applicationName: "FlashB",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "FlashB",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0d11",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <PwaRegistrar />
        {children}
      </body>
    </html>
  );
}
