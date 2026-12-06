import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bike, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import { ScrollWorldCanvas } from '../components/ScrollWorldCanvas';
import {
  CORE_FEATURES,
  HOW_IT_WORKS_STEPS,
  PARKING_RULES,
  SCENE_CHAPTERS,
  getActiveSceneState,
} from '../three/sceneConfig';

export function LandingPage() {
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [steppedIndex, setSteppedIndex] = useState(0);

  // Detect prefers-reduced-motion live
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Safety timeout so loading overlay always clears even on slow software WebGL
  useEffect(() => {
    const t = window.setTimeout(() => setSceneReady(true), 1800);
    return () => clearTimeout(t);
  }, []);

  const handleProgressChange = useCallback((p: number) => {
    setProgress(p);
  }, []);

  const handleReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const { activeIndex, opacities } = reducedMotion
    ? {
        activeIndex: steppedIndex,
        opacities: SCENE_CHAPTERS.map((_, i) => (i === steppedIndex ? 1 : 0)),
      }
    : getActiveSceneState(progress);

  const jumpToChapter = (idx: number) => {
    if (reducedMotion) {
      setSteppedIndex(idx);
      return;
    }
    const track = scrollTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const trackTop = rect.top + window.scrollY;
    const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
    const targetY = trackTop + SCENE_CHAPTERS[idx].progress * scrollable;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-[#0b1d3a]">
      {/* Loading Screen */}
      {!sceneReady && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b1d3a] text-white"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00bfa6] text-[#0b1d3a]">
              <Bike className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-2xl font-bold tracking-tight">Parksmart</span>
          </div>
          <p className="mt-4 text-sm text-slate-300">Loading 3D campus diorama...</p>
          <div className="mt-5 h-1 w-48 overflow-hidden rounded-full bg-white/15">
            <div className="h-full w-2/3 rounded-full bg-[#00bfa6]" />
          </div>
        </div>
      )}

      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="fixed inset-x-0 top-0 z-40 border-b border-slate-200/80 bg-white/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-5 sm:px-8">
          <a
            href="#top"
            className="flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#0b1d3a] whitespace-nowrap"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#0b1d3a] text-[#00bfa6]">
              <Bike className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Parksmart</span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <a
              href="#how-it-works"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0b1d3a]"
            >
              How it works
            </a>
            <a
              href="#features"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0b1d3a]"
            >
              Features
            </a>
            <a
              href="#rules"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0b1d3a]"
            >
              Parking rules
            </a>
            <Link
              to="/login"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#0b1d3a]"
            >
              Campus portal
            </Link>
          </nav>

          <div className="flex shrink-0 items-center">
            <Link
              to="/login"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0b1d3a] px-5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#132b52] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00bfa6]"
            >
              <span>Book now</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      {/* Scroll-Driven 3D World Section */}
      <section
        id="top"
        ref={scrollTrackRef}
        aria-label="3D Campus Parking Fly-Through"
        className={`relative w-full ${reducedMotion ? 'h-[100dvh]' : 'h-[620vh]'}`}
        data-active-scene={SCENE_CHAPTERS[activeIndex]?.id}
      >
        {/* Sticky Full-Viewport 3D Stage */}
        <div className="sticky top-0 h-[100dvh] w-full overflow-hidden pt-16">
          <ScrollWorldCanvas
            scrollTrackRef={scrollTrackRef}
            reducedMotion={reducedMotion}
            steppedSceneIndex={steppedIndex}
            onProgressChange={handleProgressChange}
            onReady={handleReady}
          />

          {/* Top thin progress indicator */}
          <div className="pointer-events-none absolute inset-x-0 top-16 z-20 h-0.5 bg-slate-200/70">
            <div
              className="h-full origin-left bg-[#00bfa6] transition-transform duration-75"
              style={{
                transform: `scaleX(${
                  reducedMotion
                    ? (steppedIndex + 1) / SCENE_CHAPTERS.length
                    : Math.max(0.02, progress)
                })`,
              }}
            />
          </div>

          {/* Per-Scene Editorial Overlays (solid opaque backing — zero backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute inset-0 z-20 mx-auto max-w-7xl px-4 sm:px-8">
            {SCENE_CHAPTERS.map((scene, idx) => {
              const opacity = opacities[idx] ?? 0;
              const isVisible = opacity > 0.04;
              return (
                <article
                  key={scene.id}
                  aria-hidden={!isVisible}
                  className="absolute bottom-6 left-4 right-4 max-w-md rounded-xl border border-slate-200 bg-white/95 p-6 shadow-sm sm:bottom-auto sm:left-8 sm:right-auto sm:top-1/2 sm:-translate-y-1/2 sm:p-7"
                  style={{
                    opacity,
                    pointerEvents: opacity > 0.45 ? 'auto' : 'none',
                    visibility: isVisible ? 'visible' : 'hidden',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <span className="font-mono tabular-nums text-[#007d6d]">
                      {String(idx + 1).padStart(2, '0')} / {String(SCENE_CHAPTERS.length).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{scene.eyebrow}</span>
                  </div>

                  {idx === 0 ? (
                    <h1 className="mt-2.5 text-2xl font-extrabold leading-tight tracking-tight text-[#0b1d3a] sm:text-4xl">
                      {scene.headline}
                    </h1>
                  ) : (
                    <h2 className="mt-2.5 text-2xl font-extrabold leading-tight tracking-tight text-[#0b1d3a] sm:text-3xl">
                      {scene.headline}
                    </h2>
                  )}

                  <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                    {scene.body}
                  </p>

                  {/* Unboxed typographic highlights (Zero-pill discipline) */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-slate-100 pt-3.5 text-xs font-semibold text-[#0b1d3a]">
                    {scene.highlights.map((item, hIdx) => (
                      <span key={item} className="inline-flex items-center gap-2.5">
                        {hIdx > 0 && (
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span>{item}</span>
                      </span>
                    ))}
                  </div>

                  {(idx === 0 || idx === SCENE_CHAPTERS.length - 1) && (
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <Link
                        to="/login"
                        className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#00bfa6] px-5 text-sm font-bold text-[#0b1d3a] whitespace-nowrap transition-colors hover:bg-[#00a38d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b1d3a]"
                      >
                        <span>Book now</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                      {idx === 0 && (
                        <button
                          type="button"
                          onClick={() => jumpToChapter(1)}
                          className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-[#0b1d3a] whitespace-nowrap transition-colors hover:bg-slate-50"
                        >
                          Explore tour
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Right-side Chapter Rail */}
          <nav
            aria-label="3D tour scenes"
            className="absolute right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 rounded-xl border border-slate-200 bg-white/95 p-2 shadow-sm lg:flex"
          >
            {SCENE_CHAPTERS.map((scene, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => jumpToChapter(idx)}
                  aria-label={`Jump to scene ${idx + 1}: ${scene.label}`}
                  aria-current={active ? 'step' : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0b1d3a] text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b1d3a]'
                  }`}
                >
                  <span className="font-mono tabular-nums text-[11px] opacity-80">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{scene.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Reduced-Motion Stepped Controls OR Scroll Prompt */}
          {reducedMotion ? (
            <div className="absolute bottom-6 right-6 z-30 flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-1.5 shadow-sm">
              <button
                type="button"
                disabled={steppedIndex === 0}
                onClick={() => setSteppedIndex((i) => Math.max(0, i - 1))}
                aria-label="Previous scene"
                className="inline-flex h-9 items-center gap-1 rounded-md px-3 text-xs font-semibold text-[#0b1d3a] hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <span className="px-2 font-mono text-xs tabular-nums text-slate-600">
                {steppedIndex + 1} / {SCENE_CHAPTERS.length}
              </span>
              <button
                type="button"
                disabled={steppedIndex === SCENE_CHAPTERS.length - 1}
                onClick={() =>
                  setSteppedIndex((i) => Math.min(SCENE_CHAPTERS.length - 1, i + 1))
                }
                aria-label="Next scene"
                className="inline-flex h-9 items-center gap-1 rounded-md bg-[#0b1d3a] px-3 text-xs font-semibold text-white hover:bg-[#132b52] disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            progress < 0.08 && (
              <div className="pointer-events-none absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 rounded-lg border border-slate-200 bg-white/95 px-4 py-2 text-xs font-medium text-slate-600 shadow-sm sm:block">
                Scroll down to fly through the campus lot
              </div>
            )
          )}
        </div>
      </section>

      {/* Main White Content Sections */}
      <main className="bg-white">
        {/* How It Works — 4 Steps */}
        <section id="how-it-works" className="border-t border-slate-200 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-[#007d6d]">How it works</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0b1d3a] sm:text-4xl">
                Four steps from reservation to parked.
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Designed around campus peak hours so students arrive to a confirmed bay and guards clear the gate without paper logs.
              </p>
            </div>

            <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <li
                  key={item.step}
                  className="border-t border-slate-200 pt-5"
                >
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#007d6d]">
                    {item.step}
                  </span>
                  <h3 className="mt-3 text-lg font-bold text-[#0b1d3a]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Core Features */}
        <section id="features" className="border-t border-slate-200 bg-[#f4f7fb] py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="text-sm font-semibold text-[#007d6d]">System capabilities</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0b1d3a] sm:text-4xl">
                  Built for students, gate security, and administration.
                </h2>
              </div>
              <Link
                to="/login"
                className="inline-flex h-11 shrink-0 items-center gap-2 self-start rounded-lg bg-[#0b1d3a] px-5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#132b52] sm:self-auto"
              >
                <span>Open Parksmart App</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {CORE_FEATURES.map((feat, idx) => (
                <div
                  key={feat.title}
                  className="rounded-xl border border-slate-200 bg-white p-6"
                >
                  <span className="font-mono text-xs font-medium tabular-nums text-slate-400">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-[#0b1d3a]">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feat.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Campus Parking Rules */}
        <section id="rules" className="border-t border-slate-200 bg-white py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="text-sm font-semibold text-[#007d6d]">Campus policy</p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0b1d3a] sm:text-4xl">
                  Clear rules that keep every bay fair.
                </h2>
                <p className="mt-3 text-base text-slate-600">
                  Every booking enforces database-level constraints so bays are never double-booked or held indefinitely.
                </p>
              </div>

              <div className="lg:col-span-7">
                <ul className="divide-y divide-slate-200 border-y border-slate-200">
                  {PARKING_RULES.map((rule, idx) => (
                    <li key={rule} className="flex items-start gap-4 py-4">
                      <span className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-[#007d6d]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <p className="text-sm leading-relaxed text-slate-700 sm:text-base">
                        {rule}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="border-t border-slate-200 bg-[#0b1d3a] py-20 text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-5 sm:px-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-sm font-medium text-[#2de2c9]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Next-day campus reservations</span>
              </div>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Book tomorrow’s bike bay tonight.
              </h2>
              <p className="mt-3 text-base text-slate-300">
                Sign in with your student ID, guard badge, or admin account. Try the live interactive demo immediately.
              </p>
            </div>
            <Link
              to="/login"
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-lg bg-[#00bfa6] px-7 text-sm font-bold text-[#0b1d3a] whitespace-nowrap transition-colors hover:bg-[#00a38d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>Book now</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 text-sm text-slate-500 sm:flex-row sm:px-8">
          <div className="flex items-center gap-2 font-semibold text-[#0b1d3a]">
            <span>Parksmart</span>
            <span className="font-normal text-slate-400">·</span>
            <span className="font-normal text-slate-500">College Bike Parking System</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#how-it-works" className="hover:text-[#0b1d3a]">
              How it works
            </a>
            <a href="#features" className="hover:text-[#0b1d3a]">
              Features
            </a>
            <a href="#rules" className="hover:text-[#0b1d3a]">
              Rules
            </a>
            <Link to="/login" className="font-medium text-[#0b1d3a] hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
