import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import 'dotenv/config'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { pipeline } from 'node:stream/promises'

const app = express()
const PORT = 3000
const derivePasswordHash = promisify(scrypt)
const passwordOptions = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }
const siteUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:5173')
  .origin
const sessionAge = 7 * 24 * 60 * 60 * 1000
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: siteUrl.startsWith('https:'),
  path: '/',
}

app.use(cors({ origin: siteUrl, credentials: true }))
app.use((req, res, next) => {
  if (
    req.method === 'POST' &&
    req.headers.origin &&
    req.headers.origin !== siteUrl
  )
  {
    return res.status(403).json({ message: 'Request origin is not allowed.' })
  }
  next()
})
const parseJson = express.json()
app.use((req, res, next) => {
  if (req.method === 'POST' && /^\/me\/vlogs\/?$/i.test(req.path))
  {
    return next()
  }
  return parseJson(req, res, next)
})

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Connectat la baza de date frate')
  })
  .catch((error) => {
    console.error('n a mers frate:', error.name)
  })

const userSchema = new mongoose.Schema({
  name: String,
  phone: String,
  email: String,
  passwordHash: String,
  avatar: String,
  sessionHash: { type: String, index: true },
  sessionExpires: Date,
  resetHash: { type: String, index: true },
  resetExpires: Date,
})
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } },
  },
)

const userModel = mongoose.model('users', userSchema)

const vlogSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    description: { type: String, required: true },
    tags: { type: [String], default: [] },
    videoUrl: String,
    thumbnailUrl: String,
    views: { type: Number, default: 0 },
    likedBy: { type: [mongoose.Schema.Types.ObjectId], select: false },
    comments: {
      type: [{ author: String, text: String }],
      select: false,
    },
    videoType: String,
    videoData: { type: Buffer, select: false },
    videoFileId: { type: mongoose.Schema.Types.ObjectId, select: false },
  },
  { timestamps: true },
)
const vlogModel = mongoose.model('Vlog', vlogSchema)

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await derivePasswordHash(password, salt, 64, passwordOptions)
  return `scrypt:${salt}:${hash.toString('hex')}`
}

function sessionCookie(req) {
  return /(?:^|;\s*)vlog_session=([a-f0-9]{64})(?:;|$)/.exec(
    req.headers.cookie || '',
  )?.[1]
}

async function startSession(user, res) {
  const token = randomBytes(32).toString('hex')
  const result = await userModel.updateOne(
    { _id: user._id, passwordHash: user.passwordHash },
    {
      sessionHash: hashToken(token),
      sessionExpires: new Date(Date.now() + sessionAge),
    },
  )
  if (!result.matchedCount)
  {
    return false
  }
  res.cookie('vlog_session', token, { ...cookieOptions, maxAge: sessionAge })
  return true
}

function validPassword(password, confirmation) {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    password.length <= 128 &&
    password === confirmation
  )
}

function readEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

app.post('/user-post', async (req, res) => {
  const body = req.body ?? {}
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  const email = readEmail(body.email)
  const { password, confirmPassword } = body

  if (
    !name ||
    name.length > 100 ||
    !phone ||
    phone.length > 32 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return res
      .status(400)
      .json({ message: 'Enter a valid name, telephone number, and email.' })
  }

  if (!validPassword(password, confirmPassword))
  {
    return res.status(400).json({
      message: 'Passwords must match and contain 8 to 128 characters.',
    })
  }

  try {
    await userModel.init()
    const user = await userModel.create({
      name,
      phone,
      email,
      passwordHash: await hashPassword(password),
    })
    await startSession(user, res)
    return res.status(201).json({ message: 'Your account has been created.' })
  } catch (error) {
    if (error.code === 11000)
    {
      return res
        .status(409)
        .json({ message: 'An account with that email already exists.' })
    }
    return res
      .status(500)
      .json({ message: 'Unable to create your account. Please try again.' })
  }
})

app.post('/login', async (req, res) => {
  const email = readEmail(req.body?.email)
  const password = req.body?.password
  if (!email || typeof password !== 'string' || password.length > 128)
  {
    return res.status(400).json({ message: 'Enter your email and password.' })
  }

  const user = await userModel.findOne({ email })
  if (!user?.passwordHash)
  {
    return res.status(404).json({ message: 'No account found for this email.' })
  }

  const [, salt, storedHash] = user.passwordHash.split(':')
  const expected = Buffer.from(storedHash, 'hex')
  const hash = await derivePasswordHash(password, salt, 64, passwordOptions)
  if (
    expected.length !== hash.length ||
    !timingSafeEqual(expected, hash) ||
    !(await startSession(user, res))
  ) {
    return res.status(401).json({ message: 'Invalid email or password.' })
  }
  return res.json({ message: 'You are logged in.' })
})

async function requireAccount(req, res, next) {
  res.set('Cache-Control', 'no-store')
  const token = sessionCookie(req)
  const user =
    token &&
    (await userModel
      .findOne({
        sessionHash: hashToken(token),
        sessionExpires: { $gt: new Date() },
      })
      .select('name phone email avatar'))
  if (!user)
  {
    return res.status(401).json({ message: 'Log in to continue.' })
  }
  req.account = user
  next()
}

app.get('/me', requireAccount, (req, res) => {
  res.json(req.account)
})

app.post('/me/profile', requireAccount, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : ''
  if (!name || name.length > 100 || !phone || phone.length > 32)
  {
    return res
      .status(400)
      .json({ message: 'Enter a valid name and telephone number.' })
  }

  const avatar = req.body?.avatar
  if (
    avatar !== undefined &&
    (typeof avatar !== 'string' ||
      (avatar !== '' &&
        (avatar.length > 80_000 ||
          !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(
            avatar,
          ))))
  ) {
    return res.status(400).json({ message: 'Choose a valid profile photo.' })
  }

  const changes = { name, phone }
  if (avatar !== undefined)
  {
    changes.avatar = avatar
  }
  const user = await userModel
    .findByIdAndUpdate(req.account._id, changes, { new: true })
    .select('name phone email avatar')
  if (!user)
  {
    return res.status(401).json({ message: 'Log in to continue.' })
  }
  return res.json(user)
})

const vlogCardFields = {
  title: 1,
  tags: 1,
  videoType: 1,
  thumbnailUrl: 1,
  views: 1,
  createdAt: 1,
  likes: { $size: { $ifNull: ['$likedBy', []] } },
}

app.get('/me/vlogs', requireAccount, async (req, res) => {
  const vlogs = await vlogModel.aggregate([
    { $match: { authorId: req.account._id } },
    { $sort: { createdAt: -1 } },
    { $project: { ...vlogCardFields, description: 1, videoUrl: 1 } },
  ])
  res.json(vlogs)
})

function searchText(value) {
  return typeof value === 'string' ? value.trim().slice(0, 100) : ''
}

function matchText(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
}

app.get('/vlogs', async (req, res) => {
  const title = searchText(req.query.q)
  const tagText = searchText(req.query.tags)
  const tags = tagText.split(',').map((tag) => tag.trim()).filter(Boolean)
  const match = {}

  if (title)
  {
    match.title = matchText(title)
  }

  if (tags.length)
  {
    match.tags = { $in: tags.map(matchText) }
  }

  const vlogs = await vlogModel.aggregate([
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    { $project: vlogCardFields },
  ])
  res.json(vlogs)
})

app.get('/vlogs/top', async (req, res) => {
  const vlogs = await vlogModel.aggregate([
    { $project: vlogCardFields },
    { $sort: { likes: -1, createdAt: -1, _id: -1 } },
    { $limit: 3 },
  ])
  res.json(vlogs)
})

function readUrl(value) {
  if (value === undefined || value === '')
  {
    return ''
  }
  if (typeof value !== 'string' || value.length > 2048)
  {
    return null
  }
  try {
    const url = new URL(value.trim())
    return ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null
  } catch {
    return null
  }
}

function readThumbnail(value) {
  const prefix = 'data:image/jpeg;base64,'
  if (typeof value !== 'string' || !value.startsWith(prefix))
  {
    return readUrl(value)
  }

  const data = value.slice(prefix.length)
  if (data.length > 200_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data))
  {
    return null
  }

  const bytes = Buffer.from(data, 'base64')
  if (bytes.subarray(0, 3).toString('hex') !== 'ffd8ff')
  {
    return null
  }

  return value
}

const maxVideoBytes = 75 * 1024 * 1024

function videoBucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'vlogVideos',
    chunkSizeBytes: 15 * 1024 * 1024,
  })
}

function readVideo(upload) {
  if (!upload)
  {
    return {}
  }
  const { type, data } = upload
  if (
    typeof data !== 'string' ||
    data.length > Math.ceil(maxVideoBytes / 3) * 4 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
  {
    return null
  }

  const videoData = Buffer.from(data, 'base64')
  const mp4 =
    type === 'video/mp4' && videoData.toString('ascii', 4, 8) === 'ftyp'
  const webm =
    type === 'video/webm' &&
    videoData.subarray(0, 4).toString('hex') === '1a45dfa3'
  if ((!mp4 && !webm) || videoData.length > maxVideoBytes)
  {
    return null
  }
  return { videoType: type, videoData }
}

function readVlogDetails(body) {
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const description =
    typeof body.description === 'string' ? body.description.trim() : ''
  if (!title || title.length > 100)
  {
    return null
  }
  if (!description || description.length > 2000)
  {
    return null
  }

  const tagText = body.tags === undefined ? '' : body.tags
  if (typeof tagText !== 'string' || tagText.length > 300)
  {
    return null
  }

  const normalizedTags = tagText
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean)
  const tags = [...new Set(normalizedTags)]
  if (tags.length > 10 || tags.some((tag) => tag.length > 30))
  {
    return null
  }

  return { title, description, tags }
}

app.post(
  '/me/vlogs',
  requireAccount,
  express.json({ limit: '101mb' }),
  async (req, res) => {
    const body = req.body ?? {}
    const details = readVlogDetails(body)
    const videoUrl = readUrl(body.videoUrl)
    const thumbnailUrl = readThumbnail(body.thumbnailUrl)
    const upload = readVideo(body.video)
    if (!upload)
      return res
        .status(400)
        .json({ message: 'Choose an MP4 or WebM video up to 75 MB.' })
    if (!details || videoUrl === null || thumbnailUrl === null)
    {
      return res
        .status(400)
        .json({ message: 'Check the title, description, tags, and links.' })
    }
    const { videoData, videoType } = upload
    let bucket
    let videoFileId
    try {
      if (videoData)
      {
        bucket = videoBucket()
        const stream = bucket.openUploadStream(
          videoType === 'video/mp4' ? 'vlog.mp4' : 'vlog.webm',
        )
        videoFileId = stream.id
        await pipeline([videoData], stream)
      }
      const vlog = await vlogModel.create({
        authorId: req.account._id,
        ...details,
        videoUrl,
        thumbnailUrl,
        videoType,
        videoFileId,
      })
      const result = vlog.toObject()
      delete result.videoFileId
      delete result.likedBy
      delete result.comments
      result.likes = 0
      return res.status(201).json(result)
    } catch (error) {
      if (videoFileId)
      {
        await bucket.delete(videoFileId).catch(() => {})
      }
      throw error
    }
  },
)

function ownedVlog(req) {
  return { _id: req.params.id, authorId: req.account._id }
}

app.post('/me/vlogs/:id/edit', requireAccount, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }
  const details = readVlogDetails(req.body ?? {})
  if (!details)
    return res
      .status(400)
      .json({ message: 'Check the title, description, and tags.' })
  const vlog = await vlogModel.findOneAndUpdate(ownedVlog(req), details, {
    returnDocument: 'after',
  }).select('+likedBy')
  if (!vlog)
  {
    return res.sendStatus(404)
  }
  const { likedBy, ...updatedVlog } = vlog.toObject()
  return res.json({ ...updatedVlog, likes: likedBy.length })
})

app.post('/me/vlogs/:id/delete', requireAccount, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }
  const vlog = await vlogModel
    .findOneAndDelete(ownedVlog(req))
    .select('+videoFileId')
  if (!vlog)
  {
    return res.sendStatus(404)
  }
  if (vlog.videoFileId)
  {
    await videoBucket()
      .delete(vlog.videoFileId)
      .catch((error) =>
        console.error('Could not remove vlog file:', error.message),
      )
  }
  return res.sendStatus(204)
})

app.post('/me/vlogs/:id/view', requireAccount, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }
  const vlog = await vlogModel
    .findOneAndUpdate(
      ownedVlog(req),
      { $inc: { views: 1 } },
      { returnDocument: 'after', timestamps: false },
    )
    .select('views')
  if (!vlog)
  {
    return res.sendStatus(404)
  }
  return res.json({ views: vlog.views })
})

app.get('/vlogs/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }

  const vlog = await vlogModel.findById(req.params.id)
    .select('title description tags videoType videoUrl thumbnailUrl views createdAt +likedBy +comments')

  if (!vlog)
  {
    return res.sendStatus(404)
  }

  const { likedBy, ...details } = vlog.toObject()
  const token = sessionCookie(req)
  let liked = false
  if (token && likedBy.length)
  {
    const viewer = await userModel.findOne({
      sessionHash: hashToken(token),
      sessionExpires: { $gt: new Date() },
    }).select('_id')
    liked = Boolean(viewer && likedBy.some((id) => id.equals(viewer._id)))
  }

  res.json({ ...details, likes: likedBy.length, liked })
})

app.post('/vlogs/:id/like', requireAccount, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }

  const liked = req.body?.liked
  if (typeof liked !== 'boolean')
  {
    return res.sendStatus(400)
  }

  const accountId = req.account._id
  const update = liked ? { $addToSet: { likedBy: accountId } } : { $pull: { likedBy: accountId } }
  const vlog = await vlogModel.findByIdAndUpdate(req.params.id, update, {
    returnDocument: 'after',
    timestamps: false,
  }).select('likedBy')

  if (!vlog)
  {
    return res.sendStatus(404)
  }

  res.json({ liked, likes: vlog.likedBy.length })
})

app.post('/vlogs/:id/comments', requireAccount, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
  if (!text || text.length > 500)
  {
    return res.sendStatus(400)
  }

  const comment = { author: req.account.name, text }
  const vlog = await vlogModel.findByIdAndUpdate(
    req.params.id,
    { $push: { comments: comment } },
    { returnDocument: 'after', timestamps: false },
  ).select('comments')

  if (!vlog)
  {
    return res.sendStatus(404)
  }

  res.status(201).json(vlog.comments.at(-1))
})

app.post('/vlogs/:id/view', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }

  const vlog = await vlogModel.findByIdAndUpdate(
    req.params.id,
    { $inc: { views: 1 } },
    { returnDocument: 'after', timestamps: false },
  ).select('views')

  if (!vlog)
  {
    return res.sendStatus(404)
  }

  res.json({ views: vlog.views })
})

app.get('/me/vlogs/:id/video', requireAccount, (req, res) => sendVlogVideo(req, res, ownedVlog(req)))
app.get('/vlogs/:id/video', (req, res) => sendVlogVideo(req, res, { _id: req.params.id }))

async function sendVlogVideo(req, res, filter) {
  if (!mongoose.isValidObjectId(req.params.id))
  {
    return res.sendStatus(404)
  }

  const vlog = await vlogModel
    .findOne(filter)
    .select('videoType +videoData +videoFileId')
  if (!vlog || (!vlog.videoFileId && !vlog.videoData))
  {
    return res.sendStatus(404)
  }

  let bucket
  let videoSize
  if (vlog.videoFileId)
  {
    bucket = videoBucket()
    const file = await bucket.find({ _id: vlog.videoFileId }).next()
    if (!file)
    {
      return res.sendStatus(404)
    }
    videoSize = file.length
  }
  else
  {
    videoSize = vlog.videoData.length
  }

  res.set({ 'Accept-Ranges': 'bytes', 'Content-Type': vlog.videoType })

  const ranges = req.range(videoSize)
  if (ranges === -1)
  {
    return res.set('Content-Range', `bytes */${videoSize}`).sendStatus(416)
  }

  const isByteRange = Array.isArray(ranges) && ranges.type === 'bytes'
  const hasSingleRange = isByteRange && ranges.length === 1

  let start = 0
  let end = videoSize - 1

  if (hasSingleRange)
  {
    start = ranges[0].start
    end = ranges[0].end
    res.set('Content-Range', `bytes ${start}-${end}/${videoSize}`)
    res.status(206)
  }

  const endExclusive = end + 1
  if (!bucket)
  {
    return res.send(vlog.videoData.subarray(start, endExclusive))
  }

  res.set('Content-Length', String(endExclusive - start))
  if (req.method === 'HEAD')
  {
    return res.end()
  }

  const stream = bucket.openDownloadStream(vlog.videoFileId, {
    start,
    end: endExclusive,
  })
  await pipeline(stream, res)
}

app.post('/logout', async (req, res) => {
  const token = sessionCookie(req)
  if (token)
  {
    await userModel.updateOne(
      { sessionHash: hashToken(token) },
      {
        $unset: { sessionHash: 1, sessionExpires: 1 },
      },
    )
  }
  res.clearCookie('vlog_session', cookieOptions)
  return res.json({ message: 'You are logged out.' })
})

app.post('/forgot-password', async (req, res) => {
  const user = await userModel.findOne({ email: readEmail(req.body?.email) })
  if (!user?.passwordHash)
  {
    return res.status(404).json({ message: 'No account found for this email.' })
  }
  const resendKey = process.env.RESEND_API || process.env.RESEND_API_KEY
  if (!resendKey || !process.env.RESET_FROM_EMAIL)
  {
    return res
      .status(503)
      .json({ message: 'Password reset email is not available yet.' })
  }

  const token = randomBytes(32).toString('hex')
  const resetHash = hashToken(token)
  const resetAge = 30 * 60 * 1000
  const result = await userModel.updateOne(
    {
      _id: user._id,
      $or: [
        { resetExpires: { $exists: false } },
        { resetExpires: { $lte: new Date(Date.now() + resetAge - 60_000) } },
      ],
    },
    { resetHash, resetExpires: new Date(Date.now() + resetAge) },
  )
  if (!result.matchedCount)
  {
    return res.json({
      message: 'Check your inbox for the password reset link.',
    })
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESET_FROM_EMAIL,
        to: [user.email],
        subject: 'Reset password',
        text: `Reset ur Vlog IT password.\n\n${siteUrl}/reset-password#${token}\n\nThis link expires in 30 minutes.`,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok)
    {
      throw new Error('Email delivery failed')
    }
  } catch {
    await userModel.updateOne(
      { _id: user._id, resetHash },
      { $unset: { resetHash: 1, resetExpires: 1 } },
    )
    return res
      .status(502)
      .json({ message: 'Could not send the reset email. Please try again.' })
  }
  return res.json({ message: 'Check your inbox for the password reset link.' })
})

app.post('/reset-password', async (req, res) => {
  const { token, password, confirmPassword } = req.body ?? {}
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
  {
    return res
      .status(400)
      .json({ message: 'This reset link is invalid or expired.' })
  }
  if (!validPassword(password, confirmPassword))
  {
    return res.status(400).json({
      message: 'Passwords must match and contain 8 to 128 characters.',
    })
  }
  const resetHash = hashToken(token)
  if (
    !(await userModel.exists({ resetHash, resetExpires: { $gt: new Date() } }))
  ) {
    return res
      .status(400)
      .json({ message: 'This reset link is invalid or expired.' })
  }
  const passwordHash = await hashPassword(password)
  const result = await userModel.updateOne(
    { resetHash, resetExpires: { $gt: new Date() } },
    {
      passwordHash,
      $unset: {
        resetHash: 1,
        resetExpires: 1,
        sessionHash: 1,
        sessionExpires: 1,
      },
    },
  )
  if (!result.matchedCount)
    return res
      .status(400)
      .json({ message: 'This reset link is invalid or expired.' })
  return res.json({ message: 'Your password was reset.' })
})

app.use((error, req, res, next) => {
  if (res.headersSent)
  {
    return next(error)
  }
  if (error.status === 413)
    return res.status(413).json({ message: 'This upload is too large.' })
  const status = error.status === 400 ? 400 : 500
  return res.status(status).json({
    message:
      status === 400
        ? 'Invalid request.'
        : 'Something went wrong. Please try again.',
  })
})

app.listen(PORT, () => {
  console.log(`Listening on port ${PORT}`)
})
