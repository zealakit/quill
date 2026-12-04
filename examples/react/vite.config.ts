import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const exampleImporter = fileURLToPath(
  new URL("./package.json", import.meta.url),
);
const peerPackages = [
  "@zealakit/datagrid",
  "@zealakit/media-audio",
  "@zealakit/media-video",
  "@zealakit/pdf",
];

export default defineConfig({
  plugins: [
    react(),
    {
      name: "resolve-example-peers",
      async resolveId(source) {
        if (
          peerPackages.some(
            (pkg) => source === pkg || source.startsWith(`${pkg}/`),
          )
        ) {
          return this.resolve(source, exampleImporter, { skipSelf: true });
        }
        return null;
      },
    },
  ],
  optimizeDeps: {
    exclude: [
      "@zealakit/pdf",
      "@zealakit/media-audio",
      "@zealakit/media-video",
    ],
  },
  server: { port: 4174 },
});
