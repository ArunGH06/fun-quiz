/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // ---------------------------------------------------------------------
      // Semantic color tokens — the ONLY place hex values live. Components
      // reference tokens (`bg-brand-card-bg`, `text-brand-error`), never raw
      // hex, so a palette swap is a one-file change.
      //
      // "Luxury/editorial": warm off-white page, white card surfaces, a single
      // gold accent stroke, near-black text, muted (not saturated) status hues.
      // ---------------------------------------------------------------------
      colors: {
        brand: {
          bg: "#FFFEFB", // page background
          "header-bg": "#F2F0EC", // subtle section/header background, secondary button bg
          "card-bg": "#FFFFFF", // card/modal surface
          stroke: "#C28207", // primary accent (gold) — borders, icons, large primary buttons
          // Derived darker gold. Not part of the base token set, but
          // interactive states and small gold text need it: white-on-#C28207
          // is 3.2:1 and #C28207-on-white is 3.2:1 — both below AA for normal
          // text. #8F5E04 is 5.6:1 both ways. Use for gold button hover, gold
          // text below ~24px, and small gold-filled buttons.
          "stroke-dark": "#8F5E04",
          "stroke-secondary": "#E7DFD0", // borders, dividers, hover states
          "text-primary": "#1E1E1E", // headings, primary body text
          "text-secondary": "#5F5F5F", // secondary/supporting text
          "text-muted": "#8D8D8D", // placeholders, disabled
          success: "#2E7D32",
          warning: "#ED6C02",
          error: "#D32F2F",
        },
        // Answer-tile quartet — quiz-specific, harmonised with the gold accent
        // (garnet / teal / gold / plum). All ≥5.5:1 behind the white tile text.
        ans: { red: "#A63D3A", blue: "#2F6E69", yellow: "#8F5E04", green: "#6B4E8C" },
      },
      fontFamily: {
        // Cormorant Garamond = editorial serif for page titles + section
        // headings. Inter = body, form inputs, table cells, buttons.
        //
        // The colour-emoji fonts sit immediately after the text font and BEFORE
        // system-ui/Georgia on purpose. Neither text font has emoji glyphs, so
        // emoji fall through to the next family that does — and on Linux that
        // would be DejaVu Sans, which ships flat monochrome outlines for a
        // handful of codepoints (😂 U+1F602, 😮 U+1F62E, ❤ U+2764) and outranks
        // Noto Color Emoji in fontconfig. The result was some reaction emoji
        // rendering in colour and others as grey outlines. Listing the emoji
        // fonts first fixes it; they carry no Latin glyphs, so ordinary text is
        // unaffected.
        serif: [
          "Cormorant Garamond",
          "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji",
          "Georgia", "Cambria", "serif",
        ],
        sans: [
          "Inter",
          "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji",
          "system-ui", "-apple-system", "sans-serif",
        ],
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "scale(0.94)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        shimmer: {
          "0%,100%": { opacity: "0.85" },
          "50%": { opacity: "1" },
        },
        // Emoji reaction rising up the host screen. Duration must stay in sync
        // with REACTION_TTL_MS in src/lib/reactions.ts, which unmounts it.
        //
        // Deliberately translateY-only: animating scale() makes the browser
        // rasterise the label and avatar once and GPU-stretch them, which is
        // what made these render blurry. No horizontal translate either, so the
        // element never lands on a half-pixel — centring is done with a fixed
        // width and an exact negative margin in ReactionOverlay.
        "float-up": {
          "0%": { opacity: "0", transform: "translateY(0)" },
          "10%": { opacity: "1", transform: "translateY(-6vh)" },
          "78%": { opacity: "1", transform: "translateY(-52vh)" },
          "100%": { opacity: "0", transform: "translateY(-68vh)" },
        },
      },
      animation: {
        "fade-in": "fade-in 260ms ease-out",
        "pop-in": "pop-in 300ms cubic-bezier(0.34,1.56,0.64,1)",
        shimmer: "shimmer 2.4s ease-in-out infinite",
        "float-up": "float-up 3s ease-out forwards",
      },
    },
  },
  plugins: [],
};
