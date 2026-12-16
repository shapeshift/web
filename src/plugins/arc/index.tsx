import { arcChainId } from '@shapeshiftoss/caip'
import { arc } from '@shapeshiftoss/chain-adapters'
import { KnownChainIds } from '@shapeshiftoss/types'

import { getConfig } from '@/config'
import { createGetKnownTokens } from '@/lib/asset-service'
import type { Plugins } from '@/plugins/types'

// eslint-disable-next-line import/no-default-export
export default function register(): Plugins {
  return [
    [
      'arcChainAdapter',
      {
        name: 'arcChainAdapter',
        featureFlag: ['Arc'],
        providers: {
          chainAdapters: [
            [
              KnownChainIds.ArcMainnet,
              () => {
                const getKnownTokens = createGetKnownTokens(arcChainId, 'erc20')

                return new arc.ChainAdapter({
                  rpcUrl: getConfig().VITE_ARC_NODE_URL,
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
