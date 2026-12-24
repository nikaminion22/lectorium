import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Пакеты воркспейса поставляются исходниками - их собирает Next.
  transpilePackages: ["@zachetka/contracts", "@zachetka/demo-content"],
};

export default nextConfig;
