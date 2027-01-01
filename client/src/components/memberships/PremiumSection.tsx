import { useState } from "react";
import { BadgeCheck, Crown, Download, ShieldOff } from "lucide-react";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import CheckoutFields, { BD_MOBILE, formatBdt, type PayMethodId } from "./CheckoutFields";

/**
 * TRILLIONER Premium (YouTube Premium style). Only implemented benefits are
 * listed: ad-free serving (enforced server-side) and offline downloads
 * (existing app feature). Pending until gateway payment is verified.
 */
export default function PremiumSection() {
  const { isAuthenticated } = useAuth();
  const utils = trpc.useUtils();
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<PayMethodId>("bkash");
  const premium = trpc.memberships.getPremium.useQuery(undefined, { retry: false, staleTime: 30_000 });
  const subscribe = trpc.memberships.subscribePremium.useMutation({
    onSuccess: (result) => {
      void utils.memberships.getPremium.invalidate();
      if (result.redirectGatewayURL) { window.location.href = result.redirectGatewayURL; return; }
      toast.info(result.message);
    },
    onError: (e) => toast.error(e.message || "Could not start Premium checkout"),
  });
  const cancel = trpc.memberships.cancelPremium.useMutation({
    onSuccess: (r) => {
      toast.success(r.accessUntil
        ? `Premium cancelled. Ad-free access continues until ${new Date(r.accessUntil).toLocaleDateString()}.`
        : "Premium cancelled.");
      void utils.memberships.getPremium.invalidate();
    },
    onError: (e) => toast.error(e.message || "Could not cancel Premium"),
  });

  const data = premium.data;
  const sub = data?.subscription;
  const submit = () => {
    if (!isAuthenticated) { window.location.href = "/login"; return; }
    if (!BD_MOBILE.test(phone.trim())) { toast.error("Enter your real mobile number (01XXXXXXXXX)."); return; }
    subscribe.mutate({ customerPhone: phone.trim(), paymentMethod: method });
  };

  return (
    <Card className="border-border bg-secondary p-5 text-foreground">
      <div className="flex items-center gap-2">
        <Crown className="h-5 w-5 text-amber-500" />
        <h2 className="text-lg font-bold">TRILLIONER Premium</h2>
        {sub?.status === "active" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <BadgeCheck className="h-3.5 w-3.5" /> Active
          </span>
        )}
        {sub?.status === "pending" && (
          <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">Pending payment</span>
        )}
      </div>
      <p className="mt-2 text-2xl font-bold">
        {data ? formatBdt(data.priceMinor) : "৳199"}<span className="text-sm font-normal text-muted-foreground">/month</span>
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex items-start gap-2"><ShieldOff className="mt-0.5 h-4 w-4 shrink-0 text-[#3ea6ff]" />Ad-free feed and videos — no sponsored cards while Premium is active.</li>
        <li className="flex items-start gap-2"><Download className="mt-0.5 h-4 w-4 shrink-0 text-[#3ea6ff]" />Offline video downloads in the app, so saved videos play without internet.</li>
      </ul>

      {sub?.status === "active" || sub?.status === "cancelled" ? (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-muted-foreground">
            {sub.status === "active" ? "Premium is active" : "Premium is cancelled and will not renew"}
            {sub.periodEnd ? ` · access until ${new Date(sub.periodEnd).toLocaleDateString()}` : ""}.
          </p>
          {sub.status === "active" && (
            <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate()}
              className="rounded-xl border border-border px-4 py-2.5 font-semibold hover:bg-accent disabled:opacity-60">
              {cancel.isPending ? "Cancelling…" : "Cancel Premium"}
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {sub?.status === "pending" && (
            <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 p-3 text-sm">
              Your Premium subscription is pending payment — it is not active yet and no money was taken.
            </p>
          )}
          <CheckoutFields phone={phone} setPhone={setPhone} method={method} setMethod={setMethod} />
          {data && !data.gatewayConnected && (
            <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 p-3 text-sm">
              Payment gateway not connected yet. Subscribing now saves Premium as pending — no money is taken and ads stay on until payment is possible.
            </p>
          )}
          <button type="button" disabled={subscribe.isPending} onClick={submit}
            className="w-full rounded-xl bg-[#0866ff] px-4 py-3 font-semibold text-white hover:bg-[#0866ff]/90 disabled:opacity-60 sm:w-auto sm:px-8">
            {subscribe.isPending ? "Please wait…" : isAuthenticated ? "Get Premium" : "Sign in to get Premium"}
          </button>
        </div>
      )}
    </Card>
  );
}
