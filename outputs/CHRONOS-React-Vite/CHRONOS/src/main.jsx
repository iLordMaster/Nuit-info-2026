import React, {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react'
import { createRoot } from 'react-dom/client'
import { MuseumContext, Icon } from './museum.jsx'
import { Home, Header } from './Home.jsx'
import Panels from './Panels.jsx'
import World from './World.jsx'
import { gameReducer, SAVE_KEY, restoreSave } from './progress.js'
import { ambience, speak, tone } from './audio.js'
import './musee.css'

const prefKey = 'chronos.preferences.v1'
function stored(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function loadPreferences() {
  let p = {}
  try {
    p = JSON.parse(stored(prefKey)) || {}
  } catch {}
  return {
    sound: p.sound === true,
    voice: p.voice === true,
    easy: p.easy === true,
    motion: ['normal', 'reduit'].includes(p.motion)
      ? p.motion
      : matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'reduit'
        : 'normal',
  }
}
function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    restoreSave(stored(SAVE_KEY)),
  )
  const [prefs, setPrefs] = useState(loadPreferences),
    [screen, setScreen] = useState('home'),
    [stack, stackSet] = useState([])
  const [preferred, prefer] = useState(0),
    [trip, setTrip] = useState(null),
    [toast, setToast] = useState(''),
    [storageOK, setStorageOK] = useState(true)
  const [visible, setVisible] = useState(!document.hidden),
    [audioUnlocked, unlock] = useState(false),
    noticeTimer = useRef()
  const depth = stack.length,
    panel = stack.at(-1)
  const close = () => stackSet([]),
    back = () => stackSet((a) => a.slice(0, -1))
  const open = (type, params = {}) =>
      stackSet((a) => [...a, { type, ...params }]),
    replace = (type, params = {}) =>
      stackSet((a) => [...a.slice(0, -1), { type, ...params }])
  function setPref(k, v) {
    setPrefs((p) => ({ ...p, [k]: v }))
  }
  function beep(type, force = false) {
    if (force || prefs.sound) tone(type)
  }
  function announce(text, type) {
    setToast(text)
    clearTimeout(noticeTimer.current)
    noticeTimer.current = setTimeout(() => setToast(''), 4300)
    beep(type)
    if (prefs.sound && prefs.voice) speak(text)
  }
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state))
      setStorageOK(true)
    } catch {
      setStorageOK(false)
    }
  }, [state])
  useEffect(() => {
    try {
      localStorage.setItem(prefKey, JSON.stringify(prefs))
    } catch {}
    document.documentElement.dataset.motion = prefs.motion
  }, [prefs])
  useEffect(() => {
    const show = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', show)
    return () => document.removeEventListener('visibilitychange', show)
  }, [])
  useEffect(() => {
    const first = () => unlock(true)
    window.addEventListener('pointerdown', first, { once: true })
    window.addEventListener('keydown', first, { once: true })
    return () => {
      window.removeEventListener('pointerdown', first)
      window.removeEventListener('keydown', first)
    }
  }, [])
  useEffect(() => {
    ambience(prefs.sound && visible && audioUnlocked, state.era)
    if (!prefs.sound) window.speechSynthesis?.cancel()
    return () => ambience(false)
  }, [prefs.sound, visible, audioUnlocked, state.era])
  const paused = stack.some((p) =>
    ['pause', 'reset', 'settings'].includes(p.type),
  )
  useEffect(() => {
    if (
      screen !== 'game' ||
      !state.started ||
      state.ended ||
      paused ||
      !visible ||
      trip
    )
      return
    let last = performance.now()
    const saveTime = () => {
      const now = performance.now()
      const seconds = (now - last) / 1000
      last = now
      if (seconds > 0) dispatch({ type: 'tick', seconds })
    }
    const timer = setInterval(saveTime, 1000)
    return () => {
      clearInterval(timer)
      saveTime()
    }
  }, [screen, state.started, state.ended, paused, visible, trip])
  useEffect(() => {
    if (
      state.restored.length === 16 &&
      state.anomalies.length === 4 &&
      !state.ended
    ) {
      dispatch({ type: 'end' })
      stackSet([{ type: 'finale' }])
      beep('success')
    }
  }, [state.restored.length, state.anomalies.length, state.ended])
  const home = () => {
    close()
    setTrip(null)
    setScreen('home')
    window.scrollTo(0, 0)
  }
  function start(era) {
    setScreen('game')
    setToast('')
    close()
    window.scrollTo(0, 0)
    if (!state.started) prefer(era ?? 0)
    else if (era !== undefined) travelTo(era)
  }
  function travelTo(era) {
    close()
    setScreen('game')
    setTrip({ era })
    beep('travel')
  }
  const land = useCallback(() => {
    if (!trip) return
    dispatch({ type: state.started ? 'travel' : 'begin', era: trip.era })
    setTrip(null)
    stackSet([{ type: 'hall' }])
  }, [trip, state.started])
  useEffect(() => {
    if (!trip) return
    const t = setTimeout(land, prefs.motion === 'reduit' ? 150 : 1850)
    return () => clearTimeout(t)
  }, [trip, prefs.motion, land])
  function goRoom(id) {
    dispatch({ type: 'room', id })
    close()
    beep('tap')
    requestAnimationFrame(() =>
      document
        .querySelector('.world-frame canvas')
        ?.focus({ preventScroll: true }),
    )
  }
  function reset() {
    dispatch({ type: 'reset' })
    try {
      localStorage.removeItem('chronos.dossier.m17')
    } catch {}
    home()
    announce('Une nouvelle partie est prête.', 'find')
  }
  useEffect(() => {
    function key(e) {
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        screen === 'game' &&
        !depth &&
        !trip
      ) {
        open('pause')
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [screen, depth, trip])
  useEffect(() => () => clearTimeout(noticeTimer.current), [])
  const value = {
    state,
    dispatch,
    prefs,
    setPref,
    screen,
    home,
    start,
    open,
    replace,
    close,
    back,
    depth,
    trip,
    land,
    travelTo,
    goRoom,
    preferred,
    announce,
    beep,
    reset,
    storageOK,
    toast,
  }
  return (
    <MuseumContext.Provider value={value}>
      <a href="#main" className="skip">
        Aller au contenu
      </a>
      <Header />
      <main id="main" tabIndex="-1">
        {screen === 'home' ? <Home /> : <World />}
      </main>
      {panel && <Panels panel={panel} />}
      <div
        className={'toast' + (toast && !depth ? ' show' : '')}
        role="status"
        aria-live="polite"
      >
        {toast && !depth && (
          <>
            <Icon name="orbit" />
            {toast}
          </>
        )}
      </div>
    </MuseumContext.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
