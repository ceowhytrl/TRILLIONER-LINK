// @vitest-environment jsdom
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SignInCard } from "./SignInCard";

describe("SignInCard", () => {
  it("shows logo, title, and sign-in / create-account actions", () => {
    render(<SignInCard title="Your Level" description="Sign in to see your level." />);
    expect(screen.getByText("Your Level")).toBeTruthy();
    expect(screen.getByText("Sign in to see your level.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create account" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Back to home" })).toBeTruthy();
  });
});
