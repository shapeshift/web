import { firstClassEvmNodeUrls } from './env'

// @shapeshiftoss/contracts reads these from process.env when its viem clients are created
Object.assign(process.env, firstClassEvmNodeUrls)
