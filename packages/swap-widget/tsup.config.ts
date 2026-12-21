import { defineConfig } from 'tsup'

const EXTERNAL_PREFIXES = [
  '@reown/appkit',
  '@reown/appkit-adapter-bitcoin',
  '@reown/appkit-adapter-solana',
  '@reown/appkit-adapter-wagmi',
  '@solana/web3.js',
  '@tanstack/react-query',
  '@wagmi/core',
  'react',
  'react-dom',
  'viem',
  'wagmi',
]

// eslint-disable-next-line import/no-default-export
export default defineConfig({
  entry: {
    index: 'src/index.tsx',
    core: 'src/core.ts',
    solana: 'src/chainTypes/solana/index.ts',
    utxo: 'src/chainTypes/utxo/index.ts',
  },
  format: ['esm'],
  dts: true,
  external: EXTERNAL_PREFIXES.flatMap(prefix => [prefix, new RegExp(`^${prefix}/`)]),
})
