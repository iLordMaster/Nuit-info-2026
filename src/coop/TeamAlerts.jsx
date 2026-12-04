import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { eras, exhibits, getEra } from '../data.js'
import { Icon } from '../museum.jsx'

export function TeamAlerts({ team, hasPanel }) {
  const seen = useRef(null)
  const [queue, setQueue] = useState([])
  const [surface, setSurface] = useState(document.body)
  useLayoutEffect(() => {
    setSurface((hasPanel && document.querySelector('dialog')) || document.body)
  }, [hasPanel])

  useEffect(() => {
    const initial = seen.current === null
    seen.current ??= new Set()
    const incoming = []
    for (const record of team.contributions) {
      const key = record.type + '/' + record.mission
      if (seen.current.has(key)) continue
      seen.current.add(key)
      if (initial || record.deviceId === team.deviceId) continue
      const archive = record.type === 'anomaly'
      const era = eras[archive ? record.mission : getEra(record.mission)]
      const title = archive ? 'Archive vérifiée' : exhibits[record.mission]?.name
      if (era && title) incoming.push({ key, title, period: era.period, name: record.name })
    }
    if (incoming.length) setQueue(previous => [...previous, ...incoming])
  }, [team.contributions, team.deviceId])

  const current = queue[0]
  useEffect(() => {
    if (!current) return
    const timer = setTimeout(() => setQueue(previous => previous.slice(1)), 5500)
    return () => clearTimeout(timer)
  }, [current])

  return createPortal(<aside className="team-alerts" role="status" aria-live="polite" aria-atomic="true">
    {current && <div key={current.key} className="team-alert">
      <Icon name="radio" size={18}/><div><small>TRANSMISSION · {current.period}</small>
      <p><strong>{current.name}</strong> a terminé une fiche.</p>
      <span>{current.title}</span></div>
    </div>}
  </aside>, surface)
}
