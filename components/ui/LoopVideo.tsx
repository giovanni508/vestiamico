'use client';
// Video muto in loop: si carica solo quando entra nello schermo, si ferma quando esce,
// ha un pulsante di pausa e non parte da solo con prefers-reduced-motion o risparmio dati.
import { useRef } from 'react';
import Image from 'next/image';
import type { VideoAsset } from '@/lib/content';
import { useLoopVideo } from './useLoopVideo';

type Props = { video: VideoAsset; label: string; className?: string; sizes?: string; priority?: boolean };

// il poster è un'immagine ottimizzata sotto al video: a bassa priorità, tranne quando apre la pagina

export function LoopVideo({ video, label, className = '', sizes = '(min-width: 64rem) 34vw, 90vw', priority = false }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const { paused, toggle } = useLoopVideo(ref, video);

  return (
    <div className={`loop-video ${className}`}>
      <Image src={video.poster} alt="" fill sizes={sizes} quality={60} priority={priority} fetchPriority={priority ? 'high' : 'low'} className="loop-video-poster" />
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        className="loop-video-el"
        onPlaying={(e) => e.currentTarget.classList.add('is-playing')}
      />
      <LoopVideoButton paused={paused} onToggle={toggle} />
    </div>
  );
}

export function LoopVideoButton({ paused, onToggle, className = '' }: { paused: boolean; onToggle: () => void; className?: string }) {
  return (
    <button type="button" className={`loop-video-btn ${className}`} onClick={onToggle} aria-pressed={paused}>
      <span className="hero-pause-icon" aria-hidden="true" data-paused={paused} />
      <span className="sr-only">{paused ? 'Riproduci il video' : 'Metti in pausa il video'}</span>
    </button>
  );
}
