const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { publicFiles } = require("../scripts/build-pages.cjs");

const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".txt": "text/plain" };

http.createServer(async (request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (pathname === "/GameO") return response.writeHead(301, { Location: "/GameO/" }).end();
  const relative = pathname.replace(/^\/GameO\//, "/");
  const file = relative === "/" ? "index.html" : relative.slice(1);
  if (!publicFiles.includes(file)) return response.writeHead(404).end();
  try {
    const content = await readFile(path.join(__dirname, "..", "dist", file));
    response.writeHead(200, { "Content-Type": (types[path.extname(file)] || "text/plain") + "; charset=utf-8" }).end(content);
  } catch {
    response.writeHead(500).end();
  }
}).listen(4173, "127.0.0.1");
