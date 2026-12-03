import LoadError from './LoadError'
import tableImage from '../images/table.webp'
import './menu.css'

// Shared presentation: Vite supplies live state, Astro supplies build-time data.
export default function MenuView({ sections, loadError = false, isMenuLoaded = true, onBook, bookingEnabled = true, retryHref, stale = false }) {
  return (
    <section className="menu-section fade-near-header-text" id="meny">
      <div className="image-overlay">
        <img
          src={(tableImage.src || tableImage)}
          loading="lazy"
          className="booking-img"
          alt="August Bistro interiör"
        />
      </div>
      <div className="menu-content">
        <h1 id="menu-title">Meny</h1>
        <div id="dynamic-menu">
          {stale && <LoadError stale />}
          {loadError && <LoadError message="Kunde inte ladda matmenyn." retryHref={retryHref} />}
          {isMenuLoaded && !loadError && sections.length === 0 && (
            <p className="menu-empty">
              Menyn kan inte visas just nu. Kontakta oss gärna för dagens
              utbud.
            </p>
          )}
          {sections &&
            sections.map((s, i) => (
              <div className="dyn-section" key={i}>
                <h2>{s.title}</h2>
                <div className="dyn-section__items">
                  {s.items.map((it, j) => (
                    <div className="dyn-item" key={j}>
                      <div className="dyn-item__row">
                        <div className="dyn-item__title">{it.name}</div>
                        {it.price && (
                          <div className="dyn-item__price">{it.price}</div>
                        )}
                      </div>
                      {it.ingredients && (
                        <div className="dyn-item__ingredients">
                          {it.ingredients}
                        </div>
                      )}
                      {it.addons &&
                        it.addons.map((a, k) => (
                          <div className="dyn-item__addon" key={k}>
                            {a}
                          </div>
                        ))}
                    </div>
                  ))}
                </div>
              </div>
            ))}
        </div>

        {bookingEnabled && <button data-booking-trigger onClick={onBook} className="btn CTA_btn">
          Boka bord
        </button>}
      </div>
    </section>
  )
}
