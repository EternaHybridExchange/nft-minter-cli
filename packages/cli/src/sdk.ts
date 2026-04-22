/// Public SDK surface for @nft-minter/cli. Admin backends import from here.
///
/// The CLI binary (`./dist/index.js`) is the primary distribution; this module
/// re-exports the async flows + helpers in a form safe to use from a Node/Next.js
/// backend (no CLI side-effects, no commander wiring, no process.exit).
///
/// Design invariants:
/// - All write functions accept `clients: Clients` so callers inject their own
///   viem signer (e.g. treasury key loaded from Secrets Manager). The CLI path
///   falls back to env PRIVATE_KEY via `createClients(network)`.
/// - All write functions return typed results including `tokenIds` parsed from
///   Transfer logs — the admin needs these to persist inventory + claim rows.
/// - Idempotency is the CALLER's responsibility. See README § Idempotency.

export {
  runUpload,
  runDeploy,
  runBatchMint,
  runTransferNft,
  loadUploadStateFor,
  suggestSymbol,
  type RunUploadArgs,
  type RunDeployArgs,
  type RunBatchMintArgs,
  type RunTransferNftArgs,
  type MintResult,
  type TransferResult,
} from "./lib/flows.js";

export {
  parseMintedTokenIds,
  parseTransferredTokenIds,
} from "./lib/events.js";

export {
  pinFile,
  pinJson,
  pinFolder,
  ipfsUri,
  gatewayUrl,
  type FolderEntry,
} from "./lib/pinata.js";

export {
  readProjectState,
  writeProjectState,
  updateProjectState,
  stateFilePathForManifest,
  STATE_FILENAME,
  type ProjectState,
  type UploadState,
  type DeployState,
} from "./lib/state.js";

export {
  loadManifest,
  type LoadedManifest,
} from "./lib/manifest.js";

export {
  createClients,
  type Clients,
} from "./lib/wallet.js";

export {
  getNftContract,
  type NftContract,
} from "./lib/contract.js";

// Re-export useful shared types so callers only need one package.
export {
  eternaImageNftAbi,
  SUPPORTED_CHAINS,
  resolveChain,
  etherscanBaseUrl,
  nftViewerUrl,
  openseaUrl,
  ManifestSchema,
  ManifestTokenSchema,
  Erc721MetadataSchema,
  type SupportedChainName,
  type Manifest,
  type ManifestToken,
  type Erc721Metadata,
} from "@nft-minter/shared";
