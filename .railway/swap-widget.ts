import { defineRailway, project, service } from 'railway/iac'

import { webSource, workspaceBuildFiles } from './web.ts'

const railpackBuildFiles = [...workspaceBuildFiles, '/.nvmrc']

export default defineRailway(ctx => {
  const source = webSource(ctx, 'swap-widget')
  const replicas = { 'us-west2': 1 }

  const swapWidget = service('swap-widget', {
    source,
    build: {
      builder: 'RAILPACK',
      buildCommand: [
        'pnpm --filter @shapeshiftoss/address-validation build',
        'pnpm --filter @shapeshiftoss/caip build',
        'pnpm --filter @shapeshiftoss/types build',
        'pnpm --filter @shapeshiftoss/utils build',
        'pnpm --filter @shapeshiftoss/swap-widget build:demo',
      ].join(' && '),
      watchPatterns: [
        'packages/swap-widget/**',
        'packages/address-validation/**',
        'packages/caip/**',
        'packages/types/**',
        'packages/utils/**',
        ...railpackBuildFiles,
      ],
    },
    deploy: {
      startCommand: 'pnpm --filter @shapeshiftoss/swap-widget preview',
      restartPolicyType: 'ALWAYS',
    },
    replicas,
  })

  const affiliateDashboard = service('affiliate-dashboard', {
    source,
    build: {
      builder: 'RAILPACK',
      buildCommand: [
        'pnpm --filter @shapeshiftoss/address-validation build',
        'pnpm --filter @shapeshiftoss/affiliate-dashboard build',
      ].join(' && '),
      watchPatterns: [
        'packages/affiliate-dashboard/**',
        'packages/address-validation/**',
        'packages/caip/**',
        'packages/types/**',
        ...railpackBuildFiles,
      ],
    },
    deploy: {
      startCommand: 'pnpm --filter @shapeshiftoss/affiliate-dashboard start',
      restartPolicyType: 'ALWAYS',
    },
    replicas,
  })

  // railway@3.20.3 types lack `variables`, which the CLI reads; a non-literal skips the excess-property check
  const definition = { variables: { managed: false }, resources: [swapWidget, affiliateDashboard] }

  return project('swap-widget', definition)
})
