import logo from '../assets/logo.svg'
import './Header.css'

export default function Header({ page, user, onLogout }) {
  return (
    <header className="site-header">
      <a href="/" className="site-brand">
        <span>Vlog</span>
        <img className="site-logo" src={logo} alt="IT" />
      </a>

      <nav aria-label="Main navigation">
        <ul className="site-nav">
          <li><a href="/vlogs">Search</a></li>
          {user ? (
            <>
              <li><button className="site-nav-highlight" type="button" disabled>Profile</button></li>
              <li><button type="button" onClick={onLogout}>Logout</button></li>
            </>
          ) : user === null && (
            <>
              <li>
                <a
                  className={page === '/register' ? undefined : 'site-nav-highlight'}
                  href="/login"
                  aria-current={page === '/login' ? 'page' : undefined}
                >
                  Login
                </a>
              </li>
              <li><a href="/register" aria-current={page === '/register' ? 'page' : undefined}>Register</a></li>
            </>
          )}
        </ul>
      </nav>
    </header>
  )
}
