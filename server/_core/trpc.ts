import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '../../shared/const.js';
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context.js";

export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

/**
 * Messages that are deliberately written for the user even though they are
 * thrown as plain Errors (which tRPC reports as INTERNAL_SERVER_ERROR).
 */
const USER_FACING_MESSAGE =
  /payment gateway not connected|live streaming server is not connected|cannot be published|pending safety review|not found|not owned by|already (liked|following|subscribed|taken|has|accepted)|haven't liked|not following|is required|are required|no longer (available|active)|not enough stock|amount mismatch|verification failed|cannot be deleted|cannot accept your own|only .* (owner|creator|admins|your own)|unauthorized|expired|invite points|unlock this reward|subscribe to this channel|before organizing|does not exist|need .* points/i;

/** Text that must never reach the client: SQL, driver/network errors, env names, stacks. */
const INTERNAL_MESSAGE =
  /failed query|insert into|select\b.+\bfrom\b|update\b.+\bset\b|delete from|duplicate (key|entry)|on duplicate|unknown column|table .+ doesn't exist|ER_[A-Z_]+|ECONN[A-Z]*|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|mysql|drizzle|tidb|sqlstate|database not available|insecure transport|access denied|unknown database|too many connections|server has gone away|lost connection|handshake|is not configured|_API_KEY|_SECRET|api[_ ]?key|request failed with status code|network error|cannot read propert|is not a function|is not defined|undefined is not|null is not|\.ts:\d+|\.js:\d+|node_modules|at\s+\w+\s+\(/i;

function validationMessage(cause: unknown): string | null {
  const issues = (cause as { issues?: unknown } | null)?.issues;
  if (!Array.isArray(issues) || issues.length === 0) return null;
  const first = issues[0] as { message?: unknown };
  return typeof first?.message === "string" && first.message.trim() ? first.message : null;
}

/**
 * Decides what error text the client may see.
 * - Non-internal tRPC codes (validation, auth, not-found, moderation, ...)
 *   keep their intentional message; zod validation shows the first issue
 *   instead of raw JSON.
 * - Internal errors keep short, deliberately user-facing messages (for
 *   example "Payment gateway not connected yet...") and mask everything
 *   else (raw SQL/driver/network/runtime text) behind a generic message.
 */
export function userFacingErrorMessage(error: TRPCError): string {
  const message = error.message?.trim() ?? "";
  const fromValidation = validationMessage(error.cause);
  if (fromValidation) return fromValidation;
  if (error.code !== "INTERNAL_SERVER_ERROR") return message || GENERIC_ERROR_MESSAGE;
  if (!message || message.length > 180 || message.includes("\n")) return GENERIC_ERROR_MESSAGE;
  if (INTERNAL_MESSAGE.test(message)) return GENERIC_ERROR_MESSAGE;
  const causeCode = (error.cause as { code?: unknown } | null)?.code;
  if (typeof causeCode === "string" && /^(ER_|ECONN|ETIMEDOUT|ENOTFOUND|EAI_)/.test(causeCode)) {
    return GENERIC_ERROR_MESSAGE;
  }
  const causeName = (error.cause as { name?: unknown } | null)?.name;
  if (typeof causeName === "string" && causeName !== "Error" && causeName !== "TRPCError") {
    return GENERIC_ERROR_MESSAGE;
  }
  if (USER_FACING_MESSAGE.test(message)) return message;
  // Short plain sentences from our own code (e.g. "Failed to create post")
  // are intentional; anything with code-like characters is not.
  if (/^[A-Za-z][A-Za-z0-9 ,.'’()/-]*[.!]?$/.test(message)) return message;
  return GENERIC_ERROR_MESSAGE;
}

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      message: userFacingErrorMessage(error),
      data: {
        ...shape.data,
        stack: undefined,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);
