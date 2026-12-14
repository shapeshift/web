import { defineRailway, github, project, service } from 'railway/iac'

// root files need a leading slash: gitignore-style patterns without one match at any depth
const workspaceBuildFiles = [
  '/package.json',
  '/pnpm-lock.yaml',
  '/pnpm-workspace.yaml',
  '/patches/**',
  '/tsconfig.json',
  '/tsconfig.packages.json',
  '/.nvmrc',
]

const branchByEnvironment: Record<string, string> = {
  production: 'main',
  release: 'release',
  develop: 'develop',
}

export default defineRailway(ctx => {
  const environment = ctx.environment ?? ''

  const branch = branchByEnvironment[environment]
  if (!branch)
    throw new Error(`No swap-widget deploy branch for Railway environment "${environment}"`)

  const source = github('shapeshift/web', { branch, checkSuites: true })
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
        ...workspaceBuildFiles,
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
        ...workspaceBuildFiles,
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
