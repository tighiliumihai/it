import { apiUrl } from '../../api.js'
import playIcon from '../../assets/play.png'
import viewsIcon from '../../assets/views.png'

export default function VlogCard({ vlog, onManage }) {
  const page = `/vlogs/${vlog._id}`

  return (
    <article className="profile-vlog">
      <a className="profile-thumbnail profile-card-preview" href={page} aria-label={`Watch ${vlog.title}`}>
        {vlog.thumbnailUrl ? (
          <img src={vlog.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <>
            {vlog.videoType && (
              <video
                src={apiUrl + page + '/video#t=0.1'}
                preload="metadata"
                muted
                playsInline
                aria-hidden="true"
              />
            )}
            <img className="profile-play" src={playIcon} alt="" />
          </>
        )}
      </a>
      <div className="profile-vlog-title">
        <h3><a href={page}>{vlog.title}</a></h3>
        <button type="button" aria-label={`Manage ${vlog.title}`} onClick={onManage}>⋮</button>
      </div>
      <span className="profile-vlog-meta">
        <img src={viewsIcon} alt="Views" /> {vlog.views ?? 0}
      </span>
    </article>
  )
}
