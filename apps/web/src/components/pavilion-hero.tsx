'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { PavilionPoster } from './static-hero';

const PavilionScene = dynamic(() => import('./pavilion-scene'), {
  ssr: false,
  loading: () => null,
});

export function PavilionHero() {
  const figureRef = useRef<HTMLElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [inView, setInView] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1200px)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateEligibility = () => {
      if (!desktop.matches || reducedMotion.matches) {
        setShouldLoad(false);
        setInView(false);
        setSceneReady(false);
        return;
      }
      if (figureRef.current) {
        const bounds = figureRef.current.getBoundingClientRect();
        const nearViewport = bounds.bottom >= -120 && bounds.top <= window.innerHeight + 120;
        if (nearViewport) setShouldLoad(true);
        setInView(!document.hidden && nearViewport);
      }
      if (figureRef.current && !('IntersectionObserver' in window)) {
        setShouldLoad(true);
        setInView(true);
      }
    };
    updateEligibility();
    desktop.addEventListener('change', updateEligibility);
    reducedMotion.addEventListener('change', updateEligibility);

    const figure = figureRef.current;
    const observer =
      figure && 'IntersectionObserver' in window
        ? new IntersectionObserver(
            ([entry]) => {
              if (!entry) return;
              if (entry.isIntersecting) {
                if (desktop.matches && !reducedMotion.matches) setShouldLoad(true);
                setInView(!document.hidden);
              } else {
                setInView(false);
              }
            },
            { rootMargin: '120px', threshold: 0.01 },
          )
        : null;
    if (figure) observer?.observe(figure);

    const onVisibility = () => {
      const bounds = figure?.getBoundingClientRect();
      setInView(
        !document.hidden &&
          Boolean(bounds && bounds.bottom >= -120 && bounds.top <= window.innerHeight + 120),
      );
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer?.disconnect();
      desktop.removeEventListener('change', updateEligibility);
      reducedMotion.removeEventListener('change', updateEligibility);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const showScene = shouldLoad && !sceneFailed;

  return (
    <figure className={`hero-art pavilion-art${sceneReady ? ' scene-ready' : ''}`} ref={figureRef}>
      <PavilionPoster />
      {showScene && (
        <div
          className={`pavilion-live${sceneReady ? ' is-ready' : ''}`}
          aria-hidden="true"
          data-testid="pavilion-live"
        >
          <PavilionScene
            active={inView}
            onReady={() => setSceneReady(true)}
            onFailure={() => setSceneFailed(true)}
          />
        </div>
      )}
      <figcaption>
        <span>01 / THE PAVILION</span>
        <span>Illustrative architectural study</span>
      </figcaption>
    </figure>
  );
}
