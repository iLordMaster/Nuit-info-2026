import { connect, getDeviceId } from './museum/p2p.js'
let pending
export function grandHall() {
  if (!pending)
    pending = Promise.resolve()
      .then(() =>
        connect(
          'grand-hall-' +
            (import.meta.env.VITE_MUSEUM_ID ||
              location.host + import.meta.env.BASE_URL),
          getDeviceId(),
          null,
        ),
      )
      .catch((error) => {
        pending = null
        throw error
      })
  return pending
}
