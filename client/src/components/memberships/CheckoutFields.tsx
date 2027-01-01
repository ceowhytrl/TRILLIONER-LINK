export const PAY_METHODS = [
  { id: "bkash", label: "bKash" }, { id: "nagad", label: "Nagad" },
  { id: "rocket", label: "Rocket" }, { id: "upay", label: "Upay" },
  { id: "card", label: "Card" }, { id: "bank", label: "Bank" },
] as const;
export type PayMethodId = (typeof PAY_METHODS)[number]["id"];
export const BD_MOBILE = /^01[3-9]\d{8}$/;
export const formatBdt = (minor: number) =>
  `৳${(minor / 100).toLocaleString("en", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

/** Payment-method choice + real Bangladeshi mobile validation, shared by Join/Premium. */
export default function CheckoutFields({ phone, setPhone, method, setMethod }: {
  phone: string; setPhone: (v: string) => void;
  method: PayMethodId; setMethod: (v: PayMethodId) => void;
}) {
  const phoneInvalid = phone.length > 0 && !BD_MOBILE.test(phone.trim());
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Pay with</p>
        <div className="flex flex-wrap gap-2">
          {PAY_METHODS.map(({ id, label }) => (
            <button key={id} type="button" onClick={() => setMethod(id)} aria-pressed={method === id}
              className={`rounded-full px-4 py-2 text-sm font-medium ${method === id ? "bg-[#0866ff] text-white" : "bg-secondary text-foreground hover:bg-accent"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="checkout-phone">Your mobile number</label>
        <input id="checkout-phone" value={phone} onChange={(e) => setPhone(e.target.value)}
          placeholder="01XXXXXXXXX" inputMode="numeric" autoComplete="tel"
          className="w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#0866ff]" />
        {phoneInvalid && <p className="mt-1 text-xs text-red-600 dark:text-red-300">Enter a valid Bangladeshi mobile number (01XXXXXXXXX).</p>}
      </div>
    </div>
  );
}
