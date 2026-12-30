import { describe, expect, it } from 'vitest'

import { formatAmountForInput, parseAmount } from '..'

describe('formatAmountForInput', () => {
  it('leaves out the thousands separators formatAmount adds', () => {
    expect(formatAmountForInput('1234500000', 6)).toBe('1234.5')
  })

  it('keeps every decimal the asset has', () => {
    expect(formatAmountForInput('123456789012345678', 18)).toBe('0.123456789012345678')
  })

  it('round-trips back to the same base units', () => {
    const baseUnits = ['1234500000', '500000', '1']

    baseUnits.forEach(baseUnit => {
      expect(parseAmount(formatAmountForInput(baseUnit, 6), 6)).toBe(baseUnit)
    })
  })

  it('preserves exact precision for 18-decimal ETH values', () => {
    expect(formatAmountForInput('10000000000000001', 18)).toBe('0.010000000000000001')
  })

  it('preserves exact precision beyond 20 decimals without scientific notation or rounding to 0', () => {
    expect(formatAmountForInput('1', 24)).toBe('0.000000000000000000000001')
    expect(formatAmountForInput('1234567890123456789012345', 24)).toBe('1.234567890123456789012345')
  })

  it('formats zero and whole-token amounts cleanly', () => {
    expect(formatAmountForInput('0', 24)).toBe('0')
    expect(formatAmountForInput('0', 18)).toBe('0')
    expect(formatAmountForInput('2000000000000000000', 18)).toBe('2')
    expect(formatAmountForInput('1000000000000000000000000', 24)).toBe('1')
  })
})
