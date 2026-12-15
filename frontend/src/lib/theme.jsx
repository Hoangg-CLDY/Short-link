/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { prefersReducedMotion } from './motion';

const ThemeContext = createContext(null);

const read = () => {
  try {
    return localStorage.getItem('theme') || 'system';
  } catch {
    return 'system';
  }
};

const DARK_QUERY = '(prefers-color-scheme: dark)';
const subscribeSystem = (cb) => {
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
const systemIsDark = () => window.matchMedia(DARK_QUERY).matches;

function apply(resolved) {
  const root = document.documentElement;
  if (root.dataset.theme === resolved) return;
  const swap = () => {
    root.dataset.theme = resolved;
  };
  // Chuyển màu mượt bằng View Transitions nếu trình duyệt hỗ trợ, nếu không thì đổi màu có transition
  if (document.startViewTransition && !prefersReducedMotion()) {
    document.startViewTransition(swap);
  } else {
    root.classList.add('theme-fade');
    swap();
    setTimeout(() => root.classList.remove('theme-fade'), 300);
  }
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(read);
  const systemDark = useSyncExternalStore(subscribeSystem, systemIsDark);
  const resolved = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference;

  useEffect(() => {
    apply(resolved);
  }, [resolved]);

  useEffect(() => {
    try {
      localStorage.setItem('theme', preference);
    } catch {
      /* bỏ qua */
    }
  }, [preference]);

  const toggle = useCallback(() => setPreference(resolved === 'dark' ? 'light' : 'dark'), [resolved]);

  return <ThemeContext.Provider value={{ preference, resolved, setPreference, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
