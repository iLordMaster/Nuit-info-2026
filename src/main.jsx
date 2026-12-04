import React, {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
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
const noSubscription = () => () => {}
const noTeam = () => null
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
  const [solo, soloDispatch] = useReducer(gameReducer, undefined, () =>
    restoreSave(stored(SAVE_KEY)),
  )
  const [party, setParty] = useState(null)
  const team = useSyncExternalStore(
    party?.subscribe || noSubscription,
    party?.getSnapshot || noTeam,
  )
  const state = team?.state || solo
  const dispatch = useCallback(
    (action) => {
      if (party) party.dispatch(action)
      else soloDispatch(action)
    },
    [party],
  )
  const [personalPrefs, setPrefs] = useState(loadPreferences),
    [screen, setScreen] = useState('home'),
    [stack, stackSet] = useState(() =>
      new URLSearchParams(location.search).has('salon')
        ? [{ type: 'lobby' }]
        : [],
    )
  const prefs = team ? { ...personalPrefs, easy: team.easy } : personalPrefs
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
      localStorage.setItem(SAVE_KEY, JSON.stringify(solo))
      setStorageOK(true)
    } catch {
      setStorageOK(false)
    }
  }, [solo])
  useEffect(() => {
    try {
      localStorage.setItem(prefKey, JSON.stringify(personalPrefs))
    } catch {}
    document.documentElement.dataset.motion = personalPrefs.motion
  }, [personalPrefs])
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
      party ||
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
  }, [
    screen,
    state.started,
    state.ended,
    paused,
    visible,
    trip,
    party,
    dispatch,
  ])
  useEffect(() => {
    if (
      !party &&
      state.restored.length === 16 &&
      state.anomalies.length === 4 &&
      !state.ended
    ) {
      dispatch({ type: 'end' })
      stackSet([{ type: 'finale' }])
      beep('success')
    }
  }, [state.restored.length, state.anomalies.length, state.ended, party])
  async function connectTeam(options) {
    const { MissionRoom } = await import('./coop/session.js')
    setParty(
      await MissionRoom.connect({ ...options, easy: personalPrefs.easy }),
    )
  }
  function leaveTeam(reopen = false) {
    party?.close()
    setParty(null)
    setScreen('home')
    setTrip(null)
    setToast('')
    stackSet(reopen ? [{ type: 'lobby' }] : [])
  }
  useEffect(() => {
    if (!party) return
    const save = () => party.save()
    window.addEventListener('pagehide', save)
    return () => {
      window.removeEventListener('pagehide', save)
      party.close()
    }
  }, [party])
  const [teamArrival, setTeamArrival] = useState(false)
  const joinedMission = team?.status === 'ready' && team.launched
  useEffect(() => {
    if (joinedMission) {
      setScreen('game')
      setTrip(null)
      const firstVisit =
        !team.state.ended &&
        team.state.restored.length === 0 &&
        team.state.notes.length === 0
      setTeamArrival(firstVisit)
      prefer(Math.max(0, ['h', 'g1', 'g2', 'g3'].indexOf(team.id)))
      stackSet(firstVisit ? [] : [{ type: 'hall' }])
      window.scrollTo(0, 0)
    }
  }, [joinedMission])
  useEffect(() => {
    if (joinedMission && team?.state.ended) stackSet([{ type: 'finale' }])
  }, [joinedMission, team?.state.ended])
  useEffect(() => {
    if (team?.status === 'closed') {
      setScreen('home')
      setTrip(null)
      stackSet([{ type: 'lobby' }])
    }
  }, [team?.status])
  const home = () => {
    if (party) {
      stackSet([{ type: 'lobby' }])
      return
    }
    close()
    setTrip(null)
    setScreen('home')
    window.scrollTo(0, 0)
  }
  function start(era) {
    if (party && !joinedMission) {
      stackSet([{ type: 'lobby' }])
      return
    }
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
    setTeamArrival(false)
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
    if (party) return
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
    party,
    team,
    connectTeam,
    leaveTeam,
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
    arrival: !state.started || (!!party && teamArrival),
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
