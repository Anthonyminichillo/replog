import { useCallback, useEffect, useRef } from 'react';

/**
 * Moves keyboard focus to an element after React has re-rendered.
 *
 * When an action removes the button that was just pressed (Edit, Delete,
 * Remove Set...), the browser drops focus back to the top of the page.
 * Call the returned function with a CSS selector, and once the next render
 * has finished, focus moves to the matching element instead.
 *
 * Pass ready = false while a component is showing a loading state, so the
 * focus waits until the real content is back on the page.
 */
function useFocusAfterRender(ready = true) {
  const pendingSelector = useRef(null);

  useEffect(() => {
    if (!pendingSelector.current || !ready) {
      return;
    }

    const element = document.querySelector(pendingSelector.current);
    pendingSelector.current = null;
    element?.focus();
  });

  return useCallback((selector) => {
    pendingSelector.current = selector;
  }, []);
}

export default useFocusAfterRender;
