import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/*/dashboard",
        "/*/account",
        "/*/design-system",
        "/*/login",
        "/*/signup",
        "/*/forgot-password",
      ],
    },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
