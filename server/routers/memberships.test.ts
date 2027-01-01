import { describe, expect, it, vi, beforeEach } from "vitest";
import * as db from "../db.js";
import {
  hasPaidAccess, isCurrentlyActive, membershipsRouter, periodEndFrom, PREMIUM_PRICE_MINOR,
} from "./memberships.js";
import { estimateCreatorAdEarningsMinor } from "./ads.js";

vi.mock("../db.js", () => ({ getDb: vi.fn() }));

const selectChain = (value: unknown) => ({
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockReturnThis(),
  limit: vi.fn().mockResolvedValue(value),
});

/** Fake db whose selects return queued row-sets in order. */
function fakeDb(selectResults: unknown[][]) {
  const queue = [...selectResults];
  return {
    select: vi.fn(() => selectChain(queue.shift() ?? [])),
    insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue([{ insertId: 9 }]) })),
    update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn().mockResolvedValue({}) })) })),
  };
}

const caller = () => membershipsRouter.createCaller({ user: { id: 4, role: "user", name: "Viewer", email: "v@example.com" } } as any);

beforeEach(() => {
  delete process.env.SSLCOMMERZ_STORE_ID;
  delete process.env.SSLCOMMERZ_STORE_PASSWORD;
});

describe("membership period/access rules", () => {
  it("pending is never active access", () => {
    const future = new Date(Date.now() + 86400000);
    expect(isCurrentlyActive("pending", future)).toBe(false);
    expect(hasPaidAccess("pending", future)).toBe(false);
    expect(hasPaidAccess("active", future)).toBe(true);
    expect(hasPaidAccess("cancelled", future)).toBe(true); // paid period honoured
    expect(hasPaidAccess("active", new Date(Date.now() - 1000))).toBe(false);
  });
  it("period end is one month later", () => {
    expect(periodEndFrom(new Date("2027-01-15T00:00:00Z")).toISOString()).toBe("2027-02-15T00:00:00.000Z");
  });
  it("premium price is server-fixed BDT 199", () => {
    expect(PREMIUM_PRICE_MINOR).toBe(19900);
  });
  it("ad earnings estimate is 55% of BDT 50 CPM", () => {
    expect(estimateCreatorAdEarningsMinor(0)).toBe(0);
    expect(estimateCreatorAdEarningsMinor(1000)).toBe(2750); // BDT 27.50
  });
});

describe("join without gateway keys", () => {
  it("saves pending and honestly reports gateway not connected", async () => {
    const database = fakeDb([
      [{ id: 2, creatorId: 7, name: "Supporter", priceMinor: 9900, isActive: true }],
      [], // no existing membership
    ]);
    vi.mocked(db.getDb).mockResolvedValue(database as never);
    const result = await caller().join({ tierId: 2, customerPhone: "01712345678", paymentMethod: "bkash" });
    expect(result.status).toBe("pending");
    expect(result.gatewayConnected).toBe(false);
    expect(result.redirectGatewayURL).toBeNull();
    expect(result.message).toMatch(/Payment gateway not connected yet/);
    expect(database.insert).toHaveBeenCalledTimes(1);
    const inserted = (database.insert.mock.results[0].value.values as any).mock.calls[0][0];
    expect(inserted.status).toBe("pending");
    expect(inserted.priceMinor).toBe(9900);
  });

  it("rejects invalid Bangladeshi mobile numbers before touching the database", async () => {
    const database = fakeDb([]);
    vi.mocked(db.getDb).mockResolvedValue(database as never);
    await expect(caller().join({ tierId: 2, customerPhone: "12345", paymentMethod: "bkash" })).rejects.toThrow();
    expect(database.select).not.toHaveBeenCalled();
  });

  it("refuses joining your own channel", async () => {
    const database = fakeDb([[{ id: 2, creatorId: 4, name: "Mine", priceMinor: 9900, isActive: true }]]);
    vi.mocked(db.getDb).mockResolvedValue(database as never);
    await expect(caller().join({ tierId: 2, customerPhone: "01712345678", paymentMethod: "nagad" }))
      .rejects.toThrow(/own channel/);
  });

  it("premium subscribe also stays pending without gateway keys", async () => {
    const database = fakeDb([[]]);
    vi.mocked(db.getDb).mockResolvedValue(database as never);
    const result = await caller().subscribePremium({ customerPhone: "01812345678", paymentMethod: "rocket" });
    expect(result.status).toBe("pending");
    expect(result.gatewayConnected).toBe(false);
    const inserted = (database.insert.mock.results[0].value.values as any).mock.calls[0][0];
    expect(inserted.priceMinor).toBe(PREMIUM_PRICE_MINOR);
    expect(inserted.status).toBe("pending");
  });
});
