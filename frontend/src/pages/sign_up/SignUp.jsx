import { useState } from 'react'
import { apiRequest } from '../../api.js'
import FormInput from './input/input.jsx'
import nameIcon from '../../assets/name.png'
import phoneIcon from '../../assets/phone.png'
import mailIcon from '../../assets/mail.png'
import passwordIcon from '../../assets/password.png'
import './SignUp.css'

const fields = [
  {
    name: 'name',
    label: 'Full name',
    image: nameIcon,
    autoComplete: 'name',
    maxLength: 100,
  },
  {
    name: 'phone',
    label: 'Telephone',
    image: phoneIcon,
    type: 'tel',
    autoComplete: 'tel',
    maxLength: 32,
  },
  {
    name: 'email',
    label: 'E-mail',
    image: mailIcon,
    type: 'email',
    autoComplete: 'email',
    maxLength: 254,
  },
  {
    name: 'password',
    label: 'Password',
    image: passwordIcon,
    type: 'password',
    autoComplete: 'new-password',
    minLength: 8,
    maxLength: 128,
  },
  {
    name: 'confirmPassword',
    label: 'Confirm Password',
    image: passwordIcon,
    type: 'password',
    autoComplete: 'new-password',
    minLength: 8,
    maxLength: 128,
  },
]

export default function SignUpPage() {
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('idle')
  const [passwordsVisible, setPasswordsVisible] = useState(false)

  async function handleSignUp(event) {
    event.preventDefault()
    if (status === 'sending')
    {
      return
    }

    const form = event.currentTarget
    const formValues = Object.fromEntries(new FormData(form))

    if (formValues.password !== formValues.confirmPassword)
    {
      setStatus('error')
      setMessage('Passwords do not match.')
      form.elements.namedItem('confirmPassword').focus()
      return
    }

    setStatus('sending')
    setMessage('')

    try {
      const response = await apiRequest('/user-post', formValues)
      const result = await response.json()

      if (!response.ok)
      {
        setStatus('error')
        setMessage(result.message || 'Unable to create your account.')
        return
      }

      window.location.assign('/profile?registered=1')
    } catch {
      setStatus('error')
      setMessage('Could not reach the server. Please try again.')
    }
  }

  return (
    <main className="signup-page">
      <form className="signup-card" onSubmit={handleSignUp}>
        <h1 lang="ro">Pregătit să devii influencer IT?</h1>
        <div className="signup-fields">
          {fields.map((field) => (
            <FormInput
              key={field.name}
              {...field}
              passwordVisible={passwordsVisible}
            />
          ))}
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
        </div>
        <button
          className="signup-submit"
          type="submit"
          disabled={status === 'sending'}
        >
          {status === 'sending' ? 'Signing up…' : 'Sign up'}
        </button>
        {message && (
          <p
            className="signup-message"
            role={status === 'error' ? 'alert' : 'status'}
          >
            {message}
          </p>
        )}
      </form>
    </main>
  )
}
