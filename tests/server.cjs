const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const routes = new Map([
  ["/", ["index.html", "text/html"]],
  ["/style.css", ["style.css", "text/css"]],
  ...["config.js", "market.js", "prism.js", "chess-vendor.js", "classics.js", "puzzles.js", "quick-matches.js", "card-switch.js", "app.js"]
    .map(file => ["/" + file, [file, "text/javascript"]]),
]);

http.createServer(async (request, response) => {
  const asset = routes.get(new URL(request.url, "http://localhost").pathname);
  if (!asset) return response.writeHead(404).end();
  const [file, type] = asset;
  try {
    const content = await readFile(path.join(__dirname, "..", file));
    response.writeHead(200, { "Content-Type": type + "; charset=utf-8" }).end(content);
  } catch {
    response.writeHead(500).end();
  }
}).listen(4173, "127.0.0.1");
