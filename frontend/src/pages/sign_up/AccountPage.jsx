import { useState } from 'react'
import { apiRequest } from '../../api.js'
import FormInput from './input/input.jsx'
import mailIcon from '../../assets/mail.png'
import passwordIcon from '../../assets/password.png'
import './SignUp.css'

export default function AccountPage({ page }) {
  const resetComplete =
    page === '/login' &&
    new URLSearchParams(window.location.search).get('reset') === 'success'
  const [message, setMessage] = useState(
    resetComplete ? 'Your password has been reset.' : '',
  )
  const [pending, setPending] = useState(false)
  const [passwordsVisible, setPasswordsVisible] = useState(false)
  const [success, setSuccess] = useState(resetComplete)
  const login = page === '/login'
  const reset = page === '/reset-password'
  const title = reset ? 'Reset password' : 'Forgot password'
  let button = 'Send'
  if (login)
  {
    button = 'Log in'
  }
  if (reset)
  {
    button = 'Reset password'
  }

  async function submit(event)
  {
    event.preventDefault()
    if (pending)
    {
      return
    }
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (reset)
    {
      values.token = window.location.hash.slice(1)
    }
    setPending(true)
    setMessage('')
    setSuccess(false)
    try {
      const response = await apiRequest(page, values)
      const result = await response.json()
      if (response.ok && login)
      {
        window.location.assign('/profile')
        return
      }
      if (response.ok && reset)
      {
        window.location.replace('/login?reset=success')
        return
      }
      setSuccess(response.ok)
      setMessage(result.message)
    } catch {
      setMessage('Could not reach the server. Please try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="signup-page account-page">
      <form className="signup-card account-card" onSubmit={submit}>
        <h1 lang={login ? 'ro' : undefined}>
          {login ? (
            <>
              Bine ai revenit
              <br />
              influencer IT!
            </>
          ) : (
            title
          )}
        </h1>
        <div className="signup-fields">
          {!reset && (
            <FormInput
              name="email"
              label="E-mail"
              type="email"
              image={mailIcon}
              autoComplete="email"
              maxLength={254}
            />
          )}
          {(login || reset) && (
            <FormInput
              name="password"
              label={reset ? 'New password' : 'Password'}
              type="password"
              image={passwordIcon}
              autoComplete={reset ? 'new-password' : 'current-password'}
              minLength={reset ? 8 : undefined}
              maxLength={128}
              passwordVisible={reset && passwordsVisible}
            />
          )}
          {reset && (
            <>
              <FormInput
                name="confirmPassword"
                label="Confirm Password"
                type="password"
                image={passwordIcon}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                passwordVisible={passwordsVisible}
              />
              <label className="signup-show-passwords">
                <input
                  type="checkbox"
                  checked={passwordsVisible}
                  onChange={(event) =>
                    setPasswordsVisible(event.currentTarget.checked)
                  }
                />
                Show passwords
              </label>
            </>
          )}
        </div>
        <button type="submit" disabled={pending || (reset && success)}>
          {pending ? 'Please wait…' : button}
        </button>
        {message && (
          <p className="signup-message" role={success ? 'status' : 'alert'}>
            {message}
          </p>
        )}
        {login ? (
          <div className="account-links">
            <a href="/forgot-password">Forgot password</a>
            <p>
              No account? Press here to{' '}
              <a className="account-signup-link" href="/register">
                sign up
              </a>
              .
            </p>
          </div>
        ) : (
          <a className="account-link" href="/login">
            Back to login
          </a>
        )}
      </form>
    </main>
  )
}
