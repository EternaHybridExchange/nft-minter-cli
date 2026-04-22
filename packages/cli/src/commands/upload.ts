import { resolve } from "node:path";
import { Command } from "commander";
import { loadManifest } from "../lib/manifest.js";
import { gatewayUrl } from "../lib/pinata.js";
import { quoteArg, runUpload, suggestSymbol } from "../lib/flows.js";
import { stateFilePathForManifest } from "../lib/state.js";

interface UploadOptions {
  manifest: string;
}

export const uploadCommand = new Command("upload")
  .description("Pin images + metadata to IPFS as two folders; prints a ready-to-run deploy command.")
  .argument("[dir]", "Directory containing image files (defaults to the manifest's own directory)")
  .requiredOption("--manifest <file>", "Manifest JSON file describing tokens")
  .action(async (dir: string | undefined, opts: UploadOptions) => {
    const { manifest } = await loadManifest(opts.manifest);
    console.log(`Collection: ${manifest.name}`);
    console.log(`Tokens:     ${manifest.tokens.length}`);
    console.log("");

    const upload = await runUpload({ manifestPath: opts.manifest, imagesDir: dir });
    const statePath = stateFilePathForManifest(resolve(opts.manifest));

    console.log("");
    console.log("── Pinned ──────────────────────────────────────────────");
    console.log(`  Images folder   ${gatewayUrl(upload.imagesFolderCid)}/`);
    console.log(`  Metadata folder ${gatewayUrl(upload.metadataFolderCid)}/`);
    console.log(`  baseURI         ${upload.baseUri}`);
    console.log(`  State saved     ${statePath}`);
    console.log("");
    console.log("── Next step ───────────────────────────────────────────");
    console.log("Deploy your contract (baseURI is auto-filled from the saved state):");
    console.log("");
    console.log(`  nft-mint deploy \\`);
    console.log(`    --manifest ${quoteArg(opts.manifest)} \\`);
    console.log(`    --symbol ${quoteArg(suggestSymbol(manifest.name))} \\`);
    console.log(`    --price 0 \\`);
    console.log(`    --network sepolia`);
    console.log("");
    console.log("Or do upload + deploy in one go next time:");
    console.log("");
    console.log(`  nft-mint drop --manifest ${quoteArg(opts.manifest)} --network sepolia`);
    console.log("");
  });
