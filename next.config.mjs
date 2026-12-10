/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["bcryptjs", "@prisma/client"],
  outputFileTracingIncludes: {
    "/**": ["./prisma/dev.db", "./storage/uploads/**"],
  },
};

export default nextConfig;
