import { describe, expect, it } from "vitest";
import { isUnsupportedMessage } from "./unsupported";

describe("isUnsupportedMessage", () => {
  it("flags messages WhatsApp could not pass on", () => {
    expect(isUnsupportedMessage({ type: "unsupported" })).toBe(true);
  });

  it("leaves every readable type alone", () => {
    for (const type of ["text", "image", "audio", "video", "document", "sticker", "location", "interactive", "button", "reaction"]) {
      expect(isUnsupportedMessage({ type }), type).toBe(false);
    }
    expect(isUnsupportedMessage({})).toBe(false);
  });
});
