import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit .next/standalone so the Docker image ships only traced runtime files.
  output: "standalone",
};

export default nextConfig;
