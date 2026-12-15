import { createAvatar } from "@dicebear/core";
import { avataaars } from "@dicebear/collection";
import type { AvatarConfig } from "./types";

// A curated subset of avataaars options exposed as player-editable pickers.
// NOTE: "blank" is a UI-only sentinel (not a real avataaars enum value) meaning
// "no accessory / no facial hair" — buildAvatarSvg maps it to probability 0
// instead of passing it through to @dicebear/collection (whose schema has no
// "blank" enum member; see KEY_MAP handling below).
export const AVATAR_OPTIONS: Record<string, string[]> = {
  top: ["shortFlat", "shortCurly", "hat", "hijab", "turban", "winterHat1", "longButNotTooLong", "bob", "bun", "curly"],
  hairColor: ["2c1b18", "724133", "a55728", "b58143", "d6b370", "e8e1e1", "ecdcbf", "f59797"],
  accessories: ["blank", "prescription01", "prescription02", "round", "sunglasses", "wayfarers"],
  facialHair: ["blank", "beardLight", "beardMedium", "moustacheFancy"],
  clothing: ["blazerAndShirt", "hoodie", "graphicShirt", "collarAndSweater", "shirtCrewNeck", "overall"],
  clothesColor: ["262e33", "3c4f5c", "65c9ff", "929598", "ff5c5c", "ffafb9", "ffffb1", "25557c"],
  eyes: ["default", "happy", "wink", "hearts", "squint", "surprised"],
  mouth: ["default", "smile", "twinkle", "tongue", "serious", "eating"],
  skinColor: ["614335", "ae5d29", "d08b5b", "edb98a", "f8d25c", "fd9841", "ffdbb4"],
};

// Map our picker keys to avataaars option names (each takes a string[]).
const KEY_MAP: Record<string, string> = {
  top: "top",
  hairColor: "hairColor",
  accessories: "accessories",
  facialHair: "facialHair",
  clothing: "clothing",
  clothesColor: "clothesColor",
  eyes: "eyes",
  mouth: "mouth",
  skinColor: "skinColor",
};

export function randomConfig(rng: () => number = Math.random): AvatarConfig {
  const cfg: AvatarConfig = {};
  for (const [key, values] of Object.entries(AVATAR_OPTIONS)) {
    cfg[key] = values[Math.floor(rng() * values.length)];
  }
  return cfg;
}

export function buildAvatarSvg(config: AvatarConfig): string {
  const opts: Record<string, unknown> = { seed: "fun_quiz" };
  for (const [key, avaKey] of Object.entries(KEY_MAP)) {
    const val = config[key];
    if (!val) continue;
    if (val === "blank") {
      // "blank" isn't a valid avataaars enum value — omit the option and
      // force its probability to 0 so it doesn't render at all.
      if (key === "accessories") opts["accessoriesProbability"] = 0;
      if (key === "facialHair") opts["facialHairProbability"] = 0;
      continue;
    }
    // avataaars expects arrays and turns non-blank accessories/facialHair on.
    opts[avaKey] = [val];
    if (key === "accessories") opts["accessoriesProbability"] = 100;
    if (key === "facialHair") opts["facialHairProbability"] = 100;
  }
  return createAvatar(avataaars, opts).toString();
}
