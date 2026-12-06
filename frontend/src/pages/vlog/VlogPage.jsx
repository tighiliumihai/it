import { useEffect, useRef, useState } from 'react'
import { apiRequest, apiUrl } from '../../api.js'
import playIcon from '../../assets/play.png'
import likeIcon from '../../assets/like-icon.png'
import './VlogPage.css'

export default function VlogPage({ id, user }) {
  const [vlog, setVlog] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [liking, setLiking] = useState(false)
  const [likeAnimation, setLikeAnimation] = useState(0)
  const [posting, setPosting] = useState(false)
  const [comment, setComment] = useState('')
  const player = useRef(null)
  const [hasStarted, setHasStarted] = useState(false)
  const viewCounted = useRef(false)
  const path = '/vlogs/' + id

  useEffect(() => {
    let active = true

    async function loadVlog() {
      try {
        const response = await apiRequest(path)
        if (!response.ok)
        {
          if (active) setLoadError(response.status === 404 ? 'Vlog not found.' : 'Could not load the vlog.')
          return
        }

        const details = await response.json()
        if (active) setVlog(details)
      } catch {
        if (active) setLoadError('Could not load the vlog.')
      }
    }

    loadVlog()
    return () => { active = false }
  }, [path])

  async function countView() {
    if (viewCounted.current)
    {
      return
    }

    viewCounted.current = true
    try {
      const response = await apiRequest(path + '/view', {})
      if (!response.ok) throw new Error('View count failed')
      const { views } = await response.json()
      setVlog((current) => ({ ...current, views }))
    } catch {
      viewCounted.current = false
    }
  }

  async function changeLike() {
    setLiking(true)
    setActionError('')
    try {
      const response = await apiRequest(path + '/like', { liked: !vlog.liked })
      if (!response.ok) throw new Error('Like failed')
      const { likes, liked } = await response.json()
      setVlog((current) => ({ ...current, likes, liked }))
      if (liked)
      {
        setLikeAnimation((count) => count + 1)
      }
    } catch {
      setActionError('Could not update your like. Try again.')
    } finally {
      setLiking(false)
    }
  }

  async function postComment(event) {
    event.preventDefault()
    const text = comment.trim()
    if (!text || posting)
    {
      return
    }

    setPosting(true)
    setActionError('')
    try {
      const response = await apiRequest(path + '/comments', { text })
      if (!response.ok) throw new Error('Comment failed')
      const added = await response.json()
      setVlog((current) => ({ ...current, comments: [...current.comments, added] }))
      setComment('')
    } catch {
      setActionError('Could not post your comment. Try again.')
    } finally {
      setPosting(false)
    }
  }

  if (!vlog)
  {
    return (
      <main className="signup-page vlog-page">
        <section className="vlog-page-panel">
          <a className="vlog-page-close" href={user ? '/profile' : '/'} aria-label="Close vlog">×</a>
          <p role={loadError ? 'alert' : 'status'}>{loadError || 'Loading vlog…'}</p>
        </section>
      </main>
    )
  }

  return (
    <main className="signup-page vlog-page">
      <article className="vlog-page-panel">
        <a className="vlog-page-close" href={user ? '/profile' : '/'} aria-label="Close vlog">×</a>
        <div className="vlog-page-player">
          {vlog.videoType && (
            <video
              ref={player}
              controls
              playsInline
              preload="metadata"
              onPlay={() => {
                setHasStarted(true)
                countView()
              }}
              src={apiUrl + path + '/video' + (vlog.thumbnailUrl ? '' : '#t=0.1')}
              poster={vlog.thumbnailUrl || undefined}
              aria-label={vlog.title}
            />
          )}
          {vlog.videoType && !hasStarted && (
            <button type="button" className="vlog-page-play" aria-label="Play video"
              onClick={() => player.current?.play().catch(() => {})}>
              <img src={playIcon} alt="" />
            </button>
          )}
          {!vlog.videoType && vlog.videoUrl && (
            <a href={vlog.videoUrl} target="_blank" rel="noreferrer" onClick={countView}>Watch video</a>
          )}
          {!vlog.videoType && !vlog.videoUrl && <p>Video unavailable</p>}
        </div>

        <div className="vlog-page-heading">
          <h1>{vlog.title}</h1>
          <button type="button" className="vlog-page-like" aria-label="Like vlog"
            aria-pressed={vlog.liked} disabled={!user || liking} onClick={changeLike}>
            <img
              key={likeAnimation}
              className={likeAnimation > 0 && vlog.liked ? 'vlog-like-pop' : undefined}
              src={likeIcon}
              alt=""
            /> {vlog.likes}
          </button>
        </div>

        <div className="vlog-page-meta">
          <span>{vlog.views ?? 0} views</span>
          {vlog.createdAt && (
            <time dateTime={vlog.createdAt}>{new Date(vlog.createdAt).toLocaleDateString()}</time>
          )}
          {vlog.tags.length > 0 && (
            <>
              <span>Tags:</span>
              <ul>{vlog.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
            </>
          )}
        </div>

        <p className="vlog-page-description">{vlog.description}</p>

        <section className="vlog-page-comments" aria-labelledby="vlog-comments">
          <h2 id="vlog-comments">{vlog.comments.length} Comments</h2>
          {user ? (
            <form onSubmit={postComment}>
              <input aria-label="Comment" placeholder="Leave a comment…" maxLength={500}
                value={comment} disabled={posting} onChange={(event) => setComment(event.target.value)} />
              <button type="submit" disabled={!comment.trim() || posting}>Post</button>
            </form>
          ) : (
            <a href="/login">Log in to comment or like</a>
          )}
          {actionError && <p role="alert">{actionError}</p>}
          {vlog.comments.map((entry) => (
            <p key={entry._id}><strong>{entry.author}</strong> {entry.text}</p>
          ))}
        </section>
      </article>
    </main>
  )
}
