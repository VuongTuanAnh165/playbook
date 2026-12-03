import { createHash, timingSafeEqual } from 'node:crypto'
import { throwApiError } from './httpError'

export interface AdminVerifyResult {
  valid: boolean
  reason: 'ok' | 'unconfigured' | 'unauthorized'
}

function sha256Digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

export function verifyAdminSecret(
  provided: string | undefined,
  expected: string | undefined,
): AdminVerifyResult {
  const cleanExpected = expected?.trim() ?? ''
  if (!cleanExpected) {
    return { valid: false, reason: 'unconfigured' }
  }

  const cleanProvided = provided?.trim() ?? ''
  if (!cleanProvided) {
    return { valid: false, reason: 'unauthorized' }
  }

  const matched = timingSafeEqual(sha256Digest(cleanProvided), sha256Digest(cleanExpected))
  return matched ? { valid: true, reason: 'ok' } : { valid: false, reason: 'unauthorized' }
}

export function assertAdminHeader(
  headerValue: string | undefined,
  expectedSecret: string | undefined,
): void {
  const result = verifyAdminSecret(headerValue, expectedSecret)
  if (result.reason === 'unconfigured') {
    throwApiError(503, 'ADMIN_UNCONFIGURED', 'Chế độ quản trị chưa được cấu hình trên máy chủ.')
  }
  if (!result.valid) {
    throwApiError(401, 'ADMIN_UNAUTHORIZED', 'Mã quản trị không chính xác.')
  }
}
