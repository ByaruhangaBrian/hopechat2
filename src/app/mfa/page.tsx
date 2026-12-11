import type { Metadata } from "next";
import { Suspense } from "react";
import { MfaGate } from "./mfa-gate";

export const metadata: Metadata = {
  title: "Two-factor sign-in · HopeChat",
  robots: { index: false, follow: false },
};

export default function MfaPage() {
  return (
    <Suspense>
      <MfaGate />
    </Suspense>
  );
}
