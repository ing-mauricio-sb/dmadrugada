import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isInAppUserAgent } from "./webview";

// Real UA fragments captured from the apps this business gets traffic from.
const IN_APP_UAS = [
  // Instagram iOS
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 334.0.4.32.98",
  // Facebook app (FBAN/FBAV)
  "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/20G81 [FBAN/FBIOS;FBAV/430.0.0.34.116]",
  // TikTok Android
  "Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/115.0.0.0 Mobile Safari/537.36 trill_2022803010 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/musical_ly",
  // TikTok webview marker
  "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 BytedanceWebview/d8a21c6",
];

const REGULAR_UAS = [
  // iOS Safari
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  // Android Chrome
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
  // Desktop Chrome on Windows
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "",
];

describe("isInAppUserAgent", () => {
  for (const ua of IN_APP_UAS) {
    it(`detects in-app webview: ${ua.slice(0, 60)}…`, () => {
      assert.equal(isInAppUserAgent(ua), true);
    });
  }

  for (const ua of REGULAR_UAS) {
    it(`passes regular browser: ${(ua || "(empty)").slice(0, 60)}`, () => {
      assert.equal(isInAppUserAgent(ua), false);
    });
  }
});
