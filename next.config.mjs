/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["bcryptjs", "@prisma/client"],
};

export default nextConfig;
