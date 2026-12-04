const assets = import.meta.glob('../chronos/art/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})
export const art = (name) => assets['../chronos/art/' + name + '.webp']
export const eraArt = (era) => art('ere-' + (era + 1))
export const exhibitArt = (id) =>
  art('objet-' + (id + 1)) || eraArt(Math.floor(id / 4))
