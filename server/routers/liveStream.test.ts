import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { liveStreamRouter } from "./liveStream.js";
import * as dbModule from "../db.js";

vi.mock("../db.js");

function createDb() {
  const values = vi.fn().mockResolvedValue([{ insertId: 1 }]);
  const where = vi.fn().mockResolvedValue([{ id: 1 }]);
  const limit = vi.fn().mockResolvedValue([{ id: 1 }]);
  const from = vi.fn(() => ({ where: vi.fn(() => ({ limit })), limit }));
  const select = vi.fn(() => ({ from }));
  const insert = vi.fn(() => ({ values }));
  const set = vi.fn(() => ({ where: vi.fn().mockResolvedValue({ affectedRows: 1 }) }));
  const update = vi.fn(() => ({ set }));
  return { select, insert, update, values, where, limit, set };
}

describe("live stream persistence", () => {
  const originalRtmp = process.env.STREAM_RTMP_BASE_URL;
  const originalHls = process.env.STREAM_HLS_BASE_URL;
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STREAM_RTMP_BASE_URL = "rtmp://ingest.trillioner.test/live";
    process.env.STREAM_HLS_BASE_URL = "https://playback.trillioner.test/live";
  });
  afterEach(() => {
    if (originalRtmp === undefined) delete process.env.STREAM_RTMP_BASE_URL;
    else process.env.STREAM_RTMP_BASE_URL = originalRtmp;
    if (originalHls === undefined) delete process.env.STREAM_HLS_BASE_URL;
    else process.env.STREAM_HLS_BASE_URL = originalHls;
  });

  it("refuses to invent a stream URL when no streaming server is connected", async () => {
    delete process.env.STREAM_RTMP_BASE_URL;
    delete process.env.STREAM_HLS_BASE_URL;
    const db = createDb();
    vi.mocked(dbModule.getRequiredDb).mockResolvedValue(db as never);
    await expect(
      liveStreamRouter.createCaller({ user: { id: 9 } } as any).startLiveStream({ title: "Science live", isPublic: true }),
    ).rejects.toThrow("Live streaming server is not connected yet");
    expect(db.values).not.toHaveBeenCalled();
    await expect(liveStreamRouter.createCaller({} as any).getStreamingStatus()).resolves.toEqual({ configured: false });
  });

  it("persists a creator stream with generated transport metadata", async () => {
    const db = createDb();
    vi.mocked(dbModule.getRequiredDb).mockResolvedValue(db as never);
    const result = await liveStreamRouter.createCaller({ user: { id: 9 } } as any).startLiveStream({ title: "Science live", isPublic: true });
    expect(result.status).toBe("ready");
    expect(result.streamId).toContain("stream-9-");
    expect(db.values).toHaveBeenCalledWith(expect.objectContaining({ creatorId: 9, title: "Science live", status: "ready" }));
  });

  it("ends only a stream owned by the authenticated creator", async () => {
    const db = createDb();
    vi.mocked(dbModule.getRequiredDb).mockResolvedValue(db as never);
    const result = await liveStreamRouter.createCaller({ user: { id: 9 } } as any).endLiveStream({ streamId: "stream-9-1" });
    expect(result.success).toBe(true);
    expect(db.set).toHaveBeenCalledWith(expect.objectContaining({ status: "ended" }));
  });

  it("persists chat messages for an active stream", async () => {
    const db = createDb();
    vi.mocked(dbModule.getRequiredDb).mockResolvedValue(db as never);
    const result = await liveStreamRouter.createCaller({ user: { id: 9 } } as any).sendStreamChatMessage({ streamId: "stream-9-1", message: "Hello live" });
    expect(result.success).toBe(true);
    expect(db.values).toHaveBeenCalledWith(expect.objectContaining({ streamId: "stream-9-1", userId: 9, message: "Hello live" }));
  });
});
