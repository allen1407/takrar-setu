import { useCallback, useEffect, useRef, useState } from 'react'
import { toWav16k } from '../lib/wav'

export type Rec = { blob: Blob; url: string; duration: number }
export const MAX_SECONDS = 90
const MIN_SECONDS = 3

/** Microphone recording that ends as 16 kHz mono WAV (the format the speech service expects). */
export function useRecorder(onDone: (r: Rec) => void, onError: (code: 'unsupported' | 'blocked' | 'nomic' | 'busy' | 'short' | 'unreadable') => void) {
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [levels, setLevels] = useState<number[]>(Array(28).fill(0.1))
  const media = useRef<MediaRecorder | null>(null), stream = useRef<MediaStream | null>(null), chunks = useRef<Blob[]>([])
  const raf = useRef(0), timer = useRef(0), started = useRef(0), ctx = useRef<AudioContext | null>(null)

  const cleanup = useCallback(() => {
    cancelAnimationFrame(raf.current); clearInterval(timer.current)
    stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null
    void ctx.current?.close(); ctx.current = null
    setLevels(Array(28).fill(0.1))
  }, [])
  useEffect(() => cleanup, [cleanup])
  const stop = useCallback(() => { if (media.current && media.current.state !== 'inactive') media.current.stop() }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return onError('unsupported')
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      stream.current = s
      const AC = window.AudioContext || (window as any).webkitAudioContext
      ctx.current = new AC()
      const an = ctx.current!.createAnalyser(); an.fftSize = 64
      ctx.current!.createMediaStreamSource(s).connect(an)
      const data = new Uint8Array(an.frequencyBinCount)
      const tick = () => { an.getByteFrequencyData(data); setLevels(Array.from({ length: 28 }, (_, i) => Math.max(0.1, data[Math.floor((i * data.length) / 28)] / 255))); raf.current = requestAnimationFrame(tick) }
      tick()
      chunks.current = []
      const mr = new MediaRecorder(s)
      media.current = mr
      mr.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
      mr.onstop = async () => {
        const elapsed = (Date.now() - started.current) / 1000
        cleanup(); setRecording(false)
        if (elapsed < MIN_SECONDS) return onError('short')
        setBusy(true)
        try {
          const { wav, duration } = await toWav16k(new Blob(chunks.current, { type: mr.mimeType }))
          onDone({ blob: wav, url: URL.createObjectURL(wav), duration })
        } catch { onError('unreadable') } finally { setBusy(false) }
      }
      started.current = Date.now(); setSeconds(0); mr.start(); setRecording(true)
      timer.current = window.setInterval(() => { const e = (Date.now() - started.current) / 1000; setSeconds(e); if (e >= MAX_SECONDS) stop() }, 250)
    } catch (e: any) {
      cleanup()
      onError(e?.name === 'NotAllowedError' ? 'blocked' : e?.name === 'NotFoundError' ? 'nomic' : 'busy')
    }
  }, [cleanup, onDone, onError, stop])

  return { recording, busy, seconds, levels, start, stop }
}
