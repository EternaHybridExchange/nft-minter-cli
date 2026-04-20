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

export function ipfsUri(cid: string, path?: string): string {
  return path ? `ipfs://${cid}/${path}` : `ipfs://${cid}`;
}

export function gatewayUrl(cid: string, path?: string): string {
  const base = `https://gateway.pinata.cloud/ipfs/${cid}`;
  return path ? `${base}/${path}` : base;
}
