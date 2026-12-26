import { describe, expect, it } from "vitest";
import { describeInbound } from "./inbound-content";

describe("describeInbound", () => {
  it("keeps plain text as it was", () => {
    expect(describeInbound({ type: "text", text: { body: "Hi" } })).toEqual({
      contentType: "text", text: "Hi", mediaUrl: null, preview: "Hi", typedText: "Hi",
    });
  });

  it("saves a voice note with a playable link and a label", () => {
    const c = describeInbound({ type: "audio", audio: { id: "123" } });
    expect(c).toMatchObject({ contentType: "audio", text: "", mediaUrl: "/api/whatsapp/media/123", preview: "🎤 Voice message", typedText: "" });
  });

  it("keeps a photo's caption for the bubble and automations", () => {
    const c = describeInbound({ type: "image", image: { id: "9", caption: "Is this in stock?" } });
    expect(c).toMatchObject({ contentType: "image", text: "Is this in stock?", typedText: "Is this in stock?" });
    expect(c.preview).toBe("📷 Photo: Is this in stock?");
  });

  it("shows a document's file name but doesn't treat it as typed text", () => {
    expect(describeInbound({ type: "document", document: { id: "1", filename: "cv.pdf" } })).toMatchObject({ contentType: "document", text: "cv.pdf", typedText: "" });
    expect(describeInbound({ type: "document", document: { id: "1", filename: "cv.pdf", caption: "cv.pdf" } })).toMatchObject({ text: "cv.pdf", typedText: "" });
    expect(describeInbound({ type: "document", document: { id: "1", filename: "cv.pdf", caption: "My CV" } })).toMatchObject({ text: "cv.pdf · My CV", typedText: "My CV" });
  });

  it("stores stickers as images, which the database allows", () => {
    expect(describeInbound({ type: "sticker", sticker: { id: "5" } })).toMatchObject({ contentType: "image", preview: "Sticker" });
  });

  it("describes locations by name, else coordinates", () => {
    expect(describeInbound({ type: "location", location: { latitude: 0.3, longitude: 32.5, name: "Garden City" } }).text).toBe("Garden City");
    expect(describeInbound({ type: "location", location: { latitude: 0.3, longitude: 32.5 } }).text).toBe("0.3, 32.5");
  });

  it("uses tapped button text", () => {
    expect(describeInbound({ type: "button", button: { text: "Yes please" } }).typedText).toBe("Yes please");
    expect(describeInbound({ type: "interactive" }, "Option A")).toMatchObject({ text: "Option A", typedText: "Option A" });
  });

  it("never leaves the chat list blank", () => {
    for (const type of ["unsupported", "contacts", "reaction", "order", "text"]) {
      expect(describeInbound({ type }).preview.trim(), type).not.toBe("");
    }
  });
});
