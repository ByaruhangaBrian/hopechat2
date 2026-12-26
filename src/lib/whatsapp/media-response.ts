/**
 * Headers and byte ranges for customer files served from our own domain.
 *
 * Only plain photo/audio/video types may open in the page. Everything else
 * (HTML, SVG, PDFs, unknown) downloads, so a file sent by a stranger can never
 * run as a page inside a signed-in dashboard.
 */
const INLINE = /^(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/(mp4|3gpp|webm|quicktime))$/;

export function mediaResponse(bytes: Uint8Array<ArrayBuffer>, rawType: string, range: string | null): Response {
  const base = rawType.split(';')[0].trim().toLowerCase();
  const inline = INLINE.test(base);
  const headers: Record<string, string> = {
    'Content-Type': inline || base === 'application/pdf' ? rawType : 'application/octet-stream',
    'Content-Disposition': inline ? 'inline' : 'attachment',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'private, max-age=86400',
    'Accept-Ranges': 'bytes',
  };

  // Safari only plays audio/video when byte ranges work.
  const m = range?.match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    const size = bytes.byteLength;
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    }
    return new Response(bytes.slice(start, end + 1), {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}` },
    });
  }
  return new Response(bytes, { status: 200, headers });
}
