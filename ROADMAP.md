# Roadmap

Planned features for `nft-minter-cli`. Priorities may shift based on user feedback and real-world drops.

## Planned

### Allowlist / Merkle mint
Gated mint phase where only pre-approved addresses can claim. CLI builds the Merkle tree from a CSV of addresses, writes the root into the contract, and emits per-address proofs as a JSON file the web UI consumes.

### ERC-2981 royalties
On-chain royalty info for marketplaces that honor it (Blur, LooksRare, most aggregator UIs). Configurable per-collection at deploy time, with a CLI flag to update the default recipient post-deploy.

### Arweave as an alternative to IPFS / Pinata
Second storage backend behind the same `upload` interface. Useful for drops where the artist wants immutable storage without relying on a pinning service staying online.

### ERC-1155 support
Multi-edition drops (N copies of each token). Separate contract template + `deploy --standard 1155` switch. Same manifest format with an added `supply` per token.

### Reveal flow
Ship a collection with a placeholder `baseURI`, then flip to the real metadata CID in a single tx once the drop sells out. CLI generates the pre/post manifests and the swap command.

### Mint-page customization
The web app is currently a reference implementation. Ship a `nft-mint site` command that generates a standalone, themable mint page (hero image, description, mint button, supply counter) ready to deploy to Vercel.

### Deployment cost estimator
`nft-mint estimate` — dry-run the deploy + batch-mint path and print expected gas costs at current basefee on the chosen network, so drop organizers can budget upfront.

## Released

See [CHANGELOG.md](CHANGELOG.md) for version history.
