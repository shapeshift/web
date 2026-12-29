import axios from 'axios'

import { makeSwapperAxiosServiceMonadic } from '../../../utils'

export const riftService = makeSwapperAxiosServiceMonadic(axios.create({ timeout: 15_000 }))
