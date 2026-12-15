import { describe, it, expect } from "vitest";
import { REACTIONS } from "../lib/reactions";

/**
 * Invariants of the client-side list. The cross-language check that this list
 * matches the server allowlist lives in the backend suite
 * (tests/live/test_reactions_frontend_sync.py) — Vite sandboxes reads outside
 * the frontend root, and widening that sandbox would let the dev server serve
 * backend source over the LAN.
 */
describe("emoji allowlist", () => {
  it("has no duplicate emoji", () => {
    const emoji = REACTIONS.map((r) => r.emoji);
    expect(new Set(emoji).size).toBe(emoji.length);
  });

  it("has no duplicate labels, since labels are the accessible button names", () => {
    const labels = REACTIONS.map((r) => r.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("offers enough choices to be worth scrolling", () => {
    expect(REACTIONS.length).toBeGreaterThan(12);
  });
});
