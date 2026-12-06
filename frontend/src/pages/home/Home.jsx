import logo from '../../assets/logo albastru.png'
import './Home.css'

export default function Home({ isLoggedIn }) {
  return (
    <main className="home">
      <section className="home-hero">
        <h1 className="home-title">
          <img src={logo} alt="IT" />
          <span>VLOGS</span>
        </h1>
      </section>
      <p className="home-welcome" lang="ro">
        {isLoggedIn ? (
          'Ai intrat în cont! Hatz cu vlog'
        ) : (
          <span>
            Bine ai venit la platforma de vloguri a
            <br className="home-welcome-break" /> departamentului de IT!
          </span>
        )}
      </p>
    </main>
  )
}
