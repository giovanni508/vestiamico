'use client';
// Logica dei video muti in loop, condivisa da LoopVideo e dalla griglia delle collezioni:
// si caricano solo a pagina caricata e quando entrano nello schermo, si fermano quando escono,
// non partono da soli con prefers-reduced-motion o risparmio dati. Il pulsante di pausa lo mette chi usa il hook.
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { VideoAsset } from '@/lib/content';

// Le sorgenti si aggiungono solo quando il video deve partire (come nella hero): un <video> con <source>
// già nel markup può trattenere l'evento load della pagina (WebKit lo trattiene anche con preload="none").
function attachSources(v: HTMLVideoElement, video: VideoAsset) {
  if (v.querySelector('source')) return;
  const webm = document.createElement('source');
  webm.src = video.webm;
  webm.type = 'video/webm';
  const mp4 = document.createElement('source');
  mp4.src = video.mp4;
  mp4.type = 'video/mp4';
  v.append(webm, mp4);
}

export function useLoopVideo(ref: RefObject<HTMLVideoElement | null>, video: VideoAsset) {
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reduce || saveData) {
      pausedRef.current = true;
      const id = window.setTimeout(() => setPaused(true), 0);
      return () => window.clearTimeout(id);
    }
    // il primo caricamento parte solo a pagina caricata, per non rubare banda né ritardare il motion layer
    let loaded = false;
    let visible = false;
    let pageLoaded = document.readyState === 'complete';
    const start = () => {
      if (loaded || !visible || !pageLoaded) return;
      loaded = true;
      attachSources(v, video);
      v.preload = 'auto';
      v.load();
      if (!pausedRef.current) v.play().catch(() => {});
    };
    const onLoad = () => {
      pageLoaded = true;
      start();
    };
    if (!pageLoaded) window.addEventListener('load', onLoad, { once: true });
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) v.pause();
        else if (!loaded) start();
        else if (!pausedRef.current) v.play().catch(() => {});
      },
      { rootMargin: '200px 0px' },
    );
    io.observe(v);
    return () => {
      io.disconnect();
      window.removeEventListener('load', onLoad);
    };
  }, [ref, video]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    if (next) v.pause();
    else {
      if (v.readyState === 0) {
        attachSources(v, video);
        v.load();
      }
      v.play().catch(() => {});
    }
  };

  return { paused, toggle };
}
