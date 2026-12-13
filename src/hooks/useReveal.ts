import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** Adds `.in` to any `.reveal` element as it enters the viewport. */
export function useReveal() {
  const { pathname } = useLocation();
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }),
      { threshold: 0.08, rootMargin: '0px 0px -6% 0px' },
    );
    els.forEach((e) => io.observe(e));
    const t = setTimeout(() => {
      document.querySelectorAll<HTMLElement>('.reveal:not(.in)').forEach((e) => io.observe(e));
    }, 400);
    return () => { clearTimeout(t); io.disconnect(); };
  });
  return pathname;
}
