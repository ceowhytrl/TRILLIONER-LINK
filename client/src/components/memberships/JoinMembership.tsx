import { useState } from "react";
import { BadgeCheck, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import CheckoutFields, { BD_MOBILE, formatBdt, type PayMethodId } from "./CheckoutFields";

/**
 * YouTube-style "Join" button + tier sheet. Renders nothing when the creator
 * has no active tiers (or it is your own channel). Membership activates only
 * after gateway payment verification — pending is shown honestly.
 */
export default function JoinMembership({ creatorId, creatorName, compact = false }: {
  creatorId: number; creatorName?: string | null; compact?: boolean;
}) {
  const { isAuthenticated } = useAuth();
  const utils = trpc.useUtils();
  const [open, setOpen] = useState(false);
  const [tierId, setTierId] = useState<number | null>(null);
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<PayMethodId>("bkash");
  const channel = trpc.memberships.getChannelMembership.useQuery(
    { creatorId }, { retry: false, staleTime: 30_000 },
  );
  const join = trpc.memberships.join.useMutation({
    onSuccess: (result) => {
      void utils.memberships.getChannelMembership.invalidate({ creatorId });
      if (result.redirectGatewayURL) { window.location.href = result.redirectGatewayURL; return; }
      toast.info(result.message);
      setOpen(false);
    },
    onError: (e) => toast.error(e.message || "Could not start membership checkout"),
  });
  const cancel = trpc.memberships.cancelMembership.useMutation({
    onSuccess: (r) => {
      toast.success(r.accessUntil
        ? `Membership cancelled. You keep member access until ${new Date(r.accessUntil).toLocaleDateString()}.`
        : "Membership cancelled.");
      void utils.memberships.getChannelMembership.invalidate({ creatorId });
      setOpen(false);
    },
    onError: (e) => toast.error(e.message || "Could not cancel membership"),
  });

  const data = channel.data;
  if (!data || data.isOwnChannel || data.tiers.length === 0) return null;
  const mine = data.myMembership;
  const selectedTier = data.tiers.find((t) => t.id === tierId) ?? data.tiers[0];
  const label = mine?.status === "active" ? "Member"
    : mine?.status === "pending" ? "Membership pending"
    : mine?.status === "cancelled" ? "Member (cancelled)"
    : "Join";

  const submit = () => {
    if (!isAuthenticated) { window.location.href = "/login"; return; }
    if (!BD_MOBILE.test(phone.trim())) { toast.error("Enter your real mobile number (01XXXXXXXXX)."); return; }
    join.mutate({ tierId: selectedTier.id, customerPhone: phone.trim(), paymentMethod: method });
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={compact
          ? "inline-flex items-center gap-1 rounded-full border border-[#3ea6ff]/50 px-3 py-1 text-xs font-semibold text-[#3ea6ff] hover:bg-[#3ea6ff]/10"
          : "inline-flex items-center justify-center gap-2 rounded-xl border border-[#3ea6ff]/60 px-5 py-3 font-semibold text-[#3ea6ff] hover:bg-[#3ea6ff]/10"}>
        {mine?.status === "active" && <BadgeCheck className="h-4 w-4" />}
        {label}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={`Join ${creatorName ?? "channel"} membership`}
          className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-border bg-background p-6 text-foreground shadow-2xl sm:rounded-3xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold">Join {creatorName ? `${creatorName}'s` : "this"} channel</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Monthly membership{data.memberCount > 0 ? ` · ${data.memberCount.toLocaleString()} member${data.memberCount === 1 ? "" : "s"}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close"
                className="rounded-full p-2 text-muted-foreground hover:bg-accent"><X className="h-5 w-5" /></button>
            </div>

            {mine?.status === "active" || mine?.status === "cancelled" ? (
              <div className="mt-5 space-y-4">
                <p className="rounded-xl border border-border bg-muted p-4 text-sm">
                  You are a member{mine.periodEnd ? ` until ${new Date(mine.periodEnd).toLocaleDateString()}` : ""}.
                  {mine.status === "cancelled" ? " Your membership is cancelled and will not renew." : ""}
                </p>
                {mine.status === "active" && (
                  <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate({ creatorId })}
                    className="w-full rounded-xl border border-border px-4 py-3 font-semibold hover:bg-accent disabled:opacity-60">
                    {cancel.isPending ? "Cancelling…" : "Cancel membership"}
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {mine?.status === "pending" && (
                  <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 p-3 text-sm">
                    Your membership is pending payment — it is not active yet and no money was taken.
                  </p>
                )}
                <div className="space-y-2" role="radiogroup" aria-label="Membership tiers">
                  {data.tiers.map((tier) => (
                    <button key={tier.id} type="button" role="radio" aria-checked={selectedTier.id === tier.id}
                      onClick={() => setTierId(tier.id)}
                      className={`w-full rounded-2xl border p-4 text-left ${selectedTier.id === tier.id ? "border-[#3ea6ff] bg-[#3ea6ff]/5" : "border-border bg-muted hover:bg-accent"}`}>
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-semibold">{tier.name}</span>
                        <span className="font-bold text-[#3ea6ff]">{formatBdt(tier.priceMinor)}<span className="text-xs font-normal text-muted-foreground">/month</span></span>
                      </span>
                      {tier.perks && <span className="mt-1 block whitespace-pre-line text-sm text-muted-foreground">{tier.perks}</span>}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Members get a member badge next to their name in this channel's comments. Perks above are provided by the creator.
                </p>
                <CheckoutFields phone={phone} setPhone={setPhone} method={method} setMethod={setMethod} />
                {!data.gatewayConnected && (
                  <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 p-3 text-sm">
                    Payment gateway not connected yet. Joining now saves your membership as pending — no money is taken and it stays inactive until payment is possible.
                  </p>
                )}
                <button type="button" disabled={join.isPending} onClick={submit}
                  className="w-full rounded-xl bg-[#0866ff] px-4 py-3 font-semibold text-white hover:bg-[#0866ff]/90 disabled:opacity-60">
                  {join.isPending ? "Please wait…" : isAuthenticated
                    ? `Join for ${formatBdt(selectedTier.priceMinor)}/month`
                    : "Sign in to join"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
