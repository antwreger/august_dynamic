import HittaOss from './HittaOss'
import footerImage from '../images/bust_2.webp'

export function Footer({ hours, liveHours = true, contact, contactLinks = true, hoursStatus }) {
  return (
    <footer>
      <HittaOss initialHours={hours} liveHours={liveHours} contact={contact} contactLinks={contactLinks} hoursStatus={hoursStatus} />
      <div className="image-overlay">
        <img
          src={(footerImage.src || footerImage)}
          loading="lazy"
          className="findus-img"
          alt="August Bistro interiör"
        />
      </div>
      <div className="footer">
        <p className="footer_CTA">© {new Date().getFullYear()} August Bistro</p>
        {/* <p className="footer_CTA_Right">by <a href="https://atreb.se" target="_blank" rel="noopener noreferrer">A3B</a></p> */}
      </div>
    </footer>
  )
}

export default Footer
