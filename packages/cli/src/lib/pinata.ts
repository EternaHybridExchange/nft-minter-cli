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
/// Pinata's v1 SDK only exposes `upload.file()` (single file CID), so we fall back
/// to the pinFileToIPFS REST endpoint. Folder semantics are triggered by sending
/// multiple files with a shared leading directory in each filename.
export async function pinFolder(
  entries: FolderEntry[],
  pinName: string,
): Promise<string> {
  if (entries.length === 0) throw new Error("pinFolder: no entries");
  const jwt = requireEnv("PINATA_JWT");

  const form = new FormData();
  const folder = sanitizeFolderName(pinName);
  for (const entry of entries) {
    const normalized = entry.path.replace(/^\/+/, "");
    const rel = `${folder}/${normalized}`;
    const blob =
      typeof entry.content === "string"
        ? new Blob([entry.content], { type: entry.contentType ?? "application/json" })
        : new Blob([entry.content as BlobPart], {
            type: entry.contentType ?? "application/octet-stream",
          });
    form.append("file", blob, rel);
  }
  form.append("pinataMetadata", JSON.stringify({ name: pinName }));
  form.append("pinataOptions", JSON.stringify({ cidVersion: 1, wrapWithDirectory: false }));

  const res = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}` },
    body: form,
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Pinata folder upload failed (${res.status}): ${body}`);
  }

  const json = (await res.json()) as { IpfsHash?: string };
  if (!json.IpfsHash) throw new Error("Pinata folder upload: missing IpfsHash in response");
  return json.IpfsHash;
}

function sanitizeFolderName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "folder";
}

export function ipfsUri(cid: string, path?: string): string {
  return path ? `ipfs://${cid}/${path}` : `ipfs://${cid}`;
}

export function gatewayUrl(cid: string, path?: string): string {
  const base = `https://gateway.pinata.cloud/ipfs/${cid}`;
  return path ? `${base}/${path}` : base;
}
