import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

const CatalogContext = createContext(null);

export function categoryPath(categories, categoryId) {
  const categoryMap = new Map(
    categories.map((category) => [
      category.id,
      category,
    ]),
  );

  const result = [];
  const visited = new Set();

  let current = categoryMap.get(categoryId);

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    result.unshift(current);

    current = categoryMap.get(current.parent_id);
  }

  return result;
}

export function orderedCategories(categories) {
  const result = [];

  function walk(parentId, depth) {
    const children = categories
      .filter(
        (category) => category.parent_id === parentId,
      )
      .sort(
        (first, second) =>
          first.sort_order - second.sort_order ||
          first.id - second.id,
      );

    children.forEach((category) => {
      result.push({
        ...category,
        depth,

        label: categoryPath(categories, category.id)
          .map((item) => item.name)
          .join(' / '),
      });

      walk(category.id, depth + 1);
    });
  }

  walk(null, 0);

  return result;
}

export function CatalogProvider({ children }) {
  const [attempt, setAttempt] = useState(0);

  const [state, setState] = useState({
    loading: true,
    categories: [],
    error: '',
  });

  useEffect(() => {
    const controller = new AbortController();

    async function loadCategories() {
      setState((previous) => ({
        ...previous,
        loading: true,
        error: '',
      }));

      try {
        const response = await fetch('/api/categories', {
          signal: controller.signal,
        });

        const contentType =
          response.headers.get('content-type');

        if (!contentType?.includes('application/json')) {
          throw new Error(
            'Kateqoriya API-si əlçatan deyil.',
          );
        }

        const body = await response.json();

        if (!response.ok) {
          throw new Error(
            body.message || 'Kateqoriyalar yüklənmədi.',
          );
        }

        if (!Array.isArray(body.data)) {
          throw new Error(
            'Kateqoriya məlumatları düzgün deyil.',
          );
        }

        if (!controller.signal.aborted) {
          setState({
            loading: false,
            categories: body.data,
            error: '',
          });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            loading: false,
            categories: [],
            error: error.message,
          });
        }
      }
    }

    loadCategories();

    return () => controller.abort();
  }, [attempt]);

  function reload() {
    setAttempt((previous) => previous + 1);
  }

  return (
    <CatalogContext.Provider
      value={{
        ...state,
        reload,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCategories() {
  const context = useContext(CatalogContext);

  if (!context) {
    throw new Error('CatalogProvider is required.');
  }

  return context;
}