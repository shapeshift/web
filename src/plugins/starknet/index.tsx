import { starknetChainId } from '@shapeshiftoss/caip'
import { starknet } from '@shapeshiftoss/chain-adapters'
import { KnownChainIds } from '@shapeshiftoss/types'

import { getConfig } from '@/config'
import { createGetKnownTokens } from '@/lib/asset-service'
import type { Plugins } from '@/plugins/types'

const padStarknetAddress = (assetReference: string) =>
  `0x${assetReference.replace(/^0x/, '').padStart(64, '0')}`

// eslint-disable-next-line import/no-default-export
export default function register(): Plugins {
  return [
    [
      'starknetChainAdapter',
      {
        name: 'starknetChainAdapter',
        featureFlag: ['Starknet'],
        providers: {
          chainAdapters: [
            [
              KnownChainIds.StarknetMainnet,
              () => {
                const getKnownTokens = createGetKnownTokens(
                  starknetChainId,
                  'token',
                  padStarknetAddress,
                )

                return new starknet.ChainAdapter({
                  rpcUrl: getConfig().VITE_STARKNET_NODE_URL,
                  getKnownTokens,
                })
              },
            ],
          ],
        },
      },
    ],
  ]
}
