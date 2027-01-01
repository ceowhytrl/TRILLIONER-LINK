import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc.js";
import { adEvents, creatorAdSettings, sponsoredPosts, posts, users } from "../../drizzle/schema.js";
import { eq, and, asc, gt, isNotNull, lte, ne, or, isNull, sql } from "drizzle-orm";
import { hasActivePremium } from "./memberships.js";
import { verifyGatewayPayment } from "../paymentGateway.js";

/** Advertiser cost: BDT 50 per 1,000 impressions (5 paisa per impression). */
export const AD_COST_PER_IMPRESSION_MINOR = 5;
/** Creator share of ad revenue, YouTube-style. Estimates only until payout review. */
export const CREATOR_AD_SHARE = 0.55;
export function estimateCreatorAdEarningsMinor(impressions: number): number {
  return Math.floor(impressions * AD_COST_PER_IMPRESSION_MINOR * CREATOR_AD_SHARE);
}
import { getDb } from "../db.js";

/** A video-page host is credited only if that creator opted in to video ads. */
async function creditableHost(db: any, placement: string, hostCreatorId?: number): Promise<number | null> {
  if (placement !== "videos" || !hostCreatorId) return null;
  const row = (await db.select({ videoAdsEnabled: creatorAdSettings.videoAdsEnabled }).from(creatorAdSettings)
    .where(eq(creatorAdSettings.creatorId, hostCreatorId)).limit(1))[0];
  return row?.videoAdsEnabled ? hostCreatorId : null;
}

export const adsRouter = router({
  // Create sponsored post
  createSponsoredPost: protectedProcedure
    .input(
      z.object({
        postId: z.number().int().positive(),
        budget: z.string().regex(/^\d+(\.\d{1,2})?$/, "Budget must be a positive currency amount"),
        startDate: z.date(),
        endDate: z.date().optional(),
        ctaLabel: z.string().trim().min(1).max(40).optional(),
        ctaUrl: z.string().url().max(500).optional(),
        orderId: z.string().trim().min(6).max(80).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      // Verify post belongs to user
      const post = await db.select().from(posts).where(eq(posts.id, input.postId)).limit(1);
      if (!post[0] || post[0].userId !== ctx.user.id) {
        throw new Error("Post not found or not owned by user");
      }

      const result = await db.insert(sponsoredPosts).values({
        postId: input.postId,
        advertiserUserId: ctx.user.id,
        budget: input.budget,
        spent: "0",
        impressions: 0,
        clicks: 0,
        startDate: input.startDate,
        endDate: input.endDate,
        ctaLabel: input.ctaLabel ?? null,
        ctaUrl: input.ctaUrl ?? null,
        orderId: input.orderId ?? `BOOST-${ctx.user.id}-${Date.now()}`,
        // Pending payment: serves only after gateway verification (confirmBoostPayment).
        status: "paused",
      });

      const adId = Number(result[0].insertId);
      const ad = await db.select().from(sponsoredPosts).where(eq(sponsoredPosts.id, adId)).limit(1);
      return ad[0] || null;
    }),

  // Get sponsored post
  getSponsoredPost: publicProcedure
    .input(z.object({ adId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const result = await db.select().from(sponsoredPosts).where(eq(sponsoredPosts.id, input.adId)).limit(1);
      return result[0] || null;
    }),

  // Get user's ads
  getUserAds: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    return db.select().from(sponsoredPosts).where(eq(sponsoredPosts.advertiserUserId, ctx.user.id));
  }),

  // Update ad status
  updateAdStatus: protectedProcedure
    .input(
      z.object({
        adId: z.number().int().positive(),
        status: z.enum(["active", "paused", "ended"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      const ad = await db.select().from(sponsoredPosts).where(eq(sponsoredPosts.id, input.adId)).limit(1);
      if (!ad[0] || ad[0].advertiserUserId !== ctx.user.id) {
        throw new Error("Ad not found or not owned by user");
      }

      if (input.status === "active" && !ad[0].paymentVerifiedAt) {
        throw new Error("This campaign is pending payment. It can go live only after the boost payment is verified with the payment gateway.");
      }
      await db.update(sponsoredPosts).set({ status: input.status }).where(eq(sponsoredPosts.id, input.adId));
      return { success: true };
    }),

  // Track impression
  trackImpression: publicProcedure
    .input(z.object({
      adId: z.number().int().positive(),
      placement: z.enum(["feed", "videos"]).default("feed"),
      hostCreatorId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const ad = await db.select({ id: sponsoredPosts.id, status: sponsoredPosts.status, advertiserUserId: sponsoredPosts.advertiserUserId, paymentVerifiedAt: sponsoredPosts.paymentVerifiedAt }).from(sponsoredPosts).where(eq(sponsoredPosts.id, input.adId)).limit(1);
      if (ad[0]?.status === "active" && ctx.user?.id !== ad[0].advertiserUserId) {
        await db.update(sponsoredPosts).set({
          impressions: sql`${sponsoredPosts.impressions} + 1`,
          spent: sql`CAST(${sponsoredPosts.spent} AS DECIMAL(12,2)) + ${(AD_COST_PER_IMPRESSION_MINOR / 100).toFixed(2)}`,
        }).where(and(eq(sponsoredPosts.id, input.adId), eq(sponsoredPosts.status, "active"), sql`CAST(${sponsoredPosts.spent} AS DECIMAL(12,2)) < CAST(${sponsoredPosts.budget} AS DECIMAL(12,2))`));
        const hostCreatorId = ctx.user?.id === input.hostCreatorId ? null : await creditableHost(db, input.placement, input.hostCreatorId);
        await db.insert(adEvents).values({ adId: input.adId, viewerId: ctx.user?.id ?? null, hostCreatorId, eventType: "impression", placement: input.placement });
      }
      return { success: true };
    }),

  // Track click
  trackClick: publicProcedure
    .input(z.object({
      adId: z.number().int().positive(),
      placement: z.enum(["feed", "videos"]).default("feed"),
      hostCreatorId: z.number().int().positive().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const ad = await db.select({ id: sponsoredPosts.id, status: sponsoredPosts.status, advertiserUserId: sponsoredPosts.advertiserUserId }).from(sponsoredPosts).where(eq(sponsoredPosts.id, input.adId)).limit(1);
      if (ad[0]?.status === "active" && ctx.user?.id !== ad[0].advertiserUserId) {
        await db.update(sponsoredPosts).set({ clicks: sql`${sponsoredPosts.clicks} + 1` }).where(and(eq(sponsoredPosts.id, input.adId), eq(sponsoredPosts.status, "active")));
        const hostCreatorId = ctx.user?.id === input.hostCreatorId ? null : await creditableHost(db, input.placement, input.hostCreatorId);
        await db.insert(adEvents).values({ adId: input.adId, viewerId: ctx.user?.id ?? null, hostCreatorId, eventType: "click", placement: input.placement });
      }
      return { success: true };
    }),

  /** Verify boost payment with the gateway, then take the campaign live. */
  confirmBoostPayment: protectedProcedure
    .input(z.object({ adId: z.number().int().positive(), providerTransactionId: z.string().min(1).max(128) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const ad = (await db.select().from(sponsoredPosts)
        .where(and(eq(sponsoredPosts.id, input.adId), eq(sponsoredPosts.advertiserUserId, ctx.user.id))).limit(1))[0];
      if (!ad) throw new Error("Ad not found or not owned by user");
      if (ad.paymentVerifiedAt) return { success: true, status: ad.status };
      if (!ad.orderId) throw new Error("This campaign has no payment order to verify");
      const verified = await verifyGatewayPayment(input.providerTransactionId);
      if (verified.tranId !== ad.orderId || verified.amountMinor !== Math.round(Number(ad.budget) * 100)) {
        throw new Error("Payment verification failed");
      }
      await db.update(sponsoredPosts).set({ paymentVerifiedAt: new Date(), status: "active" })
        .where(eq(sponsoredPosts.id, ad.id));
      return { success: true, status: "active" as const };
    }),

  /**
   * Serve real, paid campaigns only. No campaigns = no ad slots (never seeded).
   * Premium viewers get no ads. Video placement requires the host creator's opt-in.
   */
  serveAds: publicProcedure
    .input(z.object({
      placement: z.enum(["feed", "videos"]).default("feed"),
      hostCreatorId: z.number().int().positive().optional(),
      limit: z.number().int().min(1).max(5).default(3),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) return { ads: [], premium: false };
      if (ctx.user && await hasActivePremium(ctx.user.id)) return { ads: [], premium: true };
      if (input.placement === "videos") {
        if (ctx.user && ctx.user.id === input.hostCreatorId) return { ads: [], premium: false };
        const host = await creditableHost(db, input.placement, input.hostCreatorId);
        if (!host) return { ads: [], premium: false };
      }
      const now = new Date();
      const rows = await db.select({
        adId: sponsoredPosts.id, postId: sponsoredPosts.postId,
        advertiserUserId: sponsoredPosts.advertiserUserId,
        ctaLabel: sponsoredPosts.ctaLabel, ctaUrl: sponsoredPosts.ctaUrl,
        content: posts.content, imageUrl: posts.imageUrl, videoUrl: posts.videoUrl,
        advertiserName: users.name, advertiserHandle: users.handle, advertiserAvatar: users.profileImage,
      }).from(sponsoredPosts)
        .innerJoin(posts, eq(sponsoredPosts.postId, posts.id))
        .innerJoin(users, eq(sponsoredPosts.advertiserUserId, users.id))
        .where(and(
          eq(sponsoredPosts.status, "active"),
          isNotNull(sponsoredPosts.paymentVerifiedAt),
          lte(sponsoredPosts.startDate, now),
          or(isNull(sponsoredPosts.endDate), gt(sponsoredPosts.endDate, now)),
          sql`CAST(${sponsoredPosts.spent} AS DECIMAL(12,2)) < CAST(${sponsoredPosts.budget} AS DECIMAL(12,2))`,
          ctx.user ? ne(sponsoredPosts.advertiserUserId, ctx.user.id) : undefined,
        ))
        .orderBy(asc(sponsoredPosts.impressions), asc(sponsoredPosts.id))
        .limit(input.limit);
      return {
        premium: false,
        ads: rows.map((r) => ({
          ...r,
          ctaLabel: r.ctaLabel || "Learn more",
          ctaUrl: r.ctaUrl || (r.advertiserHandle ? `/@${r.advertiserHandle}` : `/feed?post=${r.postId}`),
        })),
      };
    }),

  getAdSettings: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    const row = (await db.select().from(creatorAdSettings)
      .where(eq(creatorAdSettings.creatorId, ctx.user.id)).limit(1))[0];
    return { videoAdsEnabled: Boolean(row?.videoAdsEnabled) };
  }),

  setVideoAds: protectedProcedure
    .input(z.object({ enabled: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const existing = (await db.select({ id: creatorAdSettings.id }).from(creatorAdSettings)
        .where(eq(creatorAdSettings.creatorId, ctx.user.id)).limit(1))[0];
      if (existing) {
        await db.update(creatorAdSettings).set({ videoAdsEnabled: input.enabled })
          .where(eq(creatorAdSettings.creatorId, ctx.user.id));
      } else {
        await db.insert(creatorAdSettings).values({ creatorId: ctx.user.id, videoAdsEnabled: input.enabled });
      }
      return { success: true, videoAdsEnabled: input.enabled };
    }),

  /** Creator ad earnings: an estimate from credited impressions, pending payout review. */
  creatorAdEarnings: protectedProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    const rows = await db.select({
      eventType: adEvents.eventType, count: sql<number>`count(*)`,
    }).from(adEvents)
      .where(eq(adEvents.hostCreatorId, ctx.user.id))
      .groupBy(adEvents.eventType);
    const impressions = Number(rows.find((r) => r.eventType === "impression")?.count ?? 0);
    const clicks = Number(rows.find((r) => r.eventType === "click")?.count ?? 0);
    return {
      impressions, clicks,
      estimatedEarningsMinor: estimateCreatorAdEarningsMinor(impressions),
      currency: "BDT",
      status: "estimate_pending_review" as const,
      note: "Estimate only (55% creator share of BDT 50 per 1,000 impressions). Final amount is confirmed after advertiser payment and payout review; withdraw via your saved payout method.",
    };
  }),

  // Delete ad
  deleteAd: protectedProcedure
    .input(z.object({ adId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      const ad = await db.select().from(sponsoredPosts).where(eq(sponsoredPosts.id, input.adId)).limit(1);
      if (!ad[0] || ad[0].advertiserUserId !== ctx.user.id) {
        throw new Error("Ad not found or not owned by user");
      }

      await db.delete(sponsoredPosts).where(eq(sponsoredPosts.id, input.adId));
      return { success: true };
    }),
});
