import instagram from '../assets/bi_instagram.png'
import facebook from '../assets/ic_baseline-facebook.png'
import youtube from '../assets/youtube.png'
import twitch from '../assets/twitch.png'
import './Footer.css'

const socialLinks = [
  {
    label: 'LSAC on Instagram',
    icon: instagram,
    width: 57,
    height: 57,
    url: 'https://www.instagram.com/lsacbucuresti/',
  },
  {
    label: 'LSAC on Facebook',
    icon: facebook,
    width: 64,
    height: 64,
    url: 'https://www.facebook.com/LsacBucuresti/?locale=ro_RO',
  },
  {
    label: 'LSAC on YouTube',
    icon: youtube,
    width: 61,
    height: 44,
    url: 'https://www.youtube.com/user/LSACBucuresti',
  },
  {
    label: 'LSAC on Twitch',
    icon: twitch,
    width: 55,
    height: 62,
    url: 'https://www.twitch.tv/lsac_bucuresti?lang=ro',
  },
]

export default function Footer({ className = '' }) {
  return (
    <footer className={`site-footer ${className}`.trim()}>
      <nav aria-label="LSAC social media">
        <ul className="site-footer-links">
          {socialLinks.map(({ label, icon, width, height, url }) => (
            <li key={label}>
              <a href={url}>
                <img
                  src={icon}
                  alt={label}
                  style={{ '--icon-width': width, '--icon-height': height }}
                />
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  )
}
