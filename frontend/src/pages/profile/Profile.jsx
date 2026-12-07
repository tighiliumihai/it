import { useCallback, useEffect, useRef, useState } from 'react'
import { apiRequest, apiUrl } from '../../api.js'
import AvatarCrop from './AvatarCrop.jsx'
import VlogCard from './VlogCard.jsx'
import avatarPlaceholder from '../../assets/profile-placeholder.png'
import filterIcon from '../../assets/filter.png'
import uploadIcon from '../../assets/upload video.png'
import '../sign_up/SignUp.css'
import './Profile.css'

function encodeVideo(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () =>
      resolve({ type: file.type, data: reader.result.split(',')[1] })
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function makeThumbnail(player) {
  if (!player?.videoWidth || player.readyState < 2)
  {
    return undefined
  }

  const cardRatio = 16 / 9
  const cropWidth = Math.min(player.videoWidth, player.videoHeight * cardRatio)
  const cropHeight = cropWidth / cardRatio
  const cropLeft = (player.videoWidth - cropWidth) / 2
  const cropTop = (player.videoHeight - cropHeight) / 2

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.min(960, Math.round(cropWidth)))
  canvas.height = Math.max(1, Math.round(canvas.width / cardRatio))
  const context = canvas.getContext('2d')
  context.drawImage(
    player,
    cropLeft, cropTop, cropWidth, cropHeight,
    0, 0, canvas.width, canvas.height,
  )
  const thumbnail = canvas.toDataURL('image/jpeg', 0.85)
  if (thumbnail.length <= 200_000)
  {
    return thumbnail
  }

  const smallerThumbnail = canvas.toDataURL('image/jpeg', 0.65)
  return smallerThumbnail.length <= 200_000 ? smallerThumbnail : undefined
}

export default function Profile({ user, onProfileChange }) {
  const [registrationComplete] = useState(() =>
    new URLSearchParams(window.location.search).get('registered') === '1',
  )

  useEffect(() => {
    if (registrationComplete)
    {
      const url = new URL(window.location.href)
      url.searchParams.delete('registered')
      window.history.replaceState(window.history.state, '', url)
    }
  }, [registrationComplete])

  const [notice, setNotice] = useState(registrationComplete ? 'Your account has been created.' : '')

  const [vlogs, setVlogs] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [tagSearch, setTagSearch] = useState('')
  const [modal, setModal] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [photo, setPhoto] = useState(null)
  const [photoReady, setPhotoReady] = useState(false)
  const [video, setVideo] = useState(null)
  const [videoPreview, setVideoPreview] = useState('')
  const firstFrame = useRef(undefined)
  const [draftTags, setDraftTags] = useState([])
  const [newTag, setNewTag] = useState('')
  const [vlogToEdit, setVlogToEdit] = useState(null)
  const dialog = useRef(null)
  const photoInput = useRef(null)
  const canvas = useRef(null)
  const userId = user?._id

  useEffect(() => {
    if (!userId)
    {
      return
    }
    let active = true
    async function loadVlogs() {
      try {
        const response = await apiRequest('/me/vlogs')
        if (!response.ok)
        {
          throw new Error('Unable to load vlogs')
        }
        const data = await response.json()
        if (active)
        {
          setVlogs(data)
        }
      } catch {
        if (active)
          setLoadError(
            'Could not load your vlogs. Refresh the page to try again.',
          )
      }
    }
    loadVlogs()
    return () => {
      active = false
    }
  }, [userId])

  const tagQueries = tagSearch
    .toLowerCase()
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)

  const visibleVlogs = (vlogs || []).filter((vlog) => {
    if (tagQueries.length === 0)
    {
      return true
    }

    return vlog.tags.some((tag) =>
      tagQueries.some((query) => tag.toLowerCase().includes(query)),
    )
  })
  const editing = modal === 'profile'

  useEffect(() => {
    if (videoPreview)
    {
      return () => URL.revokeObjectURL(videoPreview)
    }
  }, [videoPreview])

  useEffect(() => {
    if (modal && !dialog.current.open)
    {
      dialog.current.showModal()
    }
  }, [modal])

  function openDialog(mode, vlog = null) {
    setPhoto(null)
    setPhotoReady(false)
    setVideo(null)
    setVideoPreview('')
    setVlogToEdit(vlog)
    setDraftTags(vlog?.tags ?? [])
    setNewTag('')
    setModal(mode)
    setMessage('')
  }

  const finishPhoto = useCallback((ready) => {
    setPhotoReady(ready)
    if (!ready)
    {
      setMessage('Could not open that picture.')
    }
  }, [])

  function choosePhoto(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file)
    {
      return
    }
    setMessage('')
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    )
    {
      setMessage('Choose a JPG, PNG, or WebP image up to 10 MB.')
      return
    }
    setPhotoReady(false)
    setPhoto(file)
  }

  function chooseVideo(file) {
    if (!file)
    {
      return
    }
    if (
      !['video/mp4', 'video/webm'].includes(file.type) ||
      file.size > 75 * 1024 * 1024
    )
    {
      setMessage('Choose an MP4 or WebM video up to 75 MB.')
      return
    }
    setMessage('')
    setVideo(file)
    firstFrame.current = undefined
    setVideoPreview(URL.createObjectURL(file))
  }

  function tagsWithNewEntry() {
    const tag = newTag.trim().toLowerCase()
    const nextTags =
      tag && !draftTags.includes(tag) ? [...draftTags, tag] : draftTags
    if (
      tag.includes(',') ||
      nextTags.length > 10 ||
      nextTags.join(',').length > 300
    )
    {
      setMessage('Add up to 10 tags, one at a time and without commas.')
      return null
    }
    return nextTags
  }

  function addTag() {
    const nextTags = tagsWithNewEntry()
    if (!nextTags)
    {
      return
    }
    setDraftTags(nextTags)
    setNewTag('')
    setMessage('')
  }

  async function save(event) {
    event.preventDefault()
    if (saving)
    {
      return
    }
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (!editing)
    {
      const nextTags = tagsWithNewEntry()
      if (!nextTags)
      {
        return
      }
      values.tags = nextTags.join(',')
    }
    setSaving(true)
    setMessage('')
    try {
      if (editing)
      {
        if (values.removeAvatar)
        {
          values.avatar = ''
        }
        else if (photo && photoReady)
        {
          values.avatar = canvas.current.toDataURL('image/jpeg', 0.8)
        }
        delete values.removeAvatar
      }
      else if (video)
      {
        values.thumbnailUrl = firstFrame.current
        values.video = await encodeVideo(video)
      }
      let path = '/me/vlogs'
      if (editing)
      {
        path = '/me/profile'
      }
      else if (vlogToEdit)
      {
        path = `/me/vlogs/${vlogToEdit._id}/edit`
      }
      const response = await apiRequest(path, values)
      const result = await response.json()
      if (!response.ok)
      {
        setMessage(result.message || 'Could not save your changes.')
        return
      }
      if (editing)
      {
        onProfileChange(result)
      }
      else if (vlogToEdit)
      {
        setVlogs((current) =>
          current.map((vlog) => (vlog._id === result._id ? result : vlog)),
        )
      }
      else
      {
        setVlogs((current) => [result, ...(current || [])])
        setNotice("Your vlog has been posted.")
      }
      dialog.current.close()
    } catch {
      setMessage('Could not reach the server. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteVlog() {
    if (!window.confirm('Delete this vlog permanently?'))
    {
      return
    }
    setSaving(true)
    setMessage('')
    try {
      const response = await apiRequest(
        '/me/vlogs/' + vlogToEdit._id + '/delete',
        {},
      )
      if (!response.ok)
      {
        throw new Error('Delete failed')
      }
      setVlogs((current) =>
        current.filter((vlog) => vlog._id !== vlogToEdit._id),
      )
      dialog.current.close()
    } catch {
      setMessage('Could not delete the vlog. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!user)
  {
    return (
      <main className="signup-page profile-page">
        <section className="profile-panel profile-status">
          <h1>Profile</h1>
          {user === undefined ? (
            <p role="status">Loading your profile…</p>
          ) : (
            <a href="/login">Log in to view your profile</a>
          )}
        </section>
      </main>
    )
  }

  return (
    <main className="signup-page profile-page">
      {notice && (
        <div className="profile-notice">
          <span role="status">{notice}</span>
          <button type="button" aria-label="Dismiss confirmation" onClick={() => setNotice('')}>×</button>
        </div>
      )}
      <section className="profile-panel">
        <header className="profile-account">
          <button
            type="button"
            className="profile-avatar profile-avatar-button"
            aria-label="Change profile image"
            onClick={() => {
              openDialog('profile')
              photoInput.current.click()
            }}
          >
            <img
              className={
                user.avatar ? 'profile-avatar-photo' : 'profile-avatar-icon'
              }
              src={user.avatar || avatarPlaceholder}
              alt={user.avatar ? 'Profile photo' : ''}
            />
            <span className="profile-avatar-overlay" aria-hidden="true">
              +
            </span>
          </button>
          <div className="profile-identity">
            <h1>{user.name}</h1>
            <div className="profile-info">
              <dl className="profile-details">
                <div>
                  <dt>E-mail</dt>
                  <dd>{user.email}</dd>
                </div>
                <div>
                  <dt>Telephone</dt>
                  <dd>{user.phone}</dd>
                </div>
              </dl>
              <button
                className="profile-button"
                type="button"
                onClick={() => openDialog('profile')}
              >
                Edit Profile
              </button>
            </div>
          </div>
        </header>

        <section aria-labelledby="my-vlogs">
          <div className="profile-toolbar">
            <button
              className="profile-button"
              type="button"
              disabled={vlogs === null}
              onClick={() => openDialog('vlog')}
            >
              Create Post
            </button>
            <h2 id="my-vlogs">My Vlogs</h2>
            <div className="profile-filter-slot">
              {filtersOpen ? (
                <div
                  id="profile-filters"
                  className="profile-filters"
                >
                  <button type="button" className="profile-filter-close" aria-label="Close filters"
                    onClick={() => setFiltersOpen(false)}>×</button>
                  <label>
                    Filter by tags
                    <input
                      type="search"
                      placeholder="Search…"
                      value={tagSearch}
                      onChange={(event) => setTagSearch(event.target.value)}
                    />
                  </label>
                </div>
              ) : (
                <button
                  className="profile-button profile-filter-toggle"
                  type="button"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen(true)}
                >
                  <img className="profile-filter-icon" src={filterIcon} alt="" />{' '}
                  Filters
                </button>
              )}
            </div>
          </div>
          {loadError && (
            <p className="profile-empty" role="alert">
              {loadError}
            </p>
          )}
          {vlogs === null && !loadError && (
            <p className="profile-empty" role="status">
              Loading your vlogs…
            </p>
          )}
          {vlogs?.length === 0 && (
            <p className="profile-empty">
              No vlogs yet. Use Create Post to add your first one.
            </p>
          )}
          {vlogs?.length > 0 && !visibleVlogs.length && (
            <p className="profile-empty">No vlogs match these filters.</p>
          )}
          {visibleVlogs.length > 0 && (
            <div className="profile-grid">
              {visibleVlogs.map((vlog) => (
                <VlogCard
                  key={vlog._id}
                  vlog={vlog}
                  onManage={() => openDialog('vlog', vlog)}
                />
              ))}
            </div>
          )}
        </section>
      </section>

      <input
        ref={photoInput}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={choosePhoto}
      />
      <dialog
        className={
          modal === 'vlog' ? 'profile-dialog vlog-dialog' : 'profile-dialog'
        }
        ref={dialog}
        aria-labelledby="profile-dialog-title"
        onClose={() => {
          setModal('')
          setVideo(null)
          setVideoPreview('')
          setPhoto(null)
        }}
        onCancel={(event) => {
          if (saving)
          {
            event.preventDefault()
          }
        }}
      >
        {modal && (
          <form onSubmit={save} key={modal}>
            <button
              type="button"
              className="profile-dialog-close"
              aria-label="Close dialog"
              disabled={saving}
              onClick={() => dialog.current.close()}
            >
              ×
            </button>
            {editing ? (
              <>
                <h2 id="profile-dialog-title">Edit Profile</h2>
                <div className="profile-photo-control">
                  <button
                    type="button"
                    className="profile-avatar profile-avatar-button"
                    aria-label="Choose a new profile image"
                    onClick={() => photoInput.current.click()}
                  >
                    <img
                      className={
                        user.avatar
                          ? 'profile-avatar-photo'
                          : 'profile-avatar-icon'
                      }
                      src={user.avatar || avatarPlaceholder}
                      alt=""
                    />
                    <span className="profile-avatar-overlay" aria-hidden="true">
                      +
                    </span>
                  </button>
                  <button
                    className="profile-photo-link"
                    type="button"
                    onClick={() => photoInput.current.click()}
                  >
                    Change image
                  </button>
                </div>
                {photo && (
                  <AvatarCrop
                    key={photo.name + photo.lastModified}
                    file={photo}
                    canvasRef={canvas}
                    onReady={finishPhoto}
                  />
                )}
                <label>
                  Full name
                  <input
                    name="name"
                    defaultValue={user.name}
                    maxLength={100}
                    required
                  />
                </label>
                <label>
                  Telephone
                  <input
                    name="phone"
                    type="tel"
                    defaultValue={user.phone}
                    maxLength={32}
                    required
                  />
                </label>
                {user.avatar && (
                  <label className="profile-remove-photo">
                    <input name="removeAvatar" type="checkbox" /> Remove current
                    photo
                  </label>
                )}
                {message && <p role="alert">{message}</p>}
                <div className="profile-dialog-actions">
                  <button
                    className="profile-button"
                    type="submit"
                    disabled={saving || Boolean(photo && !photoReady)}
                  >
                    {saving ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </>
            ) : (
              <div
                className={
                  vlogToEdit
                    ? 'vlog-dialog-layout vlog-edit-layout'
                    : 'vlog-dialog-layout'
                }
              >
                <div
                  className="vlog-upload-zone"
                  onDragOver={(event) => {
                    if (event.dataTransfer.types.includes('Files'))
                      event.preventDefault()
                  }}
                  onDrop={(event) => {
                    event.preventDefault()
                    if (!saving && !vlogToEdit)
                      chooseVideo(event.dataTransfer.files[0])
                  }}
                >
                  {vlogToEdit?.videoType && (
                    <video
                      src={apiUrl + '/me/vlogs/' + vlogToEdit._id + '/video'}
                      controls
                      preload="metadata"
                      crossOrigin="use-credentials"
                      aria-label="Video preview"
                    />
                  )}
                  {vlogToEdit?.videoUrl && !vlogToEdit.videoType && (
                    <a
                      className="profile-photo-link"
                      href={vlogToEdit.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Watch video
                    </a>
                  )}
                  {video && videoPreview && (
                    <video
                      onLoadedData={(event) => {
                        firstFrame.current = makeThumbnail(event.currentTarget)
                      }}
                      preload="auto"
                      src={videoPreview}
                      controls
                      aria-label="Video preview"
                    />
                  )}
                  {!vlogToEdit && (
                    <label className="vlog-upload-label">
                      <input
                        type="file"
                        accept="video/mp4,video/webm"
                        disabled={saving}
                        onChange={(event) => {
                          chooseVideo(event.target.files[0])
                          event.target.value = ''
                        }}
                      />
                      <span>
                        <img src={uploadIcon} alt="" />
                        {video ? 'Change video' : 'Upload video'}
                      </span>
                    </label>
                  )}
                  <small
                    className={video ? undefined : 'profile-visually-hidden'}
                  >
                    {video ? video.name : 'Drop an MP4 or WebM, up to 75 MB'}
                  </small>
                  {video && (
                    <button
                      className="profile-photo-link"
                      disabled={saving}
                      type="button"
                      onClick={() => {
                        setVideo(null)
                        setVideoPreview('')
                      }}
                    >
                      Remove video
                    </button>
                  )}
                </div>
                <div className="vlog-dialog-fields">
                  <h2
                    id="profile-dialog-title"
                    className="profile-visually-hidden"
                  >
                    {vlogToEdit ? 'Edit vlog' : 'Create Post'}
                  </h2>
                  <label className="vlog-field">
                    Video name:
                    <input
                      name="title"
                      defaultValue={vlogToEdit?.title}
                      maxLength={100}
                      required
                    />
                  </label>
                  <label className="vlog-field">
                    Description:
                    <textarea
                      name="description"
                      defaultValue={vlogToEdit?.description}
                      rows={4}
                      maxLength={2000}
                      required
                    />
                  </label>
                  <div className="vlog-field">
                    <label htmlFor="vlog-new-tag">Tags:</label>
                    <input
                      id="vlog-new-tag"
                      aria-label="New tag"
                      placeholder={
                        vlogToEdit && !draftTags.length ? 'NONE' : 'New tag'
                      }
                      maxLength={30}
                      value={newTag}
                      disabled={saving}
                      onChange={(event) => setNewTag(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' &&
                          !event.nativeEvent.isComposing
                        )
                        {
                          event.preventDefault()
                          addTag()
                        }
                      }}
                    />
                    <button
                      className="profile-button"
                      type="button"
                      disabled={saving || !newTag.trim()}
                      onClick={addTag}
                    >
                      Add
                    </button>
                  </div>
                  {draftTags.length > 0 && (
                    <ul className="profile-vlog-tags vlog-draft-tags">
                      {draftTags.map((tag) => (
                        <li key={tag}>
                          <button
                            type="button"
                            aria-label={'Remove tag ' + tag}
                            disabled={saving}
                            onClick={() =>
                              setDraftTags(
                                draftTags.filter((entry) => entry !== tag),
                              )
                            }
                          >
                            {tag} ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {message && <p role="alert">{message}</p>}
                  {!vlogToEdit && (
                    <button
                      className="profile-button vlog-submit"
                      type="submit"
                      disabled={saving}
                    >
                      {saving ? 'Posting…' : 'Post vlog'}
                    </button>
                  )}
                </div>
                {vlogToEdit && (
                  <div className="vlog-edit-actions">
                    <button
                      className="profile-button"
                      type="submit"
                      disabled={saving}
                    >
                      Save changes
                    </button>
                    <button
                      className="profile-button vlog-delete"
                      type="button"
                      disabled={saving}
                      onClick={deleteVlog}
                    >
                      Delete video
                    </button>
                  </div>
                )}
              </div>
            )}
          </form>
        )}
      </dialog>
    </main>
  )
}
