import { useEffect } from 'react';

/** Name the browser tab after the page, so several tabs can be told apart. */
export function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Due Check` : 'Due Check';
  }, [title]);
}
