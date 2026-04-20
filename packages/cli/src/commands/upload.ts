import { resolve, join } from "node:path";
import { Command } from "commander";
import ora from "ora";
import { Erc721MetadataSchema } from "@nft-minter/shared";
import { loadManifest } from "../lib/manifest.js";
import { gatewayUrl, ipfsUri, pinFile, pinJson } from "../lib/pinata.js";

interface UploadOptions {
  manifest: string;
}

export const uploadCommand = new Command("upload")
  .description("Upload images + metadata JSON to IPFS (Pinata). Prints the folder CID usable as baseURI.")
  .argument("<dir>", "Directory containing image files (paths resolved relative to manifest)")
  .requiredOption("--manifest <file>", "Manifest JSON file describing tokens")
  .action(async (dir: string, opts: UploadOptions) => {
    const { manifest, baseDir } = await loadManifest(opts.manifest);
    const imagesRoot = resolve(baseDir, dir);

    console.log(`Collection: ${manifest.name}`);
    console.log(`Tokens to upload: ${manifest.tokens.length}`);
    console.log(`Images root: ${imagesRoot}`);

    // 1. Pin each image.
    const imageCids: string[] = [];
    for (const [i, token] of manifest.tokens.entries()) {
      const path = resolve(baseDir, token.file);
      const spinner = ora(`Uploading image ${i + 1}/${manifest.tokens.length}: ${token.file}`).start();
      const cid = await pinFile(path);
      imageCids.push(cid);
      spinner.succeed(`Image ${i + 1} -> ${cid}`);
    }

    // 2. Pin each metadata JSON. Token IDs start at 1 (matches ERC721A._startTokenId override).
    const metadataCids: string[] = [];
    for (const [i, token] of manifest.tokens.entries()) {
      const imageCid = imageCids[i];
      if (!imageCid) throw new Error(`Missing image CID for token ${i}`);
      const metadata = Erc721MetadataSchema.parse({
        name: token.name,
        description: token.description,
        image: ipfsUri(imageCid),
        attributes: token.attributes,
        ...(token.external_url ? { external_url: token.external_url } : {}),
      });

      const tokenId = i + 1;
      const spinner = ora(`Uploading metadata ${tokenId}/${manifest.tokens.length}`).start();
      const cid = await pinJson(metadata, `${manifest.name}-${tokenId}.json`);
      metadataCids.push(cid);
      spinner.succeed(`Metadata ${tokenId} -> ${cid}`);
    }

    console.log("\nSummary:");
    console.log(`  Images pinned: ${imageCids.length}`);
    console.log(`  Metadata pinned: ${metadataCids.length}`);
    console.log("\nTo use with the contract:");
    console.log(`  For each tokenId N, tokenURI() returns \`<baseURI>\${N}\`.`);
    console.log(`  The simplest setup is to pin all metadata files into a single folder CID,`);
    console.log(`  then setBaseURI("ipfs://<folderCid>/"). See README for the folder-pin flow.`);
    console.log("\nIndividual metadata gateway URLs:");
    metadataCids.forEach((cid, i) => {
      console.log(`  #${i + 1}: ${gatewayUrl(cid)} ${join(baseDir, `metadata-${i + 1}.json`)}`);
    });
  });
