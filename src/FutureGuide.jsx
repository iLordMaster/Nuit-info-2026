import React, { useLayoutEffect, useRef } from 'react'
import { exhibits } from './data.js'
import { Button } from './museum.jsx'

export default function FutureGuide({ id, onClose }) {
  const dialog = useRef(null)
  const frame = useRef(null)
  useLayoutEffect(() => {
    const modal = dialog.current
    const iframe = frame.current
    const url = new URL('https://frugal-ai-challenge.vercel.app/?mode=jeu')
    url.searchParams.set('lang', document.documentElement.lang || 'fr')
    const name = exhibits[id]?.guideName
    if (name) url.searchParams.set('q', name)
    else url.hash = '/jeu'
    // Keys typed inside the hosted app belong to its own document.
    function receiveClose(event) {
      if (
        event.origin === url.origin &&
        event.source === iframe.contentWindow &&
        event.data?.type === 'musee2046:close'
      ) {
        onClose()
      }
    }
    window.addEventListener('message', receiveClose)
    function focusClose() {
      modal.querySelector('button')?.focus({ preventScroll: true })
    }
    iframe.addEventListener('load', focusClose, { once: true })
    modal.showModal()
    iframe.src = url.href
    return () => {
      window.removeEventListener('message', receiveClose)
      iframe.removeEventListener('load', focusClose)
      iframe.src = 'about:blank'
      modal.close()
    }
  }, [id, onClose])
  return (
    <dialog
      ref={dialog}
      className="future-guide"
      title="Le Guide du futur"
      aria-labelledby="future-guide-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <header className="panel-bar">
        <h2 id="future-guide-title">Le Guide du futur</h2>
        <Button icon="close" onClick={onClose}>
          Fermer
        </Button>
      </header>
      <iframe ref={frame} title="Le Guide du futur" />
    </dialog>
  )
}
