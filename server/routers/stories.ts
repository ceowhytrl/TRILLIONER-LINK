import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc.js";
import { stories, users } from "../../drizzle/schema.js";
import { eq, inArray } from "drizzle-orm";
import { getDb } from "../db.js";
import {
  createStory,
  getStoriesByUserId,
  getFollowingStories,
  incrementStoryViews,
} from "../db.js";

export const isValidStoryShareSource = (mediaType: "image" | "video", sourceType: "video" | "reel") => mediaType === "video" && (sourceType === "video" || sourceType === "reel");

/**
 * Adds authorName / authorHandle / authorAvatar (users.name / users.handle /
 * users.profileImage) to story rows. Existing fields are untouched. If the DB
 * is unavailable the rows are returned unchanged (no author fields added).
 */
async function withAuthor<T extends { userId: number }>(rows: T[]) {
  const enriched = rows.map((story) => ({
    ...story,
    authorName: null as string | null,
    authorHandle: null as string | null,
    authorAvatar: null as string | null,
  }));
  const ids = [...new Set(rows.map((story) => story.userId))];
  if (ids.length === 0) return enriched;
  const db = await getDb();
  if (!db) return rows as unknown as typeof enriched;
  const summaries = await db
    .select({ id: users.id, name: users.name, handle: users.handle, profileImage: users.profileImage })
    .from(users)
    .where(inArray(users.id, ids));
  const byId = new Map(summaries.map((row) => [row.id, row]));
  return enriched.map((story) => {
    const author = byId.get(story.userId);
    return {
      ...story,
      authorName: author?.name ?? null,
      authorHandle: author?.handle ?? null,
      authorAvatar: author?.profileImage ?? null,
    };
  });
}

export const storiesRouter = router({
  // Get stories by user
  getUserStories: publicProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      return withAuthor(await getStoriesByUserId(input.userId));
    }),

  // Get stories from following users
  getFollowingStories: protectedProcedure.query(async ({ ctx }) => {
    return withAuthor(await getFollowingStories(ctx.user.id));
  }),

  // Create story (protected)
  createStory: protectedProcedure
    .input(
      z.object({
        mediaUrl: z.string().url(),
        mediaType: z.enum(["image", "video"]),
        caption: z.string().max(500).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const story = await createStory(
        ctx.user.id,
        input.mediaUrl,
        input.mediaType,
        input.caption
      );

      if (!story) {
        throw new Error("Failed to create story");
      }

      return story;
    }),

  shareToStory: protectedProcedure
    .input(z.object({ mediaUrl: z.string().url(), mediaType: z.literal("video"), caption: z.string().max(500).optional(), sourceType: z.enum(["video", "reel"]), sourceId: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      if (!isValidStoryShareSource(input.mediaType, input.sourceType)) throw new Error("Only supported video media can be shared to Stories");
      const story = await createStory(ctx.user.id, input.mediaUrl, input.mediaType, input.caption);
      if (!story) throw new Error("Failed to share this media to your Story");
      const db = await getDb();
      if (!db) throw new Error("Database not available");
      await db.update(stories).set({ sharedSourceType: input.sourceType, sharedSourceId: input.sourceId }).where(eq(stories.id, story.id));
      return { ...story, sharedSourceType: input.sourceType, sharedSourceId: input.sourceId };
    }),

  // View story (increment views)
  viewStory: publicProcedure
    .input(z.object({ storyId: z.number() }))
    .mutation(async ({ input }) => {
      await incrementStoryViews(input.storyId);
      return { success: true };
    }),
});
