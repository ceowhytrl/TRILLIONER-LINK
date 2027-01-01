import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc.js";
import { assertPublishable } from "../contentModeration.js";
import { inArray } from "drizzle-orm";
import { users } from "../../drizzle/schema.js";
import {
  createPost,
  getDb,
  getPostsByUserId,
  getFeedPosts,
  getPostById,
  updatePostLikes,
  addLike,
  removeLike,
  hasUserLiked,
} from "../db.js";

/**
 * Adds authorName / authorHandle / authorAvatar (users.name / users.handle /
 * users.profileImage) to post rows. Existing fields are untouched. If the DB
 * is unavailable the rows are returned unchanged (no author fields added).
 */
async function withAuthor<T extends { userId: number }>(posts: T[]) {
  const enriched = posts.map((post) => ({
    ...post,
    authorName: null as string | null,
    authorHandle: null as string | null,
    authorAvatar: null as string | null,
  }));
  const ids = [...new Set(posts.map((post) => post.userId))];
  if (ids.length === 0) return enriched;
  const db = await getDb();
  if (!db) return posts as unknown as typeof enriched;
  const rows = await db
    .select({ id: users.id, name: users.name, handle: users.handle, profileImage: users.profileImage })
    .from(users)
    .where(inArray(users.id, ids));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return enriched.map((post) => {
    const author = byId.get(post.userId);
    return {
      ...post,
      authorName: author?.name ?? null,
      authorHandle: author?.handle ?? null,
      authorAvatar: author?.profileImage ?? null,
    };
  });
}

async function withAuthorSingle<T extends { userId: number }>(post: T | null) {
  if (!post) return post;
  const [enriched] = await withAuthor([post]);
  return enriched;
}

export const feedRouter = router({
  // Get all posts for the feed
  getFeed: publicProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(20),
        offset: z.number().min(0).default(0),
      })
    )
    .query(async ({ input }) => {
      const posts = await withAuthor(await getFeedPosts(input.limit, input.offset));
      return {
        posts,
        total: posts.length,
      };
    }),

  // Get posts by a specific user
  getUserPosts: publicProcedure
    .input(
      z.object({
        userId: z.number(),
        limit: z.number().min(1).max(100).default(20),
        offset: z.number().min(0).default(0),
      })
    )
    .query(async ({ input }) => {
      const posts = await withAuthor(await getPostsByUserId(input.userId, input.limit, input.offset));
      return {
        posts,
        total: posts.length,
      };
    }),

  // Get a single post
  getPost: publicProcedure
    .input(z.object({ postId: z.number() }))
    .query(async ({ input }) => {
      const post = await getPostById(input.postId);
      if (!post) {
        throw new Error("Post not found");
      }
      return withAuthorSingle(post);
    }),

  // Create a new post (protected)
  createPost: protectedProcedure
    .input(
      z.object({
        content: z.string().min(1).max(5000),
        imageUrl: z.string().optional(),
        videoUrl: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const mediaType = input.videoUrl ? "video" : input.imageUrl ? "image" : undefined;
      await assertPublishable({ text: input.content, mediaUrl: input.videoUrl ?? input.imageUrl, mediaType });
      const post = await createPost(
        ctx.user.id,
        input.content,
        input.imageUrl,
        input.videoUrl
      );

      if (!post) {
        throw new Error("Failed to create post");
      }

      return withAuthorSingle(post);
    }),

  // Like a post (protected)
  likePost: protectedProcedure
    .input(z.object({ postId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const post = await getPostById(input.postId);
      if (!post) {
        throw new Error("Post not found");
      }

      const alreadyLiked = await hasUserLiked(ctx.user.id, input.postId);
      if (alreadyLiked) {
        throw new Error("Already liked this post");
      }

      await addLike(ctx.user.id, input.postId);
      await updatePostLikes(input.postId, true);

      const updatedPost = await getPostById(input.postId);
      return withAuthorSingle(updatedPost);
    }),

  // Unlike a post (protected)
  unlikePost: protectedProcedure
    .input(z.object({ postId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const post = await getPostById(input.postId);
      if (!post) {
        throw new Error("Post not found");
      }

      const hasLiked = await hasUserLiked(ctx.user.id, input.postId);
      if (!hasLiked) {
        throw new Error("You haven't liked this post");
      }

      await removeLike(ctx.user.id, input.postId);
      await updatePostLikes(input.postId, false);

      const updatedPost = await getPostById(input.postId);
      return withAuthorSingle(updatedPost);
    }),

  // Check if user has liked a post
  hasLiked: protectedProcedure
    .input(z.object({ postId: z.number() }))
    .query(async ({ input, ctx }) => {
      return await hasUserLiked(ctx.user.id, input.postId);
    }),
});
