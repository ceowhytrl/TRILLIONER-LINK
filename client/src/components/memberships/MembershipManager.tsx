import { useState } from "react";
import { BadgeCheck, Pencil, Plus, Trash2, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { formatBdt } from "./CheckoutFields";

const inputCls = "w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#0866ff]";

/**
 * Creator Monetization tools: channel membership tiers + members, video-ads
 * opt-in, and honest ad-earnings estimate. Payout uses the existing payout
 * methods / withdrawal flow below this section.
 */
export default function MembershipManager() {
  const utils = trpc.useUtils();
  const tiers = trpc.memberships.listMyTiers.useQuery(undefined, { retry: false });
  const members = trpc.memberships.listMyMembers.useQuery(undefined, { retry: false });
  const adSettings = trpc.ads.getAdSettings.useQuery(undefined, { retry: false });
  const earnings = trpc.ads.creatorAdEarnings.useQuery(undefined, { retry: false });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", priceBdt: "", perks: "", isActive: true });

  const refreshTiers = () => void utils.memberships.listMyTiers.invalidate();
  const upsert = trpc.memberships.upsertTier.useMutation({
    onSuccess: () => {
      toast.success(editingId ? "Membership tier updated" : "Membership tier created. Viewers now see a Join button on your channel.");
      setEditingId(null); setForm({ name: "", priceBdt: "", perks: "", isActive: true }); refreshTiers();
    },
    onError: (e) => toast.error(e.message || "Could not save tier"),
  });
  const remove = trpc.memberships.deleteTier.useMutation({
    onSuccess: (r) => { toast.success(r.deactivated ? "Tier deactivated (members already joined, so history is kept)" : "Tier deleted"); refreshTiers(); },
    onError: (e) => toast.error(e.message || "Could not delete tier"),
  });
  const setVideoAds = trpc.ads.setVideoAds.useMutation({
    onSuccess: (r) => {
      toast.success(r.videoAdsEnabled ? "Video ads on — sponsored cards may appear on your video pages." : "Video ads off.");
      void utils.ads.getAdSettings.invalidate();
    },
    onError: (e) => toast.error(e.message || "Could not update ad settings"),
  });

  const submitTier = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(form.priceBdt);
    if (!form.name.trim()) { toast.error("Give the tier a name."); return; }
    if (!Number.isFinite(price) || price < 10) { toast.error("Monthly price must be at least ৳10."); return; }
    upsert.mutate({
      ...(editingId ? { id: editingId } : {}),
      name: form.name.trim(), priceBdt: price,
      perks: form.perks.trim() || undefined, isActive: form.isActive,
    });
  };

  const activeMembers = members.data?.members.filter((m) => m.status === "active") ?? [];
  const monthlyGrossMinor = activeMembers.reduce((sum, m) => sum + m.priceMinor, 0);

  return (
    <div className="space-y-8">
      <Card className="border-border bg-secondary p-5 text-foreground">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Users className="h-5 w-5 text-[#3ea6ff]" />Channel memberships</h2>
          <p className="text-sm text-muted-foreground">
            {members.data ? `${members.data.activeCount} active member${members.data.activeCount === 1 ? "" : "s"}` : "…"}
            {members.data && members.data.pendingCount > 0 ? ` · ${members.data.pendingCount} pending payment` : ""}
          </p>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Set monthly tiers like YouTube Join. Viewers see a Join button beside Subscribe.
          A membership becomes active only after the viewer's payment is verified — pending members have not paid yet.
          {activeMembers.length > 0 && <> Current active memberships total <strong className="text-foreground">{formatBdt(monthlyGrossMinor)}/month</strong> before fees and payout review.</>}
        </p>

        <div className="mt-4 space-y-2">
          {tiers.isLoading && <p className="text-sm text-muted-foreground">Loading tiers…</p>}
          {tiers.data?.length === 0 && <p className="text-sm text-muted-foreground">No tiers yet. Create your first tier below.</p>}
          {tiers.data?.map((tier) => (
            <div key={tier.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-muted p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{tier.name} <span className="text-[#3ea6ff]">{formatBdt(tier.priceMinor)}/month</span>
                  {!tier.isActive && <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">Inactive</span>}
                </p>
                {tier.perks && <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{tier.perks}</p>}
              </div>
              <button type="button" aria-label={`Edit ${tier.name}`}
                onClick={() => { setEditingId(tier.id); setForm({ name: tier.name, priceBdt: String(tier.priceMinor / 100), perks: tier.perks ?? "", isActive: tier.isActive }); }}
                className="rounded-full p-2 hover:bg-accent"><Pencil className="h-4 w-4" /></button>
              <button type="button" aria-label={`Delete ${tier.name}`} disabled={remove.isPending}
                onClick={() => remove.mutate({ id: tier.id })}
                className="rounded-full p-2 text-red-600 hover:bg-accent dark:text-red-300"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>

        <form onSubmit={submitTier} className="mt-5 space-y-3 rounded-2xl border border-border p-4">
          <p className="font-semibold">{editingId ? "Edit tier" : "Create a tier"}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Tier name (e.g. Supporter)" maxLength={60} className={inputCls} required />
            <input value={form.priceBdt} onChange={(e) => setForm({ ...form, priceBdt: e.target.value })}
              placeholder="Monthly price in BDT (min ৳10)" inputMode="decimal" className={inputCls} required />
          </div>
          <textarea value={form.perks} onChange={(e) => setForm({ ...form, perks: e.target.value })}
            placeholder={"Perks, one per line (e.g.\nMember badge in comments\nShout-out in videos)"}
            maxLength={1000} rows={3} className={inputCls} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Active (viewers can join this tier)
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={upsert.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0866ff] px-5 py-2.5 font-semibold text-white hover:bg-[#0866ff]/90 disabled:opacity-60">
              <Plus className="h-4 w-4" />{upsert.isPending ? "Saving…" : editingId ? "Save tier" : "Create tier"}
            </button>
            {editingId && (
              <button type="button" onClick={() => { setEditingId(null); setForm({ name: "", priceBdt: "", perks: "", isActive: true }); }}
                className="rounded-xl border border-border px-5 py-2.5 font-semibold hover:bg-accent">Cancel edit</button>
            )}
          </div>
        </form>

        {members.data && members.data.members.length > 0 && (
          <div className="mt-5">
            <p className="font-semibold">Members</p>
            <ul className="mt-2 divide-y divide-border">
              {members.data.members.slice(0, 50).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                  <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#0866ff] text-xs font-bold text-white">
                    {m.memberAvatar ? <img src={m.memberAvatar} alt="" className="h-full w-full object-cover" /> : (m.memberName || m.memberHandle || "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {m.memberName || (m.memberHandle ? `@${m.memberHandle}` : `User #${m.memberId}`)}
                    {m.status === "active" && <BadgeCheck className="ml-1 inline h-4 w-4 text-[#3ea6ff]" />}
                  </span>
                  <span className="text-muted-foreground">{m.tierName} · {formatBdt(m.priceMinor)}/month</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${m.status === "active" ? "bg-emerald-400/15 text-emerald-700 dark:text-emerald-300" : m.status === "pending" ? "bg-amber-400/15 text-amber-700 dark:text-amber-300" : "bg-secondary text-muted-foreground"}`}>
                    {m.status === "pending" ? "Pending payment" : m.status}
                  </span>
                  {m.periodEnd && m.status === "active" && <span className="text-xs text-muted-foreground">until {new Date(m.periodEnd).toLocaleDateString()}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card className="border-border bg-secondary p-5 text-foreground">
        <h2 className="text-lg font-bold">Video ads</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          When on, labeled sponsored cards from real advertiser campaigns may appear on your video pages.
          If there are no active campaigns, no ads are shown. Premium viewers never see ads.
        </p>
        <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-border bg-muted p-4">
          <span className="font-medium">Show ads on my videos</span>
          <input type="checkbox" className="h-5 w-5 accent-[#0866ff]"
            checked={Boolean(adSettings.data?.videoAdsEnabled)}
            disabled={adSettings.isLoading || setVideoAds.isPending}
            onChange={(e) => setVideoAds.mutate({ enabled: e.target.checked })} />
        </label>
        {earnings.data && (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-muted p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Ad impressions on your videos</p>
              <p className="mt-1 text-2xl font-bold">{earnings.data.impressions.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl border border-border bg-muted p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Ad clicks</p>
              <p className="mt-1 text-2xl font-bold">{earnings.data.clicks.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl border border-border bg-muted p-4">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Estimated earnings</p>
              <p className="mt-1 text-2xl font-bold">{formatBdt(earnings.data.estimatedEarningsMinor)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Estimate, pending review — not yet payable.</p>
            </div>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          {earnings.data?.note ?? "Earnings are estimated from impressions and confirmed after advertiser payment and payout review."}
          {" "}Withdraw approved earnings with your saved payout method below (bKash, Nagad, Rocket, Upay, bank or card).
        </p>
      </Card>
    </div>
  );
}
