import { execSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import ora from "ora";
import { parseEther, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  Erc721MetadataSchema,
  SUPPORTED_CHAINS,
  type SupportedChainName,
} from "@nft-minter/shared";
import { requireEnv, rpcUrlFor } from "../config.js";
import { loadManifest } from "./manifest.js";
import { ipfsUri, pinFolder, type FolderEntry } from "./pinata.js";
import {
  readProjectState,
  stateFilePathForManifest,
  updateProjectState,
  type DeployState,
  type UploadState,
} from "./state.js";
import { createClients, type Clients } from "./wallet.js";
import { getNftContract } from "./contract.js";
import { parseMintedTokenIds, parseTransferredTokenIds } from "./events.js";

// ─── upload ──────────────────────────────────────────────────────────────────

export interface RunUploadArgs {
  manifestPath: string;
  imagesDir?: string;
}

export async function runUpload(args: RunUploadArgs): Promise<UploadState> {
  const { manifest, baseDir } = await loadManifest(args.manifestPath);
  const imagesRoot = resolve(args.imagesDir ?? baseDir);

  const imageEntries: FolderEntry[] = [];
  const imageFilenames: string[] = [];

  const readSpinner = ora(`Reading ${manifest.tokens.length} image(s) from ${imagesRoot}…`).start();
  try {
    for (const [i, token] of manifest.tokens.entries()) {
      const tokenId = i + 1;
      const absPath = resolve(imagesRoot, token.file);
      const buf = await readFile(absPath);
      const filename = `${tokenId}${extname(token.file).toLowerCase()}`;
      imageEntries.push({
        path: filename,
        content: new Uint8Array(buf),
        contentType: mimeFromExt(extname(token.file)),
      });
      imageFilenames.push(filename);
    }
    readSpinner.succeed(`Read ${imageEntries.length} image(s).`);
  } catch (err) {
    readSpinner.fail("Failed to read images.");
    throw err;
  }

  const imagesPinSpinner = ora("Pinning images folder to IPFS…").start();
  const imagesFolderCid = await pinFolder(imageEntries, `${manifest.name}-images`);
  imagesPinSpinner.succeed(`Images folder → ${imagesFolderCid}`);

  const metadataEntries: FolderEntry[] = manifest.tokens.map((token, i) => {
    const tokenId = i + 1;
    const imageName = imageFilenames[i]!;
    const metadata = Erc721MetadataSchema.parse({
      name: token.name,
      description: token.description,
      image: ipfsUri(imagesFolderCid, imageName),
      attributes: token.attributes,
      ...(token.external_url ? { external_url: token.external_url } : {}),
    });
    return {
      path: String(tokenId),
      content: JSON.stringify(metadata, null, 2),
      contentType: "application/json",
    };
  });

  const metaPinSpinner = ora("Pinning metadata folder to IPFS…").start();
  const metadataFolderCid = await pinFolder(metadataEntries, `${manifest.name}-metadata`);
  metaPinSpinner.succeed(`Metadata folder → ${metadataFolderCid}`);

  const upload: UploadState = {
    collectionName: manifest.name,
    imagesFolderCid,
    metadataFolderCid,
    baseUri: `ipfs://${metadataFolderCid}/`,
    tokenCount: manifest.tokens.length,
    uploadedAt: new Date().toISOString(),
  };

  const statePath = stateFilePathForManifest(resolve(args.manifestPath));
  await updateProjectState(statePath, (prev) => ({ ...prev, version: 1, upload }));

  return upload;
}

// ─── deploy ──────────────────────────────────────────────────────────────────

export interface RunDeployArgs {
  manifestPath?: string;
  name: string;
  symbol: string;
  baseUri: string;
  maxSupply: string;
  priceEth: string;
  network: SupportedChainName;
  owner?: string;
  verify: boolean;
}

export async function runDeploy(args: RunDeployArgs): Promise<DeployState> {
  const priceWei = parseEther(args.priceEth).toString();
  const rpcUrl = rpcUrlFor(args.network);
  const privateKey = requireEnv("PRIVATE_KEY");
  const deployer = privateKeyToAccount(privateKey as Hex).address;
  const ownerAddress = (args.owner ?? deployer) as `0x${string}`;

  const env = {
    ...process.env,
    NFT_NAME: args.name,
    NFT_SYMBOL: args.symbol,
    NFT_BASE_URI: args.baseUri,
    NFT_MAX_SUPPLY: args.maxSupply,
    NFT_MINT_PRICE_WEI: priceWei,
    ...(args.owner ? { NFT_OWNER: args.owner } : {}),
  };

  const chainId = SUPPORTED_CHAINS[args.network].id;
  const forgeArgs = [
    "script",
    "script/Deploy.s.sol",
    "--rpc-url",
    rpcUrl,
    "--private-key",
    privateKey,
    "--broadcast",
  ];
  if (args.verify) forgeArgs.push("--verify");

  // Run forge, but never let its error message bubble up with the command line
  // (which contains the private key). On failure we inspect the broadcast output
  // to decide whether the deploy itself succeeded and only verification failed.
  let forgeFailed = false;
  try {
    execSync(`forge ${forgeArgs.map((a) => JSON.stringify(a)).join(" ")}`, {
      cwd: "contracts",
      env,
      stdio: "inherit",
    });
  } catch {
    forgeFailed = true;
  }

  const address = await readDeployedAddress(chainId).catch(() => null);
  if (!address) {
    // Broadcast JSON missing or no CREATE tx — deploy genuinely failed.
    throw new Error(
      `Deploy to ${args.network} failed. See forge output above. ` +
        `(The full forge command is not printed because it would expose the private key.)`,
    );
  }
  if (forgeFailed && args.verify) {
    console.warn(
      `[warn] Contract deployed at ${address}, but Etherscan verification failed. ` +
        `You can re-run it later with \`nft-mint verify\`, or try:\n` +
        `       forge verify-contract ${address} src/EternaImageNFT.sol:EternaImageNFT \\\n` +
        `         --chain ${args.network} --verifier etherscan \\\n` +
        `         --verifier-url "https://api.etherscan.io/v2/api?chainid=${chainId}" \\\n` +
        `         --etherscan-api-key $ETHERSCAN_API_KEY`,
    );
  } else if (forgeFailed) {
    throw new Error(`forge exited non-zero but a contract was deployed at ${address}. Please investigate the output above.`);
  }

  const deploy: DeployState = {
    address,
    network: args.network,
    chainId,
    name: args.name,
    symbol: args.symbol,
    baseUri: args.baseUri,
    maxSupply: args.maxSupply,
    mintPriceWei: priceWei,
    owner: ownerAddress,
    deployedAt: new Date().toISOString(),
  };

  if (args.manifestPath) {
    const statePath = stateFilePathForManifest(resolve(args.manifestPath));
    await updateProjectState(statePath, (prev) => ({ ...prev, version: 1, deploy }));
  }

  return deploy;
}

async function readDeployedAddress(chainId: number): Promise<`0x${string}`> {
  const path = `contracts/broadcast/Deploy.s.sol/${chainId}/run-latest.json`;
  const raw = await readFile(path, "utf8");
  const parsed = JSON.parse(raw) as {
    transactions?: { contractAddress?: string; transactionType?: string }[];
  };
  const tx = parsed.transactions?.find((t) => t.transactionType === "CREATE" && t.contractAddress);
  if (!tx?.contractAddress) throw new Error(`Could not find deployed address in ${path}`);
  return tx.contractAddress as `0x${string}`;
}

// ─── shared helpers ─────────────────────────────────────────────────────────

export function suggestSymbol(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return letters.length >= 2
    ? letters.slice(0, 6)
    : name.slice(0, 6).toUpperCase().replace(/[^A-Z0-9]/g, "X");
}

export function quoteArg(v: string): string {
  return /\s/.test(v) ? JSON.stringify(v) : v;
}

function mimeFromExt(ext: string): string {
  const e = ext.toLowerCase();
  if (e === ".png") return "image/png";
  if (e === ".jpg" || e === ".jpeg") return "image/jpeg";
  if (e === ".gif") return "image/gif";
  if (e === ".webp") return "image/webp";
  if (e === ".svg") return "image/svg+xml";
  if (e === ".mp4") return "video/mp4";
  return "application/octet-stream";
}

export async function loadUploadStateFor(manifestPath: string): Promise<UploadState | undefined> {
  const state = await readProjectState(stateFilePathForManifest(resolve(manifestPath)));
  return state?.upload;
}

// ─── mint + transfer ─────────────────────────────────────────────────────────

export interface MintResult {
  txHash: Hex;
  blockNumber: bigint;
  contract: Address;
  recipient: Address;
  tokenIds: bigint[];
  quantity: bigint;
}

export interface TransferResult {
  txHash: Hex;
  blockNumber: bigint;
  contract: Address;
  from: Address;
  to: Address;
  tokenId: bigint;
}

export interface RunBatchMintArgs {
  contract: Address;
  /// Number of tokens to mint in a single `ownerMint` (ERC-721A O(1)) or `mint` tx.
  quantity: bigint | number;
  /// Recipient. Defaults to the signer's address.
  to?: Address;
  /// `true` → uses `ownerMint` (free, owner-only). `false` → uses payable `mint`.
  ownerMint?: boolean;
  /// Override msg.value (wei). Only used when ownerMint=false; defaults to mintPrice * quantity.
  valueWei?: bigint;
  /// Pass your own viem Clients to skip env-based PRIVATE_KEY / RPC. Required for SDK consumers.
  clients?: Clients;
  /// Required when `clients` is not passed (CLI mode).
  network?: SupportedChainName;
}

/// SDK entry point for minting. Returns typed `MintResult` including parsed tokenIds.
export async function runBatchMint(args: RunBatchMintArgs): Promise<MintResult> {
  const clients = args.clients ?? createClients(requireNetwork(args.network, "runBatchMint"));
  const contract = getNftContract(args.contract, clients);
  const quantity = BigInt(args.quantity);
  if (quantity <= 0n) throw new Error("runBatchMint: quantity must be > 0");
  const recipient = (args.to ?? clients.address) as Address;

  let hash: Hex;
  if (args.ownerMint) {
    hash = await contract.write.ownerMint([recipient, quantity]);
  } else {
    const value =
      args.valueWei !== undefined
        ? args.valueWei
        : (await contract.read.mintPrice()) * quantity;
    hash = await contract.write.mint([recipient, quantity], { value });
  }

  const receipt = await clients.publicClient.waitForTransactionReceipt({ hash });
  const tokenIds = parseMintedTokenIds(receipt, args.contract);

  return {
    txHash: hash,
    blockNumber: receipt.blockNumber,
    contract: args.contract,
    recipient,
    tokenIds,
    quantity,
  };
}

export interface RunTransferNftArgs {
  contract: Address;
  /// Current owner (signer must either be `from` or have approval).
  from: Address;
  to: Address;
  tokenId: bigint | number;
  clients?: Clients;
  network?: SupportedChainName;
}

/// Transfers a single NFT from `from` to `to`. Signer (clients.walletClient) must
/// be authorized (either `from` or approved for this tokenId).
export async function runTransferNft(args: RunTransferNftArgs): Promise<TransferResult> {
  const clients = args.clients ?? createClients(requireNetwork(args.network, "runTransferNft"));
  const contract = getNftContract(args.contract, clients);
  const tokenId = BigInt(args.tokenId);

  const hash = await contract.write.transferFrom([args.from, args.to, tokenId]);
  const receipt = await clients.publicClient.waitForTransactionReceipt({ hash });
  const transferredIds = parseTransferredTokenIds(receipt, args.contract);

  // Sanity-check that the transferred tokenId matches what we asked for — protects
  // against copy-paste bugs in callers and mirrors the on-chain truth.
  if (!transferredIds.includes(tokenId)) {
    throw new Error(
      `runTransferNft: expected Transfer event for tokenId ${tokenId} in tx ${hash}, ` +
        `saw ${transferredIds.join(",") || "none"}. Transaction may have silently done something else.`,
    );
  }

  return {
    txHash: hash,
    blockNumber: receipt.blockNumber,
    contract: args.contract,
    from: args.from,
    to: args.to,
    tokenId,
  };
}

function requireNetwork(network: SupportedChainName | undefined, fnName: string): SupportedChainName {
  if (!network) {
    throw new Error(
      `${fnName}: either \`clients\` (SDK) or \`network\` (CLI env-based) must be provided.`,
    );
  }
  return network;
}
