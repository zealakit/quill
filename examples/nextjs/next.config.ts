import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@zealakit/quill",
    "@zealakit/quill-react",
    "@zealakit/quill-plugin-paragraph",
    "@zealakit/quill-plugin-basic-styles",
    "@zealakit/quill-plugin-heading",
    "@zealakit/quill-plugin-history",
  ],
};

export default nextConfig;
