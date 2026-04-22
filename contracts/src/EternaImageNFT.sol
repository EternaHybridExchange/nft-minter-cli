// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import { ERC721A } from "erc721a/ERC721A.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/// @title EternaImageNFT
/// @notice ERC-721A collection supporting single + batch minting with fixed supply and optional mint price.
contract EternaImageNFT is ERC721A, Ownable {
    error SoldOut();
    error InsufficientPayment();
    error ZeroQuantity();
    error WithdrawFailed();

    event BaseURIUpdated(string newBaseURI);
    event MintPriceUpdated(uint256 newMintPrice);

    uint256 public immutable MAX_SUPPLY;
    string private _baseTokenURI;
    uint256 public mintPrice;

    constructor(
        string memory name_,
        string memory symbol_,
        string memory baseURI_,
        uint256 maxSupply_,
        uint256 mintPrice_,
        address owner_
    ) ERC721A(name_, symbol_) Ownable(owner_) {
        _baseTokenURI = baseURI_;
        MAX_SUPPLY = maxSupply_;
        mintPrice = mintPrice_;
    }

    /// @notice Public mint. Pays `mintPrice * quantity`.
    function mint(address to, uint256 quantity) external payable {
        if (quantity == 0) revert ZeroQuantity();
        if (_totalMinted() + quantity > MAX_SUPPLY) revert SoldOut();
        if (msg.value < mintPrice * quantity) revert InsufficientPayment();
        _mint(to, quantity);
    }

    /// @notice Owner-only mint (airdrops, batch drops). Free.
    function ownerMint(address to, uint256 quantity) external onlyOwner {
        if (quantity == 0) revert ZeroQuantity();
        if (_totalMinted() + quantity > MAX_SUPPLY) revert SoldOut();
        _mint(to, quantity);
    }

    function setBaseURI(string calldata baseURI_) external onlyOwner {
        _baseTokenURI = baseURI_;
        emit BaseURIUpdated(baseURI_);
    }

    function setMintPrice(uint256 price) external onlyOwner {
        mintPrice = price;
        emit MintPriceUpdated(price);
    }

    function withdraw() external onlyOwner {
        (bool ok,) = payable(owner()).call{ value: address(this).balance }("");
        if (!ok) revert WithdrawFailed();
    }

    function totalMinted() external view returns (uint256) {
        return _totalMinted();
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    function _startTokenId() internal pure override returns (uint256) {
        return 1;
    }
}
