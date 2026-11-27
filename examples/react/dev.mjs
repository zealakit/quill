import { context } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });
await copyFile("index.html", "dist/index.html");
await copyFile("src/styles.css", "dist/styles.css");
const ctx = await context({
  entryPoints: ["src/main.tsx"],
  bundle: true,
  format: "esm",
  target: "es2022",
  outfile: "dist/main.js",
  sourcemap: true,
  legalComments: "none",
  jsx: "automatic",
  jsxImportSource: "react",
  define: { "process.env.NODE_ENV": '"development"' },
});
await ctx.watch();
const { host, port } = await ctx.serve({ servedir: "dist" });
console.log(`Quill React example: http://${host}:${port}`);
