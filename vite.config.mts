import react from '@vitejs/plugin-react'
import * as fs from 'fs'
// @ts-expect-error multiformats package.json exports omit types
import { CID } from 'multiformats/cid'
// @ts-expect-error multiformats package.json exports omit types
import * as raw from 'multiformats/codecs/raw'
// @ts-expect-error multiformats package.json exports omit types
import { sha256 } from 'multiformats/hashes/sha2'
import * as path from 'path'
import { dirname, resolve } from 'path'
import * as ssri from 'ssri'
import { fileURLToPath } from 'url'
import type { PluginOption } from 'vite'
import { defineConfig, loadEnv } from 'vite'
import { analyzer } from 'vite-bundle-analyzer'
import { nodePolyfills } from 'vite-plugin-node-polyfills'
import tsconfigPaths from 'vite-tsconfig-paths'

import { cspMeta, headers, serializeCsp } from './headers'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const VITE_CSP_META = serializeCsp(cspMeta)

const publicFilesEnvVars: Record<string, string> = {
  VITE_CSP_META: JSON.stringify(VITE_CSP_META),
}

const publicPath = path.join(__dirname, 'public')

for (const dirent of fs.readdirSync(publicPath, { withFileTypes: true })) {
  if (!dirent.isFile()) continue
  const mungedName = dirent.name
    .toUpperCase()
    .split('')
    .map(x => (/^[0-9A-Z]$/.test(x) ? x : '_'))
    .join('')
  const data = fs.readFileSync(path.join(publicPath, dirent.name))

  const integrity = ssri.fromData(data, {
    strict: true,
    algorithms: ['sha256'],
  })
  publicFilesEnvVars[`VITE_SRI_${mungedName}`] = JSON.stringify(integrity)

  const digest = sha256.digest(data)
  const cid = CID.create(1, raw.code, digest).toString()
  publicFilesEnvVars[`VITE_CID_${mungedName}`] = JSON.stringify(cid)
}

// For whatever reason, globalThis is not defined for the local esbuild environment while
// using the vite-plugin-node-polyfills plugin. This plugin will appropriately define globalThis
// to fix this scenario (may be resolved in a future release of vite-plugin-node-polyfills hopefully).
// hdwallet workspace packages depend on ethers v5 (BigNumber, providers, etc.)
// but Vite pre-bundles the root's ethers v6 for bare 'ethers' imports.
// This plugin conditionally resolves 'ethers' to 'ethers5' (npm:ethers@5.7.2)
// only when the importer is an hdwallet source file, preserving ethers v6 for the root app.
const resolveEthersV5ForHdwallet: PluginOption = {
  name: 'resolve-ethers-v5-hdwallet',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source === 'ethers' && importer && /\/packages\/hdwallet-/.test(importer)) {
      return this.resolve('ethers5', importer, { skipSelf: true })
    }
  },
}

// hdwallet workspace packages depend on bech32 v1 (flat API: bech32.toWords, bech32.encode)
// but Vite pre-bundles the root's bech32 v2 for bare 'bech32' imports.
// v2 exports { bech32, bech32m } instead of flat functions, breaking hdwallet at runtime.
// This plugin resolves 'bech32' to the 'bech32-v1' aliased package (npm:bech32@1.1.4) for hdwallet source files,
// following the same pattern as resolveEthersV5ForHdwallet with ethers5.
const resolveBech32V1ForHdwallet: PluginOption = {
  name: 'resolve-bech32-v1-hdwallet',
  enforce: 'pre',
  resolveId(source, importer) {
    if (source === 'bech32' && importer && /\/packages\/hdwallet-/.test(importer)) {
      return this.resolve('bech32-v1', importer, { skipSelf: true })
    }
  },
}

// @arbitrum/sdk nests a second ethers@5.7.2 since root ethers is v6; share ethers5 so v5 is bundled once
const resolveEthersV5ForArbitrumSdk: PluginOption = {
  name: 'resolve-ethers-v5-arbitrum-sdk',
  enforce: 'pre',
  resolveId(source, importer) {
    if (!importer || !/\/node_modules\/@arbitrum\/sdk\/(?!node_modules\/)/.test(importer)) return
    if (source === 'ethers') return this.resolve('ethers5', importer, { skipSelf: true })
    if (source.startsWith('@ethersproject/')) {
      const ethers5Entry = resolve(__dirname, 'node_modules/ethers5/lib/index.js')
      return this.resolve(source, ethers5Entry, { skipSelf: true })
    }
  },
}

// @aptos-labs/ts-sdk imports every poseidon-lite hash, building all their constant tables at boot; defer each to first call
const lazyPoseidonLiteFile = 'lazy-poseidon.cjs'
const lazyPoseidonLiteForAptosSdk: PluginOption = {
  name: 'lazy-poseidon-lite-aptos-sdk',
  enforce: 'pre',
  apply: 'build',
  async resolveId(source, importer) {
    if (source !== 'poseidon-lite' || !importer?.includes('/node_modules/@aptos-labs/ts-sdk/'))
      return
    const resolved = await this.resolve(source, importer, { skipSelf: true })
    if (resolved) return path.join(path.dirname(resolved.id), lazyPoseidonLiteFile)
  },
  load(id) {
    if (!id.endsWith(`/poseidon-lite/${lazyPoseidonLiteFile}`)) return
    return Array.from({ length: 16 }, (_, i) => `poseidon${i + 1}`)
      .map(name => `exports.${name} = inputs => require('./${name}').${name}(inputs)`)
      .join('\n')
  },
}

const defineGlobalThis: PluginOption = {
  name: 'define-global-this',
  enforce: 'pre',
  transform(code) {
    if (code.includes('vite-plugin-node-polyfills')) {
      return `if (typeof globalThis === 'undefined') {
        globalThis = typeof window !== 'undefined' ? window :
                     typeof global !== 'undefined' ? global :
                     typeof self !== 'undefined' ? self : this;
      };${code}`
    }
  },
}

const readGeneratedAssetManifest = (): { assetData: string; relatedAssetIndex: string } =>
  JSON.parse(fs.readFileSync(path.join(publicPath, 'generated/asset-manifest.json'), 'utf8'))

// Builds start downloading the asset data from index.html, alongside the app bundle rather than after it has run
const preloadGeneratedAssetData = (): PluginOption => {
  let manifest: ReturnType<typeof readGeneratedAssetManifest>

  return {
    name: 'preload-generated-asset-data',
    apply: 'build',
    config() {
      manifest = readGeneratedAssetManifest()

      return {
        define: {
          'import.meta.env.VITE_ASSET_DATA_HASH': JSON.stringify(manifest.assetData),
          'import.meta.env.VITE_RELATED_ASSET_INDEX_HASH': JSON.stringify(
            manifest.relatedAssetIndex,
          ),
        },
      }
    },
    transformIndexHtml() {
      return [
        `/generated/generatedAssetData.json?v=${manifest.assetData}`,
        `/generated/relatedAssetIndex.json?v=${manifest.relatedAssetIndex}`,
      ].map(href => ({
        tag: 'link',
        attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href },
        injectTo: 'head' as const,
      }))
    },
  }
}

const serveCompressedAssets: PluginOption = {
  name: 'serve-compressed-assets',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/generated/') || !req.url?.includes('.json')) {
        return next()
      }

      const acceptEncoding = req.headers['accept-encoding'] || ''
      const urlWithoutQuery = req.url.split('?')[0]
      const filePath = path.join(publicPath, urlWithoutQuery)

      if (!filePath.startsWith(publicPath + path.sep)) {
        return next()
      }

      const tryServeCompressed = (
        encoding: string,
        extension: string,
        contentType: string,
      ): boolean => {
        const compressedPath = `${filePath}.${extension}`
        if (fs.existsSync(compressedPath)) {
          res.setHeader('Content-Type', contentType)
          res.setHeader('Content-Encoding', encoding)
          res.setHeader('Vary', 'Accept-Encoding')
          fs.createReadStream(compressedPath).pipe(res)
          return true
        }
        return false
      }

      if (acceptEncoding.includes('br') && tryServeCompressed('br', 'br', 'application/json')) {
        return
      }

      if (acceptEncoding.includes('gzip') && tryServeCompressed('gzip', 'gz', 'application/json')) {
        return
      }

      next()
    })
  },
}

// eslint-disable-next-line import/no-default-export
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const port = Number(process.env.PORT) || 3000

  return {
    plugins: [
      resolveEthersV5ForHdwallet,
      resolveBech32V1ForHdwallet,
      resolveEthersV5ForArbitrumSdk,
      lazyPoseidonLiteForAptosSdk,
      mode === 'development' && !process.env.DEPLOY && defineGlobalThis,
      nodePolyfills({
        globals: {
          Buffer: true,
          global: true,
          process: true,
        },
        protocolImports: true,
      }),
      react({
        babel: {
          plugins: [
            [
              'babel-plugin-react-compiler',
              {
                compilationMode: 'infer', // Auto-compile components following Rules of React
              },
            ],
          ],
        },
      }),
      tsconfigPaths(),
      process.env.ANALYZE === 'true' &&
        analyzer({
          analyzerMode: 'server',
          analyzerPort: 8888,
          openAnalyzer: true,
        }),
      serveCompressedAssets,
      preloadGeneratedAssetData(),
    ],
    define: {
      ...Object.fromEntries(
        Object.entries(publicFilesEnvVars).map(([key, value]) => [`import.meta.env.${key}`, value]),
      ),
      ...Object.fromEntries(
        Object.entries(publicFilesEnvVars).map(([key, value]) => [`process.env.${key}`, value]),
      ),
      ...Object.fromEntries(
        Object.entries(env)
          .filter(([key]) => key.startsWith('VITE_'))
          .map(([key, value]) => [`process.env.${key}`, JSON.stringify(value)]),
      ),
    },
    server: {
      port,
      headers,
      host: '0.0.0.0',
      allowedHosts: true,
      proxy: {
        '/user-api': {
          target: env.USER_API_URL || 'http://localhost:3002',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/user-api/, ''),
        },
        '/swaps-api': {
          target: env.SWAPS_API_URL || 'http://localhost:3001',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/swaps-api/, ''),
        },
        '/notifications-api': {
          target: env.NOTIFICATIONS_API_URL || 'http://localhost:3003',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/notifications-api/, ''),
        },
      },
    },
    preview: {
      port,
      headers,
    },
    worker: {
      format: 'es',
    },
    resolve: {
      // Ensure a single copy of React packages (prevents duplicate bundling in pnpm)
      dedupe: ['react', 'react-dom', 'react-is', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@': resolve(__dirname, './src'),
        'ethers/lib/utils': 'ethers5/lib/utils.js',
        'ethers/lib/utils.js': 'ethers5/lib/utils.js',
        'dayjs/locale': resolve(__dirname, 'node_modules/dayjs/locale'),
        '@shapeshiftoss/hdwallet-native/nativeEvents': resolve(
          __dirname,
          './packages/hdwallet-native/src/nativeEvents.ts',
        ),
        '@shapeshiftoss/hdwallet-native/crypto/revocable': resolve(
          __dirname,
          './packages/hdwallet-native/src/crypto/isolation/engines/default/revocable.ts',
        ),
        '@shapeshiftoss/hdwallet-core': resolve(__dirname, './packages/hdwallet-core/src'),
        '@shapeshiftoss/caip': resolve(__dirname, './packages/caip/src'),
        '@shapeshiftoss/types': resolve(__dirname, './packages/types/src'),
      },
    },
    build: {
      target: 'esnext',
      commonjsOptions: {
        transformMixedEsModules: true,
        exclude: ['@shapeshiftoss/caip', '@shapeshiftoss/types'],
      },
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
        },
        output: {
          manualChunks: id => {
            if (id.includes('node_modules')) {
              // buffer polyfill must be in its own chunk to avoid circular deps between ui↔sdk in pnpm
              // Matches: node_modules/buffer/, node_modules/base64-js/, node_modules/ieee754/,
              // and also vite-plugin-node-polyfills/shims/buffer/ and safe-buffer
              if (/\/node_modules\/(buffer|base64-js|ieee754|safe-buffer)\//.test(id))
                return 'polyfills'
              if (/vite-plugin-node-polyfills\/shims\/buffer\//.test(id)) return 'polyfills'
              if (id.match(/(framer-motion|@visx|@coral-xyz)/)) return 'ui'
              if (id.match(/(react-icons|@react-spring|react-datepicker|react-dom)/)) return 'react'
              // Ensure core 'react' package is in the 'react' chunk to prevent duplication in pnpm
              if (/\/node_modules\/react\//.test(id) && !/\/@[^/]+\/react/.test(id)) return 'react'
              if (id.match(/(dayjs|lodash|@formatjs)/)) return 'utils'
              if (id.match(/(@redux|@tanstack)/)) return 'state'
              if (id.match(/(@sentry|mixpanel|@moralisweb3|moralis)/)) return 'sdk'
              if (id.match(/(embla-carousel)/)) return 'carousel'
              if (id.includes('lightweight-charts')) return 'charts'
              if (id.includes('html5-qrcode')) return 'qr-scanner'
              if (id.includes('react-scan')) return 'react-scan'
              if (id.includes('styled-components')) return 'styled-components'
              if (id.includes('date-fns')) return 'date-fns'
              if (id.includes('valibot')) return 'valibot'
              if (id.includes('@0noco/graphqllsp')) return 'graphqllsp'

              return null
            }

            if (id.includes('assets/translations')) return 'translations'
            if (id.includes('localAssetData')) return 'local-asset-data'

            return null
          },
          hashCharacters: 'hex',
        },
        onwarn(warning, warn) {
          // Ignore annotation warnings with /*#__PURE__*/ pattern
          if (warning.message.includes('/*#__PURE__*/') || warning.message.includes('A comment'))
            return

          // Ignore eval warnings in dependencies
          if (warning.code === 'EVAL' && warning.id?.includes('node_modules')) return

          // Ignore dynamic import chunking warnings
          const dynamicImport = 'dynamic import will not move module into another chunk'
          if (warning.plugin === 'vite:reporter' && warning.message.includes(dynamicImport)) return

          warn(warning)
        },
      },
      minify: mode === 'development' && !process.env.DEPLOY ? false : 'esbuild',
      sourcemap: mode === 'development' && !process.env.DEPLOY ? 'inline' : false,
      outDir: 'build',
    },
  }
})
