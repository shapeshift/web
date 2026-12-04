# @shapeshiftoss/address-validation

Offline blockchain address validation, keyed by [CAIP-2](https://github.com/ChainAgnostic/CAIPs/blob/master/CAIPs/caip-2.md) chain id. One set of rules shared by every ShapeShift app and service. It uses no chain SDKs, only [`@scure/base`](https://github.com/paulmillr/scure-base) and [`@noble/hashes`](https://github.com/paulmillr/noble-hashes), and ships ESM and CommonJS builds.

```ts
import {
  isValidAddress,
  isValidEvmAddress,
  isValidXpub,
  normalizeAddress,
  normalizeEvmAddress,
} from '@shapeshiftoss/address-validation'

isValidAddress('eip155:1', '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed') // true
isValidEvmAddress('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed') // true
isValidXpub('bip122:000000000019d6689c085ae165831e93', 'zpub6rFR7y4Q…') // true
normalizeAddress('bip122:000000000000000000651ef99cb9fcbe', 'QPM2QSZN…') // 'bitcoincash:qpm2qszn…'
normalizeEvmAddress('0x5aaeb6053f3e94c9b9a09f33669435e7ef1beaed') // '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed'
```

- `isValidAddress(chainId, address)`: whether `address` is a well-formed mainnet address that can receive funds on `chainId`. It returns false for chains it does not support, including the testnets of Solana, Tron, TON, Sui, NEAR, Starknet and Aptos. Every `eip155` chain id is accepted, since EVM chains share one address format.
- `isValidEvmAddress(address)`: the EVM rule on its own, for callers that take an address on any EVM chain. It gives the same answer as `isValidAddress` with any `eip155` chain id.
- `isValidXpub(chainId, xpub)`: whether `xpub` is a mainnet extended public key for a UTXO chain, with a public key on the secp256k1 curve and, for a master key, no parent fingerprint or child number ([BIP-32](https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki)). It returns false for every other chain. An endpoint that takes an address or an xpub checks `isValidAddress(chainId, value) || isValidXpub(chainId, value)`.
- `normalizeAddress(chainId, address)`: the canonical spelling of a valid address in its own encoding, for storing and comparing. It throws if the address is not valid. It does not convert between encodings, so a TON raw and friendly address, or a Bitcoin Cash legacy and CashAddr address, for the same account stay different.
- `normalizeEvmAddress(address)`: the EVM rule of `normalizeAddress` on its own, for callers that take an address on any EVM chain. It returns the [EIP-55](https://eips.ethereum.org/EIPS/eip-55) checksummed address and throws if `isValidEvmAddress` is false.

These are format checks: they don't call the network, check that an account exists, or screen against sanctions lists.

## Rules

| Chain | Accepted | Canonical form |
| --- | --- | --- |
| EVM (any `eip155` chain) | `0x` + 40 hex digits, all lowercase or matching its [EIP-55](https://eips.ethereum.org/EIPS/eip-55) checksum. Like viem, an all-uppercase address must also match the checksum. | EIP-55 checksum |
| Bitcoin | P2PKH `1…`, P2SH `3…`, segwit v0 `bc1q…` with a 20 or 32-byte program, and taproot `bc1p…` with a 32-byte program ([BIP-173](https://github.com/bitcoin/bips/blob/master/bip-0173.mediawiki), [BIP-350](https://github.com/bitcoin/bips/blob/master/bip-0350.mediawiki)) | segwit lowercase |
| Litecoin | `L…`, `M…`, and segwit `ltc1…` with the same programs as Bitcoin. The pre-2018 P2SH `3…` shared with Bitcoin is rejected, since our wallets cannot pay it. | segwit lowercase |
| Bitcoin Cash | legacy `1…`/`3…`, and [CashAddr](https://reference.cash/protocol/blockchain/encoding/cashaddr) P2PKH/P2SH with a 20-byte hash, lowercase, with or without the `bitcoincash:` prefix | `bitcoincash:` prefix |
| Dogecoin | `D…`, `9…`/`A…` | unchanged |
| Zcash | transparent `t1…`/`t3…` | unchanged |
| Cosmos Hub, THORChain | bech32 with the chain's prefix (`cosmos`, `thor`) and a 20 or 32-byte payload (key, or module, interchain and contract accounts) | lowercase |
| MAYAChain | bech32 with the `maya` prefix and a 20-byte payload (it has no contract or interchain accounts) | lowercase |
| Solana | base58 that decodes to 32 bytes, on or off the ed25519 curve | unchanged |
| Tron | base58check `T…` (version `0x41` + 20 bytes) | unchanged |
| TON | raw `0:`/`-1:` + 64 hex digits, or a 48-character base64/base64url [friendly address](https://github.com/ton-blockchain/TEPs/blob/master/text/0002-address.md), bounceable or not, on workchain 0 or -1 | unchanged |
| Sui | `0x` + 64 hex digits | lowercase |
| NEAR | an [account id](https://nomicon.io/DataStructures/Account#account-id-rules): named, implicit (64 hex digits) and eth-implicit (`0x` + 40 hex digits), all lowercase | unchanged |
| Starknet | `0x` + 1-64 hex digits, above zero and below the contract address bound 2^251 - 256 | `0x` + 64 lowercase hex digits |
| Aptos | `0x` + 64 hex digits (the long form of [AIP-40](https://github.com/aptos-foundation/AIPs/blob/main/aips/aip-40.md)) | lowercase |

Rejected on purpose:

- Testnet and regtest formats, including TON testnet-only addresses.
- Zcash shielded, unified and TEX addresses, and Bitcoin Cash token-aware and P2SH32 CashAddr. These are valid on chain, but ShapeShift wallets cannot pay to them yet.
- Segwit addresses other than v0 and 32-byte taproot. They are valid BIP-350 encodings, but their outputs are anyone-can-spend until a soft fork gives them meaning.
- Uppercase CashAddr, which the CashAddr spec allows but bchaddrjs and our swappers do not handle.
- Validator (`valoper`) addresses on Cosmos SDK chains.

Extended public keys use the mainnet [SLIP-132](https://github.com/satoshilabs/slips/blob/master/slip-0132.md) versions: `xpub` on every UTXO chain, `ypub` on Bitcoin, `zpub` on Bitcoin and Litecoin, `Ltub`/`Mtub` on Litecoin and `dgub` on Dogecoin.

The test vectors in `src/*.test.ts` are the contract, including the spec vectors that must fail.

## Versioning

Rules only reach a consumer when it bumps its dependency, so a fix here does nothing until each app and service upgrades. This package follows semver strictly:

- **major**: anything that was accepted is now rejected, or the API changes
- **minor**: a new chain, a new address format, or a new optional argument
- **patch**: a fix that brings the code in line with the rules documented above
