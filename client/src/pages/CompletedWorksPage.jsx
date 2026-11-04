import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import '../completed-works.css';

export function WorksSlider({ works }) {
  const [workIndex, setWorkIndex] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);

  const touch = useRef(null);
  const work = works[workIndex];

  function selectWork(index) {
    setWorkIndex(
      (index + works.length) % works.length,
    );

    setPhotoIndex(0);
  }

  if (!work) {
    return (
      <div className="phnx-works-empty">
        <h2>İlk işlərimiz tezliklə burada.</h2>

        <p>
          Təhvil verilmiş işlərin fotoları bu bölmədə
          paylaşılacaq.
        </p>

        <Link
          className="site-action site-action--outline"
          to="/contact"
        >
          Bizimlə əlaqə saxla ↗
        </Link>
      </div>
    );
  }

  return (
    <section
      className="phnx-works-slider"
      aria-label="Təhvil verilmiş işlər slayderi"
    >
      <div className="phnx-works-controls">
        <p
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          {String(workIndex + 1).padStart(2, '0')}
          {' / '}
          {String(works.length).padStart(2, '0')}
          {' — '}
          {work.title}
        </p>

        <div>
          <button
            type="button"
            aria-label="Əvvəlki iş"
            disabled={works.length < 2}
            onClick={() => selectWork(workIndex - 1)}
          >
            ←
          </button>

          <button
            type="button"
            aria-label="Növbəti iş"
            disabled={works.length < 2}
            onClick={() => selectWork(workIndex + 1)}
          >
            →
          </button>
        </div>
      </div>

      <article
        className="phnx-works-slide"
        key={work.id}
      >
        <div className="phnx-works-gallery">
          <div
            className="phnx-works-photo"
            onTouchStart={(event) => {
              const point = event.touches[0];

              touch.current = point
                ? {
                    x: point.clientX,
                    y: point.clientY,
                  }
                : null;
            }}
            onTouchCancel={() => {
              touch.current = null;
            }}
            onTouchEnd={(event) => {
              const start = touch.current;
              touch.current = null;

              const end = event.changedTouches[0];

              if (
                !start ||
                !end ||
                works.length < 2
              ) {
                return;
              }

              const dx = end.clientX - start.x;
              const dy = end.clientY - start.y;

              if (
                Math.abs(dx) > 60 &&
                Math.abs(dx) > Math.abs(dy)
              ) {
                selectWork(
                  workIndex + (dx < 0 ? 1 : -1),
                );
              }
            }}
          >
            <img
              key={work.images[photoIndex]}
              src={work.images[photoIndex]}
              alt={`${work.title} — foto ${photoIndex + 1}`}
            />
          </div>

          {work.images.length > 1 && (
            <div
              className="phnx-works-thumbnails"
              role="group"
              aria-label="İşin fotoları"
            >
              {work.images.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  aria-label={`Foto ${index + 1}`}
                  aria-pressed={index === photoIndex}
                  onClick={() => setPhotoIndex(index)}
                >
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="phnx-works-copy">
          <p className="eyebrow">
            PHNX / COMPLETED WORK
          </p>

          <h2>{work.title}</h2>

          <p className="phnx-works-description">
            {work.description}
          </p>

          <Link
            className="site-action site-action--gold"
            to="/contact"
          >
            Öz ideyanı bizimlə paylaş ↗
          </Link>
        </div>
      </article>

      {works.length > 1 && (
        <div
          className="phnx-works-dots"
          role="group"
          aria-label="İş seçimi"
        >
          {works.map((item, index) => (
            <button
              key={item.id}
              type="button"
              aria-label={`${index + 1}. ${item.title}`}
              aria-pressed={index === workIndex}
              onClick={() => selectWork(index)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function CompletedWorksPage() {
  const [state, setState] = useState({
    data: [],
    loading: true,
    error: '',
  });

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(
          '/api/completed-works',
          {
            signal: controller.signal,
            cache: 'no-store',
          },
        );

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message || 'İşlər yüklənmədi.',
          );
        }

        if (!controller.signal.aborted) {
          setState({
            data: result.data,
            loading: false,
            error: '',
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            data: [],
            loading: false,
            error: error.message,
          });
        }
      }
    }

    load();

    return () => controller.abort();
  }, [attempt]);

  return (
    <div className="phnx-works-page">
      <nav
        className="phnx-works-breadcrumbs"
        aria-label="Səhifə yolu"
      >
        <Link to="/">Ana səhifə</Link>
        <span aria-hidden="true">/</span>

        <Link to="/about">Haqqımızda</Link>
        <span aria-hidden="true">/</span>

        <span aria-current="page">
          Təhvil verilmiş işlər
        </span>
      </nav>

      <header className="phnx-works-heading">
        <p className="eyebrow">
          PHOENIX FORGE / PORTFOLİO
        </p>

        <h1>Təhvil verilmiş işlər.</h1>

        <p>
          İdeyadan hazır görünüşə. Tamamladığımız
          fərdi dizayn işlərini kəşf et.
        </p>
      </header>

      {state.loading ? (
        <p role="status">İşlər yüklənir...</p>
      ) : state.error ? (
        <div className="phnx-works-empty">
          <p role="alert">{state.error}</p>

          <button
            type="button"
            className="site-action site-action--outline"
            onClick={() => {
              setState({
                data: [],
                loading: true,
                error: '',
              });

              setAttempt((value) => value + 1);
            }}
          >
            Yenidən yoxla
          </button>
        </div>
      ) : (
        <WorksSlider
          key={attempt}
          works={state.data}
        />
      )}
    </div>
  );
}