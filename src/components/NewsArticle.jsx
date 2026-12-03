import { sanitizeRichTextHtml } from '../utils/sanitizeHtml'
import LoadError from './LoadError'
import { formatArticleHtml } from '../utils/articleHtml'

export default function NewsArticle({ item, onBook, LinkComponent = 'a', bookingEnabled = true, stale = false }) {
  // The article title owns h1; embedded rich-text headings start at h2.
  const content = formatArticleHtml(sanitizeRichTextHtml(item.content))
  return <main className="blob-container">
    <div className="blob-date-wrapper"><small className="blob-date">{item.date}</small></div>
    <h1 className="blob-title">{item.title}</h1>
    {stale && <LoadError stale />}
    {item.thumbnail && <div className="blob-image-wrapper">
      <img src={item.thumbnail} alt={item.title} className="blob-image" />
    </div>}
    <div className="blob-content"><div className="blob-rich-text-content" dangerouslySetInnerHTML={{ __html: content }} /></div>
    <div className="blob-actions">
      {bookingEnabled && <button className="btn CTA_btn" data-booking-trigger={!onBook || undefined} onClick={onBook}>Boka bord</button>}
      <LinkComponent href="/aktuellt" className="btn">Tillbaka till aktuellt</LinkComponent>
    </div>
  </main>
}
