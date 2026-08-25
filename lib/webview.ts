/**
 * In-app browser (webview) detection.
 *
 * Instagram, Facebook and TikTok open links inside their own webviews, where
 * `getUserMedia` fails or hangs silently — and most of this business's
 * traffic arrives exactly from those apps. Detection is advisory for copy
 * (OrderConfirmation) but load-bearing for the voice assistant: without it
 * the voice button would simply "do nothing" for the largest user segment.
 *
 * Pure module (no "use client", no DOM) so it runs under `node --test`.
 */
export const IN_APP_BROWSER_RE =
  /(Instagram|FBAN|FBAV|TikTok|BytedanceWebview|musical_ly)/i;

export function isInAppUserAgent(userAgent: string): boolean {
  return IN_APP_BROWSER_RE.test(userAgent);
}
