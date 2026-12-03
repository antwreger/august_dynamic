import { Link as RouterLink, useLocation } from 'react-router-dom'
import Logo from './Logo.jsx'
import MobileNav from './MobileNav'
import { useBooking } from '../context/BookingContext'

function HeaderContent({ LinkComponent: Link, currentPath, currentHash = '', bookingEnabled = true }) {
  const { openModal } = useBooking() || {}
  const section = currentPath.startsWith('/news/') ? '/aktuellt'
    : currentPath.startsWith('/tasting/') ? '/dryckesprovningar'
    : currentPath.replace(/\/$/, '') || '/'
  const current = path => section === path || section.startsWith(`${path}/sida/`) ? 'page' : undefined
  const currentSection = hash => section === '/' && currentHash === hash ? 'location' : undefined

  return (
    <header>
      <MobileNav />
      <Logo LinkComponent={Link} current={section === '/' && !currentHash} />
      <nav id="primary-nav">
        <ul>
          <li>
            <Link to={{ pathname: '/meny', hash: '#dynamic-menu' }} aria-current={current('/meny')}>Meny</Link>
          </li>
          <li>
            <Link to={{ pathname: '/', hash: '#about' }} aria-current={currentSection('#about')}>Om Oss</Link>
          </li>
          <li>
            <Link to={{ pathname: '/dryck', hash: '#catalogue' }} aria-current={current('/dryck')}>
              Whiskey & Rom
            </Link>
          </li>
          <li>
            <Link to="/dryckesprovningar" aria-current={current('/dryckesprovningar')}>Provningar</Link>
          </li>
          {bookingEnabled && <li>
            <button className="nav-link-btn" data-booking-trigger onClick={(event) => openModal?.({}, event.currentTarget)}>
              Boka
            </button>
          </li>}
          <li>
            <Link to="/aktuellt" aria-current={current('/aktuellt')}>Aktuellt</Link>
          </li>
          <li>
            <Link to={{ pathname: '/', hash: '#findus' }} aria-current={currentSection('#findus')}>Hitta Oss</Link>
          </li>
        </ul>
      </nav>

      <button
        className="hamburger"
        id="hamburger"
        aria-controls="primary-nav"
        aria-expanded="false"
        aria-label="Öppna meny"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>

      <div className="header-right">
        {/* Instagram SVG here */}
        <a
          className="insta-link"
          aria-label="August Bistro på Instagram (öppnas i ny flik)"
          href="https://www.instagram.com/augustbistrokungalv/"
          target="_blank"
          rel="noreferrer"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="feather feather-instagram"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
            <line x1="17.5" y1="6.5" x2="17.5" y2="6.5"></line>
          </svg>
        </a>
      </div>
    </header>
  )
}

function RoutedHeader() {
  const { pathname, hash } = useLocation()
  return <HeaderContent LinkComponent={RouterLink} currentPath={pathname} currentHash={hash} />
}

export default function Header({ LinkComponent, currentPath = '/', bookingEnabled = true }) {
  return LinkComponent ? <HeaderContent LinkComponent={LinkComponent} currentPath={currentPath} bookingEnabled={bookingEnabled} /> : <RoutedHeader />
}
