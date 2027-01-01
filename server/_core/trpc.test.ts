import { TRPCError } from "@trpc/server";
import { describe, expect, it } from "vitest";
import { GENERIC_ERROR_MESSAGE, userFacingErrorMessage } from "./trpc.js";

const internal = (message: string, cause?: unknown) =>
  new TRPCError({ code: "INTERNAL_SERVER_ERROR", message, cause: cause as Error | undefined });

describe("userFacingErrorMessage", () => {
  it("masks raw SQL/driver errors", () => {
    expect(
      userFacingErrorMessage(
        internal("Failed query: insert into `users` (`openId`) values (?) on duplicate key update `name` = ?"),
      ),
    ).toBe(GENERIC_ERROR_MESSAGE);
    expect(userFacingErrorMessage(internal("Connections using insecure transport are prohibited"))).toBe(
      GENERIC_ERROR_MESSAGE,
    );
    expect(userFacingErrorMessage(internal("Database not available"))).toBe(GENERIC_ERROR_MESSAGE);
    expect(
      userFacingErrorMessage(internal("boom", Object.assign(new Error("boom"), { code: "ER_ACCESS_DENIED_ERROR" }))),
    ).toBe(GENERIC_ERROR_MESSAGE);
  });

  it("keeps intentional user-facing messages", () => {
    expect(userFacingErrorMessage(internal("Payment gateway not connected yet. Please try again later."))).toBe(
      "Payment gateway not connected yet. Please try again later.",
    );
    expect(userFacingErrorMessage(internal("Post not found"))).toBe("Post not found");
    expect(
      userFacingErrorMessage(
        new TRPCError({ code: "PRECONDITION_FAILED", message: "Live streaming server is not connected yet. Please try again later." }),
      ),
    ).toBe("Live streaming server is not connected yet. Please try again later.");
  });

  it("shows the first validation issue instead of raw zod JSON", () => {
    const cause = { issues: [{ message: "Enter a valid Bangladeshi mobile number (01XXXXXXXXX)" }] };
    expect(
      userFacingErrorMessage(
        new TRPCError({ code: "BAD_REQUEST", message: JSON.stringify(cause.issues), cause: cause as never }),
      ),
    ).toBe("Enter a valid Bangladeshi mobile number (01XXXXXXXXX)");
  });
});
