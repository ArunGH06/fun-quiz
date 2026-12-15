import { describe, it, expect } from "vitest";
import { randomConfig, buildAvatarSvg, AVATAR_OPTIONS } from "../lib/avatar";

describe("avatar", () => {
  it("randomConfig only uses allowed option values", () => {
    const c = randomConfig();
    for (const key of Object.keys(AVATAR_OPTIONS)) {
      expect(AVATAR_OPTIONS[key]).toContain(c[key]);
    }
  });
  it("buildAvatarSvg returns an svg string", () => {
    const svg = buildAvatarSvg(randomConfig());
    expect(svg).toContain("<svg");
  });
});
