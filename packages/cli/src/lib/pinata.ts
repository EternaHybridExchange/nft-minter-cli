import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { PinataSDK } from "pinata";
import { requireEnv } from "../config.js";

let cached: PinataSDK | null = null;

function sdk(): PinataSDK {
  if (cached) return cached;
  cached = new PinataSDK({ pinataJwt: requireEnv("PINATA_JWT") });
  return cached;
}

export async function pinFile(filePath: string): Promise<string> {
  const buf = await readFile(filePath);
  const file = new File([buf], basename(filePath));
  const res = await sdk().upload.file(file);
  return res.cid;
}

export async function pinJson(value: unknown, name: string): Promise<string> {
  const res = await sdk()
    .upload.json(value as Record<string, unknown>)
    .addMetadata({ name });
  return res.cid;
}

export interface FolderEntry {
  /// Path relative to the folder root (e.g. "1", "1.png", "images/a.png").
  path: string;
  /// File contents.
  content: Uint8Array | string;
  /// Optional mime-type hint.
  contentType?: string;
}

/// Pin multiple entries as a single IPFS folder, returning one folder CID.
///
/// Uses Pinata's V3 Files API (`uploads.pinata.cloud/v3/files`). Multiple `file`
/// form entries with distinct filenames are treated as a single directory upload
/// and the response's `cid` is the folder CID.
///
/// Why V3 and not v1's `/pinning/pinFileToIPFS`: V3 is the API the current SDK
/// targets, so a standard "Files: Write" JWT scope is sufficient. The v1
/// endpoint requires a separate legacy `pinFileToIPFS` scope that many newer
/// keys don't have.
export async function pinFolder(
  entries: FolderEntry[],
  pinName: string,
): Promise<string> {
  if (entries.length === 0) throw new Error("pinFolder: no entries");
  const jwt = requireEnv("PINATA_JWT");

  const form = new FormData();
  for (const entry of entries) {
    const normalized = entry.path.replace(/^\/+/, "");
    const blob =
      typeof entry.content === "string"
        ? new Blob([entry.content], { type: entry.contentType ?? "application/json" })
        : new Blob([entry.content as BlobPart], {
            type: entry.contentType ?? "application/octet-stream",
          });
    form.append("file", blob, normalized);
  }
  form.append("network", "public");
  form.append("name", pinName);

  const res = await fetch("https://uploads.pinata.cloud/v3/files", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
    body: form,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Pinata folder upload failed (${res.status}): ${body}`);
  }

  const json = (await res.json()) as { data?: { cid?: string } };
  const cid = json.data?.cid;
  if (!cid) throw new Error(`Pinata folder upload: missing cid in response: ${JSON.stringify(json)}`);
  return cid;
}

export function ipfsUri(cid: string, path?: string): string {
  return path ? `ipfs://${cid}/${path}` : `ipfs://${cid}`;
}

export function gatewayUrl(cid: string, path?: string): string {
  const base = `https://gateway.pinata.cloud/ipfs/${cid}`;
  return path ? `${base}/${path}` : base;
}
