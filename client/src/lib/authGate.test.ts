import { describe, expect, it } from "vitest";
import { isProtectedPath, isPublicPath, PROTECTED_PATHS } from "./authGate";

describe("auth gate route classification", () => {
  it("keeps public pages public for logged-out visitors", () => {
    for (const path of ["/", "/videos", "/shorts", "/login", "/signup"]) {
      expect(isPublicPath(path)).toBe(true);
      expect(isProtectedPath(path)).toBe(false);
    }
  });

  it("protects account pages and mode selection", () => {
    for (const path of [
      "/feed",
      "/explore",
      "/profile",
      "/settings",
      "/creator-dashboard",
      "/level",
      "/messages",
      "/stories",
      "/live",
      "/welcome",
      "/mode-selection",
    ]) {
      expect(isProtectedPath(path)).toBe(true);
      expect(PROTECTED_PATHS[path].title.length).toBeGreaterThan(0);
      expect(PROTECTED_PATHS[path].description.length).toBeGreaterThan(0);
    }
  });

  it("leaves unlisted routes untouched", () => {
    expect(isProtectedPath("/marketplace")).toBe(false);
    expect(isPublicPath("/marketplace")).toBe(false);
  });
});
