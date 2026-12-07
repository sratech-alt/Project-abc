'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { cn } from '@/lib/cn';
import { site } from '@/lib/site';
import { isTheme, LIGHT_QUERY, THEME_STORAGE_KEY, type Theme } from '@/lib/theme';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(LIGHT_QUERY);
  const observer = new MutationObserver(onChange);
  media.addEventListener('change', onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    media.removeEventListener('change', onChange);
    observer.disconnect();
  };
}

function currentTheme(): Theme {
  const pinned = document.documentElement.dataset.theme;
  if (isTheme(pinned)) return pinned;
  return window.matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark';
}

function applyTheme(theme: Theme) {
  const freeze = document.createElement('style');
  freeze.textContent = '*,*::before,*::after{transition:none!important}';
  document.head.appendChild(freeze);
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
  void document.body.offsetHeight;
  requestAnimationFrame(() => freeze.remove());
}

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore<Theme | null>(subscribe, currentTheme, () => null);

  useEffect(() => {
    if (!theme || !isTheme(document.documentElement.dataset.theme)) return;
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', site.themeColor[theme]);
  }, [theme]);

  return (
    <button
      type="button"
      aria-label="Dark theme"
      aria-pressed={theme ? theme === 'dark' : undefined}
      onClick={() => applyTheme(currentTheme() === 'light' ? 'dark' : 'light')}
      className={cn(
        'inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line-strong/70 bg-panel/60 text-fg transition-colors duration-200 hover:border-accent/60 hover:text-accent',
        className,
      )}
    >
      <Sun className="size-5 light:hidden" aria-hidden="true" />
      <Moon className="hidden size-5 light:block" aria-hidden="true" />
    </button>
  );
}
