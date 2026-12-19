import { describe, it, expect, beforeAll, afterEach, vi } from "vitest";
import { createSessionValue, readSessionValue } from "@/lib/session";

// A fake secret used ONLY in tests (the real one stays in .env.local)
const TEST_SECRET = "test-only-secret-0123456789abcdef0123456789";

beforeAll(() => {
  process.env.SESSION_SECRET = TEST_SECRET;
});

afterEach(() => {
  vi.useRealTimers();
  process.env.SESSION_SECRET = TEST_SECRET;
});

describe("Session cookie (lib/session.ts)", () => {
  it("accepts a genuine cookie and returns the user id and version", () => {
    const { value } = createSessionValue(7, 2);
    expect(readSessionValue(value)).toEqual({ userId: 7, version: 2 });
  });

  it("rejects a cookie where someone changed the user id (e.g. to become user 1)", () => {
    const { value } = createSessionValue(7, 2);
    const parts = value.split(".");
    parts[0] = "1";
    expect(readSessionValue(parts.join("."))).toBeNull();
  });

  it("rejects a cookie where someone changed the session version", () => {
    const { value } = createSessionValue(7, 2);
    const parts = value.split(".");
    parts[1] = "3";
    expect(readSessionValue(parts.join("."))).toBeNull();
  });

  it("rejects a cookie where someone pushed the expiry time later", () => {
    const { value } = createSessionValue(7, 2);
    const parts = value.split(".");
    parts[2] = String(Number(parts[2]) + 24 * 60 * 60 * 1000);
    expect(readSessionValue(parts.join("."))).toBeNull();
  });

  it("rejects a cookie with an edited signature", () => {
    const { value } = createSessionValue(7, 2);
    const last = value.slice(-1);
    const edited = value.slice(0, -1) + (last === "A" ? "B" : "A");
    expect(readSessionValue(edited)).toBeNull();
  });

  it("rejects a cookie signed with a different secret", () => {
    process.env.SESSION_SECRET = "another-secret-abcdefghijklmnopqrstuvwxyz0123";
    const { value } = createSessionValue(7, 2);
    process.env.SESSION_SECRET = TEST_SECRET;
    expect(readSessionValue(value)).toBeNull();
  });

  it("still accepts the cookie just before 8 hours", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T09:00:00Z"));
    const { value } = createSessionValue(7, 2);
    vi.setSystemTime(new Date("2026-01-01T16:59:00Z")); // 7 h 59 min later
    expect(readSessionValue(value)).toEqual({ userId: 7, version: 2 });
  });

  it("rejects the cookie after 8 hours (expired)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T09:00:00Z"));
    const { value } = createSessionValue(7, 2);
    vi.setSystemTime(new Date("2026-01-01T17:01:00Z")); // 8 h 1 min later
    expect(readSessionValue(value)).toBeNull();
  });

  it("rejects empty and rubbish values", () => {
    for (const bad of [undefined, "", "abc", "1.2.3", "1.2.3.4.5", "....", "7.2.9999999999999.xyz"]) {
      expect(readSessionValue(bad)).toBeNull();
    }
  });

  it("refuses to work without a strong SESSION_SECRET", () => {
    process.env.SESSION_SECRET = "short";
    expect(() => createSessionValue(7, 2)).toThrow();
  });
});