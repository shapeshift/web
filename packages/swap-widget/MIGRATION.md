# Migration Guide

## 0.16 to 0.17

Nothing breaks. If you import `SwapWidget` from `@shapeshiftoss/swap-widget`, it works as before and
signs for EVM, Bitcoin and Solana. The steps below are optional.

### What changed

- Bitcoin and Solana wallet support are now opt-in modules. A new `@shapeshiftoss/swap-widget/core`
  entry point leaves them out, along with their peer dependencies.
- `@solana/wallet-adapter-phantom` and `@solana/wallet-adapter-solflare` are no longer peer
  dependencies. AppKit finds Phantom, Solflare and other Solana wallets through the Wallet Standard.
- `@reown/appkit` and `@reown/appkit-adapter-wagmi` are now required peers instead of optional ones.
  The widget never worked without them, so a working install already has them. npm 7 and later now
  installs them for you, and pnpm and yarn warn when they're missing.

### 1. Remove the Solana wallet adapters

```bash
npm uninstall @solana/wallet-adapter-phantom @solana/wallet-adapter-solflare
```

Leaving them installed does no harm; the widget no longer uses them.

### 2. Leave out Bitcoin or Solana (optional)

If you only need EVM, or only one of Bitcoin and Solana, import from `/core` and pass the chain types
you want through `chainTypes`:

```tsx
// Before
import { SwapWidget } from '@shapeshiftoss/swap-widget'

// After: EVM and Solana
import { SwapWidget } from '@shapeshiftoss/swap-widget/core'
import { solana } from '@shapeshiftoss/swap-widget/solana'

const CHAIN_TYPES = [solana]

export const Swap = () => <SwapWidget walletConnectProjectId="..." chainTypes={CHAIN_TYPES} />
```

Then uninstall the peers of the chain types you dropped:

| Dropped        | Uninstall                                         |
| -------------- | ------------------------------------------------- |
| UTXO (Bitcoin) | `@reown/appkit-adapter-bitcoin`                   |
| Solana         | `@reown/appkit-adapter-solana`, `@solana/web3.js` |

Keep in mind:

- Define `chainTypes` once, outside render. A chain type signs only if AppKit has its adapter, and
  AppKit's adapters are set when it is created: adding a chain type whose adapter AppKit lacks has
  no effect, while removing one turns its signing off.
- With several widgets on one page, the first one to create AppKit decides which chain types any
  of them can sign for. Mount the one with the most chain types first, or create AppKit yourself
  with every adapter you need.
- A chain whose type isn't enabled behaves like any chain the widget can't sign for. You can still
  buy it to an address you enter. Selling it uses an externally paid route (a deposit address, no
  wallet needed) when one is quoted, and otherwise redirects to ShapeShift (see
  `allowShapeshiftRedirect`).
- Utilities, hooks and types are exported from both `@shapeshiftoss/swap-widget` and `/core`.

### 3. If your app initializes AppKit itself

- Your `createAppKit()` call still decides which networks and wallets the connect modal shows.
- With `/core`, also pass `chainTypes` for each non-EVM adapter you add, or the widget won't sign on
  those chains.
- If you built your Solana adapter with
  `new SolanaAdapter({ wallets: [new PhantomWalletAdapter(), new SolflareWalletAdapter()] })`, you can
  replace it with `new SolanaAdapter()` and remove both packages.

See [Choosing chain types](./README.md#choosing-chain-types) for the full reference.
