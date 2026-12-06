import { useRef, useState } from 'react'
import logo from '../assets/logo.svg'
import './Header.css'

export default function Header({ page, user, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef(null)

  function closeMenuOnEscape(event) {
    if (event.key === 'Escape' && menuOpen)
    {
      setMenuOpen(false)
      menuButton.current?.focus()
    }
  }

  return (
    <header className="site-header" onKeyDown={closeMenuOnEscape}>
      <a href="/" className="site-brand">
        <span>Vlog</span>
        <img className="site-logo" src={logo} alt="IT" />
      </a>

      <button
        ref={menuButton}
        className="site-menu-toggle"
        type="button"
        aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        aria-expanded={menuOpen}
        aria-controls="main-navigation"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <span aria-hidden="true" />
      </button>

      <nav
        className="site-navigation"
        id="main-navigation"
        aria-label="Main navigation"
        data-open={menuOpen}
      >
        <ul className="site-nav">
          <li className="site-search-desktop">
            <a href="/vlogs">Search</a>
          </li>
          {user ? (
            <>
              <li>
                <a
                  className="site-nav-highlight"
                  href="/profile"
                  aria-current={page === '/profile' ? 'page' : undefined}
                >
                  Profile
                </a>
              </li>
              <li>
                <button type="button" onClick={onLogout}>
                  Logout
                </button>
              </li>
            </>
          ) : (
            user === null && (
              <>
                <li>
                  <a
                    className="site-nav-highlight"
                    href="/login"
                    aria-current={page === '/login' ? 'page' : undefined}
                  >
                    Login
                  </a>
                </li>
                <li>
                  <a
                    href="/register"
                    aria-current={page === '/register' ? 'page' : undefined}
                  >
                    Register
                  </a>
                </li>
              </>
            )
          )}
          <li className="site-search-mobile">
            <a href="/vlogs">Search</a>
          </li>
        </ul>
      </nav>
    </header>
  )
}
