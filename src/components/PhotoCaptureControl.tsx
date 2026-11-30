import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'

function compressImageDataUrl(sourceCanvas: HTMLCanvasElement): string {
  return sourceCanvas.toDataURL('image/jpeg', 0.72)
}

function readFileAsCompressedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Invalid image file.'))
    }
    img.onload = () => {
      try {
        const maxSide = 720
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'))
          return
        }
        // Fill white behind transparent PNGs before JPEG encoding
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
        resolve(compressImageDataUrl(canvas))
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }
    img.src = objectUrl
  })
}

export function PhotoCaptureControl({
  photos,
  onChange,
  onNotify,
  compact = false,
}: {
  photos: string[]
  onChange: (nextPhotos: string[]) => void
  onNotify: (msg: string) => void
  compact?: boolean
}) {
  const [cameraOpen, setCameraOpen] = useState(false)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [streamReady, setStreamReady] = useState(false)
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null)

  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const uploadInputRef = useRef<HTMLInputElement>(null)
  const nativeCaptureInputRef = useRef<HTMLInputElement>(null)

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setStreamReady(false)
  }

  useEffect(() => {
    if (!cameraOpen) {
      stopCameraStream()
      return
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCameraOpen(false)
        setReplaceIndex(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)

    let cancelled = false
    setCameraError(null)
    setStreamReady(false)

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Live camera preview is unavailable in this browser context. Use Device Camera / Upload Photo below.',
      )
      return () => window.removeEventListener('keydown', onKeyDown)
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          videoRef.current.play().catch(() => {})
        }
        setStreamReady(true)
      })
      .catch((err) => {
        if (cancelled) return
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in browser settings or upload a photo from your device.'
            : 'No live camera detected or camera is busy. You can upload a photo from your device instead.'
        setCameraError(msg)
      })

    return () => {
      cancelled = true
      window.removeEventListener('keydown', onKeyDown)
      stopCameraStream()
    }
  }, [cameraOpen, facingMode])

  function handleOpenCamera(indexToReplace: number | null = null) {
    setReplaceIndex(indexToReplace)
    setCameraOpen(true)
  }

  function handleCaptureFrame() {
    const video = videoRef.current
    if (!video || video.videoWidth === 0) return

    const maxSide = 720
    const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    const dataUrl = compressImageDataUrl(canvas)
    if (replaceIndex !== null && replaceIndex < photos.length) {
      const next = [...photos]
      next[replaceIndex] = dataUrl
      onChange(next)
    } else {
      onChange([...photos, dataUrl].slice(0, 4))
    }
    setCameraOpen(false)
    setReplaceIndex(null)
    onNotify('Photo captured from camera.')
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    const currentReplace = replaceIndex
    setReplaceIndex(null)
    if (!files.length) return

    try {
      const encoded: string[] = []
      for (const file of files.slice(0, 4)) {
        encoded.push(await readFileAsCompressedDataUrl(file))
      }
      if (currentReplace !== null && currentReplace < photos.length) {
        const next = [...photos]
        next[currentReplace] = encoded[0]
        if (encoded.length > 1) {
          next.push(...encoded.slice(1))
        }
        onChange(next.slice(0, 4))
      } else {
        onChange([...photos, ...encoded].slice(0, 4))
      }
      setCameraOpen(false)
      onNotify(`${encoded.length} photo${encoded.length > 1 ? 's' : ''} attached.`)
    } catch {
      onNotify('Could not load selected image. Please choose a valid photo.')
    }
  }

  function handleRemovePhoto(index: number) {
    const next = photos.filter((_, idx) => idx !== index)
    onChange(next)
    onNotify('Photo removed.')
  }

  return (
    <div className="flex flex-col gap-space-sm">
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        multiple
        aria-label="Upload photos"
        className="hidden"
        onChange={handleFileSelect}
      />
      <input
        ref={nativeCaptureInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Capture photo with device camera"
        className="hidden"
        onChange={handleFileSelect}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleOpenCamera(null)}
          className="h-11 px-3.5 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-semibold hover:bg-primary-container transition-colors flex items-center justify-center gap-2 shadow-sm"
        >
          <span className="material-symbols-outlined text-[18px]">photo_camera</span>
          <span>Open Camera</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setReplaceIndex(null)
            uploadInputRef.current?.click()
          }}
          className="h-11 px-3.5 rounded-xl bg-surface-container-low text-primary ring-1 ring-outline-variant font-label-md text-label-md font-semibold hover:bg-surface-container transition-colors flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">upload_file</span>
          <span>Upload Photo</span>
        </button>
      </div>

      {photos.length > 0 ? (
        <div className={compact ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
          {photos.map((photo, index) => (
            <div key={index} className="relative rounded-xl overflow-hidden shadow-sm bg-surface-container-high">
              <img
                src={photo}
                alt={`Captured civic evidence ${index + 1}`}
                className={compact ? 'w-full h-28 object-cover' : 'w-full h-44 object-cover'}
              />
              <div className="absolute top-2 left-2 bg-surface-container-lowest/90 backdrop-blur-md px-2 py-0.5 rounded-md text-primary font-label-sm text-label-sm font-bold flex items-center gap-1 shadow-sm">
                <span className="material-symbols-outlined text-[14px]">check_circle</span>
                Photo {index + 1}
              </div>
              <div className="absolute bottom-2 right-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => handleOpenCamera(index)}
                  className="px-2.5 py-1 rounded bg-surface-container-lowest/95 text-on-surface font-label-sm text-label-sm font-semibold hover:bg-surface-container shadow-sm"
                >
                  Retake
                </button>
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(index)}
                  className="px-2 py-1 rounded bg-error-container/95 text-on-error-container font-label-sm text-label-sm font-semibold hover:bg-error-container shadow-sm"
                  aria-label={`Remove photo ${index + 1}`}
                >
                  <span className="material-symbols-outlined text-[14px] align-middle">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/70 p-space-md text-center">
          <span className="material-symbols-outlined text-[28px] text-outline block mb-1">
            add_a_photo
          </span>
          <p className="font-label-sm text-label-sm text-on-surface-variant">
            No photo attached yet. Open your camera or upload up to 4 images.
          </p>
        </div>
      )}

      {cameraOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setCameraOpen(false)
            setReplaceIndex(null)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="camera-capture-title"
            className="bg-surface-container-lowest rounded-2xl max-w-lg w-full p-space-md shadow-2xl flex flex-col gap-space-md animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">photo_camera</span>
                <h3 id="camera-capture-title" className="font-headline-sm text-headline-sm text-on-surface">
                  Camera Capture
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCameraOpen(false)
                  setReplaceIndex(null)
                }}
                className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-variant flex items-center justify-center text-on-surface-variant"
                aria-label="Close camera"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {cameraError ? (
              <div className="p-space-md rounded-xl bg-error-container/40 text-on-error-container space-y-3">
                <p className="font-body-sm text-body-sm">{cameraError}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => nativeCaptureInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-primary text-on-primary font-label-md text-label-md font-semibold flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                    Device Camera App
                  </button>
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-lg bg-surface-container-lowest text-primary ring-1 ring-outline-variant font-label-md text-label-md font-semibold flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[18px]">upload_file</span>
                    Choose File
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="relative rounded-xl overflow-hidden bg-inverse-surface aspect-video flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {!streamReady && (
                    <div className="absolute inset-0 flex items-center justify-center text-inverse-on-surface font-label-md text-label-md gap-2">
                      <span className="material-symbols-outlined animate-spin">refresh</span>
                      Starting camera...
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                    }
                    className="px-3 py-2 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md font-semibold flex items-center gap-1.5 hover:bg-surface-variant"
                  >
                    <span className="material-symbols-outlined text-[18px]">flip_camera_ios</span>
                    Switch Camera
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => uploadInputRef.current?.click()}
                      className="px-3 py-2 rounded-xl bg-surface-container-low text-primary font-label-md text-label-md font-semibold hover:bg-surface-container"
                    >
                      Upload Instead
                    </button>
                    <button
                      type="button"
                      disabled={!streamReady}
                      onClick={handleCaptureFrame}
                      className="px-4 py-2 rounded-xl bg-primary text-on-primary font-label-md text-label-md font-bold hover:bg-primary-container disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[18px]">camera</span>
                      Capture Photo
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
