import type { NextConfig } from "next";

// GitHub Pages serve il progetto sotto /<nome-repository>.
// In locale la variabile resta vuota, quindi il sito gira sulla radice.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
