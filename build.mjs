import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, "dist");
const assetDirectories = ["css", "js"];
const hash = createHash("sha256");

// Version the whole module graph so the entry point and its imports stay in sync.
for (const directory of assetDirectories) {
    const files = await readdir(join(root, directory), { withFileTypes: true, recursive: true });
    const paths = files.filter((file) => file.isFile())
        .map((file) => join(file.parentPath, file.name))
        .sort();
    for (const path of paths) {
        hash.update(path.slice(root.length).replaceAll("\\", "/"));
        hash.update(await readFile(path));
    }
}

const assetPrefix = `assets/${hash.digest("hex").slice(0, 16)}/`;
const assetOutput = join(output, assetPrefix);
await mkdir(assetOutput, { recursive: true });

for (const directory of assetDirectories) {
    await cp(join(root, directory), join(assetOutput, directory), { recursive: true });
}
for (const file of ["favicon.png", "script.js"]) {
    await copyFile(join(root, file), join(output, file));
}

const html = await readFile(join(root, "index.html"), "utf8");
const builtHtml = html.replace(/(href|src)="((?:css|js)\/[^"]+)"/g, (_, attribute, path) =>
    `${attribute}="${assetPrefix}${path}"`
);
await writeFile(join(output, "index.html"), builtHtml);
