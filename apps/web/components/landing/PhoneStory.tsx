"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import "../motion/motion.css";
import { Reveal } from "../motion/Reveal";
import type { LivretDemoView } from "./livret-demo-views";

type PhoneStoryProps = {
  views: LivretDemoView[];
};

const frameClassName = "overflow-hidden rounded-[1.75rem] border-[6px] border-foreground bg-background shadow-2xl shadow-[rgba(45,80,22,0.22)]";

/**
 * Scroll-driven tour of the Livret coureur. On large screens the phone stays pinned while the
 * chapters scroll past and its screen follows the chapter crossing the middle of the viewport;
 * on small screens each chapter carries its own screen. All copy is in the server HTML.
 */
export function PhoneStory({ views }: PhoneStoryProps) {
  const [active, setActive] = useState(0);
  const [live, setLive] = useState(false);
  const stepRefs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return undefined;
    setLive(true);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        });
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    stepRefs.current.forEach((step) => step && observer.observe(step));
    return () => observer.disconnect();
  }, [views.length]);

  return (
    <div className="pm-story grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(260px,320px)] lg:gap-16 xl:gap-24" data-live={live ? "true" : undefined}>
      <ol className="relative space-y-14 lg:space-y-0">
        <span aria-hidden="true" className="absolute bottom-[36svh] left-[11px] top-[36svh] hidden border-l-2 border-dotted border-brand-border lg:block" />
        {views.map((view, index) => (
          <li
            key={view.key}
            ref={(element) => {
              stepRefs.current[index] = element;
            }}
            data-index={index}
            data-active={active === index}
            className="pm-story-step relative lg:flex lg:min-h-[72svh] lg:items-center lg:pl-14"
          >
            <span
              aria-hidden="true"
              className="pm-story-marker absolute left-0 top-1/2 hidden h-6 w-6 -translate-y-1/2 rounded-full border-2 border-brand bg-background lg:block"
            />
            <div className="max-w-xl">
              <p className="text-sm font-semibold text-brand">{view.label}</p>
              <h3 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-3xl lg:text-4xl">{view.title}</h3>
              <p className="mt-3 text-base leading-7 text-muted-foreground sm:text-lg">{view.description}</p>
              <Reveal variant="scale" className="mx-auto mt-6 w-[60vw] max-w-[250px] lg:hidden">
                <div className={`relative aspect-[9/13] ${frameClassName}`}>
                  <Image src={view.image} alt={view.imageAlt} fill sizes="(min-width: 1024px) 1px, 60vw" className="object-cover object-top" />
                </div>
              </Reveal>
            </div>
          </li>
        ))}
      </ol>

      <div className="hidden lg:block">
        <div className="sticky top-[calc((100svh-min(78svh,660px))/2)]">
          <div className={`relative mx-auto aspect-[712/1600] h-[min(78svh,660px)] ${frameClassName}`}>
            {views.map((view, index) => (
              <Image
                key={view.key}
                src={view.image}
                alt={view.imageAlt}
                fill
                sizes="(min-width: 1024px) 300px, 1px"
                data-active={active === index}
                className="pm-story-shot object-cover object-top"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
