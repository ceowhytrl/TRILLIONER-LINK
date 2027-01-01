import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { CreditCard } from "lucide-react";
import PayoutMethods from "@/components/PayoutMethods";
import "./Payment.css";

export default function Payment() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  if (!isAuthenticated) {
    return (
      <div className="payment-container">
        <div className="loading">
          <p>Please log in to manage payments and payouts</p>
          <Button onClick={() => setLocation("/signup")} className="mt-4">
            Sign In
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="payment-container">
      <div className="payment-header">
        <h1>Payments &amp; Payouts</h1>
        <p>Manage how you receive creator payouts.</p>
      </div>

      <div className="mx-auto mb-6 max-w-xl rounded-2xl border border-border bg-card p-6 text-left text-card-foreground">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-secondary text-foreground">
            <CreditCard size={22} />
          </span>
          <div>
            <h2 className="font-semibold text-foreground">Subscription plans</h2>
            <p className="text-sm font-medium text-muted-foreground">Coming soon</p>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Paid subscription plans are not available yet, so there is nothing to buy on this page right now.
          When plans launch, their real prices and features will be shown here before any checkout opens.
        </p>
        <Button className="mt-5" disabled aria-disabled="true">
          Coming soon
        </Button>
      </div>

      <div className="mx-auto my-8 max-w-3xl text-left">
        <PayoutMethods />
      </div>
    </div>
  );
}
