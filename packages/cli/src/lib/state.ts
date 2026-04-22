import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";

const UploadStateSchema = z.object({
  collectionName: z.string(),
  collectionSymbol: z.string().optional(),
  imagesFolderCid: z.string(),
  metadataFolderCid: z.string(),
  baseUri: z.string(),
  tokenCount: z.number().int().positive(),
  uploadedAt: z.string(),
});

const DeployStateSchema = z.object({
  address: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  network: z.string(),
  chainId: z.number().int().positive(),
  name: z.string(),
  symbol: z.string(),
  baseUri: z.string(),
  maxSupply: z.string(),
  mintPriceWei: z.string(),
  owner: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  deployedAt: z.string(),
});

export const ProjectStateSchema = z.object({
  version: z.literal(1),
  upload: UploadStateSchema.optional(),
  deploy: DeployStateSchema.optional(),
});

export type UploadState = z.infer<typeof UploadStateSchema>;
export type DeployState = z.infer<typeof DeployStateSchema>;
export type ProjectState = z.infer<typeof ProjectStateSchema>;

export const STATE_FILENAME = ".nft-mint.json";

export function stateFilePathForManifest(manifestPath: string): string {
  return join(dirname(manifestPath), STATE_FILENAME);
}

export async function readProjectState(statePath: string): Promise<ProjectState | null> {
  let raw: string;
  try {
    raw = await readFile(statePath, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  const parsed: unknown = JSON.parse(raw);
  const result = ProjectStateSchema.safeParse(parsed);
  if (!result.success) {
    console.warn(`[warn] Ignoring malformed state file ${statePath}: ${result.error.message}`);
    return null;
  }
  return result.data;
}

export async function writeProjectState(statePath: string, state: ProjectState): Promise<void> {
  await writeFile(statePath, JSON.stringify(state, null, 2) + "\n", "utf8");
}

export async function updateProjectState(
  statePath: string,
  updater: (prev: ProjectState) => ProjectState,
): Promise<ProjectState> {
  const prev = (await readProjectState(statePath)) ?? { version: 1 as const };
  const next = updater(prev);
  await writeProjectState(statePath, next);
  return next;
}
