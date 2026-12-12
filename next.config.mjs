/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  agentRules: false,
  outputFileTracingRoot: process.cwd(),
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
