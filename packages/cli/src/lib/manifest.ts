import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { ManifestSchema, type Manifest } from "@nft-minter/shared";

export interface LoadedManifest {
  manifest: Manifest;
  baseDir: string;
}

export async function loadManifest(path: string): Promise<LoadedManifest> {
  const abs = resolve(path);
  const raw = await readFile(abs, "utf8");
  const parsed: unknown = JSON.parse(raw);
  const result = ManifestSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid manifest at ${abs}:\n${issues}`);
  }
  return { manifest: result.data, baseDir: dirname(abs) };
}
