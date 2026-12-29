import { ImageResponse } from "next/og";

export const alt = "MASAR — Executive Chauffeur & Luxury Mobility";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

/**
 * Branded 1200x630 obsidian-and-gold OpenGraph card generated via built-in
 * next/og ImageResponse (zero extra packages).
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background:
          "radial-gradient(circle at 82% 20%, rgba(219, 184, 130, 0.24) 0%, rgba(19, 16, 13, 0.92) 45%, #000000 100%)",
        backgroundColor: "#000000",
        color: "#ffffff",
        fontFamily: "sans-serif",
        border: "2px solid rgba(219, 184, 130, 0.28)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "20px",
        }}
      >
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "16px",
            background: "linear-gradient(135deg, #dbb882 0%, #af804c 100%)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#13100d",
            fontSize: "28px",
            fontWeight: 800,
          }}
        >
          M
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "2px",
          }}
        >
          <span
            style={{
              fontSize: "28px",
              fontWeight: 700,
              letterSpacing: "0.24em",
              color: "#dbb882",
            }}
          >
            MASAR
          </span>
          <span
            style={{
              fontSize: "14px",
              letterSpacing: "0.18em",
              color: "#b8b2a8",
              textTransform: "uppercase",
            }}
          >
            Cairo &bull; Paris
          </span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          maxWidth: "900px",
        }}
      >
        <div
          style={{
            fontSize: "62px",
            fontWeight: 700,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            color: "#ffffff",
          }}
        >
          Executive Chauffeur &amp; Luxury Mobility
        </div>
        <div
          style={{
            fontSize: "26px",
            fontWeight: 400,
            lineHeight: 1.4,
            color: "#d4cfc6",
          }}
        >
          Seamless private transfers, hourly chauffeurs, and corporate travel
          management across Cairo and Paris.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "1px solid rgba(219, 184, 130, 0.28)",
          paddingTop: "24px",
          fontSize: "20px",
          color: "#dbb882",
          letterSpacing: "0.06em",
        }}
      >
        <span>Private &amp; Corporate Mobility</span>
        <span style={{ color: "#9e988e" }}>AR &bull; EN &bull; FR</span>
      </div>
    </div>,
    {
      ...size,
    },
  );
}
