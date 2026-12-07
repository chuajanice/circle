import type { NextConfig } from "next";

const config: NextConfig = {
  // CHANGE THIS: put your PC's local IP here (e.g. "192.168.1.20") so friends' devices can use the dev server.
  allowedDevOrigins: ["192.168.254.115"],
};

export default config;
