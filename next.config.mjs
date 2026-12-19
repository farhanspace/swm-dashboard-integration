/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["bcryptjs", "@prisma/client", ".prisma/client", "sharp", "pdfjs-dist", "@napi-rs/canvas", "exceljs"],
  outputFileTracingIncludes: {
    "/**": ["./prisma/dev.db", "./storage/uploads/**", "./node_modules/.prisma/client/**"],
  },
};

export default nextConfig;

import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();
