import "server-only";
import { speechServerConfigured } from "@/lib/haider/settings";

/**
 * Server speech hook. Browser speech does not use this.
 * A future provider should read HAIDER_SPEECH_API_KEY here and return audio or a transcript.
 * The key is never sent to the browser.
 */
export function speechStatus() {
  if (!speechServerConfigured()) {
    return {
      available: false,
      reason: "Server voice is unavailable. HAIDER_SPEECH_API_KEY is not set.",
    };
  }
  return {
    available: false,
    reason: "HAIDER_SPEECH_API_KEY is set, and the server speech provider is not connected yet. Browsers that support speech still use the microphone and speaker.",
  };
}

export function speechRequestResult(): { status: number; error: string } {
  const status = speechStatus();
  if (!speechServerConfigured()) return { status: 503, error: status.reason };
  return { status: 501, error: status.reason };
}
