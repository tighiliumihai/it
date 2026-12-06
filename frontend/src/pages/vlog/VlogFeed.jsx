import { useEffect, useState } from 'react'
import { apiRequest } from '../../api.js'
import filterIcon from '../../assets/filter.png'
import VlogCard from '../profile/VlogCard.jsx'
import './VlogFeed.css'

function VlogCollection({ vlogs, className, label }) {
  const [index, setIndex] = useState(0)
  const count = vlogs?.length ?? 0
  if (count === 0)
  {
    return null
  }

  const current = index % count
  function move(direction) {
    setIndex((previous) => ((previous % count) + direction + count) % count)
  }

  return (
    <div className="vlog-feed-collection">
      {count > 1 && (
        <button type="button" className="vlog-feed-arrow vlog-feed-arrow-prev"
          aria-label={'Previous vlog in ' + label} onClick={() => move(-1)}>‹</button>
      )}
      <div className={className}>
        {vlogs.map((vlog, position) => (
          <div className={position === current ? 'vlog-feed-current' : 'vlog-feed-other'} key={vlog._id}>
            <VlogCard vlog={vlog} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <button type="button" className="vlog-feed-arrow vlog-feed-arrow-next"
          aria-label={'Next vlog in ' + label} onClick={() => move(1)}>›</button>
      )}
    </div>
  )
}

export default function VlogFeed() {
  const [query, setQuery] = useState('')
  const [tags, setTags] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [vlogs, setVlogs] = useState(null)
  const [top, setTop] = useState(null)
  const [listError, setListError] = useState(false)
  const [topError, setTopError] = useState(false)

  useEffect(() => {
    let active = true

    async function loadVlogs() {
      const params = new URLSearchParams({ q: query.trim(), tags: tags.trim() })
      try {
        const response = await apiRequest('/vlogs?' + params)
        if (!response.ok) throw new Error('Vlogs request failed')
        const results = await response.json()

        if (active)
        {
          setVlogs(results)
          setListError(false)
        }
      } catch {
        if (active) setListError(true)
      }
    }

    const timer = setTimeout(loadVlogs, query || tags ? 200 : 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [query, tags])

  useEffect(() => {
    let active = true

    async function loadTop() {
      try {
        const response = await apiRequest('/vlogs/top')
        if (!response.ok) throw new Error('Leaderboard request failed')
        const results = await response.json()
        if (active) setTop(results)
      } catch {
        if (active) setTopError(true)
      }
    }

    loadTop()
    return () => { active = false }
  }, [])

  return (
    <main className="signup-page vlog-feed">
      <div className="vlog-feed-search" role="search">
        <input aria-label="Search vlog titles" type="search" placeholder="Search"
          value={query} onChange={(event) => setQuery(event.target.value)} />
        <span aria-hidden="true" />
      </div>

      <div className="vlog-feed-layout">
        <aside className="vlog-feed-leaderboard" aria-labelledby="vlog-leaderboard-title">
          <h2 id="vlog-leaderboard-title">MOST LIKED</h2>
          {topError && <p role="alert">Could not load the leaderboard.</p>}
          {!topError && top === null && <p role="status">Loading leaderboard…</p>}
          {!topError && top?.length === 0 && <p>No vlogs yet.</p>}
          <VlogCollection vlogs={top} className="vlog-feed-ranking" label="Most Liked" />
        </aside>
        <section className="vlog-feed-list" aria-labelledby="vlog-feed-title">
          <h1 id="vlog-feed-title">VLOGURI IT</h1>
          <div className="vlog-feed-toolbar">
            <div className="profile-filter-slot">
              {filtersOpen ? (
                <div className="profile-filters">
                  <button type="button" className="profile-filter-close" aria-label="Close filters"
                    onClick={() => setFiltersOpen(false)}>×</button>
                  <label>
                    Filter by tags
                    <input type="search" placeholder="Search…" value={tags}
                      onChange={(event) => setTags(event.target.value)} />
                  </label>
                </div>
              ) : (
                <button className="profile-button profile-filter-toggle" type="button"
                  onClick={() => setFiltersOpen(true)}>
                  <img className="profile-filter-icon" src={filterIcon} alt="" /> Filters
                </button>
              )}
            </div>
          </div>

          {listError && <p role="alert">Could not load vlogs.</p>}
          {!listError && vlogs === null && <p role="status">Loading vlogs…</p>}
          {!listError && vlogs?.length === 0 && <p role="status">No vlogs found.</p>}
          {!listError && (
            <VlogCollection vlogs={vlogs} className="vlog-feed-grid" label="Vloguri IT" />
          )}
        </section>

      </div>
    </main>
  )
}
