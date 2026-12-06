import { useEffect, useState } from 'react'
import { apiRequest } from './api.js'
import SignUpPage from './pages/sign_up/SignUp.jsx'
import AccountPage from './pages/sign_up/AccountPage.jsx'
import Home from './pages/home/Home.jsx'
import Profile from './pages/profile/Profile.jsx'
import VlogFeed from './pages/vlog/VlogFeed.jsx'
import VlogPage from './pages/vlog/VlogPage.jsx'
import Header from './components/Header.jsx'
import Footer from './components/Footer.jsx'
import './App.css'

function App() {
  const page = window.location.pathname.replace(/\/$/, '') || '/'
  const [user, setUser] = useState(undefined)
  const [logoutError, setLogoutError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function loadUser() {
      try {
        const response = await apiRequest('/me')
        const account = response.ok ? await response.json() : null
        if (!cancelled)
        {
          setUser(account)
        }
      } catch {
        if (!cancelled)
        {
          setUser(null)
        }
      }
    }
    loadUser()
    return () => {
      cancelled = true
    }
  }, [])

  async function logout() {
    try {
      const response = await apiRequest('/logout', {})
      if (!response.ok)
      {
        throw new Error('Logout failed')
      }
      window.location.assign('/')
    } catch {
      setLogoutError('Could not log out. Please try again.')
    }
  }

  const vlogRoute = /^\/vlogs\/([^/]+)$/.exec(page)
  let content = <Home isLoggedIn={Boolean(user)} />
  const accountPage = [
    '/login',
    '/forgot-password',
    '/reset-password',
  ].includes(page)
  if (page === '/register')
  {
    content = <SignUpPage />
  }
  if (accountPage)
  {
    content = <AccountPage page={page} />
  }
  if (page === '/profile')
    content = <Profile user={user} onProfileChange={setUser} />

  if (page === '/vlogs')
  {
    content = <VlogFeed />
  }
  if (vlogRoute)
  {
    content = <VlogPage id={vlogRoute[1]} user={user} />
  }

  return (
    <>
      <Header page={page} user={user} onLogout={logout} />
      {logoutError && (
        <p role="alert" className="signup-message">
          {logoutError}
        </p>
      )}
      {content}
      <Footer
        className={
          accountPage || vlogRoute || ['/register', '/profile', '/vlogs'].includes(page)
            ? ''
            : 'home-footer'
        }
      />
    </>
  )
}

export default App

