import { describe, expect, it, vi } from "vitest";
import { levelsRouter } from "./levels.js";
import * as db from "../db.js";

vi.mock("../db.js", () => ({ getRequiredDb: vi.fn() }));

const caller = () => levelsRouter.createCaller({ user: { id: 12, role: "user" } } as any);

function database(mode: "stats" | "leaderboard", record: unknown, users: unknown[] = []) {
  let selectCount = 0;
  return {
    select: vi.fn(() => {
      selectCount += 1;
      if (mode === "stats") {
        return {
          from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn().mockResolvedValue(record ? [record] : []) })) })),
        };
      }
      if (selectCount === 1) {
        return {
          from: vi.fn(() => ({ orderBy: vi.fn(() => ({ limit: vi.fn(() => ({ offset: vi.fn().mockResolvedValue(users) })) })) })),
        };
      }
      if (selectCount === 2) {
        return { from: vi.fn().mockResolvedValue(users) };
      }
      // Batched identity lookup for leaderboard rows.
      return {
        from: vi.fn(() => ({
          where: vi.fn().mockResolvedValue([{ id: 1, name: "Ayesha Rahman", handle: "ayesha", profileImage: null }]),
        })),
      };
    }),
    insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue({}) })),
    update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn().mockResolvedValue({}) })) })),
  };
}

describe("levels router procedures", () => {
  it("returns authenticated level stats with the next threshold", async () => {
    const databaseStub = database("stats", { currentLevel: 4, totalFollowers: 700, levelUpCount: 3, lastLevelUpAt: null });
    vi.mocked(db.getRequiredDb).mockResolvedValue(databaseStub as never);
    await expect(caller().getLevelStats()).resolves.toMatchObject({
      currentLevel: 4,
      totalFollowers: 700,
      nextLevelThreshold: 1000,
    });
  });

  it("returns a bounded leaderboard page and total count", async () => {
    const users = [{ userId: 1, currentLevel: 8, totalFollowers: 100000 }];
    const databaseStub = database("leaderboard", null, users);
    vi.mocked(db.getRequiredDb).mockResolvedValue(databaseStub as never);
    await expect(caller().getLeaderboard({ limit: 10, offset: 20 })).resolves.toMatchObject({
      users: [{ ...users[0], userName: "Ayesha Rahman", userHandle: "ayesha", userAvatar: null }],
      total: 1, limit: 10, offset: 20,
    });
  });
});

function singleRecordDatabase(record: unknown) {
  return {
    select: vi.fn(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn().mockResolvedValue(record ? [record] : []) })) })) })),
    insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue({}) })),
    update: vi.fn(() => ({ set: vi.fn(() => ({ where: vi.fn().mockResolvedValue({}) })) })),
  };
}

describe("levels router lifecycle procedures", () => {
  it("initializes a missing user level record on first read", async () => {
    const record = { userId: 12, currentLevel: 1, totalFollowers: 0, levelUpCount: 0 };
    let reads = 0;
    const databaseStub = {
      select: vi.fn(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn().mockResolvedValue(reads++ === 0 ? [] : [record]) })) })) })),
      insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue({}) })),
    };
    vi.mocked(db.getRequiredDb).mockResolvedValue(databaseStub as never);
    await expect(caller().getUserLevel()).resolves.toEqual(record);
    expect(databaseStub.insert).toHaveBeenCalledTimes(1);
  });

  it("updates a user without a false level-up when the threshold is unchanged", async () => {
    const databaseStub = singleRecordDatabase({ currentLevel: 3, totalFollowers: 120, levelUpCount: 2, lastLevelUpAt: null });
    vi.mocked(db.getRequiredDb).mockResolvedValue(databaseStub as never);
    await expect(caller().updateUserLevel({ newFollowerCount: 130 })).resolves.toMatchObject({ leveledUp: false, newLevel: 3, previousLevel: 3, levelUpCount: 2 });
    expect(databaseStub.update).toHaveBeenCalledTimes(1);
  });

  it("increments level-up state when a follower threshold is crossed", async () => {
    const databaseStub = singleRecordDatabase({ currentLevel: 3, totalFollowers: 120, levelUpCount: 2, lastLevelUpAt: null });
    vi.mocked(db.getRequiredDb).mockResolvedValue(databaseStub as never);
    await expect(caller().updateUserLevel({ newFollowerCount: 500 })).resolves.toMatchObject({ leveledUp: true, newLevel: 4, previousLevel: 3, levelUpCount: 3 });
  });

  it("returns top users using the requested limit", async () => {
    const users = [{ userId: 2, currentLevel: 10, totalFollowers: 1_000_000 }];
    let selectCount = 0;
    const databaseStub = {
      select: vi.fn(() => {
        selectCount += 1;
        if (selectCount === 1) {
          return { from: vi.fn(() => ({ orderBy: vi.fn(() => ({ limit: vi.fn().mockResolvedValue(users) })) })) };
        }
        return { from: vi.fn(() => ({ where: vi.fn().mockResolvedValue([{ id: 2, name: "Rahim Uddin", handle: "rahim", profileImage: "https://example.test/a.png" }]) })) };
      }),
    };
    vi.mocked(db.getRequiredDb).mockResolvedValue(databaseStub as never);
    await expect(caller().getTopUsersByLevel({ limit: 5 })).resolves.toEqual([
      { ...users[0], userName: "Rahim Uddin", userHandle: "rahim", userAvatar: "https://example.test/a.png" },
    ]);
    expect(databaseStub.select).toHaveBeenCalledTimes(2);
  });
});
