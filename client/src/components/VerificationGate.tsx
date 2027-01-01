import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { GateLoading } from "./SignInCard";

const PUBLIC_PATHS = new Set(["/", "/login", "/signup", "/verify", "/welcome", "/mode-selection", "/settings", "/terms", "/privacy"]);

// Users may skip verification during onboarding ("Skip for now") and complete
// it later; the choice is remembered on this device so the gate does not
// bounce them back. Verification is still required for monetization/payouts.
export const VERIFICATION_SKIPPED_KEY = "trillionerlink.verificationSkipped";

export function hasSkippedVerification() {
  try {
    return window.localStorage.getItem(VERIFICATION_SKIPPED_KEY) === "1";
  } catch {
    return false;
  }
}

export function VerificationGate({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const [location, setLocation] = useLocation();
  const isPublicPath = PUBLIC_PATHS.has(location) || location.startsWith("/api/");
  const canReviewWithoutVerification = user?.role === "admin";
  const ageStatus = trpc.ageVerification.getAgeVerificationStatus.useQuery(undefined, {
    enabled: Boolean(isAuthenticated && user && !isPublicPath),
    retry: false,
  });
  const humanStatus = trpc.humanVerification.isHumanVerified.useQuery(undefined, {
    enabled: Boolean(isAuthenticated && user && !isPublicPath),
    retry: false,
  });

  const verificationPending = Boolean(
    !authLoading &&
      !isPublicPath &&
      !canReviewWithoutVerification &&
      isAuthenticated &&
      user &&
      !hasSkippedVerification() &&
      location !== "/verify",
  );
  const statusLoading = ageStatus.isLoading || humanStatus.isLoading;
  const verified = Boolean(ageStatus.data?.ageVerified && humanStatus.data?.isVerified);
  const needsVerification = verificationPending && !statusLoading && !verified;

  useEffect(() => {
    if (needsVerification) setLocation("/verify");
  }, [needsVerification, setLocation]);

  // Hold the page while verification status resolves (or while the
  // redirect to /verify is in flight) so protected content does not
  // flash first. Skipped verification and admins render immediately.
  if (verificationPending && (statusLoading || needsVerification)) return <GateLoading />;

  return <>{children}</>;
}
