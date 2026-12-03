export default function LoadError({ message = 'Kunde inte ladda innehållet.', retryHref, stale = false }) {
  if (stale) {
    return <p className="load-error" role="status">Senast hämtat innehåll visas. Källan är tillfälligt otillgänglig.</p>
  }

  return (
    <div className="load-error" role="alert">
      <p>{message}</p>
      {retryHref
        ? <a className="btn" href={retryHref}>Försök igen</a>
        : <button className="btn" onClick={() => window.location.reload()}>Försök igen</button>}
    </div>
  )
}
