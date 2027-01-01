import React, { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { CreditCard, Zap, Crown, Gift } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import PayoutMethods from "@/components/PayoutMethods";
import "./Payment.css";

export default function Payment() {
  const { isAuthenticated, user } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState("");
  const [payMethod, setPayMethod] = useState<"bkash" | "nagad" | "rocket" | "upay" | "card" | "bank">("bkash");
  const initiate = trpc.payment.initiatePayment.useMutation();

  if (!isAuthenticated) {
    return (
      <div className="payment-container">
        <div className="loading">
          <p>Please log in to make payments</p>
          <Button onClick={() => setLocation("/signup")} className="mt-4">
            Sign In
          </Button>
        </div>
      </div>
    );
  }

  const plans = [
    {
      id: "basic",
      name: "Basic",
      price: 99,
      icon: Zap,
      features: [
        "5 GB Storage",
        "Basic Analytics",
        "Standard Support",
        "No Ads on Profile",
      ],
      popular: false,
    },
    {
      id: "pro",
      name: "Pro",
      price: 299,
      icon: Crown,
      features: [
        "50 GB Storage",
        "Advanced Analytics",
        "Priority Support",
        "Custom Domain",
        "Monetization Tools",
      ],
      popular: true,
    },
    {
      id: "premium",
      name: "Premium",
      price: 599,
      icon: Gift,
      features: [
        "Unlimited Storage",
        "Real-time Analytics",
        "24/7 Support",
        "Custom Branding",
        "API Access",
        "Team Collaboration",
      ],
      popular: false,
    },
  ];

  const handlePayment = async (planId: string, price: number) => {
    if (!user?.email) { toast.error("Add an email address to your account before making a payment."); return; }
    if (!/^01[3-9]\d{8}$/.test(phone.trim())) { toast.error("Enter your real mobile number (01XXXXXXXXX) to continue."); return; }
    setLoading(true);
    try {
      const data = await initiate.mutateAsync({
        amount: price, productName: `${planId.toUpperCase()} Plan`,
        customerName: user?.name || "User", customerEmail: user.email,
        customerPhone: phone.trim(), paymentMethod: payMethod,
        orderId: `ORDER-${Date.now()}`, currency: "BDT",
      });
      if (data.GatewayPageURL || data.redirectGatewayURL) window.location.href = (data.GatewayPageURL || data.redirectGatewayURL) as string;
      else toast.error("Payment gateway did not return a checkout page.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment initiation failed. Please try again.");
    } finally { setLoading(false); }
  };

  return (
    <div className="payment-container">
      {/* Header */}
      <div className="payment-header">
        <h1>Choose Your Plan</h1>
        <p>Upgrade to unlock premium features</p>
      </div>

      <div className="mx-auto mb-6 max-w-xl rounded-2xl border border-border bg-card p-5 text-left text-foreground">
        <h2 className="font-semibold">Pay with</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {([["bkash","bKash"],["nagad","Nagad"],["rocket","Rocket"],["upay","Upay"],["card","Card"],["bank","Bank"]] as const).map(([id, name]) => (
            <button key={id} type="button" onClick={() => setPayMethod(id)}
              className={`rounded-full px-4 py-2 text-sm font-medium ${payMethod === id ? "bg-[#0866ff] text-white" : "bg-secondary text-foreground hover:bg-accent"}`}>{name}</button>
          ))}
        </div>
        <label className="mt-4 block text-sm text-muted-foreground">Your mobile number
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="numeric" pattern="01[3-9][0-9]{8}"
            className="mt-1 w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-foreground outline-none focus:border-[#0866ff]" />
        </label>
        <p className="mt-2 text-xs text-muted-foreground">You will finish payment on the secure SSLCommerz page with your chosen method.</p>
      </div>

      {/* Plans Grid */}
      <div className="plans-grid">
        {plans.map((plan) => {
          const Icon = plan.icon;
          return (
            <div
              key={plan.id}
              className={`plan-card ${plan.popular ? "popular" : ""} ${
                selectedPlan === plan.id ? "selected" : ""
              }`}
              onClick={() => setSelectedPlan(plan.id)}
            >
              {plan.popular && <div className="popular-badge">Most Popular</div>}

              <div className="plan-icon">
                <Icon size={32} />
              </div>

              <h3>{plan.name}</h3>
              <div className="plan-price">
                <span className="currency">৳</span>
                <span className="amount">{plan.price}</span>
                <span className="period">/month</span>
              </div>

              <ul className="features-list">
                {plan.features.map((feature, index) => (
                  <li key={index}>
                    <span className="checkmark">✓</span>
                    {feature}
                  </li>
                ))}
              </ul>

              <Button
                className={`subscribe-btn ${plan.popular ? "primary" : "secondary"}`}
                onClick={() => handlePayment(plan.id, plan.price)}
                disabled={loading}
              >
                {loading && selectedPlan === plan.id ? "Processing..." : "Subscribe Now"}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Payment Methods */}
      <div className="payment-methods">
        <h2>Accepted Payment Methods</h2>
        <div className="methods-grid">
          <div className="method-card">
            <CreditCard size={32} />
            <p>Credit Card</p>
          </div>
          <div className="method-card">
            <CreditCard size={32} />
            <p>Debit Card</p>
          </div>
          <div className="method-card">
            <CreditCard size={32} />
            <p>Mobile Banking</p>
          </div>
          <div className="method-card">
            <CreditCard size={32} />
            <p>Internet Banking</p>
          </div>
        </div>
      </div>

      <div className="mx-auto my-8 max-w-3xl text-left"><PayoutMethods /></div>

      {/* FAQ */}
      <div className="faq-section">
        <h2>Frequently Asked Questions</h2>
        <div className="faq-list">
          <div className="faq-item">
            <h4>Can I change my plan anytime?</h4>
            <p>Yes, you can upgrade or downgrade your plan at any time. Changes will take effect immediately.</p>
          </div>
          <div className="faq-item">
            <h4>Is there a free trial?</h4>
            <p>Yes, we offer a 7-day free trial for all plans. No credit card required.</p>
          </div>
          <div className="faq-item">
            <h4>What payment methods do you accept?</h4>
            <p>We accept all major credit cards, debit cards, and mobile banking options through SSLCommerz.</p>
          </div>
          <div className="faq-item">
            <h4>Can I get a refund?</h4>
            <p>Yes, we offer a 30-day money-back guarantee if you're not satisfied with our service.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
