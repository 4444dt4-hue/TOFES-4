import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Node-only libraries that must not be bundled into the server build.
  serverExternalPackages: ["@electric-sql/pglite", "imapflow", "mailparser", "nodemailer"],
  poweredByHeader: false,
};

export default nextConfig;
