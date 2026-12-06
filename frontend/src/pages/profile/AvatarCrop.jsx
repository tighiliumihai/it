import { useEffect, useRef, useState } from 'react'

const stageSize = 320
const center = stageSize / 2

export default function AvatarCrop({ file, canvasRef, onReady }) {
  const [image, setImage] = useState(null)
  const [view, setView] = useState({ x: 0, y: 0, zoom: 1 })
  const preview = useRef(null)
  const pointers = useRef(new Map())
  const scale = image ? 300 / Math.max(image.width, image.height) : 1
  const diameter = image
    ? Math.min(236, Math.min(image.width, image.height) * scale)
    : 236

  useEffect(() => {
    let active = true
    let bitmap
    createImageBitmap(file)
      .then((decoded) => {
        bitmap = decoded
        if (active)
        {
          setImage(decoded)
        }
        else decoded.close()
      })
      .catch(() => {
        if (active)
        {
          onReady(false)
        }
      })
    return () => {
      active = false
      bitmap?.close()
    }
  }, [file, onReady])

  useEffect(() => {
    const element = preview.current
    function zoomWithWheel(event) {
      if (!image)
      {
        return
      }
      event.preventDefault()
      setView((current) => {
        const zoom = Math.min(
          4,
          Math.max(1, current.zoom * Math.exp(-event.deltaY * 0.002)),
        )
        const maxX = Math.max(0, (image.width * scale * zoom - diameter) / 2)
        const maxY = Math.max(0, (image.height * scale * zoom - diameter) / 2)
        return {
          x: Math.min(maxX, Math.max(-maxX, current.x)),
          y: Math.min(maxY, Math.max(-maxY, current.y)),
          zoom,
        }
      })
    }
    element.addEventListener('wheel', zoomWithWheel, { passive: false })
    return () => element.removeEventListener('wheel', zoomWithWheel)
  }, [image, scale, diameter])

  useEffect(() => {
    if (!image)
    {
      return
    }
    const width = image.width * scale * view.zoom
    const height = image.height * scale * view.zoom
    const maxX = Math.max(0, (width - diameter) / 2)
    const maxY = Math.max(0, (height - diameter) / 2)
    const left = center - width / 2 + Math.min(maxX, Math.max(-maxX, view.x))
    const top = center - height / 2 + Math.min(maxY, Math.max(-maxY, view.y))

    const screen = preview.current.getContext('2d')
    screen.fillStyle = '#172448'
    screen.fillRect(0, 0, stageSize, stageSize)
    screen.drawImage(image, left, top, width, height)
    screen.fillStyle = 'rgba(27, 30, 39, 0.64)'
    screen.beginPath()
    screen.rect(0, 0, stageSize, stageSize)
    screen.moveTo(center + diameter / 2, center)
    screen.arc(center, center, diameter / 2, 0, Math.PI * 2)
    screen.fill('evenodd')
    screen.beginPath()
    screen.arc(center, center, diameter / 2, 0, Math.PI * 2)
    screen.lineWidth = 2
    screen.strokeStyle = '#fff'
    screen.stroke()

    const output = canvasRef.current.getContext('2d')
    const factor = 256 / diameter
    output.fillStyle = '#d7d7d7'
    output.fillRect(0, 0, 256, 256)
    output.drawImage(
      image,
      (left - center + diameter / 2) * factor,
      (top - center + diameter / 2) * factor,
      width * factor,
      height * factor,
    )
    onReady(true)
  }, [image, view, diameter, scale, canvasRef, onReady])

  function adjust(dx, dy, zoomFactor = 1) {
    if (!image)
    {
      return
    }
    setView((current) => {
      const zoom = Math.min(4, Math.max(1, current.zoom * zoomFactor))
      const limitX = Math.max(0, (image.width * scale * zoom - diameter) / 2)
      const limitY = Math.max(0, (image.height * scale * zoom - diameter) / 2)
      return {
        x: Math.min(limitX, Math.max(-limitX, current.x + dx)),
        y: Math.min(limitY, Math.max(-limitY, current.y + dy)),
        zoom,
      }
    })
  }

  function pointerMove(event) {
    const previous = pointers.current.get(event.pointerId)
    if (!previous)
    {
      return
    }
    const next = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, next)
    const factor = stageSize / event.currentTarget.clientWidth
    const other = [...pointers.current].find(
      ([id]) => id !== event.pointerId,
    )?.[1]
    if (other)
    {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y)
      const after = Math.hypot(next.x - other.x, next.y - other.y)
      adjust(
        ((next.x - previous.x) * factor) / 2,
        ((next.y - previous.y) * factor) / 2,
        before ? after / before : 1,
      )
      return
    }
    adjust((next.x - previous.x) * factor, (next.y - previous.y) * factor)
  }

  function handleKey(event) {
    const keys = {
      ArrowLeft: [-8, 0],
      ArrowRight: [8, 0],
      ArrowUp: [0, -8],
      ArrowDown: [0, 8],
      '+': [0, 0, 1.1],
      '=': [0, 0, 1.1],
      '-': [0, 0, 0.9],
    }
    const change = keys[event.key]
    if (!change)
    {
      return
    }
    event.preventDefault()
    adjust(...change)
  }

  return (
    <div className="avatar-crop">
      <p>Drag to position. Scroll or pinch to zoom.</p>
      <canvas
        ref={preview}
        width={stageSize}
        height={stageSize}
        tabIndex={0}
        aria-label="Profile photo crop. Use arrow keys to move and plus or minus to zoom."
        onKeyDown={handleKey}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          })
        }}
        onPointerMove={pointerMove}
        onLostPointerCapture={(event) =>
          pointers.current.delete(event.pointerId)
        }
      />
      <canvas ref={canvasRef} width="256" height="256" hidden />
    </div>
  )
}
