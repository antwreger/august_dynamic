export const publicMediaRoot = 'https://augustbistro.se/public/b8b7cc70-65e4-44bd-92f3-6a397aefb7d3/'

export function normalizeEditorialImage(source, section) {
  const prefix = publicMediaRoot + section + '/'
  if (!source?.startsWith(prefix) ||
      !/^[a-z0-9][a-z0-9_-]*\.(?:avif|gif|jpe?g|png|webp)$/i.test(source.slice(prefix.length))) return ''
  return source
}
