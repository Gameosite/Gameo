const { copyFile, mkdtemp, rename, rm } = require("node:fs/promises");
const path = require("node:path");

const publicFiles = [
  ".nojekyll", "index.html", "style.css", "config.js", "app.js", "market.js", "prism.js",
  "classics.js", "chess-vendor.js", "chess-license.txt", "puzzles.js", "quick-matches.js",
  "card-switch.js", "arcade-extra.js",
];

async function build() {
  const root = path.resolve(__dirname, "..");
  const destination = path.join(root, "dist");
  const staging = await mkdtemp(path.join(root, ".pages-build-"));
  try {
    for (const file of publicFiles) await copyFile(path.join(root, file), path.join(staging, file));
    await rm(destination, { recursive: true, force: true });
    await rename(staging, destination);
    console.log("Prepared GitHub Pages site in dist/");
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

if (require.main === module) build().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

module.exports = { publicFiles, build };
