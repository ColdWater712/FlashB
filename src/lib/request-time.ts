import "server-only";
import { connection } from "next/server";

/** Waktu sekarang untuk Server Component: `connection()` memastikan nilai ini dihitung per permintaan, bukan saat prerender. */
export async function requestNow() {
  await connection();
  return Date.now();
}
