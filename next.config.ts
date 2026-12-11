import type { NextConfig } from "next";
import { securityHeaders } from "./security-headers";

const dev = process.env.NODE_ENV !== "production";

/**
 * NEXT_PUBLIC_APP_SHELL=android builds a static export (out/) that the Android
 * app bundles and serves from inside the APK. Static exports can't set headers,
 * so the app applies the same security headers itself.
 */
const androidExport = process.env.NEXT_PUBLIC_APP_SHELL === "android";

const nextConfig: NextConfig = androidExport
  ? {
      reactStrictMode: true,
      poweredByHeader: false,
      output: "export",
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : {
      reactStrictMode: true,
      poweredByHeader: false,
      async headers() {
        return [
          { source: "/:path*", headers: securityHeaders(dev) },
          { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
          { source: "/vendor/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
        ];
      },
    };

export default nextConfig;
