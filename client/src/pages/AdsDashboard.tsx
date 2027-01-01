import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { shouldRefreshAdsAfterMutation } from "@/lib/adsDashboard";

export function AdsDashboard() {
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    postId: 0,
    budget: "",
    startDate: new Date().toISOString().split("T")[0],
    phone: "",
    ctaLabel: "",
    ctaUrl: "",
    payMethod: "bkash" as "bkash" | "nagad" | "rocket" | "upay" | "card" | "bank",
  });
  const initiatePayment = trpc.payment.initiatePayment.useMutation();

  const { data: userAds, isLoading: loadingAds, error: adsError } = trpc.ads.getUserAds.useQuery(undefined, {
    enabled: !!user,
  });

  const createAdMutation = trpc.ads.createSponsoredPost.useMutation({
    onSuccess: async () => {
      toast.success("Ad campaign created.");
      setShowCreateForm(false);
      if (shouldRefreshAdsAfterMutation("create")) await utils.ads.getUserAds.invalidate();
    },
    onError: (error) => toast.error(error.message || "Could not create the ad campaign."),
  });
  const updateAdStatusMutation = trpc.ads.updateAdStatus.useMutation({
    onSuccess: async () => {
      toast.success("Campaign status updated.");
      if (shouldRefreshAdsAfterMutation("update")) await utils.ads.getUserAds.invalidate();
    },
    onError: (error) => toast.error(error.message || "Could not update the campaign."),
  });

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!/^01[3-9]\d{8}$/.test(formData.phone.trim())) { toast.error("Enter your real mobile number (01XXXXXXXXX) to pay for this boost."); return; }
      if (!user?.email) { toast.error("Add an email address to your account before paying."); return; }
      const orderId = `BOOST-${user.id}-${Date.now()}`;
      await createAdMutation.mutateAsync({
        postId: formData.postId,
        budget: formData.budget,
        startDate: new Date(formData.startDate),
        ctaLabel: formData.ctaLabel.trim() || undefined,
        ctaUrl: formData.ctaUrl.trim() || undefined,
        orderId,
      });
      const pay = await initiatePayment.mutateAsync({
        amount: Number(formData.budget), productName: `Boost post #${formData.postId}`,
        customerName: user.name || "User", customerEmail: user.email,
        customerPhone: formData.phone.trim(), paymentMethod: formData.payMethod,
        orderId, currency: "BDT",
      });
      if (pay.GatewayPageURL || pay.redirectGatewayURL) { window.location.href = (pay.GatewayPageURL || pay.redirectGatewayURL) as string; return; }
      setFormData({
        postId: 0,
        budget: "",
        startDate: new Date().toISOString().split("T")[0], phone: "", ctaLabel: "", ctaUrl: "", payMethod: "bkash",
      });
    } catch (error) {
      if (error instanceof Error && /gateway|mobile|email/i.test(error.message)) toast.error(error.message);
    }
  };

  const handleUpdateAdStatus = async (adId: number, status: "active" | "paused" | "ended") => {
    try {
      await updateAdStatusMutation.mutateAsync({ adId, status });
    } catch {
      // The mutation's onError handler presents the actionable message.
    }
  };

  const calculateCTR = (ad: any) => {
    if (ad.impressions === 0) return 0;
    return ((ad.clicks / ad.impressions) * 100).toFixed(2);
  };

  const calculateCPC = (ad: any) => {
    if (ad.clicks === 0) return 0;
    return (parseFloat(ad.spent) / ad.clicks).toFixed(2);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-background p-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Ads Dashboard</h1>
          <p className="text-foreground">Manage your sponsored posts and campaigns</p>
        </div>

        {/* Create Ad Button */}
        {user && (
          <Button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="mb-6 bg-gradient-to-r from-[#0866ff] to-[#0866ff] hover:from-[#0866ff] hover:to-[#0866ff]"
          >
            {showCreateForm ? "Cancel" : "Create Ad"}
          </Button>
        )}

        {/* Create Ad Form */}
        {showCreateForm && (
          <Card className="mb-8 p-6 bg-secondary border-border">
            <form onSubmit={handleCreateAd} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Post ID</label>
                <Input
                  type="number"
                  value={formData.postId}
                  onChange={(e) => setFormData({ ...formData, postId: parseInt(e.target.value) })}
                  placeholder="Enter post ID"
                  className="bg-secondary border-border text-foreground"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Budget (BDT)</label>
                <Input
                  value={formData.budget}
                  onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                  placeholder="Enter budget amount in BDT (৳50 per 1,000 impressions)"
                  className="bg-secondary border-border text-foreground"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Start Date</label>
                <Input
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                  className="bg-secondary border-border text-foreground"
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Button text (optional)</label>
                  <Input value={formData.ctaLabel} onChange={(e) => setFormData({ ...formData, ctaLabel: e.target.value })} placeholder="Learn more" maxLength={40} className="bg-secondary border-border text-foreground" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-2">Button link (optional)</label>
                  <Input value={formData.ctaUrl} onChange={(e) => setFormData({ ...formData, ctaUrl: e.target.value })} placeholder="https://your-site.example" className="bg-secondary border-border text-foreground" />
                </div>
              </div>
              <p className="text-sm text-muted-foreground">Your sponsored card is labeled “Ad · Sponsored” in the feed and on opted-in video pages. The campaign goes live only after the boost payment is verified — if the payment gateway is not connected yet, it stays pending and no money is taken.</p>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Pay for boost with</label>
                <div className="flex flex-wrap gap-2">
                  {([["bkash","bKash"],["nagad","Nagad"],["rocket","Rocket"],["upay","Upay"],["card","Card"],["bank","Bank"]] as const).map(([id, name]) => (
                    <button key={id} type="button" onClick={() => setFormData({ ...formData, payMethod: id })}
                      className={`rounded-full px-4 py-2 text-sm font-medium ${formData.payMethod === id ? "bg-[#0866ff] text-white" : "bg-secondary text-foreground hover:bg-accent"}`}>{name}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Your mobile number</label>
                <Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="01XXXXXXXXX" inputMode="numeric" className="bg-secondary border-border text-foreground" required />
              </div>
              <Button
                type="submit"
                className="w-full bg-gradient-to-r from-[#0866ff] to-[#0866ff]"
                disabled={createAdMutation.isPending}
              >
                {createAdMutation.isPending ? "Creating..." : "Create Ad"}
              </Button>
            </form>
          </Card>
        )}

        {/* User Ads */}
        {user && (
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-4">Your Ads</h2>
            {loadingAds ? (
              <Card className="p-6 bg-secondary border-border text-foreground">Loading campaigns…</Card>
            ) : adsError ? (
              <Card className="p-6 bg-secondary border-red-400/40 text-red-700 dark:text-red-200">Could not load campaigns. Please refresh and try again.</Card>
            ) : userAds && userAds.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {userAds.map((ad) => (
                  <Card key={ad.id} className="p-4 bg-secondary border-border">
                    <div className="mb-3">
                      <h3 className="text-lg font-bold text-foreground mb-1">Post #{ad.postId}</h3>
                      <span
                        className={`text-xs px-2 py-1 rounded ${
                          ad.status === "active"
                            ? "bg-green-600"
                            : ad.status === "paused"
                              ? "bg-yellow-600"
                              : "bg-red-600"
                        }`}
                      >
                        {ad.status === "paused" && !ad.paymentVerifiedAt ? "PENDING PAYMENT" : ad.status.toUpperCase()}
                      </span>
                    </div>

                    <div className="space-y-2 text-sm text-foreground mb-4">
                      <p>💰 Budget: ৳{ad.budget}</p>
                      <p>💸 Spent: ৳{ad.spent}</p>
                      <p>👁️ Impressions: {ad.impressions}</p>
                      <p>🖱️ Clicks: {ad.clicks}</p>
                      <p>📊 CTR: {calculateCTR(ad)}%</p>
                      <p>💵 CPC: ৳{calculateCPC(ad)}</p>
                    </div>

                    {ad.status === "paused" && !ad.paymentVerifiedAt && <p className="mb-3 text-sm text-amber-700 dark:text-amber-300">Pending payment — this campaign is not live and no money was taken. It activates after the boost payment is verified with the payment gateway.</p>}
                    <div className="flex gap-2">
                      {ad.status !== "active" && ad.paymentVerifiedAt && (
                        <Button
                          onClick={() => handleUpdateAdStatus(ad.id, "active")}
                          size="sm"
                          className="flex-1 bg-green-600 hover:bg-green-700"
                          disabled={updateAdStatusMutation.isPending}
                        >
                          Activate
                        </Button>
                      )}
                      {ad.status === "active" && (
                        <Button
                          onClick={() => handleUpdateAdStatus(ad.id, "paused")}
                          size="sm"
                          className="flex-1 bg-yellow-600 hover:bg-yellow-700"
                          disabled={updateAdStatusMutation.isPending}
                        >
                          Pause
                        </Button>
                      )}
                      {ad.status !== "ended" && (
                        <Button
                          onClick={() => handleUpdateAdStatus(ad.id, "ended")}
                          size="sm"
                          className="flex-1 bg-red-600 hover:bg-red-700"
                          disabled={updateAdStatusMutation.isPending}
                        >
                          End
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-foreground">You don't have any ads yet</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
