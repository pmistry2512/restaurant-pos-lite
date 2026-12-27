
import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiError, apiRequest, setAccessToken } from './api'
import type { AuthSession } from './types'
import App from './App'
import './App.css'

interface LoginProps {
  onLogin: (session: AuthSession) => void
}

function LoginForm({ onLogin }: LoginProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      const session = await apiRequest<AuthSession>(
        '/api/auth/login',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            username: username.trim(),
            password
          })
        }
      )

      onLogin(session)
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError('Invalid username or password.')
      } else if (
        err instanceof ApiError && err.status === 429
      ) {
        setError('Too many login attempts. Please try again later.')
      } else {
        setError('Unable to sign in. Please try again.')
      }
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <h1>Restaurant POS Lite</h1>
        <p className="login-subtitle">
          Sign in to your account
        </p>

        <form onSubmit={handleSubmit}>
          <label>
            Username
            <input
              required
              autoComplete="username"
              placeholder="Enter username"
              value={username}
              disabled={busy}
              onChange={event =>
                setUsername(event.target.value)
              }
            />
          </label>

          <label>
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              placeholder="Enter password"
              value={password}
              disabled={busy}
              onChange={event =>
                setPassword(event.target.value)
              }
            />
          </label>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </section>
    </main>
  )
}

function AuthGate() {
  const [session, setSession] = useState<AuthSession | null>(
    null
  )

  function handleLogin(newSession: AuthSession) {
    setAccessToken(newSession.token)
    setSession(newSession)
  }

  const handleLogout = useCallback(() => {
    setAccessToken(null)
    setSession(null)
  }, [])

  useEffect(() => {
    window.addEventListener(
      'pos:unauthorized',
      handleLogout
    )

    return () => {
      window.removeEventListener(
        'pos:unauthorized',
        handleLogout
      )
    }
  }, [handleLogout])

  useEffect(() => {
    if (!session) return

    const remainingTime =
      new Date(session.expiresAtUtc).getTime() -
      Date.now()

    const timer = window.setTimeout(
      handleLogout,
      Math.max(0, remainingTime)
    )

    return () => window.clearTimeout(timer)
  }, [session, handleLogout])

  if (!session) {
    return <LoginForm onLogin={handleLogin} />
  }

  return (
    <App
      session={session}
      onLogout={handleLogout}
    />
  )
}

export default AuthGate
