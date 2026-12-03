import { normalizeRichTextHtml } from '../utils/sanitizeHtml'
import LoadError from './LoadError'
import { formatArticleHtml } from '../utils/articleHtml'

export default function TastingArticle({ item, bookingEnabled = true, stale = false }) {
  const content = formatArticleHtml(normalizeRichTextHtml(item.details))
  return <main className="blob-container">
    <h1 className="blob-title">{item.title}</h1>
    {stale && <LoadError stale />}
    <div className="blob-meta-row">
      <div className="blob-meta-item"><strong>Datum:</strong> {item.date}</div>
      <div className="blob-meta-item"><strong>Tid:</strong> {item.time || 'Ej angivet'}</div>
      <div className="blob-meta-item"><strong>Pris:</strong> {item.price} kr</div>
      <div className="blob-meta-item"><strong>Platser:</strong> {item.spots}</div>
    </div>
    {item.thumbnail && <div className="blob-image-wrapper"><img src={item.thumbnail} alt={item.title} className="blob-image" /></div>}
    <div className="blob-content"><div className="blob-rich-text-content" dangerouslySetInnerHTML={{ __html: content }} /></div>
    <div className="blob-actions">
      {bookingEnabled && <button className="btn CTA_btn" data-booking-trigger data-booking-tasting>Boka plats</button>}
      <a href="/dryckesprovningar" className="btn">Tillbaka till provningar</a>
    </div>
  </main>
}
