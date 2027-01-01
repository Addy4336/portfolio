"use client";

import { usePathname } from "next/navigation";
import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from "react";
import type { CityProject } from "@/lib/districts";
import { askedTier, detectTier, type Tier, type TierResult } from "@/lib/tier";
import { CITY_STANDBY_EVENT, CITY_TIER_EVENT, tellPage, type CityTierDetail } from "./boot";
import { CityBoundary } from "./CityBoundary";

// The whole 3D stack (three, R3F, postprocessing) lives behind this one
// import, so it is never part of the first page load. Both the early prefetch
// and the lazy component go through it, so the bundler emits a single chunk.
const loadScene = () => import("./Scene");
const Scene = lazy(loadScene);

// Outlives a trip to /quick/ (which unmounts the city): 3D that died once is not retried this visit.
let failed = false;

/** `children` is the static backdrop, passed in so it stays server-rendered and out of the JS. */
type Props = { projects: CityProject[]; children: ReactNode };

function onIdle(cb: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(cb, { timeout: 1500 });
  } else {
    setTimeout(cb, 200);
  }
}

/**
 * Runs `cb` once the page has loaded, has actually painted, and the main
 * thread is idle. Waiting for the first paint matters: on a fast connection
 * the page can hydrate before anything is on screen, and creating a WebGL
 * context that early holds up the first frame.
 */
function afterFirstPaint(cb: () => void) {
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    onIdle(cb);
  };
  const waitForPaint = () => {
    if (performance.getEntriesByName("first-contentful-paint").length) return go();
    try {
      const observer = new PerformanceObserver((list) => {
        if (list.getEntriesByName("first-contentful-paint").length) {
          observer.disconnect();
          go();
        }
      });
      observer.observe({ type: "paint", buffered: true });
    } catch {
      go();
    }
    // Background tabs may never paint; don't wait forever.
    setTimeout(go, 3000);
  };
  if (document.readyState === "complete") waitForPaint();
  else window.addEventListener("load", waitForPaint, { once: true });
}

/** Tells the page (CSS and the hero status) which tier it's on. */
function announceTier(tier: Tier) {
  document.documentElement.dataset.tier = String(tier);
  document.documentElement.toggleAttribute("data-off", askedTier() === "0"); // turned off by hand, so it can be turned on again
  document.documentElement.dataset.fx = new URLSearchParams(location.search).get("fx") ?? ""; // ?fx=star is CSS only
  tellPage(new CustomEvent<CityTierDetail>(CITY_TIER_EVENT, { detail: { tier } }));
}

/**
 * No city on /quick/: nothing is downloaded or rendered there. Going there from
 * the city unmounts it (freeing the GPU); going back starts it afresh.
 */
export function Stage(props: Props) {
  return usePathname().startsWith("/quick") ? null : <CityStage {...props} />;
}

/**
 * Fixed, full-screen layer behind the page. The CSS backdrop shows instantly
 * (and is all tier-0 visitors get); the WebGL city fades in over it once the
 * page has painted and the device can handle it (on touch devices, after the
 * first interaction).
 */
function CityStage({ projects, children }: Props) {
  const [tier, setTier] = useState<TierResult | null>(null);
  const [ready, setReady] = useState(false);

  // The 3D died (an error, or the GPU took the context away): the still takes over for this visit.
  const dropToStill = useCallback(() => {
    failed = true;
    announceTier(0);
    setTier((t) => t && { ...t, tier: 0, reason: "3D failed" });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const start = () => {
      if (failed) return announceTier(0);
      // Start downloading the 3D chunk while the GPU check runs, unless this
      // visitor will certainly get the static view.
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!saveData && !reduced && askedTier() !== "0") void loadScene();

      detectTier().then((result) => {
        if (cancelled) return;
        announceTier(result.tier);
        setTier(result);
      });
    };

    // Phones and tablets start the city on the visitor's first scroll, touch
    // or key press: the hero reads instantly and the 3D work never competes
    // with the first paint on a slow CPU. Desktops start it right after paint.
    const touchFirst = window.matchMedia("(pointer: coarse)").matches;
    const forced = askedTier();
    const intents = ["touchstart", "pointerdown", "wheel", "scroll", "keydown"] as const;
    const onIntent = () => {
      intents.forEach((type) => window.removeEventListener(type, onIntent));
      tellPage(new CustomEvent(CITY_STANDBY_EVENT, { detail: { waking: true } }));
      start();
    };
    afterFirstPaint(() => {
      if (cancelled) return;
      if (!touchFirst || forced) start();
      else {
        intents.forEach((type) => window.addEventListener(type, onIntent, { passive: true }));
        tellPage(new Event(CITY_STANDBY_EVENT));
      }
    });
    return () => {
      cancelled = true;
      intents.forEach((type) => window.removeEventListener(type, onIntent));
    };
  }, []);

  return (
    <div aria-hidden="true" className="stage">
      <div className="stage-backdrop">{children}</div>
      {tier && tier.tier !== 0 && (
        <div className="stage-canvas" data-ready={ready}>
          <CityBoundary onError={dropToStill}>
            <Suspense fallback={null}>
              <Scene
                tier={tier.tier}
                isMobile={tier.isMobile}
                gpu={tier.gpu}
                projects={projects}
                onReady={() => setReady(true)}
                onContextLost={dropToStill}
              />
            </Suspense>
          </CityBoundary>
        </div>
      )}
    </div>
  );
}
