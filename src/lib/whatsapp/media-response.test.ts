import { describe, expect, it } from "vitest";
import { mediaResponse } from "./media-response";

const bytes = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

describe("mediaResponse", () => {
  it("plays voice notes and photos in the page", () => {
    for (const t of ["audio/ogg; codecs=opus", "image/jpeg", "video/mp4"]) {
      const r = mediaResponse(bytes, t, null);
      expect(r.headers.get("content-type")).toBe(t);
      expect(r.headers.get("content-disposition")).toBe("inline");
    }
  });

  it("never serves a stranger's HTML or SVG as a page", () => {
    for (const t of ["text/html", "image/svg+xml", "application/xhtml+xml", "TEXT/HTML; charset=utf-8"]) {
      const r = mediaResponse(bytes, t, null);
      expect(r.headers.get("content-type")).toBe("application/octet-stream");
      expect(r.headers.get("content-disposition")).toBe("attachment");
    }
  });

  it("keeps customer files out of shared caches", () => {
    expect(mediaResponse(bytes, "image/png", null).headers.get("cache-control")).toContain("private");
  });

  it("serves byte ranges", async () => {
    const r = mediaResponse(bytes, "audio/ogg", "bytes=2-4");
    expect(r.status).toBe(206);
    expect(r.headers.get("content-range")).toBe("bytes 2-4/10");
    expect([...new Uint8Array(await r.arrayBuffer())]).toEqual([2, 3, 4]);
    expect(mediaResponse(bytes, "audio/ogg", "bytes=-3").headers.get("content-range")).toBe("bytes 7-9/10");
    expect(mediaResponse(bytes, "audio/ogg", "bytes=0-").headers.get("content-range")).toBe("bytes 0-9/10");
    expect(mediaResponse(bytes, "audio/ogg", "bytes=50-").status).toBe(416);
  });
});
