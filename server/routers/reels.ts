import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc.js";
import { reels, sounds, videos } from "../../drizzle/schema.js";
import { eq, desc, and } from "drizzle-orm";
import { getDb } from "../db.js";
import { assertPublishable } from "../contentModeration.js";

export const reelsRouter = router({
  // Create a reel
  createReel: protectedProcedure
    .input(
      z.object({
        videoUrl: z.string().url(),
        caption: z.string().max(5000).optional(),
        thumbnail: z.string().url().optional(),
        title: z.string().trim().max(255).optional(),
        description: z.string().max(5000).optional(),
        category: z.string().trim().min(1).max(80).optional(),
        hashtags: z.array(z.string().regex(/^#[a-z0-9_]+$/i)).max(30).default([]),
        backgroundMusicUrl: z.string().url().optional(),
        backgroundMusicTitle: z.string().trim().max(255).optional(),
        duration: z.number().int().min(0).max(600).optional(),
        clipStart: z.number().int().min(0).optional(),
        clipEnd: z.number().int().min(1).optional(),
        soundId: z.number().int().positive().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      await assertPublishable({ text: `${input.title ?? ""}\n${input.description ?? input.caption ?? ""}`, mediaUrl: input.videoUrl, mediaType: "video" });
      
      const result = await db.insert(reels).values({
        userId: ctx.user.id,
        videoUrl: input.videoUrl,
        caption: input.caption,
        thumbnail: input.thumbnail,
        title: input.title,
        description: input.description,
        category: input.category,
        hashtags: input.hashtags,
        backgroundMusicUrl: input.backgroundMusicUrl,
        backgroundMusicTitle: input.backgroundMusicTitle,
        duration: input.duration,
        clipStart: input.clipStart,
        clipEnd: input.clipEnd,
        soundId: input.soundId,
        likes: 0,
        comments: 0,
        shares: 0,
        views: 0,
      });

      const reelId = Number(result[0].insertId);
      const reel = await db.select().from(reels).where(eq(reels.id, reelId)).limit(1);
      return reel[0] || null;
    }),

  // Make a Reel (clip) from your own long video
  createReelFromVideo: protectedProcedure
    .input(z.object({
      videoId: z.number().int().positive(),
      clipStart: z.number().int().min(0),
      clipEnd: z.number().int().min(1),
      caption: z.string().max(5000).optional(),
      hashtags: z.array(z.string().regex(/^#[a-z0-9_]+$/i)).max(30).default([]),
    }))
    .mutation(async ({ ctx, input }) => {
      if (input.clipEnd <= input.clipStart) throw new Error("Clip end must be after clip start.");
      if (input.clipEnd - input.clipStart > 180) throw new Error("A Reel clip can be at most 180 seconds (3 minutes).");
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const rows = await db.select().from(videos).where(eq(videos.id, input.videoId)).limit(1);
      const video = rows[0];
      if (!video) throw new Error("Video not found.");
      if (video.userId !== ctx.user.id) throw new Error("You can only make a Reel from your own long video.");
      if (video.duration && input.clipEnd > video.duration) throw new Error("Clip end is past the end of the video.");
      const caption = input.caption?.trim() || video.title;
      await assertPublishable({ text: caption, mediaUrl: video.videoUrl, mediaType: "video" });
      const result = await db.insert(reels).values({
        userId: ctx.user.id,
        videoUrl: video.videoUrl,
        thumbnail: video.thumbnailUrl ?? undefined,
        caption,
        title: video.title,
        description: video.description ?? undefined,
        category: video.category ?? undefined,
        hashtags: input.hashtags.length ? input.hashtags : (video.hashtags ?? []),
        duration: input.clipEnd - input.clipStart,
        clipStart: input.clipStart,
        clipEnd: input.clipEnd,
        likes: 0, comments: 0, shares: 0, views: 0,
      });
      const reelId = Number(result[0].insertId);
      const reel = await db.select().from(reels).where(eq(reels.id, reelId)).limit(1);
      return reel[0] || null;
    }),

  // Get trending reels
  getTrendingReels: publicProcedure
    .input(z.object({ limit: z.number().default(20) }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      return db.select().from(reels).orderBy(desc(reels.views)).limit(input.limit);
    }),

  // Get user's reels
  getUserReels: publicProcedure
    .input(z.object({ userId: z.number(), limit: z.number().default(20) }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      return db.select().from(reels).where(eq(reels.userId, input.userId)).limit(input.limit);
    }),

  // Get reel details
  getReel: publicProcedure
    .input(z.object({ reelId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const result = await db.select().from(reels).where(eq(reels.id, input.reelId)).limit(1);
      return result[0] || null;
    }),

  // Like reel (increment likes count)
  likeReel: protectedProcedure
    .input(z.object({ reelId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      const reel = await db.select().from(reels).where(eq(reels.id, input.reelId)).limit(1);
      if (reel[0]) {
        await db.update(reels).set({ likes: reel[0].likes + 1 }).where(eq(reels.id, input.reelId));
      }

      return { success: true };
    }),

  // Unlike reel (decrement likes count)
  unlikeReel: protectedProcedure
    .input(z.object({ reelId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      
      const reel = await db.select().from(reels).where(eq(reels.id, input.reelId)).limit(1);
      if (reel[0] && reel[0].likes > 0) {
        await db.update(reels).set({ likes: reel[0].likes - 1 }).where(eq(reels.id, input.reelId));
      }

      return { success: true };
    }),

  // Get trending sounds
  getTrendingSounds: publicProcedure
    .input(z.object({ limit: z.number().default(20) }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      return db.select().from(sounds).orderBy(desc(sounds.uses)).limit(input.limit);
    }),

  // Get sound details
  getSound: publicProcedure
    .input(z.object({ soundId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      const result = await db.select().from(sounds).where(eq(sounds.id, input.soundId)).limit(1);
      return result[0] || null;
    }),
});
