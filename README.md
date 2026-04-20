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

```bash
# Deploy a new collection
nft-mint deploy \
  --name "MyCollection" --symbol MYC \
  --max-supply 10000 --price 0.01 \
  --network sepolia

# Upload images + generate metadata on IPFS
nft-mint upload ./images --manifest ./manifest.json

# Mint a single token
nft-mint mint --to 0xRecipient --quantity 1 --network sepolia

# Batch mint from a manifest
nft-mint batch-mint --manifest ./manifest.json --network sepolia

# Verify on Etherscan
nft-mint verify --address 0xContract --network sepolia
```

### `manifest.json`

```json
{
  "name": "MyCollection",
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
