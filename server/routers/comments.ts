import { z } from "zod";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc.js";
import { assertPublishable } from "../contentModeration.js";
import { and, eq, gt, inArray } from "drizzle-orm";
import { channelMemberships, membershipTiers, posts, users, videos } from "../../drizzle/schema.js";
import { getDb } from "../db.js";
import {
  createComment,
  getCommentsByPostId,
  getCommentsByVideoId,
  getReplies,
  updateCommentLikes,
  addLike,
  removeLike,
  hasUserLiked,
} from "../db.js";

async function withAuthor<T extends { userId: number }>(rows: T[], channelCreatorId?: number) {
  const enriched = rows.map((r) => ({ ...r, authorName: null as string | null, authorHandle: null as string | null, authorAvatar: null as string | null, memberTierName: null as string | null }));
  const ids = [...new Set(rows.map((r) => r.userId))];
  if (!ids.length) return enriched;
  const db = await getDb();
  if (!db) return enriched;
  const authors = await db.select({ id: users.id, name: users.name, handle: users.handle, profileImage: users.profileImage }).from(users).where(inArray(users.id, ids));
  const byId = new Map(authors.map((a) => [a.id, a]));
  // Member badge: only paid, unexpired memberships of this channel.
  const tierByMember = new Map<number, string>();
  if (channelCreatorId) {
    const members = await db.select({ memberId: channelMemberships.memberId, tierName: membershipTiers.name })
      .from(channelMemberships)
      .innerJoin(membershipTiers, eq(channelMemberships.tierId, membershipTiers.id))
      .where(and(
        eq(channelMemberships.creatorId, channelCreatorId),
        inArray(channelMemberships.memberId, ids),
        inArray(channelMemberships.status, ["active", "cancelled"]),
        gt(channelMemberships.periodEnd, new Date()),
      ));
    for (const m of members) tierByMember.set(m.memberId, m.tierName);
  }
  return enriched.map((r) => { const a = byId.get(r.userId); return { ...r, authorName: a?.name ?? null, authorHandle: a?.handle ?? null, authorAvatar: a?.profileImage ?? null, memberTierName: tierByMember.get(r.userId) ?? null }; });
}

async function channelOwnerId(kind: "post" | "video", id: number): Promise<number | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const table = kind === "post" ? posts : videos;
  const row = (await db.select({ userId: table.userId }).from(table).where(eq(table.id, id)).limit(1))[0];
  return row?.userId;
}

export const commentsRouter = router({
  // Get comments for a post
  getPostComments: publicProcedure
    .input(
      z.object({
        postId: z.number(),
        limit: z.number().min(1).max(100).default(50),
      })
    )
    .query(async ({ input }) => {
      return await withAuthor(await getCommentsByPostId(input.postId, input.limit), await channelOwnerId("post", input.postId));
    }),

  // Get comments for a video
  getVideoComments: publicProcedure
    .input(
      z.object({
        videoId: z.number(),
        limit: z.number().min(1).max(100).default(50),
      })
    )
    .query(async ({ input }) => {
      return await withAuthor(await getCommentsByVideoId(input.videoId, input.limit), await channelOwnerId("video", input.videoId));
    }),

  // Get replies to a comment
  getReplies: publicProcedure
    .input(z.object({ commentId: z.number() }))
    .query(async ({ input }) => {
      return await withAuthor(await getReplies(input.commentId));
    }),

  // Create comment (protected)
  createComment: protectedProcedure
    .input(
      z.object({
        content: z.string().min(1).max(1000),
        postId: z.number().optional(),
        videoId: z.number().optional(),
        parentCommentId: z.number().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (!input.postId && !input.videoId) {
        throw new Error("Either postId or videoId is required");
      }

      await assertPublishable({ text: input.content });
      const comment = await createComment(
        ctx.user.id,
        input.content,
        input.postId,
        input.videoId,
        input.parentCommentId
      );

      if (!comment) {
        throw new Error("Failed to create comment");
      }

      const [enriched] = await withAuthor([comment]);
      return enriched;
    }),

  // Like comment (protected)
  likeComment: protectedProcedure
    .input(z.object({ commentId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const alreadyLiked = await hasUserLiked(ctx.user.id, undefined, undefined, input.commentId);
      if (alreadyLiked) {
        throw new Error("Already liked this comment");
      }

      await addLike(ctx.user.id, undefined, undefined, input.commentId);
      await updateCommentLikes(input.commentId, true);

      return { success: true };
    }),

  // Unlike comment (protected)
  unlikeComment: protectedProcedure
    .input(z.object({ commentId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const hasLiked = await hasUserLiked(ctx.user.id, undefined, undefined, input.commentId);
      if (!hasLiked) {
        throw new Error("You haven't liked this comment");
      }

      await removeLike(ctx.user.id, undefined, undefined, input.commentId);
      await updateCommentLikes(input.commentId, false);

      return { success: true };
    }),

  // Check if user liked comment
  hasLiked: protectedProcedure
    .input(z.object({ commentId: z.number() }))
    .query(async ({ input, ctx }) => {
      return await hasUserLiked(ctx.user.id, undefined, undefined, input.commentId);
    }),
});
