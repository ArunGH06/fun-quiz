import { useMemo } from "react";
import { buildAvatarSvg } from "../lib/avatar";
import type { AvatarConfig } from "../lib/types";

export default function Avatar({
  config, size = 96, ring = false,
}: { config: AvatarConfig; size?: number; ring?: boolean }) {
  const svg = useMemo(() => buildAvatarSvg(config), [config]);
  return (
    <div
      style={{ width: size, height: size }}
      className={[
        "shrink-0 overflow-hidden rounded-full bg-brand-card-bg shadow-inner",
        ring ? "ring-2 ring-brand-stroke ring-offset-2 ring-offset-brand-bg" : "",
      ].join(" ")}
      // DiceBear returns trusted, self-generated SVG.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
