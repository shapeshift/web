import { defineRailway, project, service } from 'railway/iac'

import { webSource, workspaceBuildFiles } from './web.ts'

export default defineRailway(ctx => {
  const publicApi = service('public-api', {
    source: webSource(ctx, 'public-api'),
    build: {
      builder: 'DOCKERFILE',
      dockerfilePath: 'packages/public-api/Dockerfile',
      watchPatterns: [
        'packages/public-api/**',
        'packages/swapper/**',
        'packages/address-validation/**',
        'packages/caip/**',
        'packages/types/**',
        'packages/utils/**',
        'packages/unchained-client/**',
        'packages/chain-adapters/**',
        'packages/contracts/**',
        'packages/hdwallet-core/**',
        'packages/hdwallet-ledger/**',
        'public/generated/generatedAssetData.json',
        ...workspaceBuildFiles,
      ],
    },
    deploy: {
      healthcheckPath: '/health',
      healthcheckTimeout: 30,
      restartPolicyType: 'ALWAYS',
    },
    replicas: { 'us-west2': 1 },
  })

  // railway@3.20.3 types lack `variables`, which the CLI reads; a non-literal skips the excess-property check
  const definition = { variables: { managed: false }, resources: [publicApi] }

  return project('public-api', definition)
})
