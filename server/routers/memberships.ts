import { z } from "zod";
import { and, asc, desc, eq, gt, sql } from "drizzle-orm";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc.js";
import { getDb } from "../db.js";
import {
  channelMemberships, membershipTiers, premiumSubscriptions, users,
} from "../../drizzle/schema.js";
import {
  BD_MOBILE, GATEWAY_NOT_CONNECTED, PAY_METHODS, gatewayConfigured,
  initiateGatewayPayment, verifyGatewayPayment,
} from "../paymentGateway.js";

/** TRILLIONER Premium monthly price (BDT 199). Server-side only — clients never set it. */
export const PREMIUM_PRICE_MINOR = 19900;
export const MIN_TIER_PRICE_MINOR = 1000; // BDT 10
export const MAX_TIER_PRICE_MINOR = 10000000; // BDT 100,000

export function periodEndFrom(start: Date): Date {
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  return end;
}
export function isCurrentlyActive(status: string, periodEnd: Date | null, now = new Date()): boolean {
  return status === "active" && Boolean(periodEnd) && periodEnd!.getTime() > now.getTime();
}
/** Paid access, including a cancelled subscription still inside its paid period. */
export function hasPaidAccess(status: string, periodEnd: Date | null, now = new Date()): boolean {
  return (status === "active" || status === "cancelled") && Boolean(periodEnd) && periodEnd!.getTime() > now.getTime();
}

const payInput = {
  customerPhone: z.string().regex(BD_MOBILE, "Enter a valid Bangladeshi mobile number (01XXXXXXXXX)"),
  paymentMethod: z.enum(PAY_METHODS),
};

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

/** Start checkout, or honestly report the gateway is not connected (stays pending). */
async function checkout(opts: {
  orderId: string; amountMinor: number; productName: string;
  user: { id: number; name?: string | null; email?: string | null };
  customerPhone: string; paymentMethod: (typeof PAY_METHODS)[number];
}) {
  if (!gatewayConfigured()) {
    return { status: "pending" as const, gatewayConnected: false, redirectGatewayURL: null, orderId: opts.orderId, message: GATEWAY_NOT_CONNECTED };
  }
  if (!opts.user.email) throw new Error("Add an email address to your account before paying.");
  const { redirectGatewayURL } = await initiateGatewayPayment({
    orderId: opts.orderId, amountMinor: opts.amountMinor, productName: opts.productName,
    customerName: opts.user.name || "TRILLIONER LINK member", customerEmail: opts.user.email,
    customerPhone: opts.customerPhone, paymentMethod: opts.paymentMethod, userId: opts.user.id,
  });
  return { status: "pending" as const, gatewayConnected: true, redirectGatewayURL, orderId: opts.orderId, message: "Redirecting to secure checkout. Membership activates only after payment is verified." };
}

export const membershipsRouter = router({
  // ---- Creator tier management (own tiers only) ----
  listMyTiers: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    return db.select().from(membershipTiers)
      .where(eq(membershipTiers.creatorId, ctx.user.id))
      .orderBy(asc(membershipTiers.sortOrder), asc(membershipTiers.priceMinor));
  }),

  upsertTier: protectedProcedure
    .input(z.object({
      id: z.number().int().positive().optional(),
      name: z.string().trim().min(2).max(60),
      priceBdt: z.number().min(MIN_TIER_PRICE_MINOR / 100).max(MAX_TIER_PRICE_MINOR / 100),
      perks: z.string().trim().max(1000).optional(),
      isActive: z.boolean().default(true),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const priceMinor = Math.round(input.priceBdt * 100);
      if (input.id) {
        const existing = (await db.select().from(membershipTiers)
          .where(and(eq(membershipTiers.id, input.id), eq(membershipTiers.creatorId, ctx.user.id))).limit(1))[0];
        if (!existing) throw new Error("Tier not found");
        await db.update(membershipTiers)
          .set({ name: input.name, priceMinor, perks: input.perks || null, isActive: input.isActive })
          .where(and(eq(membershipTiers.id, input.id), eq(membershipTiers.creatorId, ctx.user.id)));
        return { success: true, id: input.id };
      }
      const mine = await db.select({ id: membershipTiers.id }).from(membershipTiers)
        .where(eq(membershipTiers.creatorId, ctx.user.id));
      if (mine.length >= 10) throw new Error("You can offer at most 10 membership tiers");
      const [res]: any = await db.insert(membershipTiers).values({
        creatorId: ctx.user.id, name: input.name, priceMinor,
        perks: input.perks || null, isActive: input.isActive, sortOrder: mine.length,
      });
      return { success: true, id: Number(res?.insertId) };
    }),

  deleteTier: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const members = await db.select({ id: channelMemberships.id }).from(channelMemberships)
        .where(eq(channelMemberships.tierId, input.id)).limit(1);
      if (members.length) {
        // Keep history: deactivate instead of deleting a tier people joined.
        await db.update(membershipTiers).set({ isActive: false })
          .where(and(eq(membershipTiers.id, input.id), eq(membershipTiers.creatorId, ctx.user.id)));
        return { success: true, deactivated: true };
      }
      await db.delete(membershipTiers)
        .where(and(eq(membershipTiers.id, input.id), eq(membershipTiers.creatorId, ctx.user.id)));
      return { success: true, deactivated: false };
    }),

  // ---- Public tier list + viewer's own membership state for a channel ----
  getChannelMembership: publicProcedure
    .input(z.object({ creatorId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const tiers = await db.select().from(membershipTiers)
        .where(and(eq(membershipTiers.creatorId, input.creatorId), eq(membershipTiers.isActive, true)))
        .orderBy(asc(membershipTiers.priceMinor));
      const memberCountRows = await db.select({ count: sql<number>`count(*)` }).from(channelMemberships)
        .where(and(eq(channelMemberships.creatorId, input.creatorId), sql`${channelMemberships.status} in ('active', 'cancelled')`, gt(channelMemberships.periodEnd, new Date())));
      let mine: typeof channelMemberships.$inferSelect | null = null;
      if (ctx.user) {
        mine = (await db.select().from(channelMemberships)
          .where(and(eq(channelMemberships.memberId, ctx.user.id), eq(channelMemberships.creatorId, input.creatorId))).limit(1))[0] ?? null;
      }
      return {
        tiers, memberCount: Number(memberCountRows[0]?.count ?? 0),
        myMembership: mine ? {
          status: isCurrentlyActive(mine.status, mine.periodEnd) ? "active" as const : mine.status,
          tierId: mine.tierId, periodEnd: mine.periodEnd,
        } : null,
        isOwnChannel: ctx.user?.id === input.creatorId,
        gatewayConnected: gatewayConfigured(),
      };
    }),

  // ---- Join (creates/refreshes a PENDING membership; activates only on verified payment) ----
  join: protectedProcedure
    .input(z.object({ tierId: z.number().int().positive(), ...payInput }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const tier = (await db.select().from(membershipTiers)
        .where(and(eq(membershipTiers.id, input.tierId), eq(membershipTiers.isActive, true))).limit(1))[0];
      if (!tier) throw new Error("This membership tier is not available");
      if (tier.creatorId === ctx.user.id) throw new Error("You cannot join your own channel membership");
      const existing = (await db.select().from(channelMemberships)
        .where(and(eq(channelMemberships.memberId, ctx.user.id), eq(channelMemberships.creatorId, tier.creatorId))).limit(1))[0];
      if (existing && hasPaidAccess(existing.status, existing.periodEnd)) {
        throw new Error("You already have paid membership access to this channel for the current period");
      }
      const orderId = `MEM-${ctx.user.id}-${tier.id}-${Date.now()}`;
      const values = {
        memberId: ctx.user.id, creatorId: tier.creatorId, tierId: tier.id,
        status: "pending" as const, priceMinor: tier.priceMinor, currency: "BDT",
        paymentMethod: input.paymentMethod, orderId,
        providerTransactionId: null, periodStart: null, periodEnd: null, cancelledAt: null,
      };
      if (existing) {
        await db.update(channelMemberships).set(values).where(eq(channelMemberships.id, existing.id));
      } else {
        await db.insert(channelMemberships).values(values);
      }
      return checkout({
        orderId, amountMinor: tier.priceMinor,
        productName: `Channel membership: ${tier.name}`,
        user: ctx.user, customerPhone: input.customerPhone, paymentMethod: input.paymentMethod,
      });
    }),

  /** Activate after SSLCommerz verification (val_id from gateway callback). */
  confirmJoin: protectedProcedure
    .input(z.object({ orderId: z.string().min(6).max(80), providerTransactionId: z.string().min(1).max(128) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const row = (await db.select().from(channelMemberships)
        .where(and(eq(channelMemberships.memberId, ctx.user.id), eq(channelMemberships.orderId, input.orderId))).limit(1))[0];
      if (!row) throw new Error("Membership order not found");
      if (isCurrentlyActive(row.status, row.periodEnd)) return { success: true, status: "active" as const, periodEnd: row.periodEnd };
      const verified = await verifyGatewayPayment(input.providerTransactionId);
      if (verified.tranId !== input.orderId || verified.amountMinor !== row.priceMinor) {
        throw new Error("Payment verification failed");
      }
      const start = new Date();
      const periodEnd = periodEndFrom(start);
      await db.update(channelMemberships).set({
        status: "active", providerTransactionId: input.providerTransactionId,
        periodStart: start, periodEnd, cancelledAt: null,
      }).where(eq(channelMemberships.id, row.id));
      return { success: true, status: "active" as const, periodEnd };
    }),

  cancelMembership: protectedProcedure
    .input(z.object({ creatorId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const row = (await db.select().from(channelMemberships)
        .where(and(eq(channelMemberships.memberId, ctx.user.id), eq(channelMemberships.creatorId, input.creatorId))).limit(1))[0];
      if (!row) throw new Error("Membership not found");
      // Paid time is honoured: active memberships keep access until period end.
      await db.update(channelMemberships)
        .set({ status: "cancelled", cancelledAt: new Date() })
        .where(eq(channelMemberships.id, row.id));
      return { success: true, accessUntil: row.periodEnd };
    }),

  myMemberships: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const rows = await db.select({
      id: channelMemberships.id, creatorId: channelMemberships.creatorId,
      status: channelMemberships.status, priceMinor: channelMemberships.priceMinor,
      periodEnd: channelMemberships.periodEnd, tierName: membershipTiers.name,
      creatorName: users.name, creatorHandle: users.handle,
    }).from(channelMemberships)
      .innerJoin(membershipTiers, eq(channelMemberships.tierId, membershipTiers.id))
      .innerJoin(users, eq(channelMemberships.creatorId, users.id))
      .where(eq(channelMemberships.memberId, ctx.user.id))
      .orderBy(desc(channelMemberships.createdAt));
    return rows.map((r) => ({ ...r, status: isCurrentlyActive(r.status, r.periodEnd) ? "active" as const : r.status }));
  }),

  /** Creator view: members count + list (active and pending shown separately). */
  listMyMembers: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const rows = await db.select({
      id: channelMemberships.id, memberId: channelMemberships.memberId,
      status: channelMemberships.status, priceMinor: channelMemberships.priceMinor,
      periodEnd: channelMemberships.periodEnd, createdAt: channelMemberships.createdAt,
      tierName: membershipTiers.name, memberName: users.name,
      memberHandle: users.handle, memberAvatar: users.profileImage,
    }).from(channelMemberships)
      .innerJoin(membershipTiers, eq(channelMemberships.tierId, membershipTiers.id))
      .innerJoin(users, eq(channelMemberships.memberId, users.id))
      .where(eq(channelMemberships.creatorId, ctx.user.id))
      .orderBy(desc(channelMemberships.createdAt)).limit(200);
    const mapped = rows.map((r) => ({ ...r, status: isCurrentlyActive(r.status, r.periodEnd) ? "active" as const : r.status }));
    return {
      activeCount: rows.filter((r) => hasPaidAccess(r.status, r.periodEnd)).length,
      pendingCount: mapped.filter((r) => r.status === "pending").length,
      members: mapped,
    };
  }),

  // ---- TRILLIONER Premium ----
  getPremium: publicProcedure.query(async ({ ctx }) => {
    const base = { priceMinor: PREMIUM_PRICE_MINOR, currency: "BDT", gatewayConnected: gatewayConfigured() };
    if (!ctx.user) return { ...base, subscription: null };
    const db = await getDb();
    if (!db) return { ...base, subscription: null };
    const row = (await db.select().from(premiumSubscriptions)
      .where(eq(premiumSubscriptions.userId, ctx.user.id)).limit(1))[0];
    return {
      ...base,
      subscription: row ? {
        status: isCurrentlyActive(row.status, row.periodEnd) ? "active" as const : row.status,
        periodEnd: row.periodEnd,
      } : null,
    };
  }),

  subscribePremium: protectedProcedure
    .input(z.object({ ...payInput }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const existing = (await db.select().from(premiumSubscriptions)
        .where(eq(premiumSubscriptions.userId, ctx.user.id)).limit(1))[0];
      if (existing && hasPaidAccess(existing.status, existing.periodEnd)) {
        throw new Error("You already have paid TRILLIONER Premium access for the current period");
      }
      const orderId = `PREM-${ctx.user.id}-${Date.now()}`;
      const values = {
        userId: ctx.user.id, status: "pending" as const, priceMinor: PREMIUM_PRICE_MINOR,
        currency: "BDT", paymentMethod: input.paymentMethod, orderId,
        providerTransactionId: null, periodStart: null, periodEnd: null, cancelledAt: null,
      };
      if (existing) await db.update(premiumSubscriptions).set(values).where(eq(premiumSubscriptions.id, existing.id));
      else await db.insert(premiumSubscriptions).values(values);
      return checkout({
        orderId, amountMinor: PREMIUM_PRICE_MINOR, productName: "TRILLIONER Premium (monthly)",
        user: ctx.user, customerPhone: input.customerPhone, paymentMethod: input.paymentMethod,
      });
    }),

  confirmPremium: protectedProcedure
    .input(z.object({ orderId: z.string().min(6).max(80), providerTransactionId: z.string().min(1).max(128) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const row = (await db.select().from(premiumSubscriptions)
        .where(and(eq(premiumSubscriptions.userId, ctx.user.id), eq(premiumSubscriptions.orderId, input.orderId))).limit(1))[0];
      if (!row) throw new Error("Premium order not found");
      if (isCurrentlyActive(row.status, row.periodEnd)) return { success: true, status: "active" as const, periodEnd: row.periodEnd };
      const verified = await verifyGatewayPayment(input.providerTransactionId);
      if (verified.tranId !== input.orderId || verified.amountMinor !== row.priceMinor) {
        throw new Error("Payment verification failed");
      }
      const start = new Date();
      const periodEnd = periodEndFrom(start);
      await db.update(premiumSubscriptions).set({
        status: "active", providerTransactionId: input.providerTransactionId,
        periodStart: start, periodEnd, cancelledAt: null,
      }).where(eq(premiumSubscriptions.id, row.id));
      return { success: true, status: "active" as const, periodEnd };
    }),

  cancelPremium: protectedProcedure.mutation(async ({ ctx }) => {
    const db = await requireDb();
    const row = (await db.select().from(premiumSubscriptions)
      .where(eq(premiumSubscriptions.userId, ctx.user.id)).limit(1))[0];
    if (!row) throw new Error("No Premium subscription found");
    await db.update(premiumSubscriptions)
      .set({ status: "cancelled", cancelledAt: new Date() })
      .where(eq(premiumSubscriptions.id, row.id));
    return { success: true, accessUntil: row.periodEnd };
  }),
});

/** True only for a paid, unexpired Premium subscription. Used to suppress ads. */
export async function hasActivePremium(userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const row = (await db.select({ status: premiumSubscriptions.status, periodEnd: premiumSubscriptions.periodEnd })
    .from(premiumSubscriptions).where(eq(premiumSubscriptions.userId, userId)).limit(1))[0];
  return Boolean(row && hasPaidAccess(row.status, row.periodEnd));
}
