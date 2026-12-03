import { useCallback, useEffect, useRef, useState } from 'react'
import MobileNav from '../../src/components/MobileNav'
import BookingModal from '../../src/components/BookingModal'
import useFadeOnScroll from '../../src/hooks/useFadeOnScroll'
import useFadeNearHeader from '../../src/hooks/useFadeNearHeader'
import { scrollToId } from '../../src/hooks/useScrollToMiddle'

const EMPTY_PREFILL = {}
const bookingEnabled = !import.meta.env.DYNAMIC_EXPERIMENT

function FadeEffects() {
  useFadeOnScroll()
  useFadeNearHeader()
  return null
}

export default function HomeInteractions({ hours, fadeEffects = true, bookingPrefill = EMPTY_PREFILL }) {
  const [open, setOpen] = useState(false)
  const [prefill, setPrefill] = useState(EMPTY_PREFILL)
  const returnFocusRef = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useEffect(() => {
    // One delegated handler serves static triggers, without a shared island store.
    const onClick = event => {
      const link = event.target.closest('a[href]')
      if (link && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !link.target && !link.hasAttribute('download')) {
        const url = new URL(link.href)
        if (url.origin === window.location.origin && url.pathname === window.location.pathname && url.search === window.location.search && url.hash === '#catalogue') {
          // Also handle repeated clicks on the same fragment, which emit no hashchange.
          event.preventDefault()
          if (url.href !== window.location.href) window.history.pushState(window.history.state, '', url)
          afterLayout()
        }
      }
      if (!bookingEnabled) return
      const trigger = event.target.closest('[data-booking-trigger]')
      if (!trigger) return
      returnFocusRef.current = trigger
      setPrefill(trigger.hasAttribute('data-booking-tasting') ? bookingPrefill : EMPTY_PREFILL)
      setOpen(true)
    }
    const onHash = () => {
      scrollToId(window.location.hash)
      if (window.location.pathname === '/') {
        const hash = window.location.hash
        for (const link of document.querySelectorAll('#primary-nav a')) {
          const target = new URL(link.href)
          if (target.pathname === '/') {
            if (hash && target.hash === hash) link.setAttribute('aria-current', 'location')
            else link.removeAttribute('aria-current')
          }
        }
        const logo = document.querySelector('.header-left')
        if (hash) logo?.removeAttribute('aria-current')
        else logo?.setAttribute('aria-current', 'page')
      }
    }
    let active = true
    let scrollFrame
    const afterLayout = () => {
      if (!active) return
      cancelAnimationFrame(scrollFrame)
      scrollFrame = requestAnimationFrame(onHash)
    }
    document.addEventListener('click', onClick)
    window.addEventListener('hashchange', afterLayout)
    onHash()
    // Initial native fragment scrolling and font loading can happen after hydration.
    if (document.readyState === 'complete') afterLayout()
    else window.addEventListener('load', afterLayout, { once: true })
    document.fonts.ready.then(afterLayout)
    return () => {
      active = false
      cancelAnimationFrame(scrollFrame)
      window.removeEventListener('load', afterLayout)
      document.removeEventListener('click', onClick)
      window.removeEventListener('hashchange', afterLayout)
    }
  }, [bookingPrefill])

  return <>
    {fadeEffects && <FadeEffects />}
    <MobileNav />
    {bookingEnabled && <BookingModal open={open} onClose={close} returnFocusRef={returnFocusRef}
      initialHours={hours} prefill={prefill} previewOnly />}
  </>
}
