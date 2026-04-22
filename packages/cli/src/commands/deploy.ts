import { Command } from "commander";
import { SUPPORTED_CHAINS, etherscanBaseUrl, type SupportedChainName } from "@nft-minter/shared";
import { loadManifest } from "../lib/manifest.js";
import { loadUploadStateFor, quoteArg, runDeploy, suggestSymbol } from "../lib/flows.js";

interface DeployOptions {
  manifest?: string;
  name?: string;
  symbol?: string;
  baseUri?: string;
  maxSupply?: string;
  price: string;
  network: SupportedChainName;
  owner?: string;
  verify: boolean;
}

export const deployCommand = new Command("deploy")
  .description("Deploy EternaImageNFT. Auto-fills name / baseURI / maxSupply from a manifest + saved upload state.")
  .option("--manifest <file>", "Manifest JSON — fills --name, --base-uri (from prior upload), --max-supply when not given explicitly")
  .option("--name <string>", "Collection name (overrides manifest.name)")
  .option("--symbol <string>", "Collection symbol (defaults to auto-suggested from name)")
  .option("--base-uri <string>", "Base URI, e.g. ipfs://<cid>/ (falls back to the saved upload CID next to --manifest)")
  .option("--max-supply <number>", "Maximum token supply (defaults to manifest.tokens.length)")
  .option("--price <eth>", "Mint price in ETH (e.g. 0.01)", "0")
  .option("--network <chain>", `Target chain (${Object.keys(SUPPORTED_CHAINS).join("|")})`, "sepolia")
  .option("--owner <address>", "Owner address (defaults to deployer)")
  .option("--no-verify", "Skip Etherscan verification")
  .action(async (opts: DeployOptions) => {
    if (!(opts.network in SUPPORTED_CHAINS)) {
      throw new Error(`Unsupported network: ${opts.network}`);
    }

    const resolved = await resolveDeployArgs(opts);

    console.log(`Network:    ${opts.network}`);
    console.log(`Name:       ${resolved.name}`);
    console.log(`Symbol:     ${resolved.symbol}`);
    console.log(`Base URI:   ${resolved.baseUri || "(empty — set later via setBaseURI)"}`);
    console.log(`Max supply: ${resolved.maxSupply}`);
    console.log(`Price:      ${opts.price} ETH`);
    console.log("");

    const deploy = await runDeploy({
      manifestPath: opts.manifest,
      name: resolved.name,
      symbol: resolved.symbol,
      baseUri: resolved.baseUri,
      maxSupply: resolved.maxSupply,
      priceEth: opts.price,
      network: opts.network,
      owner: opts.owner,
      verify: opts.verify,
    });

    console.log("");
    console.log("── Deployed ────────────────────────────────────────────");
    console.log(`  Address  ${deploy.address}`);
    console.log(`  Explorer ${etherscanBaseUrl(opts.network)}/address/${deploy.address}`);
    console.log("");
    console.log("── Next step ───────────────────────────────────────────");
    if (opts.manifest) {
      console.log("Batch-mint the entire collection (free, owner-only):");
      console.log("");
      console.log(`  nft-mint batch-mint \\`);
      console.log(`    --contract ${deploy.address} \\`);
      console.log(`    --manifest ${quoteArg(opts.manifest)} \\`);
      console.log(`    --network ${opts.network} \\`);
      console.log(`    --owner`);
    } else {
      console.log("Mint a token to an address:");
      console.log("");
      console.log(`  nft-mint mint --contract ${deploy.address} --to 0xYourAddress --network ${opts.network}`);
    }
    console.log("");
  });

interface ResolvedDeployArgs {
  name: string;
  symbol: string;
  baseUri: string;
  maxSupply: string;
}

async function resolveDeployArgs(opts: DeployOptions): Promise<ResolvedDeployArgs> {
  let manifestName: string | undefined;
  let manifestTokenCount: number | undefined;
  let savedBaseUri: string | undefined;

  if (opts.manifest) {
    const { manifest } = await loadManifest(opts.manifest);
    manifestName = manifest.name;
    manifestTokenCount = manifest.tokens.length;
    const upload = await loadUploadStateFor(opts.manifest);
    savedBaseUri = upload?.baseUri;
  }

  const name = opts.name ?? manifestName;
  if (!name) throw new Error("Missing --name (or pass --manifest with a collection name).");

  const symbol = opts.symbol ?? suggestSymbol(name);

  const baseUri = opts.baseUri ?? savedBaseUri ?? "";
  if (!baseUri) {
    console.warn("[warn] No --base-uri and no saved upload state found. Deploying with empty baseURI — you'll need to call setBaseURI() later.");
    console.warn(`       Tip: run \`nft-mint upload ${opts.manifest ? `--manifest ${quoteArg(opts.manifest)}` : "<dir> --manifest <file>"}\` first.`);
  }

  const maxSupplyNum = opts.maxSupply ? Number(opts.maxSupply) : manifestTokenCount;
  if (!maxSupplyNum || maxSupplyNum < 1) {
    throw new Error("Missing --max-supply (and manifest provides no tokens).");
  }

  return {
    name,
    symbol,
    baseUri,
    maxSupply: String(maxSupplyNum),
  };
}

