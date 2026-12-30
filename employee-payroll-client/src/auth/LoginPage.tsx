import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { Navigate, useLocation } from 'react-router'
import { logIn } from '../api/auth.ts'
import { ApiError } from '../api/errors.ts'
import type { LoginRequest } from '../api/types.ts'
import { Alert } from '../components/Alert.tsx'
import { FormField } from '../components/FormField.tsx'
import { PageHeader } from '../components/PageHeader.tsx'
import { RequestError } from '../components/RequestError.tsx'
import { readReturnTo } from './returnTo.ts'
import { endSession, getSessionStatus, saveSession, useSessionStatus, type SessionStatus } from './session.ts'

type FieldErrors = Partial<Record<keyof LoginRequest, string>>

export function LoginPage() {
  const status = useSessionStatus()
  const { search } = useLocation()
  const [values, setValues] = useState<LoginRequest>({ email: '', password: '' })
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [loginError, setLoginError] = useState<unknown>()
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [hasTried, setHasTried] = useState(false)
  const [invalidSubmitCount, setInvalidSubmitCount] = useState(0)
  const formRef = useRef<HTMLFormElement>(null)

  // Runs after the errors are on the page, so screen readers read the error together with the field.
  useEffect(() => {
    if (invalidSubmitCount > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    }
  }, [invalidSubmitCount])

  // Covers a successful login as well as opening this page while logged in.
  if (status === 'active') {
    return <Navigate to={readReturnTo(search)} replace />
  }

  function showFieldErrors(errors: FieldErrors) {
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      setInvalidSubmitCount((count) => count + 1)
    }
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (isLoggingIn) {
      return
    }

    setHasTried(true)
    setLoginError(undefined)
    const missing = findMissing(values)
    showFieldErrors(missing)
    if (Object.keys(missing).length > 0) {
      return
    }

    setIsPasswordVisible(false)
    setIsLoggingIn(true)
    try {
      saveSession(await logIn(values))
      if (getSessionStatus() !== 'active') {
        endSession()
        setLoginError(new ClockError())
      }
    } catch (error) {
      if (!(error instanceof ApiError)) {
        console.error(error)
      }
      setLoginError(error)
      showFieldErrors(readFieldErrors(error))
    }
    setIsLoggingIn(false)
  }

  function control(field: keyof LoginRequest) {
    return {
      name: field,
      value: values[field],
      onChange: (event: { target: { value: string } }) => {
        // The request with the previous input is already on its way.
        if (!isLoggingIn) {
          setValues({ ...values, [field]: event.target.value })
          setFieldErrors({ ...fieldErrors, [field]: undefined })
        }
      },
    }
  }

  return (
    <main className="login-page">
      <p className="login-app-name">Employee Payroll</p>
      <div className="login-card">
        <PageHeader title="Log in" />
        {!hasTried && <SessionMessage status={status} />}
        {/* The browser's own validation is off, so all messages look the same. */}
        <form ref={formRef} className="login-form" noValidate onSubmit={handleSubmit}>
          <FormField label="Email" required error={fieldErrors.email}>
            {(props) => <input {...props} {...control('email')} type="email" autoComplete="username" autoFocus />}
          </FormField>
          <FormField label="Password" required error={fieldErrors.password}>
            {(props) => (
              <div className="password-input">
                <input
                  {...props}
                  {...control('password')}
                  type={isPasswordVisible ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="button"
                  aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                  aria-controls={props.id}
                  onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                >
                  {isPasswordVisible ? 'Hide' : 'Show'}
                </button>
              </div>
            )}
          </FormField>
          {loginError !== undefined && <LoginError error={loginError} />}
          {/* aria-disabled keeps the keyboard focus here. handleSubmit ignores further submits. */}
          <button type="submit" className="button button-primary" aria-disabled={isLoggingIn}>
            Log in
          </button>
          <span role="status" className="login-progress">
            {isLoggingIn && 'Logging in…'}
          </span>
        </form>
      </div>
    </main>
  )
}

/** The token had already expired on arrival, according to this computer. */
class ClockError extends Error {}

function findMissing({ email, password }: LoginRequest): FieldErrors {
  const errors: FieldErrors = {}
  if (email.trim() === '') errors.email = 'Enter your email.'
  if (password === '') errors.password = 'Enter your password.'
  return errors
}

function readFieldErrors(error: unknown): FieldErrors {
  const errors: FieldErrors = {}
  if (error instanceof ApiError && error.status === 400) {
    const { email, password } = error.problem?.errors ?? {}
    if (email) errors.email = email.join(' ')
    if (password) errors.password = password.join(' ')
  }
  return errors
}

function SessionMessage({ status }: { status: SessionStatus }) {
  if (status === 'ended') {
    return (
      <Alert variant="warning">
        <p>Your session has ended. Log in again to continue.</p>
      </Alert>
    )
  }
  if (status === 'loggedOut') {
    return (
      <Alert variant="success">
        <p>You are logged out.</p>
      </Alert>
    )
  }
  return null
}

function LoginError({ error }: { error: unknown }) {
  if (error instanceof ClockError) {
    return (
      <Alert variant="error" title="Check your computer's clock">
        <p>Your login was accepted, but the date or time on this computer seems to be wrong.</p>
      </Alert>
    )
  }
  if (error instanceof ApiError && error.status === 401) {
    return (
      <Alert variant="error">
        <p>The email or password is incorrect.</p>
      </Alert>
    )
  }
  if (error instanceof ApiError && error.status === 429) {
    return (
      <Alert variant="error" title="Too many login attempts">
        <p>{describeWait(error.retryAfterSeconds)}</p>
      </Alert>
    )
  }
  if (Object.keys(readFieldErrors(error)).length > 0) {
    // Shown at the fields.
    return null
  }

  return (
    <RequestError
      error={error}
      networkMessage="Check your connection, then try again."
      message="You could not be logged in. Try again in a moment."
    />
  )
}

function describeWait(seconds: number | undefined): string {
  if (seconds === undefined) {
    return 'Wait a minute, then try again.'
  }
  return `Wait ${seconds} ${seconds === 1 ? 'second' : 'seconds'}, then try again.`
}
