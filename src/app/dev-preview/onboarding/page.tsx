import { notFound } from "next/navigation";
import { OnboardingWizard } from "@/app/onboarding/wizard";

/** Pratinjau UI onboarding (hanya `npm run dev`). Menyelesaikan wizard butuh sesi Supabase. */
export default function OnboardingPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return <OnboardingWizard name="Rani Pratiwi" tz="Asia/Jakarta" today="2026-11-29" />;
}
