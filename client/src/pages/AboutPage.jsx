import { useEffect, useState } from 'react';

import AboutContent from '../components/AboutContent.jsx';

import { aboutDefault } from '../../../shared/about-defaults.mjs';

export default function AboutPage() {
  const [document, setDocument] = useState(aboutDefault);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch('/api/site/pages/about', {
          cache: 'no-store',
          signal: controller.signal,
        });

        // Страница ещё не опубликована через редактор:
        // показываем её исходное содержимое.
        if (response.status === 404) {
          if (!controller.signal.aborted) {
            setDocument(aboutDefault);
            setError('');
          }

          return;
        }

        if (!response.ok) {
          throw new Error('Səhifə məlumatları yenilənmədi.');
        }

        const result = await response.json();

        if (!Array.isArray(result.document?.blocks)) {
          throw new Error('Səhifə məlumatları düzgün deyil.');
        }

        if (!controller.signal.aborted) {
          setDocument(result.document);
          setError('');
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.message);
        }
      }
    }

    load();

    return () => controller.abort();
  }, [attempt]);

  return (
    <>
      {error && (
        <div role="alert">
          <p>{error}</p>

          <button
            type="button"
            className="site-action site-action--outline"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Yenidən yoxla
          </button>
        </div>
      )}

      <AboutContent document={document} />
    </>
  );
}