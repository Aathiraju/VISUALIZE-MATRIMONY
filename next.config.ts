import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Hide the Next.js dev-tools "N" badge (it sat over the header's progress pill).
  // Build/runtime errors still pop up in development.
  devIndicators: false,
  // Let other devices on the LAN load dev assets when opening the app via this Mac's IP.
  allowedDevOrigins: ["192.168.203.102"],
};

export default nextConfig;
