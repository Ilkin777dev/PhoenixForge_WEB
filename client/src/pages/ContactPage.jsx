import { Link } from 'react-router';

import ContactCta from '../components/ContactCta.jsx';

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

export default function ContactPage() {
  return (
    <div className="phnx-contact-page">
      <nav
        className="phnx-contact-breadcrumbs"
        aria-label="Səhifə yolu"
      >
        <Link to="/">Ana səhifə</Link>

        <span aria-hidden="true">/</span>

        <span aria-current="page">
          Əlaqə
        </span>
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

              <strong>
                +994-55-555-55-55
              </strong>

              <small>Zəng et ↗</small>
            </a>

            <a
              className="phnx-contact-method"
              href="https://www.instagram.com/phnx.forge/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>INSTAGRAM</span>

              <strong>@phnx.forge</strong>

              <small>Mesaj göndər ↗</small>
            </a>
          </div>
        }
      />
    </div>
  );
}