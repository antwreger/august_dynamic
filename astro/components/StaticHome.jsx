import Header from '../../src/components/Header'
import Hero from '../../src/components/Hero'
import OmAugustBistro from '../../src/components/OmAugustBistro'

// Astro owns routing. Preserve the existing hrefs and normal browser navigation.
function StaticLink({ to, children, ...props }) {
  const href = typeof to === 'string' ? to : `${to.pathname || ''}${to.hash || ''}`
  return <a href={href} {...props}>{children}</a>
}

export function StaticHeader({ currentPath }) {
  return <Header LinkComponent={StaticLink} currentPath={currentPath} bookingEnabled={!import.meta.env.DYNAMIC_EXPERIMENT} />
}

export function StaticHero({ children }) {
  return <Hero LinkComponent={StaticLink}>{children}</Hero>
}

export function StaticAbout() {
  return <OmAugustBistro LinkComponent={StaticLink} />
}
