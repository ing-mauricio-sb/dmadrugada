import Image from "next/image";
import { SITE } from "@/lib/site";

/**
 * Sicán (the mascot) plus the wordmark.
 *
 * The apostrophe-D uses blue-ink, not blue. At 18px the wordmark counts as
 * normal text under WCAG (the large-text threshold is 18.66px bold / 24px
 * regular), so brand blue's 4.25:1 would fail. blue-ink is 6.66:1 and reads
 * as the same brand blue at this size.
 *
 * `tone="paper"` is the variant for night-coloured blocks (the footer). The
 * accent there is amber-soft, NOT blue-ink: blue-ink on night is 1.4:1, a
 * wordmark that vanishes into its own background. Measured in the browser
 * against #072142:
 *   paper      16.09 ✓
 *   amber-soft 11.17 ✓   (the "never text" rule for amber is about white
 *                         backgrounds, where it drops to 1.66 — see globals.css)
 */
export function Logo({
  size = 36,
  tone = "ink",
}: {
  size?: number;
  tone?: "ink" | "paper";
}) {
  const onPaper = tone === "ink";

  return (
    <span className="flex items-center gap-2">
      <Image
        src="/mascota.png"
        alt=""
        width={size}
        height={size}
        priority={onPaper}
        className="shrink-0"
      />
      <span
        className={`font-display text-lg leading-none font-extrabold tracking-tight ${
          onPaper ? "text-ink" : "text-paper"
        }`}
      >
        <span className={onPaper ? "text-blue-ink" : "text-amber-soft"}>
          D&apos;
        </span>
        {SITE.name.replace("D'", "")}
      </span>
    </span>
  );
}
