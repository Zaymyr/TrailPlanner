"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { SupporterPreviewCard } from "./SupporterPreviewCard";

type RaceBookPhoneMockupProps = {
  /** Wrapper sizing classes (max width, alignment). */
  className?: string;
  /** Adds the overlapping Livret supporter card (organizer page). */
  showSupporterCard?: boolean;
};

export function RaceBookPhoneMockup({
  className = "mx-auto w-full max-w-[260px]",
  showSupporterCard = false,
}: RaceBookPhoneMockupProps) {
  const [isHeroVideoPlaying, setIsHeroVideoPlaying] = useState(true);
  const heroVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotionPreference = () => {
      if (reducedMotion.matches) {
        heroVideoRef.current?.pause();
        setIsHeroVideoPlaying(false);
      }
    };
    syncMotionPreference();
    reducedMotion.addEventListener("change", syncMotionPreference);
    return () => reducedMotion.removeEventListener("change", syncMotionPreference);
  }, []);

  const toggleHeroVideo = () => {
    const video = heroVideoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => setIsHeroVideoPlaying(false));
    } else {
      video.pause();
    }
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative overflow-hidden rounded-[2.2rem] border border-foreground/10 bg-foreground p-2.5 shadow-2xl shadow-[rgba(45,80,22,0.22)]">
        <div className="flex items-center justify-between px-3 py-2 text-background">
          <div>
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-background/60">Aperçu réel</p>
            <p className="text-sm font-semibold">Trail TST</p>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-background/10 px-2.5 py-1 text-[0.68rem] font-medium">
            <span className="h-1.5 w-1.5 rounded-full bg-pace-accent-olive" />
            Livret coureur
          </span>
        </div>
        <div className="relative aspect-[540/1212] overflow-hidden rounded-[1.55rem] bg-card">
          <Image
            src="/landing/organisateurs/racebook-demo-poster.webp"
            alt="Aperçu du Livret coureur Trail TST affichant le matériel obligatoire de l’Ultra des Cimes"
            fill
            priority
            sizes="(min-width: 1024px) 290px, (min-width: 768px) 260px, 280px"
            className="object-cover"
          />
          <video
            ref={heroVideoRef}
            className="absolute inset-0 h-full w-full object-cover"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/landing/organisateurs/racebook-demo-poster.webp"
            aria-label="Démonstration du Livret coureur Trail TST : matériel, dossard, course et accès, puis retour au catalogue"
            onPlay={() => setIsHeroVideoPlaying(true)}
            onPause={() => setIsHeroVideoPlaying(false)}
          >
            <source src="/landing/organisateurs/racebook-demo.mp4" type="video/mp4" />
          </video>
          <button
            type="button"
            onClick={toggleHeroVideo}
            className="absolute bottom-3 right-3 inline-flex min-h-9 items-center justify-center rounded-full border border-white/30 bg-foreground/75 px-3 text-xs font-semibold text-white shadow-lg backdrop-blur transition hover:bg-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label={isHeroVideoPlaying ? "Mettre en pause la démonstration" : "Lire la démonstration"}
          >
            {isHeroVideoPlaying ? "Pause" : "Lire"}
          </button>
        </div>
      </div>

      {showSupporterCard ? <SupporterPreviewCard className="absolute -bottom-6 -left-6 w-[64%] sm:-left-12 md:-left-16" /> : null}
    </div>
  );
}
