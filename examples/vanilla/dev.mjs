import { context } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });
await copyFile("index.html", "dist/index.html");
const ctx = await context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "esm",
  target: "es2022",
  outfile: "dist/main.js",
  sourcemap: true,
  legalComments: "none",
});
await ctx.watch();
const { host, port } = await ctx.serve({ servedir: "dist" });
console.log(`Quill vanilla example: http://${host}:${port}`);
