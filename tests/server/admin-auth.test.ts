import { describe, expect, it } from 'vitest'
import { verifyAdminSecret } from '#server/utils/adminAuth'

describe('verifyAdminSecret', () => {
  it('fails closed as unconfigured when server secret is empty or whitespace', () => {
    expect(verifyAdminSecret('', '')).toEqual({ valid: false, reason: 'unconfigured' })
    expect(verifyAdminSecret('abc', '   ')).toEqual({ valid: false, reason: 'unconfigured' })
  })

  it('rejects mismatched or missing provided keys', () => {
    expect(verifyAdminSecret(undefined, 'secret-123')).toEqual({ valid: false, reason: 'unauthorized' })
    expect(verifyAdminSecret('wrong', 'secret-123')).toEqual({ valid: false, reason: 'unauthorized' })
    expect(verifyAdminSecret('secret-124', 'secret-123')).toEqual({ valid: false, reason: 'unauthorized' })
  })

  it('accepts exact matching secret', () => {
    expect(verifyAdminSecret('secret-123', 'secret-123')).toEqual({ valid: true, reason: 'ok' })
  })
})
