import type { LoginResponse } from '../api/types.ts'

/** Far in the future, so tests can set any current date. */
export const TEST_SESSION: LoginResponse = { accessToken: 'test-token', expiresAt: '2999-01-01T00:00:00+00:00' }
