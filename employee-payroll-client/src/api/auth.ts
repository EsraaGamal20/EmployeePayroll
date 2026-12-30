import { apiClient } from './client.ts'
import type { LoginRequest, LoginResponse } from './types.ts'

export function logIn(credentials: LoginRequest): Promise<LoginResponse> {
  return apiClient.post('/api/auth/login', credentials, { anonymous: true })
}
