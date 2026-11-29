"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "./actions";

const field =
  "mt-2 block h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-paper px-3 text-[15px] text-ink placeholder:text-faint transition-colors hover:border-faint focus:border-blue focus:outline-none focus:ring-2 focus:ring-blue-tint aria-[invalid=true]:border-red";

export function AuthForm({ mode, next }: { mode: "masuk" | "daftar"; next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "daftar" ? signUp : signIn, {});
  const invalid = Boolean(state.error);

  return (
    <form action={action} className="mt-8 space-y-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {mode === "daftar" && (
        <label className="block text-[14px] font-medium leading-5 text-ink">
          Nama
          <input name="name" autoComplete="name" required className={field} placeholder="Nama panggilan" />
        </label>
      )}
      <label className="block text-[14px] font-medium leading-5 text-ink">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          aria-invalid={invalid}
          className={field}
          placeholder="nama@email.com"
        />
      </label>
      <label className="block text-[14px] font-medium leading-5 text-ink">
        Kata sandi
        <input
          name="password"
          type="password"
          autoComplete={mode === "daftar" ? "new-password" : "current-password"}
          required
          minLength={8}
          aria-invalid={invalid}
          aria-describedby={mode === "daftar" ? "password-hint" : undefined}
          className={field}
        />
        {mode === "daftar" && (
          <span id="password-hint" className="mt-2 block text-[12px] font-normal leading-4 text-slate-soft">
            Minimal 8 karakter
          </span>
        )}
      </label>

      {state.error && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-red-tint px-3 py-3 text-[13px] leading-5 text-red-deep">
          {state.error}
        </p>
      )}
      {state.notice && (
        <p role="status" className="rounded-[var(--radius-control)] bg-green-tint px-3 py-3 text-[13px] leading-5 text-green">
          {state.notice}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-control)] bg-blue px-4 text-[15px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-blue-hover active:scale-[0.99] disabled:cursor-progress disabled:opacity-70"
      >
        {pending && <Spinner />}
        {mode === "daftar" ? (pending ? "Membuat akun…" : "Buat akun") : pending ? "Masuk…" : "Masuk"}
      </button>

      <p className="pt-2 text-center text-[14px] leading-5 text-slate">
        {mode === "daftar" ? (
          <>
            Sudah punya akun?{" "}
            <Link href="/login" className="font-medium text-blue-deep underline-offset-4 hover:underline">
              Masuk
            </Link>
          </>
        ) : (
          <>
            Belum punya akun?{" "}
            <Link href="/login?mode=daftar" className="font-medium text-blue-deep underline-offset-4 hover:underline">
              Daftar gratis
            </Link>
          </>
        )}
      </p>
    </form>
  );
}

function Spinner() {
  return (
    <svg className="size-4 animate-spin" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity=".3" strokeWidth="2" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
