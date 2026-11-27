import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".map": "application/json",
};
const server = createServer(async (request, response) => {
  const requested = normalize(
    decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/"),
  );
  const path = join("dist", requested === "/" ? "index.html" : requested);
  try {
    const body = await readFile(path);
    response.writeHead(200, {
      "content-type": types[extname(path)] ?? "application/octet-stream",
    });
    response.end(body);
  } catch {
    response.writeHead(404).end("not found");
  }
});
server.listen(4174, "127.0.0.1", () =>
  console.log("Quill React example: http://127.0.0.1:4174"),
);
