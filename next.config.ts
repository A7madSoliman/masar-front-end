import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import {
  buildBackendRewrites,
  buildSecurityHeaders,
  resolveBackendInternalUrl,
} from "./src/lib/config/backend-proxy";

const withNextIntl = createNextIntlPlugin("./src/lib/i18n/request.ts");
const securityHeaders = buildSecurityHeaders({
  production: process.env.NODE_ENV === "production",
});

const nextConfig: NextConfig = {
  poweredByHeader: false,
  typedRoutes: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  async rewrites() {
    const backendOrigin = resolveBackendInternalUrl(
      process.env.BACKEND_INTERNAL_URL,
    );
    return buildBackendRewrites(backendOrigin);
  },
};

export default withNextIntl(nextConfig);
