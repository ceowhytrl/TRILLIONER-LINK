import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const METHODS = [
  { id: "bkash", label: "bKash" }, { id: "nagad", label: "Nagad" },
  { id: "rocket", label: "Rocket" }, { id: "upay", label: "Upay" },
  { id: "bank", label: "Bank" }, { id: "card", label: "Card" },
] as const;
type MethodId = (typeof METHODS)[number]["id"];
const label = (m: string) => METHODS.find((x) => x.id === m)?.label ?? m;
const inputCls = "w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#0866ff]";

export default function PayoutMethods() {
  const utils = trpc.useUtils();
  const methods = trpc.payment.listPayoutMethods.useQuery(undefined, { retry: false });
  const withdrawals = trpc.payment.listWithdrawals.useQuery(undefined, { retry: false });
  const [method, setMethod] = useState<MethodId>("bkash");
  const [form, setForm] = useState({ accountName: "", mobileNumber: "", bankName: "", branchName: "", accountNumber: "", routingNumber: "", cardLast4: "" });
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawMethodId, setWithdrawMethodId] = useState<number | null>(null);
  const refresh = () => { void utils.payment.listPayoutMethods.invalidate(); void utils.payment.listWithdrawals.invalidate(); };
  const add = trpc.payment.addPayoutMethod.useMutation({
    onSuccess: () => { toast.success("Payout method added"); setForm({ accountName: "", mobileNumber: "", bankName: "", branchName: "", accountNumber: "", routingNumber: "", cardLast4: "" }); refresh(); },
    onError: (e) => toast.error(e.message || "Could not add payout method"),
  });
  const update = trpc.payment.updatePayoutMethod.useMutation({ onSuccess: refresh, onError: (e) => toast.error(e.message) });
  const del = trpc.payment.deletePayoutMethod.useMutation({ onSuccess: () => { toast.success("Payout method deleted"); refresh(); }, onError: (e) => toast.error(e.message) });
  const withdraw = trpc.payment.requestWithdrawal.useMutation({
    onSuccess: (r) => { toast.success(r.message); setWithdrawAmount(""); refresh(); },
    onError: (e) => toast.error(e.message || "Could not request withdrawal"),
  });
  const mobile = ["bkash", "nagad", "rocket", "upay"].includes(method);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    add.mutate({
      method, accountName: form.accountName.trim(),
      ...(mobile ? { mobileNumber: form.mobileNumber.trim() } : {}),
      ...(method === "bank" ? { bankName: form.bankName.trim(), branchName: form.branchName.trim() || undefined, accountNumber: form.accountNumber.trim(), routingNumber: form.routingNumber.trim() || undefined } : {}),
      ...(method === "card" ? { bankName: form.bankName.trim() || undefined, cardLast4: form.cardLast4.trim() } : {}),
    });
  };
  const list = methods.data ?? [];
  const chosenWithdrawId = withdrawMethodId ?? list.find((m) => m.isDefault)?.id ?? list[0]?.id ?? null;

  return (
    <Card className="border-border bg-card p-5 text-foreground">
      <h2 className="text-lg font-semibold">Payout methods</h2>
      <p className="mt-1 text-sm text-muted-foreground">Add where your creator earnings should be sent — bKash, Nagad, Rocket, Upay, bank or card. KYC and human verification are required before payouts are approved.</p>

      <div className="mt-4 space-y-2">
        {methods.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p>
          : list.length === 0 ? <p className="text-sm text-muted-foreground">No payout method yet. Add one below.</p>
          : list.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary px-3 py-2.5 text-sm">
              <span className="font-semibold">{label(m.method)}</span>
              <span className="text-muted-foreground">{m.accountName} · {m.mobileNumber ?? (m.method === "card" ? `•••• ${m.cardLast4}` : `${m.bankName ?? ""} ${m.accountNumber ?? ""}`)}</span>
              {m.isDefault && <span className="rounded-full bg-[#0866ff] px-2 py-0.5 text-xs font-medium text-white">Default</span>}
              <span className="ml-auto flex gap-2">
                {!m.isDefault && <button type="button" className="text-[#3ea6ff]" onClick={() => update.mutate({ id: m.id, isDefault: true })}>Set default</button>}
                <button type="button" className="text-rose-500" onClick={() => { if (window.confirm("Delete this payout method?")) del.mutate({ id: m.id }); }}>Delete</button>
              </span>
            </div>
          ))}
      </div>

      <form onSubmit={submit} className="mt-5 space-y-3">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Payout method">
          {METHODS.map((m) => (
            <button key={m.id} type="button" onClick={() => setMethod(m.id)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${method === m.id ? "bg-[#0866ff] text-white" : "bg-secondary text-foreground hover:bg-accent"}`}>{m.label}</button>
          ))}
        </div>
        <input className={inputCls} placeholder="Account name" required value={form.accountName} onChange={(e) => setForm({ ...form, accountName: e.target.value })} />
        {mobile && <input className={inputCls} placeholder={`${label(method)} number (01XXXXXXXXX)`} required inputMode="numeric" pattern="01[3-9][0-9]{8}" value={form.mobileNumber} onChange={(e) => setForm({ ...form, mobileNumber: e.target.value })} />}
        {method === "bank" && <>
          <input className={inputCls} placeholder="Bank name" required value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
          <input className={inputCls} placeholder="Branch (optional)" value={form.branchName} onChange={(e) => setForm({ ...form, branchName: e.target.value })} />
          <input className={inputCls} placeholder="Account number" required value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} />
          <input className={inputCls} placeholder="Routing number (optional)" value={form.routingNumber} onChange={(e) => setForm({ ...form, routingNumber: e.target.value })} />
        </>}
        {method === "card" && <>
          <input className={inputCls} placeholder="Bank / card name (optional)" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
          <input className={inputCls} placeholder="Card last 4 digits only" required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={form.cardLast4} onChange={(e) => setForm({ ...form, cardLast4: e.target.value })} />
          <p className="text-xs text-muted-foreground">Never enter your full card number or CVV here.</p>
        </>}
        <Button type="submit" disabled={add.isPending} className="bg-[#0866ff] text-white hover:bg-[#0866ff]/90">{add.isPending ? "Adding…" : `Add ${label(method)}`}</Button>
      </form>

      <div className="mt-6 border-t border-border pt-5">
        <h3 className="font-semibold">Withdraw earnings</h3>
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (chosenWithdrawId) withdraw.mutate({ payoutMethodId: chosenWithdrawId, amount: Number(withdrawAmount) }); }}>
          <input className={`${inputCls} max-w-40`} placeholder="Amount (৳)" required type="number" min="1" step="0.01" value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} />
          <select className={`${inputCls} max-w-56`} value={chosenWithdrawId ?? ""} onChange={(e) => setWithdrawMethodId(Number(e.target.value))} required>
            {list.length === 0 && <option value="">Add a payout method first</option>}
            {list.map((m) => <option key={m.id} value={m.id}>{label(m.method)} · {m.mobileNumber ?? m.accountNumber ?? `•••• ${m.cardLast4}`}</option>)}
          </select>
          <Button type="submit" disabled={withdraw.isPending || !list.length} className="bg-foreground text-background hover:opacity-90">{withdraw.isPending ? "Requesting…" : "Request withdrawal"}</Button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">Requests are reviewed first — status stays “Pending review” until approved and paid.</p>
        {(withdrawals.data ?? []).length > 0 && (
          <div className="mt-3 space-y-1 text-sm">
            {withdrawals.data!.map((w) => (
              <p key={w.id} className="text-muted-foreground">৳{(w.amountMinor / 100).toLocaleString()} · {new Date(w.createdAt).toLocaleDateString()} · <span className="font-medium text-foreground">{w.status === "pending" ? "Pending review" : w.status}</span></p>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
