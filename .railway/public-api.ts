import { defineRailway, github, project, service } from 'railway/iac'

const branchByEnvironment: Record<string, string> = {
  production: 'main',
  release: 'release',
  develop: 'develop',
}

export default defineRailway(ctx => {
  const environment = ctx.environment ?? ''

  const branch = branchByEnvironment[environment]
  if (!branch)
    throw new Error(`No public-api deploy branch for Railway environment "${environment}"`)

  const publicApi = service('public-api', {
    source: github('shapeshift/web', { branch, checkSuites: true }),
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
        'packages/errors/**',
        'packages/hdwallet-core/**',
        'packages/hdwallet-ledger/**',
        'public/generated/generatedAssetData.json',
        'pnpm-lock.yaml',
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
