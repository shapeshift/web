import type { RailwayContext } from 'railway/iac'
import { github } from 'railway/iac'

const branchByEnvironment: Record<string, string> = {
  production: 'main',
  release: 'release',
  develop: 'develop',
}

// root files need a leading slash: gitignore-style patterns without one match at any depth
export const workspaceBuildFiles = [
  '/package.json',
  '/pnpm-lock.yaml',
  '/pnpm-workspace.yaml',
  '/patches/**',
  '/tsconfig.json',
  '/tsconfig.packages.json',
]

export const webSource = (ctx: RailwayContext, projectName: string) => {
  const environment = ctx.environment ?? ''

  const branch = branchByEnvironment[environment]
  if (!branch) {
    throw new Error(`No ${projectName} deploy branch for Railway environment "${environment}"`)
  }

  return github('shapeshift/web', { branch, checkSuites: true })
}
