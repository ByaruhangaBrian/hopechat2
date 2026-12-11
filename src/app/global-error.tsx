"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

// Last-resort boundary for errors in the root layout itself. It replaces
// the root layout, so it can't rely on globals.css, fonts or providers:
// styles are inline and kept minimal.
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error, { tags: { boundary: "global" } });
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          background: "#f4f9f6",
          color: "#12322b",
          textAlign: "center",
          padding: 24,
        }}
      >
        <title>Something went wrong — HopeChat</title>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: "0 0 12px" }}>
            Something went wrong
          </h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "#4b6b63", margin: "0 0 24px" }}>
            HopeChat couldn&apos;t load. Please check your connection and try again.
            {error.digest ? ` (Reference: ${error.digest})` : ""}
          </p>
          <button
            onClick={() => unstable_retry()}
            style={{
              background: "#0f766e",
              color: "#fff",
              border: 0,
              borderRadius: 12,
              padding: "10px 20px",
              fontSize: 14,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          <p style={{ fontSize: 12, color: "#4b6b63", marginTop: 32 }}>
            Need help? Email <a href="mailto:info@hopechat.net" style={{ color: "#0f766e" }}>info@hopechat.net</a>
          </p>
        </div>
      </body>
    </html>
  );
}
