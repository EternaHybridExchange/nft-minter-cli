# Changelog

All notable changes to `nft-minter-cli` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-04-22

### Added
- `EternaImageNFT` contract — ERC-721A (Chiru Labs), Solidity 0.8.30, Foundry-based with unit tests and deploy script
- `nft-mint init` — scaffold a fresh collection folder with manifest + images/ directory
- `nft-mint upload` — pin images + metadata to IPFS (two folders) via Pinata, cache CIDs alongside the manifest
- `nft-mint deploy` — deploy contract, auto-reading name / baseURI / maxSupply from the manifest and upload cache; optional `--verify` via Etherscan
- `nft-mint drop` — one-command path: pin → deploy → batch-mint, with Etherscan + OpenSea links on success
- `nft-mint mint` — single-token mint
- `nft-mint batch-mint` — mint the whole manifest in one tx (cheap with ERC-721A)
- `nft-mint transfer` — transfer an already-minted token
- `nft-mint verify` — verify an existing deployment on Etherscan
- `--json` output on `mint` / `batch-mint` for scripting use (returns `txHash`, `blockNumber`, `tokenIds`, `contract`, `recipient`, `network`)
- SDK surface (`@nft-minter/cli` package `main`) — `runBatchMint`, `runTransferNft`, `createClients`, typed `MintResult` / `TransferResult`, with `tokenIds` parsed from Transfer logs
- Signer abstraction — SDK never touches `process.env`; caller passes in its own viem clients
- Next.js 14 (App Router) web app with wagmi v2 + RainbowKit v2, components for connect, single mint, batch mint, and tx status
- Project-level Claude Code skill at `.claude/skills/nft-drop/SKILL.md` for AI-agent-driven drops
- Manifest schema validated with zod, shared chain config (mainnet + sepolia), shared ABIs across CLI and web
- Monorepo via pnpm workspaces + Turborepo, Node 20 pinned, lint + format + build + test scripts at the root
