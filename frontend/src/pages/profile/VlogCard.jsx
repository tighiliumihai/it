import { apiUrl } from '../../api.js'
import playIcon from '../../assets/play.png'
import likeIcon from '../../assets/like-icon.png'
import viewsIcon from '../../assets/views.png'

export default function VlogCard({ vlog, onManage }) {
  const page = `/vlogs/${vlog._id}`

  return (
    <article className="profile-vlog">
      <a className="profile-thumbnail profile-card-preview" href={page} aria-label={`Watch ${vlog.title}`}>
        {vlog.thumbnailUrl && (
          <img className="profile-card-cover" src={vlog.thumbnailUrl}
            alt="" loading="lazy" referrerPolicy="no-referrer" />
        )}
        {!vlog.thumbnailUrl && vlog.videoType && (
          <video
            src={apiUrl + page + '/video#t=0.1'}
            preload="metadata"
            muted
            playsInline
            aria-hidden="true"
          />
        )}
        <img className="profile-play" src={playIcon} alt="" />
      </a>
      <div className="profile-vlog-title">
        <h3><a href={page}>{vlog.title}</a></h3>
        <div className="vlog-card-actions">
          <span className="profile-vlog-meta">
            <img src={likeIcon} alt="Likes" /> <span>{vlog.likes ?? 0}</span>
          </span>
          {onManage && (
            <button type="button" aria-label={`Manage ${vlog.title}`} onClick={onManage}>⋮</button>
          )}
        </div>
      </div>
      <span className="profile-vlog-meta">
        <img src={viewsIcon} alt="Views" /> {vlog.views ?? 0}
      </span>
      {vlog.tags.length > 0 && (
        <div className="vlog-card-tags">
          <span>Tags:</span>
          <ul className="profile-vlog-tags" aria-label="Tags">
            {vlog.tags.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>
        </div>
      )}
    </article>
  )
}
