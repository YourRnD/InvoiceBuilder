import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "@react-pdf/renderer"],
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default config;
