let accessToken: string | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const headers = new Headers(options?.headers)

  const requestToken =
    url.startsWith('/api/') &&
    url !== '/api/auth/login'
      ? accessToken
      : null

  if (requestToken) {
    headers.set('Authorization', `Bearer ${requestToken}`)
  }

  const response = await fetch(url, {
    ...options,
    headers
  })

  if (!response.ok) {
    if (
      response.status === 401 &&
      requestToken &&
      requestToken === accessToken
    ) {
      window.dispatchEvent(new Event('pos:unauthorized'))
    }

    const message = await response.text()

    throw new ApiError(
      response.status,
      message || `HTTP ${response.status}`
    )
  }

  if (response.status === 204) {
    return undefined as T
  }

  return response.json() as Promise<T>
}