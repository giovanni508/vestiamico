'use client';
// Griglia asimmetrica filtrabile per categoria (categorie reali del negozio). Il cambio filtro
// usa GSAP Flip: i capi rimasti scivolano al loro posto, gli altri escono. Nessun prezzo.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LazyImage } from '@/components/ui/LazyImage';
import { LoopVideoButton } from '@/components/ui/LoopVideo';
import { useLoopVideo } from '@/components/ui/useLoopVideo';
import type { Flip as FlipType } from 'gsap/Flip';
import { useMotion, inView, getMotion } from '@/lib/motion';
import type { ImageAsset, VideoAsset } from '@/lib/content';

// image è la foto, o la locandina quando il capo è un video
type Item = { key: string; category: string; alt: string; image: ImageAsset; href: string; video?: VideoAsset };

export function CollectionGrid({ id, categories, items }: { id: string; categories: string[]; items: Item[] }) {
  const [active, setActive] = useState<string>('Tutto');
  const grid = useRef<HTMLUListElement>(null);
  const flipState = useRef<ReturnType<typeof FlipType.getState> | null>(null);
  const flip = useRef<typeof FlipType | null>(null);
  const entrances = useRef<gsap.core.Tween[]>([]);

  const select = (cat: string) => {
    if (cat === active) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // gli ingressi dei capi non ancora scorsi restano "in attesa" (ritagliati e spostati): vanno chiusi
    // prima di leggere le posizioni per Flip, altrimenti un capo resta fuori posto e invisibile
    const gsap = getMotion()?.gsap;
    entrances.current.forEach((t) => {
      const targets = t.targets();
      t.scrollTrigger?.kill(); // uccide anche il tween: lo stato iniziale resta scritto inline
      t.kill();
      gsap?.set(targets, { clearProps: 'clipPath,transform' });
    });
    entrances.current = [];
    if (!reduce && grid.current && flip.current) {
      const targets = grid.current.querySelectorAll('[data-flip]');
      // le posizioni si leggono anche a metà di un passaggio precedente, che poi viene chiuso: il nuovo riparte da lì
      flipState.current = flip.current.getState(targets);
      flip.current.killFlipsOf(targets, true);
    }
    setActive(cat);
  };

  // Flip (solo in questa pagina) arriva insieme al motion layer
  useMotion(({ gsap }) => {
    let cancelled = false;
    import('gsap/Flip').then(({ Flip }) => {
      if (cancelled) return;
      gsap.registerPlugin(Flip);
      flip.current = Flip;
    });
    return () => {
      cancelled = true;
    };
  });

  // dopo il render: anima il passaggio dallo stato precedente. Non sta in un contesto useMotion: a ogni
  // cambio filtro il contesto verrebbe annullato e riporterebbe i capi a posizioni vecchie (capo fuori posto)
  useEffect(() => {
    const state = flipState.current;
    const Flip = flip.current;
    const gsap = getMotion()?.gsap;
    if (!state || !Flip || !gsap || !grid.current) return;
    flipState.current = null;
    Flip.from(state, {
      duration: 0.8,
      ease: 'sartoria',
      absolute: true,
      scale: true,
      onEnter: (els) => gsap.fromTo(els, { autoAlpha: 0, scale: 0.92 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: 'sartoria' }),
      onLeave: (els) => gsap.to(els, { autoAlpha: 0, scale: 0.92, duration: 0.35, ease: 'uscita' }),
    });
  }, [active]);

  // ingresso a cascata quando la griglia entra nello schermo
  useMotion(
    ({ gsap }) => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.utils.toArray<HTMLElement>('[data-flip]', grid.current).forEach((el) => {
          if (inView(el)) return;
          entrances.current.push(
            gsap.from(el, {
              clipPath: 'inset(100% 0% 0% 0%)',
              y: 40,
              duration: 1.1,
              ease: 'expo.out',
              scrollTrigger: { trigger: el, start: 'top 92%', once: true },
            }),
          );
        });
      });
      return () => {
        entrances.current = [];
        mm.revert();
      };
    },
    { scope: grid },
  );

  const visible = items.filter((it) => active === 'Tutto' || it.category === active);
  const count = visible.length;

  return (
    <div className="collection">
      <div className="collection-filter" role="group" aria-label="Filtra per categoria">
        {['Tutto', ...categories].map((c) => (
          <button key={c} type="button" className="filter-chip" aria-pressed={active === c} onClick={() => select(c)}>
            {c}
          </button>
        ))}
        <p className="collection-count t-small muted" aria-live="polite">
          {count} {count === 1 ? 'capo' : 'capi'}
        </p>
      </div>
      <ul ref={grid} className="collection-grid" id={`${id}-griglia`}>
        {items.map((it, i) => {
          const shown = active === 'Tutto' || it.category === active;
          const className = `collection-item ci-${i % 7}`;
          return it.video ? (
            <VideoItem key={it.key} item={it} video={it.video} className={className} hidden={!shown} />
          ) : (
            <li key={it.key} data-flip className={className} hidden={!shown}>
              <ItemLink item={it} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ItemLink({ item, children }: { item: Item; children?: ReactNode }) {
  return (
    <a href={item.href} target="_blank" rel="noopener noreferrer" className="collection-link" data-cursor="Scrivici">
      <span className="collection-frame">
        <LazyImage
          src={item.image.src}
          alt={item.alt}
          fill
          sizes="(min-width: 64rem) 33vw, (min-width: 40rem) 50vw, 100vw"
          quality={75}
          className="object-cover"
        />
        {children}
      </span>
      <span className="collection-meta">
        <span className="collection-cat font-misura">{item.category}</span>
        <span className="collection-ask">Chiedi su WhatsApp</span>
      </span>
      <span className="sr-only"> (si apre WhatsApp in una nuova scheda)</span>
    </a>
  );
}

// Capo in video: la locandina resta sotto finché il video non parte. Il pulsante di pausa sta fuori
// dal link (un pulsante dentro un link non è valido) ed è posato sull'angolo della cornice.
function VideoItem({ item, video, className, hidden }: { item: Item; video: VideoAsset; className: string; hidden: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const { paused, toggle } = useLoopVideo(ref, video);
  return (
    <li data-flip className={`${className} collection-item--video`} hidden={hidden}>
      <ItemLink item={item}>
        <video ref={ref} muted loop playsInline preload="none" aria-hidden="true" className="loop-video-el" onPlaying={(e) => e.currentTarget.classList.add('is-playing')} />
      </ItemLink>
      <LoopVideoButton paused={paused} onToggle={toggle} className="collection-video-btn" />
    </li>
  );
}
