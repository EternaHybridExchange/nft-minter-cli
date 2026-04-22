import { resolve } from "node:path";
import { Command } from "commander";
import ora from "ora";
import type { Address, Hex } from "viem";
import {
  SUPPORTED_CHAINS,
  etherscanBaseUrl,
  nftViewerUrl,
  type SupportedChainName,
} from "@nft-minter/shared";
import { confirm } from "@inquirer/prompts";
import { loadManifest } from "../lib/manifest.js";
import {
  loadUploadStateFor,
  quoteArg,
  runDeploy,
  runUpload,
  suggestSymbol,
} from "../lib/flows.js";
import { gatewayUrl } from "../lib/pinata.js";
import { createClients } from "../lib/wallet.js";
import { getNftContract } from "../lib/contract.js";

interface DropOptions {
  manifest: string;
  imagesDir?: string;
  network: SupportedChainName;
  name?: string;
  symbol?: string;
  maxSupply?: string;
  price: string;
  owner?: string;
  verify: boolean;
  skipUpload: boolean;
  mint: boolean;
  prompt: boolean;
  to?: string;
}

export const dropCommand = new Command("drop")
  .description("One command = upload → deploy (→ optional batch-mint). Easiest way to ship a collection.")
  .requiredOption("--manifest <file>", "Manifest JSON file")
  .option("--images-dir <dir>", "Directory containing images (defaults to the manifest's own directory)")
  .option("--network <chain>", `Target chain (${Object.keys(SUPPORTED_CHAINS).join("|")})`, "sepolia")
  .option("--name <string>", "Collection name (overrides manifest.name)")
  .option("--symbol <string>", "Collection symbol (defaults to auto-suggested from name)")
  .option("--max-supply <n>", "Maximum token supply (defaults to manifest.tokens.length)")
  .option("--price <eth>", "Mint price in ETH for the public mint() path", "0")
  .option("--owner <address>", "Owner address (defaults to deployer)")
  .option("--no-verify", "Skip Etherscan verification")
  .option("--skip-upload", "Skip IPFS upload and reuse saved upload state (next to --manifest)", false)
  .option("--mint", "Also batch-mint the entire manifest via ownerMint after deploying", false)
  .option("--to <address>", "Recipient for --mint (defaults to deployer)")
  .option("--no-prompt", "Disable interactive confirmations (assume yes)")
  .action(async (opts: DropOptions) => {
    if (!(opts.network in SUPPORTED_CHAINS)) {
      throw new Error(`Unsupported network: ${opts.network}`);
    }
    const { manifest } = await loadManifest(opts.manifest);
    const name = opts.name ?? manifest.name;
    const symbol = opts.symbol ?? suggestSymbol(name);
    const maxSupply = opts.maxSupply ? Number(opts.maxSupply) : manifest.tokens.length;

    console.log("── Drop plan ───────────────────────────────────────────");
    console.log(`  Manifest:   ${resolve(opts.manifest)}`);
    console.log(`  Collection: ${name} (${symbol})`);
    console.log(`  Tokens:     ${manifest.tokens.length}`);
    console.log(`  Max supply: ${maxSupply}`);
    console.log(`  Price:      ${opts.price} ETH`);
    console.log(`  Network:    ${opts.network}`);
    console.log(`  Steps:      ${opts.skipUpload ? "(skip upload) " : "upload → "}deploy${opts.mint ? " → batch-mint" : ""}`);
    console.log("");

    if (opts.prompt) {
      const proceed = await confirm({ message: "Continue?", default: true });
      if (!proceed) {
        console.log("Aborted.");
        return;
      }
    }

    // ── 1. Upload ──────────────────────────────────────────────────────────
    let baseUri: string;
    let imagesCid: string | undefined;
    let metadataCid: string | undefined;

    if (opts.skipUpload) {
      const saved = await loadUploadStateFor(opts.manifest);
      if (!saved) {
        throw new Error(
          "--skip-upload was set but no saved upload state was found next to the manifest. " +
            "Run without --skip-upload first.",
        );
      }
      baseUri = saved.baseUri;
      imagesCid = saved.imagesFolderCid;
      metadataCid = saved.metadataFolderCid;
      console.log(`[1/${opts.mint ? 3 : 2}] Reusing saved upload: baseURI=${baseUri}`);
    } else {
      console.log(`[1/${opts.mint ? 3 : 2}] Uploading to IPFS…`);
      const upload = await runUpload({ manifestPath: opts.manifest, imagesDir: opts.imagesDir });
      baseUri = upload.baseUri;
      imagesCid = upload.imagesFolderCid;
      metadataCid = upload.metadataFolderCid;
      console.log("");
    }

    // ── 2. Deploy ──────────────────────────────────────────────────────────
    console.log(`[2/${opts.mint ? 3 : 2}] Deploying contract to ${opts.network}…`);
    const deploy = await runDeploy({
      manifestPath: opts.manifest,
      name,
      symbol,
      baseUri,
      maxSupply: String(maxSupply),
      priceEth: opts.price,
      network: opts.network,
      owner: opts.owner,
      verify: opts.verify,
    });
    console.log("");

    // ── 3. Optional batch-mint ─────────────────────────────────────────────
    let mintTxHash: Hex | undefined;
    if (opts.mint) {
      console.log(`[3/3] Batch-minting ${manifest.tokens.length} token(s) via ownerMint…`);
      const clients = createClients(opts.network);
      const contract = getNftContract(deploy.address as Address, clients);
      const recipient = (opts.to ?? clients.address) as Address;
      const quantity = BigInt(manifest.tokens.length);

      const spinner = ora(`Sending ownerMint(${recipient}, ${quantity})…`).start();
      mintTxHash = await contract.write.ownerMint([recipient, quantity]);
      spinner.text = `Waiting for confirmation… ${mintTxHash}`;
      const receipt = await clients.publicClient.waitForTransactionReceipt({ hash: mintTxHash });
      spinner.succeed(`Batch mint confirmed in block ${receipt.blockNumber}. Recipient: ${recipient}`);
      console.log("");
    }

    // ── Summary ────────────────────────────────────────────────────────────
    const explorer = etherscanBaseUrl(opts.network);
    console.log("── Done ────────────────────────────────────────────────");
    console.log(`  Contract     ${deploy.address}`);
    console.log(`  Explorer     ${explorer}/address/${deploy.address}`);
    if (imagesCid) console.log(`  Images CID   ${imagesCid}  ${gatewayUrl(imagesCid)}/`);
    if (metadataCid) console.log(`  Metadata CID ${metadataCid}  ${gatewayUrl(metadataCid)}/`);
    if (mintTxHash) {
      console.log(`  Mint tx      ${mintTxHash}`);
      const viewer = nftViewerUrl(opts.network, deploy.address, 1);
      console.log(`  Token #1     ${viewer.url}  (${viewer.name})`);
    }
    console.log("");
    if (!opts.mint) {
      console.log("To mint, run:");
      console.log(
        `  nft-mint batch-mint --contract ${deploy.address} --manifest ${quoteArg(opts.manifest)} --network ${opts.network} --owner`,
      );
      console.log("");
    }
  });
