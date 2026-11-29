"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { IconCheck } from "./icons";
import { Button } from "./ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getPromptSnapshot() {
  return deferredPrompt;
}

function getStandaloneSnapshot() {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || Boolean(nav.standalone);
}

function getIosSnapshot() {
  if (typeof window === "undefined") return false;
  return /iPad|iPhone|iPod/.test(window.navigator.userAgent);
}

/** Mendaftarkan service worker PWA dan menangkap event install browser. */
export function PwaRegistrar() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      notify();
    };
    const onInstalled = () => {
      deferredPrompt = null;
      notify();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return null;
}

/** Kartu pemasangan aplikasi di halaman Pengaturan. */
export function PwaInstallSection() {
  const promptEvent = useSyncExternalStore(subscribe, getPromptSnapshot, () => null);
  const isStandalone = useSyncExternalStore(subscribe, getStandaloneSnapshot, () => false);
  const isIos = useSyncExternalStore(subscribe, getIosSnapshot, () => false);
  const [installing, setInstalling] = useState(false);

  async function install() {
    if (!promptEvent) return;
    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        deferredPrompt = null;
        notify();
      }
    } finally {
      setInstalling(false);
    }
  }

  return (
    <section aria-labelledby="s-pwa" className="space-y-3 border-t border-hairline pt-6">
      <h2 id="s-pwa" className="text-[15px] font-semibold">
        Aplikasi di HP &amp; perangkat
      </h2>
      {isStandalone ? (
        <p className="inline-flex items-center gap-1.5 text-[13.5px] text-green">
          <IconCheck size={15} /> FlashB sudah terpasang dan berjalan sebagai aplikasi.
        </p>
      ) : promptEvent ? (
        <div className="space-y-2.5">
          <p className="text-[13.5px] text-slate">
            Pasang FlashB ke layar utama agar terbuka layar penuh seperti aplikasi tanpa address bar browser.
          </p>
          <Button type="button" variant="primary" onClick={install} loading={installing}>
            Pasang FlashB di perangkat ini
          </Button>
        </div>
      ) : isIos ? (
        <div className="rounded-[var(--radius-card)] border border-hairline bg-surface p-3.5 text-[13.5px] leading-relaxed text-slate">
          Untuk memasang di iPhone/iPad (Safari): ketuk tombol <b className="font-semibold text-ink">Bagikan</b> di bagian bawah layar, lalu pilih{" "}
          <b className="font-semibold text-ink">Tambahkan ke Layar Utama</b>.
        </div>
      ) : (
        <div className="rounded-[var(--radius-card)] border border-hairline bg-surface p-3.5 text-[13.5px] leading-relaxed text-slate">
          Buka FlashB di Chrome/Edge (Android atau desktop) lalu pilih menu browser →{" "}
          <b className="font-semibold text-ink">Instal aplikasi</b> / <b className="font-semibold text-ink">Tambahkan ke layar utama</b> agar bisa dibuka langsung tanpa browser.
        </div>
      )}
    </section>
  );
}
