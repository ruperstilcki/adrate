import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '../app/icons'
import { goBack, navigate, paths, setNavigationGuard } from '../app/router'
import { ConfirmDialog, MeterBar } from '../app/ui'
import { t } from '../i18n'
import * as api from '../lib/api'
import { errorCode, errorMessage } from '../lib/errors'
import { formatDuration } from '../lib/format'
import { videoUrl } from '../lib/supabase'
import { WatchTracker } from '../lib/watchTracker'

type Phase =
  | { kind: 'starting' }
  | { kind: 'playing' }
  | { kind: 'confirming' }
  | { kind: 'done' }
  /** restart: start the ad over (a new server view) instead of resuming. */
  | { kind: 'error'; message: string; restart: boolean }

const MUTED_KEY = 'adrate.muted'
/** A jump larger than this between two time updates is a seek, not playback. */
const SEEK_TOLERANCE_S = 1

/**
 * Watching an ad to the end (SPEC §7.2, web §4): the server clock starts before playback, the browser offers no
 * seeking or speed change, only real playing time counts, and the server confirms the end.
 */
export function Watch({ adId }: { adId: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const tracker = useRef(new WatchTracker())
  const lastTime = useRef(0)
  const generation = useRef(0)
  const [phase, setPhase] = useState<Phase>({ kind: 'starting' })
  const [view, setView] = useState<api.StartViewResult | null>(null)
  /** Paused by the user or by blocked autoplay; buffering is "not playing" but not paused. */
  const [paused, setPaused] = useState(true)
  const [muted, setMuted] = useState(() => localStorage.getItem(MUTED_KEY) === '1')
  const [position, setPosition] = useState(0)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  const start = useCallback(async () => {
    const mine = ++generation.current
    const v = video.current
    setPhase({ kind: 'starting' })
    setView(null)
    tracker.current.reset()
    lastTime.current = 0
    setPosition(0)
    if (v) {
      v.pause()
      v.removeAttribute('src')
      v.load()
    }
    try {
      const started = await api.startView(adId)
      if (mine !== generation.current) return
      setView(started)
      setPhase({ kind: 'playing' })
      if (v) {
        v.src = videoUrl(started.video_path)
        // Blocked autoplay (a reload, no click yet) just leaves the big play button.
        v.play().catch(() => undefined)
      }
    } catch (error) {
      if (mine === generation.current) setPhase({ kind: 'error', message: errorMessage(error), restart: true })
    }
  }, [adId])

  useEffect(() => {
    void start()
    const id = generation
    return () => {
      // A late start_view answer must not touch an unmounted screen.
      id.current++
    }
  }, [start])

  const finish = useCallback(async () => {
    if (!view) return
    if (!tracker.current.watchedEnough(view.duration_ms)) {
      setPhase({ kind: 'error', message: t('watch_not_complete'), restart: true })
      return
    }
    const mine = generation.current
    setPhase({ kind: 'confirming' })
    for (;;) {
      let result: api.CompleteViewResult
      try {
        result = await api.completeView(view.view_id)
      } catch (error) {
        if (mine !== generation.current) return
        const code = errorCode(error)
        const restart = code === 'view_abandoned' || code === 'view_expired' || code === 'view_not_found'
        setPhase({ kind: 'error', message: errorMessage(error), restart })
        return
      }
      if (mine !== generation.current) return
      if (result.completed) {
        setPhase({ kind: 'done' })
        navigate(paths.rate(view.ad_id, view.view_id), { replace: true, force: true })
        return
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(10_000, Math.max(500, result.remaining_ms))))
      if (mine !== generation.current) return
    }
  }, [view])

  // ---- the video element's events ----
  useEffect(() => {
    const v = video.current
    if (!v) return
    const setPlayingState = (isPlaying: boolean) => tracker.current.onPlayingChanged(isPlaying)
    const onPlaying = () => setPlayingState(true)
    const onStopped = () => setPlayingState(false)
    const onPlay = () => setPaused(false)
    const onPause = () => {
      setPaused(true)
      setPlayingState(false)
    }
    const onTimeUpdate = () => {
      if (v.seeking) return
      if (Math.abs(v.currentTime - lastTime.current) <= SEEK_TOLERANCE_S || v.currentTime < lastTime.current) {
        lastTime.current = Math.max(lastTime.current, v.currentTime)
      }
      setPosition(v.currentTime * 1000)
    }
    // No seeking (NoSeekPlayer.kt): whatever moved the position, it goes back to where playback really was.
    const onSeeking = () => {
      if (Math.abs(v.currentTime - lastTime.current) > 0.25) v.currentTime = lastTime.current
    }
    const onRateChange = () => {
      if (v.playbackRate !== 1) v.playbackRate = 1
    }
    const onEnded = () => {
      setPlayingState(false)
      void finish()
    }
    const onError = () => {
      if (!v.getAttribute('src')) return
      setPlayingState(false)
      setPhase({ kind: 'error', message: t('watch_playback_error'), restart: false })
    }
    v.addEventListener('playing', onPlaying)
    v.addEventListener('play', onPlay)
    v.addEventListener('pause', onPause)
    v.addEventListener('waiting', onStopped)
    v.addEventListener('timeupdate', onTimeUpdate)
    v.addEventListener('seeking', onSeeking)
    v.addEventListener('ratechange', onRateChange)
    v.addEventListener('ended', onEnded)
    v.addEventListener('error', onError)
    return () => {
      v.removeEventListener('playing', onPlaying)
      v.removeEventListener('play', onPlay)
      v.removeEventListener('pause', onPause)
      v.removeEventListener('waiting', onStopped)
      v.removeEventListener('timeupdate', onTimeUpdate)
      v.removeEventListener('seeking', onSeeking)
      v.removeEventListener('ratechange', onRateChange)
      v.removeEventListener('ended', onEnded)
      v.removeEventListener('error', onError)
    }
  }, [finish])

  // Another tab or a minimized window pauses the ad; it never plays unseen (SPEC §7.2).
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') video.current?.pause()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  useEffect(() => {
    if (video.current) video.current.muted = muted
  }, [muted])

  // Leaving mid-ad loses the progress: ask first, for Back, tab links and closing the page.
  const watching = phase.kind === 'playing' || phase.kind === 'confirming'
  useEffect(() => {
    if (!watching) return
    setNavigationGuard(() => {
      video.current?.pause()
      return window.confirm(t('watch_leave_browser'))
    })
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      setNavigationGuard(null)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [watching])

  // Nothing behind the player scrolls while it covers the page.
  useEffect(() => {
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = old
    }
  }, [])

  const togglePlay = useCallback(() => {
    const v = video.current
    if (!v || phaseRef.current.kind !== 'playing') return
    if (v.paused) v.play().catch(() => undefined)
    else v.pause()
  }, [])

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    localStorage.setItem(MUTED_KEY, next ? '1' : '0')
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('button, dialog')) return
      if (e.key === ' ' || e.key === 'k') {
        e.preventDefault()
        togglePlay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay])

  const retry = () => {
    if (phase.kind !== 'error') return
    const v = video.current
    if (phase.restart || !v || !view) {
      void start()
    } else if (v.ended) {
      void finish()
    } else {
      // Network hiccup mid-ad: reload the file and continue from the same place.
      const at = lastTime.current
      setPhase({ kind: 'playing' })
      v.load()
      v.addEventListener('loadedmetadata', () => {
        v.currentTime = at
        v.play().catch(() => undefined)
      }, { once: true })
    }
  }

  const leave = () => {
    if (watching) {
      video.current?.pause()
      setConfirmLeave(true)
    } else {
      goBack(paths.feed())
    }
  }

  const durationMs = view?.duration_ms ?? 0
  const remainingMs = Math.max(0, durationMs - position)

  return (
    <div className="watch" role="dialog" aria-modal="true" aria-label={view?.title ?? t('watch_play')}>
      <div className="watch-header">
        <button type="button" className="icon-btn" onClick={leave} aria-label={t('action_close')} title={t('action_close')}>
          <Icon name="close" />
        </button>
        <div className="titles">
          <p>{view?.title ?? ''}</p>
          <p className="brand-name">{view?.brand ?? ''}</p>
        </div>
      </div>

      <div className="watch-stage">
        <video
          ref={video}
          playsInline
          preload="auto"
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload noplaybackrate noremoteplayback"
          onContextMenu={(e) => e.preventDefault()}
          onClick={togglePlay}
        />
        {phase.kind === 'playing' && paused && (
          <button type="button" className="watch-big-play" onClick={togglePlay} aria-label={t('watch_play')}>
            <Icon name="play" size={48} />
          </button>
        )}
        {phase.kind === 'starting' && (
          <div className="watch-overlay">
            <span className="spinner" aria-hidden="true" />
          </div>
        )}
        {phase.kind === 'confirming' && (
          <div className="watch-overlay">
            <span className="spinner" aria-hidden="true" />
            <p>{t('watch_confirming')}</p>
          </div>
        )}
        {phase.kind === 'error' && (
          <div className="watch-overlay" role="alert">
            <p>{phase.message}</p>
            <div className="stack">
              <button type="button" className="btn filled" onClick={retry}>
                {phase.restart ? t('watch_restart') : t('action_retry')}
              </button>
              <button type="button" className="btn outlined" onClick={() => goBack(paths.feed())}>
                {t('action_back')}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="watch-controls">
        <button
          type="button"
          className="icon-btn"
          onClick={togglePlay}
          disabled={phase.kind !== 'playing'}
          aria-label={paused ? t('watch_play') : t('watch_pause')}
          title={paused ? t('watch_play') : t('watch_pause')}
        >
          <Icon name={paused ? 'play' : 'pause'} />
        </button>
        <MeterBar value={durationMs > 0 ? position / durationMs : 0} label={t('watch_no_skip')} />
        <span className="time">-{formatDuration(remainingMs)}</span>
        <button type="button" className="icon-btn" onClick={toggleMute} aria-label={muted ? t('watch_unmute') : t('watch_mute')} title={muted ? t('watch_unmute') : t('watch_mute')}>
          <Icon name={muted ? 'volumeOff' : 'volumeOn'} />
        </button>
      </div>
      <p className="watch-hint">{t('watch_no_skip')}</p>

      <ConfirmDialog
        open={confirmLeave}
        title={t('watch_leave_title')}
        text={t('watch_leave_text')}
        confirm={t('watch_leave')}
        danger
        onClose={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false)
          setNavigationGuard(null)
          generation.current++
          goBack(paths.feed())
        }}
      />
    </div>
  )
}
