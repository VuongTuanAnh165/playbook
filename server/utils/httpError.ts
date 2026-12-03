import { createError } from 'h3'

export interface ApiErrorPayload {
  code: string
  message: string
  details?: unknown
}

export function throwApiError(
  statusCode: number,
  code: string,
  message: string,
  details?: unknown,
): never {
  throw createError<ApiErrorPayload>({
    statusCode,
    statusMessage: code,
    message,
    data: {
      code,
      message,
      ...(details !== undefined ? { details } : {}),
    },
  })
}
