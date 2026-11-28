import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  compiler: {
    // LifeSG v3 is built on styled-components: enables SSR-safe class names
    // and readable class names in dev tools.
    styledComponents: true,
  },
  // LangChain packages are server-only; keep them out of the client bundle.
  serverExternalPackages: [
    "@langchain/core",
    "@langchain/langgraph",
    "@langchain/anthropic",
    "@langchain/openai",
  ],
};

export default nextConfig;
