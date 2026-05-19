import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";

const outDir = path.resolve(process.cwd(), "out");

async function main() {
  try {
    const s = await stat(outDir);
    if (!s.isDirectory()) return;
  } catch {
    return;
  }

  const entries = await readdir(outDir, { withFileTypes: true });
  const txtFiles = entries
    .filter((e) => e.isFile() && e.name.endsWith(".txt"))
    .map((e) => path.join(outDir, e.name));

  await Promise.all(
    txtFiles.map((p) => rm(p, { force: true }))
  );
}

await main();

