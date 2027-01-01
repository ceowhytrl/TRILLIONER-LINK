import { z } from "zod";
import { eq, inArray } from "drizzle-orm";
import { protectedProcedure, router } from "../_core/trpc.js";
import {
  createMessage,
  getMessagesByConversation,
  getOrCreateConversation,
  getUserConversations,
  getDb,
} from "../db.js";
import { conversations, users } from "../../drizzle/schema.js";

type UserSummary = { id: number; name: string | null; handle: string | null; profileImage: string | null };

/** Batched users lookup (users.name / users.handle / users.profileImage) for name+avatar enrichment. */
async function loadUserSummaries(ids: number[]): Promise<Map<number, UserSummary>> {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];
  const byId = new Map<number, UserSummary>();
  if (unique.length === 0) return byId;
  const db = await getDb();
  if (!db) return byId;
  const rows = await db
    .select({ id: users.id, name: users.name, handle: users.handle, profileImage: users.profileImage })
    .from(users)
    .where(inArray(users.id, unique));
  for (const row of rows) byId.set(row.id, row);
  return byId;
}

export const messagesRouter = router({
  // Get all conversations for the current user
  getConversations: protectedProcedure.query(async ({ ctx }) => {
    const rows = await getUserConversations(ctx.user.id);
    const otherIds = rows.map((c) => (c.participant1Id === ctx.user.id ? c.participant2Id : c.participant1Id));
    const summaries = await loadUserSummaries(otherIds);
    // Added fields only: otherUserId / otherUserName / otherUserHandle / otherUserAvatar.
    return rows.map((c, i) => {
      const other = summaries.get(otherIds[i]);
      return {
        ...c,
        otherUserId: otherIds[i],
        otherUserName: other?.name ?? null,
        otherUserHandle: other?.handle ?? null,
        otherUserAvatar: other?.profileImage ?? null,
      };
    });
  }),

  // Get or create a conversation with another user
  getOrCreateConversation: protectedProcedure
    .input(z.object({ otherUserId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      if (input.otherUserId === ctx.user.id) {
        throw new Error("Cannot create conversation with yourself");
      }

      const conversation = await getOrCreateConversation(
        ctx.user.id,
        input.otherUserId
      );

      if (!conversation) {
        throw new Error("Failed to create conversation");
      }

      const other = (await loadUserSummaries([input.otherUserId])).get(input.otherUserId);
      return {
        ...conversation,
        otherUserId: input.otherUserId,
        otherUserName: other?.name ?? null,
        otherUserHandle: other?.handle ?? null,
        otherUserAvatar: other?.profileImage ?? null,
      };
    }),

  // Get messages in a conversation
  getMessages: protectedProcedure
    .input(
      z.object({
        conversationId: z.number(),
        limit: z.number().min(1).max(100).default(50),
      })
    )
    .query(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) {
        throw new Error("Database not available");
      }

      // Verify user is part of the conversation
      const convo = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, input.conversationId))
        .limit(1);

      if (!convo.length) {
        throw new Error("Conversation not found");
      }

      const conv = convo[0];
      if (
        ctx.user.id !== conv.participant1Id &&
        ctx.user.id !== conv.participant2Id
      ) {
        throw new Error("Unauthorized: You are not part of this conversation");
      }

      const messages = await getMessagesByConversation(
        input.conversationId,
        input.limit
      );
      const summaries = await loadUserSummaries(messages.map((m) => m.senderId));
      // Added fields only: senderName / senderHandle / senderAvatar.
      return messages.map((m) => {
        const sender = summaries.get(m.senderId);
        return {
          ...m,
          senderName: sender?.name ?? null,
          senderHandle: sender?.handle ?? null,
          senderAvatar: sender?.profileImage ?? null,
        };
      });
    }),

  // Send a message
  sendMessage: protectedProcedure
    .input(
      z.object({
        conversationId: z.number(),
        content: z.string().min(1).max(5000),
        imageUrl: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) {
        throw new Error("Database not available");
      }

      // Verify user is part of the conversation
      const convo = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, input.conversationId))
        .limit(1);

      if (!convo.length) {
        throw new Error("Conversation not found");
      }

      const conv = convo[0];
      if (
        ctx.user.id !== conv.participant1Id &&
        ctx.user.id !== conv.participant2Id
      ) {
        throw new Error("Unauthorized: You are not part of this conversation");
      }

      const message = await createMessage(
        input.conversationId,
        ctx.user.id,
        input.content,
        input.imageUrl
      );

      if (!message) {
        throw new Error("Failed to send message");
      }

      const sender = (await loadUserSummaries([ctx.user.id])).get(ctx.user.id);
      return {
        ...message,
        senderName: sender?.name ?? null,
        senderHandle: sender?.handle ?? null,
        senderAvatar: sender?.profileImage ?? null,
      };
    }),
});
