import { Link } from 'react-router';

import '../about-page.css';

const directions = [
  {
    number: '01',
    title: 'PAINTJOB',

    text:
      'Ov və Airsoft, elektronika və idman əşyaları ' +
      'üçün rəng və naxış istiqamətləri. Mono, Combo ' +
      'və Camo seçimlərindən öz üslubuna uyğun ilham tap.',

    url: '/catalog/category/paintjob',
  },

  {
    number: '02',
    title: 'EXTERNAL TUNING',

    text:
      'CQB, Field və Recon bölmələrində xarici görünüş ' +
      'üçün seçimləri kəşf et. Bəyəndiyin konseptin ' +
      'avadanlığına uyğunluğunu bizimlə dəqiqləşdir.',

    url: '/catalog/category/external-tuning',
  },

  {
    number: '03',
    title: 'SHOP',

    text:
      'Airsoft, poster və 3D çap bölmələrinə bir yerdən bax. ' +
      'Məhsulun detalları və mövcudluğu barədə məlumat ' +
      'almaq üçün bizimlə əlaqə saxla.',

    url: '/catalog/category/shop',
  },
];

const advantages = [
  {
    number: '01',
    title: 'İdeyana uyğun yanaşma',

    text:
      'Hazır konseptlə müraciət edə və ya öz rənglərini, ' +
      'istədiyin naxışı və ilham aldığın nümunələri ' +
      'paylaşa bilərsən.',
  },

  {
    number: '02',
    title: 'Seçim üçün aydın struktur',

    text:
      'Kataloq istiqamətlərə və alt bölmələrə ayrılıb. ' +
      'Marağını çəkən dizaynları tapmaq və müxtəlif ' +
      'yanaşmaları müqayisə etmək rahatdır.',
  },

  {
    number: '03',
    title: 'Rəngləri 3D-də sına',

    text:
      'Saytdakı AR-15 modeli üzərində rəng birləşmələrini ' +
      'yoxla. Üçrəngli kamuflyaj palitrası ilə istədiyin ' +
      'görünüşü daha aydın ifadə et.',
  },

  {
    number: '04',
    title: 'Birbaşa ünsiyyət',

    text:
      'Saytdakı forma və ya Instagram vasitəsilə bizə yaz. ' +
      'Tətbiq imkanı, işin həcmi və qiymət barədə ' +
      'detalları birlikdə dəqiqləşdirək.',
  },
];

const steps = [
  {
    title: 'İlhamını paylaş',

    text:
      'Bəyəndiyin rəngləri, nümunələri və ya ' +
      'kataloqdakı konsepti seç.',
  },

  {
    title: 'Detalları dəqiqləşdir',

    text:
      'Əşyanı, istədiyin görünüşü və tətbiq ' +
      'imkanını bizimlə müzakirə et.',
  },

  {
    title: 'Konsepti razılaşdır',

    text:
      'Dizayn, işin həcmi, müddət və qiymət ' +
      'barədə razılığa gələk.',
  },
];

export default function AboutPage() {
  return (
    <div className="phnx-about-page">
      <nav
        className="phnx-about-breadcrumbs"
        aria-label="Səhifə yolu"
      >
        <Link to="/">Ana səhifə</Link>

        <span aria-hidden="true">/</span>

        <span aria-current="page">
          Haqqımızda
        </span>
      </nav>

      <section
        className="phnx-about-hero"
        aria-labelledby="about-page-title"
      >
        <div className="phnx-about-hero-copy">
          <p className="phnx-about-eyebrow">
            PHOENIX FORGE / HAQQIMIZDA
          </p>

          <h1 id="about-page-title">
            Sənin ideyan.
            <br />
            <span>Sənin üslubun.</span>
          </h1>

          <p className="phnx-about-lead">
            PHOENIX FORGE fərdi görünüş və dizayn
            üzərində qurulan brenddir. Airsoft
            avadanlıqları, elektronika və idman
            əşyaları üçün rəng və naxış seçimlərini
            bir araya gətiririk.
          </p>

          <p>
            Hazır konseptlərdən ilhamlana və ya öz
            istədiyin görünüşlə müraciət edə bilərsən.
            Məqsədimiz seçdiyin əşyanın görünüşündə
            sənin xarakterini əks etdirməkdir.
          </p>

          <div className="phnx-about-actions">
            <Link
              className="site-action site-action--gold"
              to="/catalog"
            >
              Kataloqu kəşf et ↗
            </Link>

            <Link
              className="site-action site-action--outline"
              to="/studio"
            >
              3D-də rəngləri sına
            </Link>
          </div>

          <div className="phnx-about-tags">
            <span>FƏRDİ DİZAYN</span>
            <span>PAINTJOB</span>
            <span>EXTERNAL TUNING</span>
          </div>
        </div>

        <figure className="phnx-about-hero-photo">
          <img
            src="/brand/about-background.jpg"
            alt="Taktiki geyim və avadanlıqlarda təbii rəng palitrası"
          />

          <figcaption>
            RƏNG / XARAKTER / DETAL
          </figcaption>
        </figure>
      </section>

      <section
        className="phnx-about-section"
        aria-labelledby="about-approach-title"
      >
        <div className="phnx-about-section-heading">
          <p className="phnx-about-eyebrow">
            BİZİM YANAŞMAMIZ
          </p>

          <h2 id="about-approach-title">
            Görünüş bir detaldan başlayır.
          </h2>
        </div>

        <div className="phnx-about-story">
          <p>
            Bir rəng, fərqli bir naxış və ya bir neçə
            tonun uyğunluğu əşyanın bütün xarakterini
            dəyişə bilər. Bizim üçün fərdi dizayn bu
            seçimləri bir bütöv görünüşə çevirmək
            deməkdir.
          </p>

          <p>
            Mono, Combo və Camo istiqamətləri fərqli
            vizual yanaşmalar arasında seçim etməyə
            imkan verir. Əsas olan sənin hansı görünüşü
            istədiyini anlamaq və tətbiq imkanını
            əvvəlcədən dəqiqləşdirməkdir.
          </p>
        </div>
      </section>

      <section
        className="phnx-about-section"
        aria-labelledby="about-directions-title"
      >
        <div className="phnx-about-section-heading">
          <p className="phnx-about-eyebrow">
            PHNX / İSTİQAMƏTLƏR
          </p>

          <h2 id="about-directions-title">
            Üç istiqamət. Fərqli seçimlər.
          </h2>
        </div>

        <div className="phnx-about-directions">
          {directions.map((direction) => (
            <article key={direction.number}>
              <span className="phnx-about-number">
                {direction.number}
              </span>

              <h3>{direction.title}</h3>

              <p>{direction.text}</p>

              <Link to={direction.url}>
                Bölməyə bax ↗
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section
        className="phnx-about-section"
        aria-labelledby="about-advantages-title"
      >
        <div className="phnx-about-section-heading">
          <p className="phnx-about-eyebrow">
            NİYƏ PHOENIX FORGE?
          </p>

          <h2 id="about-advantages-title">
            Seçimini asanlaşdıran üstünlüklər.
          </h2>
        </div>

        <div className="phnx-about-advantages">
          {advantages.map((advantage) => (
            <article key={advantage.number}>
              <span className="phnx-about-number">
                {advantage.number}
              </span>

              <div>
                <h3>{advantage.title}</h3>
                <p>{advantage.text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        className="phnx-about-process"
        aria-labelledby="about-process-title"
      >
        <figure className="phnx-about-detail-photo">
          <img
            src="/brand/contact-background.jpg"
            alt="Yaşıl və qum tonlarında kamuflyaj görünüşü"
            loading="lazy"
          />

          <figcaption>
            FƏRDİ GÖRÜNÜŞ ÜÇÜN İLHAM
          </figcaption>
        </figure>

        <div className="phnx-about-process-copy">
          <p className="phnx-about-eyebrow">
            İDEYADAN KONSEPTƏ
          </p>

          <h2 id="about-process-title">
            Birlikdə dəqiqləşdirək.
          </h2>

          <p>
            Başlamaq üçün bütün detalları hazır
            bilməyinə ehtiyac yoxdur. Bir foto,
            rəng palitrası və ya sadəcə istədiyin
            üslub söhbətə başlamaq üçün kifayətdir.
          </p>

          <ol className="phnx-about-steps">
            {steps.map((step, index) => (
              <li key={step.title}>
                <span>
                  {String(index + 1).padStart(2, '0')}
                </span>

                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section
        className="phnx-about-cta"
        aria-labelledby="about-cta-title"
      >
        <div>
          <p className="phnx-about-eyebrow">
            PHNX / LET’S CREATE
          </p>

          <h2 id="about-cta-title">
            Öz ideyanla gəl.
          </h2>

          <p>
            İstədiyin görünüşü bizimlə paylaş və
            detalları birlikdə müzakirə edək.
          </p>
        </div>

        <div className="phnx-about-actions">
          <Link
            className="site-action site-action--gold"
            to="/contact"
          >
            Bizimlə əlaqə saxla ↗
          </Link>

          <a
            className="site-action site-action--outline"
            href="https://www.instagram.com/phnx.forge/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Instagram-da yaz
          </a>
        </div>
      </section>
    </div>
  );
}