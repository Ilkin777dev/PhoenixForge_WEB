import { Link } from 'react-router';

import ContactCta from '../components/ContactCta.jsx';
import { SiteSocials } from '../components/SiteContent.jsx';

import '../contact-page.css';

const contactBlock = {
  title: 'Bizimlə əlaqə saxla.',

  eyebrow: 'PHOENIX FORGE / ƏLAQƏ',

  text:
    'Fərdi dizayn istəyirsən və ya sualın var? ' +
    'Formanı doldur, Instagram-da yaz və ya ' +
    'bizimlə telefon vasitəsilə əlaqə saxla.',

  image: '/brand/contact-background.jpg',
};

function socialAddress(social) {
  try {
    const url = new URL(social.url);

    const hostname = url.hostname.replace(/^www\./i, '');

    const pathname = decodeURIComponent(url.pathname)
      .replace(/\/+$/, '');

    if (
      hostname === 'instagram.com' ||
      hostname === 'tiktok.com'
    ) {
      const username = pathname
        .split('/')
        .filter(Boolean)[0];

      if (username) {
        return `@${username.replace(/^@/, '')}`;
      }
    }

    if (
      url.protocol === 'mailto:' ||
      url.protocol === 'tel:'
    ) {
      return decodeURIComponent(url.pathname);
    }

    return (
      `${hostname}${pathname}${url.search}` ||
      social.label
    );
  } catch {
    return social.label;
  }
}

export default function ContactPage() {
  return (
    <div className="phnx-contact-page">
      <nav
        className="phnx-contact-breadcrumbs"
        aria-label="Səhifə yolu"
      >
        <Link to="/">Ana səhifə</Link>

        <span aria-hidden="true">/</span>

        <span aria-current="page">Əlaqə</span>
      </nav>

      <ContactCta
        block={contactBlock}
        actions={
          <div className="phnx-contact-methods">
            <a
              className="phnx-contact-method"
              href="tel:+994555555555"
            >
              <span>TELEFON</span>

              <strong>+994-55-555-55-55</strong>

              <small>Zəng et ↗</small>
            </a>

            <SiteSocials
              className="phnx-contact-method"
              renderLabel={(social) => (
                <>
                  <span>
                    {social.label.toLocaleUpperCase('az-AZ')}
                  </span>

                  <strong
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {socialAddress(social)}
                  </strong>

                  <small>Keçidə daxil ol ↗</small>
                </>
              )}
            />
          </div>
        }
      />
    </div>
  );
}