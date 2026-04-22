# nft-minter-cli

Open-source **NFT image minter** for Ethereum — CLI + web UI. Deploy an ERC-721A contract, upload images/metadata to IPFS (Pinata), and mint single or batch NFTs.

Linear: [ET-2441](https://linear.app/eternaexchange/issue/ET-2441).

## Stack

| Layer     | Tool                                                  |
| --------- | ----------------------------------------------------- |
| Contracts | Foundry, Solidity 0.8.30, ERC-721A (Chiru Labs)       |
| CLI       | Node 20, TypeScript, `commander`, `viem` v2           |
| Web       | Next.js 14 (App Router), `wagmi` v2, RainbowKit v2    |
| Storage   | IPFS via Pinata                                       |
| Monorepo  | pnpm workspaces + Turborepo                           |

## Quickstart

```bash
# 1. Install deps
pnpm install

# 2. Install Foundry deps
cd contracts && forge install && cd ..

# 3. Copy env + fill in keys
cp .env.example .env

# 4. Run contract tests
pnpm contracts:test

# 5. Build the CLI
pnpm --filter @nft-minter/cli build

# 6. Start the web app
pnpm --filter @nft-minter/web dev
```

## CLI Usage

### The 3-step path (recommended)

```bash
# 1. Scaffold a fresh collection folder with manifest + images/ dir
nft-mint init my-drop --name "My Drop" --count 10

# 2. Drop your 10 images into my-drop/images/ (named 1.png … 10.png)

# 3. One command: pin to IPFS, deploy, and batch-mint to the deployer
nft-mint drop \
  --manifest my-drop/manifest.json \
  --network sepolia \
  --mint
```

`nft-mint drop` prints the contract address, Etherscan link, and OpenSea URL when
it's done. That's it — no Pinata dashboard, no copying CIDs by hand.

### Individual commands

```bash
# Pin images + metadata as two IPFS folders (baseURI is saved next to the manifest)
nft-mint upload --manifest ./my-drop/manifest.json

# Deploy — auto-reads name + baseURI + maxSupply from the manifest + saved upload
nft-mint deploy --manifest ./my-drop/manifest.json --price 0.01 --network sepolia

# Batch-mint the entire manifest in one tx (ERC-721A: cheap regardless of qty)
nft-mint batch-mint --contract 0x… --manifest ./my-drop/manifest.json --network sepolia --owner

# Mint a single token
nft-mint mint --contract 0x… --to 0xRecipient --quantity 1 --network sepolia

# Verify on Etherscan (deploy --verify does this automatically)
nft-mint verify --address 0x… --network sepolia --name "My Drop" --symbol MD \
  --base-uri "ipfs://<cid>/" --max-supply 10 --price 0 --owner 0x…
```

### `manifest.json`

```json
{
  "name": "My Drop",
  "tokens": [
    {
      "file": "images/1.png",
      "name": "Token #1",
      "description": "First token",
      "attributes": [{ "trait_type": "background", "value": "blue" }]
    }
  ]
}
```

After `upload` / `deploy`, a `.nft-mint.json` file is written next to the manifest.
It caches `imagesFolderCid`, `metadataFolderCid`, `baseUri`, and the deployed
contract address so later commands (`deploy`, `drop`, `batch-mint`) can pick them
up automatically. Safe to commit or delete.

## Let an AI agent do it for you

If you use [Claude Code](https://claude.com/claude-code), this repo ships with a
project-level skill at [`.claude/skills/nft-drop/SKILL.md`](.claude/skills/nft-drop/SKILL.md).
Open the repo in Claude Code and just say:

> "Deploy my NFT collection to Sepolia"

The skill walks the agent through preflight checks (env vars, Foundry, build),
scaffolding, image placement, and the full `drop` command — including gotchas
like Pinata quotas, missing Sepolia ETH, and metadata indexing lag on OpenSea.
The same skill works as-is for any other MCP-compatible coding agent that reads
project-scoped skill files.

## Architecture

```
nft-minter-cli/
├── contracts/          # Foundry — EternaImageNFT (ERC-721A)
└── packages/
    ├── shared/         # ABI, chain config, metadata schema (zod)
    ├── cli/            # `nft-mint` binary
    └── web/            # Next.js app
```

## Development

```bash
pnpm lint        # lint everything
pnpm test        # run all tests
pnpm build       # build everything (contracts + packages)
pnpm format      # format with prettier
```

## Deploying to Mainnet

**Use a fresh hardware-wallet-backed key, not your dev wallet.** The CLI's `deploy` command reads `PRIVATE_KEY` from `.env`; for mainnet, prefer using `cast wallet import` + `forge script --account` instead of a raw private key. See [Foundry keystore docs](https://book.getfoundry.sh/reference/cast/cast-wallet-import).

## License

MIT — see [LICENSE](./LICENSE).
