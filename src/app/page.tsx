"use client";

import { useCallback, useEffect, useState } from "react";
import KathmanduDashGame, { type RunRecord } from "@/components/KathmanduDashGame";
import { soundEngine } from "@/lib/soundEngine";

const LEADERBOARD_KEY = "kathmandu_dash_leaderboard_v2";
const BEST_SCORE_KEY = "kathmandu_dash_best_score_v2";

export default function KathmanduDashPortalPage() {
  const [bestScore, setBestScore] = useState<number>(0);
  const [runs, setRuns] = useState<RunRecord[]>([]);
  const [muted, setMuted] = useState<boolean>(false);
  const [navLogoError, setNavLogoError] = useState<boolean>(false);

  // Hydrate client-side localStorage state safely
  useEffect(() => {
    setMuted(soundEngine.isMuted());
    try {
      const savedBest = window.localStorage.getItem(BEST_SCORE_KEY);
      if (savedBest) {
        const parsed = Number.parseInt(savedBest, 10);
        if (Number.isFinite(parsed) && parsed > 0) setBestScore(parsed);
      }

      const savedRuns = window.localStorage.getItem(LEADERBOARD_KEY);
      if (savedRuns) {
        const parsedRuns = JSON.parse(savedRuns) as RunRecord[];
        if (Array.isArray(parsedRuns)) {
          setRuns(parsedRuns.slice(0, 5));
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) {
      soundEngine.playButtonClick();
    }
  }, []);

  const handleRunComplete = useCallback((run: RunRecord) => {
    setRuns((prev) => {
      const next = [...prev, run]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      try {
        window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });

    setBestScore((prev) => {
      const updated = Math.max(prev, run.score);
      try {
        window.localStorage.setItem(BEST_SCORE_KEY, String(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  }, []);

  const scrollToArena = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    const el = document.getElementById("game-arena");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <div className="relative min-h-dvh bg-[#0F172A] text-white">
      {/* Subtle Ambient Sunset Glow Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,_rgba(232,106,51,0.22),_rgba(15,23,42,0)_70%)]"
      />

      {/* Sticky Glassmorphic Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0F172A]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          {/* Left: Mini Logo + Wordmark */}
          <a href="#game-arena" className="flex items-center gap-2.5">
            {!navLogoError ? (
              <img
                src="/logo.png"
                alt="Kathmandu Dash Logo"
                onError={() => setNavLogoError(true)}
                className="h-9 w-auto object-contain"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E86A33] to-[#F59E0B] text-sm font-black text-white shadow-md">
                KD
              </span>
            )}
            <span className="text-base font-black tracking-tight text-white sm:text-lg">
              KATHMANDU <span className="text-[#E86A33]">DASH</span>
            </span>
          </a>

          {/* Right: Best Score Pill, Mute Toggle, Play Now CTA */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-amber-400/30 bg-slate-900/80 px-3.5 py-1.5 sm:flex">
              <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Best
              </span>
              <span className="font-mono text-sm font-black text-[#F59E0B]">
                {bestScore}
              </span>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Unmute sound" : "Mute sound"}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-slate-900/80 text-white transition hover:border-[#E86A33]"
            >
              {muted ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-slate-400">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4 text-[#F59E0B]">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>

            <button
              type="button"
              onClick={scrollToArena}
              className="rounded-xl bg-[#E86A33] px-4 py-2 text-xs font-extrabold tracking-wide text-white shadow-lg shadow-[#E86A33]/30 transition hover:bg-[#f07641] active:scale-95 sm:text-sm"
            >
              Play Now
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Interactive Game Arena */}
        <section id="game-arena" aria-label="Kathmandu Dash Game Arena">
          <KathmanduDashGame
            bestScore={bestScore}
            muted={muted}
            onToggleMute={handleToggleMute}
            onRunComplete={handleRunComplete}
          />
        </section>

        {/* Below-the-Fold Section 1: How to Play & Nepali Power-Ups Grid */}
        <section className="mt-12 sm:mt-16" aria-labelledby="how-to-play-heading">
          <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-extrabold tracking-widest text-[#E86A33] uppercase">
                Field Guide
              </p>
              <h2
                id="how-to-play-heading"
                className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl"
              >
                How to Play &amp; Nepali Power-Ups
              </h2>
            </div>
            <p className="text-sm text-slate-400">
              Master double-jump somersaults and street power-ups to beat your best run.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Control Card: Jump & Double-Jump */}
            <article className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 shadow-lg transition hover:border-[#E86A33]/40">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E86A33]/15 text-[#E86A33]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                  <path d="M12 19V5" />
                  <path d="M5 12l7-7 7 7" />
                </svg>
              </div>
              <h3 className="text-base font-extrabold text-white">Jump &amp; Double-Jump</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#F59E0B]">SPACE</kbd>,{" "}
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#F59E0B]">W</kbd>, or{" "}
                <span className="font-semibold text-white">Tap</span> to leap over dokos and rickshaws.
                Press again mid-air for a somersault boost.
              </p>
            </article>

            {/* Control Card: Slide / Duck */}
            <article className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 shadow-lg transition hover:border-[#E86A33]/40">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/15 text-[#F59E0B]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                  <path d="M12 5v14" />
                  <path d="M19 12l-7 7-7-7" />
                </svg>
              </div>
              <h3 className="text-base font-extrabold text-white">Slide &amp; Fast-Fall</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#F59E0B]">DOWN</kbd>,{" "}
                <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#F59E0B]">S</kbd>, or{" "}
                <span className="font-semibold text-white">Swipe Down</span> to duck under dangling
                overhead wires and swooping pigeons.
              </p>
            </article>

            {/* Control Card: Mohar Coins */}
            <article className="rounded-2xl border border-white/10 bg-slate-900/75 p-5 shadow-lg transition hover:border-[#E86A33]/40">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-[#F59E0B]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7l3 5-3 5-3-5 3-5z" />
                </svg>
              </div>
              <h3 className="text-base font-extrabold text-white">Mohar Coins</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Follow gleaming golden coin arcs over obstacles for +10 points each and build rapid
                pitch-escalating combo streaks.
              </p>
            </article>

            {/* Power-Up: Steaming Momo Plate */}
            <article className="rounded-2xl border border-amber-400/20 bg-gradient-to-b from-amber-950/35 to-slate-900/80 p-5 shadow-lg">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/20 text-[#F59E0B]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                  <ellipse cx="12" cy="16" rx="9" ry="4" />
                  <path d="M7 14c0-2.5 2-4 5-4s5 1.5 5 4" />
                  <path d="M9 6c0 1.5 1 1.5 1 3M14 5c0 1.5 1 1.5 1 3" />
                </svg>
              </div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">Steaming Momo Plate</h3>
                <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-[#F59E0B]">
                  2x Score
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Doubles all distance and Mohar coin points for 8 seconds with a warm golden aura.
              </p>
            </article>

            {/* Power-Up: Masala Chiya */}
            <article className="rounded-2xl border border-sky-400/20 bg-gradient-to-b from-sky-950/35 to-slate-900/80 p-5 shadow-lg">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-sky-400/20 text-sky-300">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                  <path d="M5 9h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9z" />
                  <path d="M16 11h2a2 2 0 0 1 0 4h-2" />
                  <path d="M8 5c0 1 .8 1.2.8 2M12 4c0 1 .8 1.2.8 2" />
                </svg>
              </div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">Masala Chiya</h3>
                <span className="rounded-full bg-sky-400/20 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
                  1-Hit Shield
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Surrounds your runner in a protective shield that absorbs one obstacle hit with a
                shatter burst instead of ending the run.
              </p>
            </article>

            {/* Power-Up: Khukuri Magnet */}
            <article className="rounded-2xl border border-[#E86A33]/25 bg-gradient-to-b from-orange-950/35 to-slate-900/80 p-5 shadow-lg">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#E86A33]/20 text-[#E86A33]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-6 w-6">
                  <path d="M6 17c4-2 8-6 13-11 0 6-4 11-10 13l-3-2z" />
                  <path d="M15 4a6 6 0 0 1 5 5" />
                </svg>
              </div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white">Khukuri Magnet</h3>
                <span className="rounded-full bg-[#E86A33]/25 px-2.5 py-0.5 text-[11px] font-bold text-orange-200">
                  Auto-Collect
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                Automatically pulls every nearby Mohar coin straight toward your runner for 8
                seconds.
              </p>
            </article>
          </div>
        </section>

        {/* Below-the-Fold Section 2: Personal Leaderboard & Kathmandu Lore */}
        <section className="mt-12 grid grid-cols-1 gap-6 lg:mt-16 lg:grid-cols-12">
          {/* Top 5 Personal Leaderboard */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/75 p-6 shadow-xl lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-extrabold tracking-widest text-[#F59E0B] uppercase">
                  Saved Locally
                </p>
                <h2 className="mt-0.5 text-xl font-black text-white sm:text-2xl">
                  Personal Leaderboard (Top 5)
                </h2>
              </div>
              <span className="rounded-full border border-white/10 bg-slate-950/80 px-3 py-1 font-mono text-xs font-bold text-slate-300">
                Best: {bestScore}
              </span>
            </div>

            {runs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-slate-950/40 px-4 py-10 text-center">
                <p className="text-sm font-semibold text-slate-300">No runs recorded yet.</p>
                <p className="mt-1 text-xs text-slate-400">
                  Complete your first sprint through Kathmandu to claim Rank #1!
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      <th className="py-2.5 pr-3">Rank</th>
                      <th className="py-2.5 px-3">Distance</th>
                      <th className="py-2.5 px-3">Coins</th>
                      <th className="py-2.5 px-3">Score</th>
                      <th className="py-2.5 pl-3 text-right">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {runs.map((run, idx) => (
                      <tr key={run.id} className="transition hover:bg-white/5">
                        <td className="py-3 pr-3 font-mono font-black">
                          <span
                            className={
                              idx === 0
                                ? "text-[#F59E0B]"
                                : idx === 1
                                  ? "text-slate-200"
                                  : idx === 2
                                    ? "text-[#E86A33]"
                                    : "text-slate-400"
                            }
                          >
                            #{idx + 1}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-white">
                          {run.distanceM}m
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-[#F59E0B]">
                          {run.coins}
                        </td>
                        <td className="py-3 px-3 font-mono font-extrabold text-[#E86A33]">
                          {run.score}
                        </td>
                        <td className="py-3 pl-3 text-right text-xs text-slate-400">
                          {run.date}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Kathmandu Cultural Lore Showcase Card */}
          <aside className="flex flex-col justify-between rounded-2xl border border-[#E86A33]/25 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/40 p-6 shadow-xl lg:col-span-5">
            <div>
              <p className="text-xs font-extrabold tracking-widest text-[#E86A33] uppercase">
                Kathmandu Heritage
              </p>
              <h2 className="mt-0.5 text-xl font-black text-white sm:text-2xl">
                Streets of the Valley
              </h2>

              <ul className="mt-5 space-y-4 text-sm text-slate-300">
                <li className="rounded-xl border border-white/10 bg-slate-950/50 p-3.5">
                  <h3 className="font-extrabold text-[#F59E0B]">Swayambhunath Stupa</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Perched atop a western hill overlooking the Kathmandu Valley, the ancient
                    white dome and all-seeing golden Buddha eyes watch over every runner at sunset.
                  </p>
                </li>
                <li className="rounded-xl border border-white/10 bg-slate-950/50 p-3.5">
                  <h3 className="font-extrabold text-[#F59E0B]">Newari Aankhijhyal Woodwork</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Hand-carved wooden lattice windows set into warm terracotta-brick facades frame
                    Kathmandu&apos;s historic alleys and courtyards.
                  </p>
                </li>
                <li className="rounded-xl border border-white/10 bg-slate-950/50 p-3.5">
                  <h3 className="font-extrabold text-[#F59E0B]">Traditional Dhaka Topi</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Woven with geometric crimson, gold, and white motifs, the iconic Nepali Dhaka
                    Topi crowns our runner through every leap and somersault.
                  </p>
                </li>
              </ul>
            </div>
          </aside>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="mt-12 border-t border-white/10 bg-slate-950/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-400 sm:flex-row sm:px-6">
          <p className="font-semibold text-slate-300">
            Kathmandu Dash &mdash; Built with Next.js, TypeScript, Tailwind CSS &amp; 60-FPS HTML5
            Canvas.
          </p>
          <p>Inspired by the vibrant heritage, architecture, and warmth of Kathmandu, Nepal.</p>
        </div>
      </footer>
    </div>
  );
}
