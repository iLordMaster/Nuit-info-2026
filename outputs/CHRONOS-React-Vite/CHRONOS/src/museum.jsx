import React, { createContext, useContext, useEffect, useRef } from 'react'
import {
  Activity,
  Aperture,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  AudioLines,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CirclePlay,
  Clock3,
  Compass,
  Cpu,
  Crosshair,
  Eye,
  ExternalLink,
  FileText,
  Focus,
  Gamepad2,
  Gem,
  Globe2,
  Headphones,
  Hourglass,
  Info,
  Layers3,
  Lightbulb,
  Map,
  MapPin,
  Menu,
  Minus,
  Moon,
  Orbit,
  Pause,
  Play,
  Plus,
  Power,
  Radio,
  RotateCw,
  ScanLine,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Telescope,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react'
import emblem from '../chronos/embleme.svg'
export const MuseumContext = createContext(null)
export const useMuseum = () => useContext(MuseumContext)
const icons = {
  activity: Activity,
  aperture: Aperture,
  archive: Archive,
  down: ArrowDown,
  back: ArrowLeft,
  arrow: ArrowRight,
  up: ArrowUp,
  audio: AudioLines,
  book: BookOpen,
  box: Box,
  check: Check,
  chevron: ChevronRight,
  left: ChevronLeft,
  expand: ChevronDown,
  help: CircleHelp,
  circleplay: CirclePlay,
  clock: Clock3,
  compass: Compass,
  cpu: Cpu,
  target: Crosshair,
  eye: Eye,
  external: ExternalLink,
  file: FileText,
  focus: Focus,
  game: Gamepad2,
  gem: Gem,
  globe: Globe2,
  headphones: Headphones,
  hourglass: Hourglass,
  info: Info,
  layers: Layers3,
  bulb: Lightbulb,
  map: Map,
  pin: MapPin,
  menu: Menu,
  minus: Minus,
  moon: Moon,
  orbit: Orbit,
  pause: Pause,
  play: Play,
  plus: Plus,
  power: Power,
  radio: Radio,
  rotate: RotateCw,
  scan: ScanLine,
  search: Search,
  send: Send,
  settings: Settings2,
  shield: ShieldCheck,
  sparkles: Sparkles,
  star: Star,
  sun: Sun,
  telescope: Telescope,
  trophy: Trophy,
  undo: Undo2,
  volume: Volume2,
  mute: VolumeX,
  close: X,
  zap: Zap,
}
export function Icon({ name, size = 18, ...props }) {
  const Component = icons[name] || Orbit
  return (
    <Component aria-hidden="true" size={size} strokeWidth={1.65} {...props} />
  )
}
export const Mark = () => <img className="mark" src={emblem} alt="" />
export function Button({
  icon,
  children,
  arrow = false,
  kind = 'secondary',
  className = '',
  ...props
}) {
  return (
    <button className={kind + ' ' + className} {...props}>
      {icon && <Icon name={icon} />}
      <span>{children}</span>
      {arrow && <Icon className="btn-end" name="arrow" />}
    </button>
  )
}
export function Row({
  icon,
  title,
  detail,
  onClick,
  done = false,
  disabled = false,
}) {
  return (
    <button
      className={'action-row' + (done ? ' done' : '')}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="row-icon">
        <Icon name={done ? 'check' : icon} />
      </span>
      <span>
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <Icon name="chevron" className="row-end" />
    </button>
  )
}
export function Dialog({ children, id }) {
  const { close, back, depth, toast } = useMuseum(),
    ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    document.body.classList.add('has-modal')
    return () => {
      d.close()
      document.body.classList.remove('has-modal')
    }
  }, [])
  useEffect(() => {
    const d = ref.current
    d.scrollTop = 0
    d.querySelector('h2')?.focus({ preventScroll: true })
  }, [id])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close()
        }
      }}
      aria-labelledby="panel-title"
    >
      <div className="panel-shell">
        <div className="panel-bar">
          {depth > 1 ? (
            <button className="backlink" onClick={back}>
              <Icon name="back" />
              Retour
            </button>
          ) : (
            <span className="panel-brand">
              <Mark /> CHRONOS
            </span>
          )}
          <button className="round" onClick={close} aria-label="Fermer">
            <Icon name="close" />
          </button>
        </div>
        {children}
        <div
          className={'panel-status' + (toast ? ' visible' : '')}
          role="status"
        >
          {toast}
        </div>
      </div>
    </dialog>
  )
}
export function Title({ children }) {
  return (
    <h2 id="panel-title" tabIndex="-1">
      {children}
    </h2>
  )
}
export function Keeper({ children }) {
  return (
    <div className="keeper">
      <Icon name="orbit" />
      <div>
        <b>Le Conservateur</b>
        <p>{children}</p>
      </div>
    </div>
  )
}
