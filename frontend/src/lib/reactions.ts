/**
 * Mirror of the server-side allowlist in `backend/app/live/reactions.py`.
 * That file is the authority — the server rejects anything not in its tuple, so
 * these strings must match it byte for byte.
 *
 * Written as explicit escapes on purpose: ❤️ is U+2764 followed by an invisible
 * variation selector U+FE0F, and a copy-paste that drops it produces an emoji
 * that looks identical here but is silently rejected by the server.
 */
export const REACTIONS = [
  // The first six stay first: they are what fits on screen before scrolling.
  { emoji: "\u{1F602}", label: "laughing" }, // 😂
  { emoji: "\u{1F525}", label: "fire" }, // 🔥
  { emoji: "\u{1F44F}", label: "applause" }, // 👏
  { emoji: "\u{1F62E}", label: "surprised" }, // 😮
  { emoji: "\u{2764}\u{FE0F}", label: "love" }, // ❤️
  { emoji: "\u{1F389}", label: "celebrate" }, // 🎉
  { emoji: "\u{1F92F}", label: "mind blown" }, // 🤯
  { emoji: "\u{1F4AF}", label: "nailed it" }, // 💯
  { emoji: "\u{1F9E0}", label: "big brain" }, // 🧠
  { emoji: "\u{1F914}", label: "thinking" }, // 🤔
  { emoji: "\u{1F62D}", label: "crying" }, // 😭
  { emoji: "\u{1F631}", label: "screaming" }, // 😱
  { emoji: "\u{1F973}", label: "partying" }, // 🥳
  { emoji: "\u{1F60E}", label: "cool" }, // 😎
  { emoji: "\u{1F64C}", label: "hands up" }, // 🙌
  { emoji: "\u{1F44D}", label: "thumbs up" }, // 👍
  { emoji: "\u{1F680}", label: "rocket" }, // 🚀
  { emoji: "\u{1F37F}", label: "popcorn" }, // 🍿
] as const;

/** Matches REACTION_COOLDOWN_S on the server, which is the real gate. */
export const REACTION_COOLDOWN_MS = 1000;

/** How long a single reaction stays on the host screen. */
export const REACTION_TTL_MS = 3000;

/**
 * Cap on reactions rendered at once. The server cooldown stops one player
 * spamming, but 40 players reacting to the same reveal would animate 40 avatar
 * SVGs simultaneously and jank a projector.
 */
export const MAX_VISIBLE_REACTIONS = 12;
