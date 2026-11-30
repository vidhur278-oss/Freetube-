import React, { useEffect, useRef, useState, useCallback } from 'react';
import { SkipForward, Volume2, VolumeX } from 'lucide-react';
import { playIntroSound, stopIntroSound } from '../services/introAudio';

interface AppIntroSplashProps {
  onComplete: () => void;
}

interface RibbonSpec {
  id: number;
  offsetX: number; // final horizontal spread in vw
  widthPx: number;
  color: string;
  delayMs: number;
  heightPct: number;
  opacity: number;
  blurPx: number;
}

// 24 vertical spectral light ribbons inspired by Netflix's YouTube channel outro
// Sweeping outward from the crimson play viewport into an open cinema prism
const SPECTRAL_RIBBONS: RibbonSpec[] = [
  { id: 0, offsetX: -46, widthPx: 14, color: '#7f1d1d', delayMs: 260, heightPct: 112, opacity: 0.58, blurPx: 2 },
  { id: 1, offsetX: -39, widthPx: 22, color: '#dc2626', delayMs: 220, heightPct: 118, opacity: 0.78, blurPx: 1 },
  { id: 2, offsetX: -33, widthPx: 10, color: '#fb7185', delayMs: 245, heightPct: 106, opacity: 0.72, blurPx: 0 },
  { id: 3, offsetX: -27, widthPx: 28, color: '#ef4444', delayMs: 195, heightPct: 120, opacity: 0.88, blurPx: 1 },
  { id: 4, offsetX: -21, widthPx: 12, color: '#f97316', delayMs: 215, heightPct: 110, opacity: 0.75, blurPx: 0 },
  { id: 5, offsetX: -16, widthPx: 18, color: '#e11d48', delayMs: 175, heightPct: 115, opacity: 0.82, blurPx: 1 },
  { id: 6, offsetX: -11, widthPx: 8, color: '#fbbf24', delayMs: 200, heightPct: 100, opacity: 0.68, blurPx: 0 },
  { id: 7, offsetX: -7, widthPx: 24, color: '#dc2626', delayMs: 155, heightPct: 120, opacity: 0.9, blurPx: 1 },
  { id: 8, offsetX: -3.5, widthPx: 10, color: '#fda4af', delayMs: 170, heightPct: 105, opacity: 0.76, blurPx: 0 },
  { id: 9, offsetX: -1.2, widthPx: 16, color: '#b91c1c', delayMs: 145, heightPct: 112, opacity: 0.84, blurPx: 1 },
  { id: 10, offsetX: 1.4, widthPx: 14, color: '#ef4444', delayMs: 145, heightPct: 114, opacity: 0.86, blurPx: 0 },
  { id: 11, offsetX: 4, widthPx: 9, color: '#fff1f2', delayMs: 165, heightPct: 102, opacity: 0.62, blurPx: 0 },
  { id: 12, offsetX: 7.5, widthPx: 26, color: '#dc2626', delayMs: 155, heightPct: 120, opacity: 0.9, blurPx: 1 },
  { id: 13, offsetX: 12, widthPx: 11, color: '#f59e0b', delayMs: 195, heightPct: 104, opacity: 0.7, blurPx: 0 },
  { id: 14, offsetX: 16.5, widthPx: 20, color: '#e11d48', delayMs: 180, heightPct: 116, opacity: 0.84, blurPx: 1 },
  { id: 15, offsetX: 22, widthPx: 12, color: '#f97316', delayMs: 215, heightPct: 108, opacity: 0.74, blurPx: 0 },
  { id: 16, offsetX: 27.5, widthPx: 28, color: '#ef4444', delayMs: 200, heightPct: 120, opacity: 0.88, blurPx: 1 },
  { id: 17, offsetX: 33.5, widthPx: 11, color: '#fda4af', delayMs: 240, heightPct: 106, opacity: 0.7, blurPx: 0 },
  { id: 18, offsetX: 39.5, widthPx: 22, color: '#b91c1c', delayMs: 225, heightPct: 118, opacity: 0.78, blurPx: 1 },
  { id: 19, offsetX: 46.5, widthPx: 14, color: '#7f1d1d', delayMs: 265, heightPct: 112, opacity: 0.56, blurPx: 2 },
];

export const AppIntroSplash: React.FC<AppIntroSplashProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'ignite' | 'burst' | 'lock' | 'exit'>('ignite');
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const finishedRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
    stopIntroSound();
    onComplete();
  }, [onComplete]);

  const handleSkip = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (finishedRef.current) return;
      stopIntroSound();
      setPhase('exit');
      const t = setTimeout(finishIntro, 180);
      timersRef.current.push(t);
    },
    [finishIntro]
  );

  const handleUnlockSound = useCallback(
    async (e?: React.MouseEvent) => {
      e?.stopPropagation();
      setIsMuted(false);
      setAudioBlocked(false);
      const res = await playIntroSound();
      if (res.blocked) {
        setAudioBlocked(true);
      }
    },
    []
  );

  const handleToggleMute = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isMuted) {
        setIsMuted(false);
        setAudioBlocked(false);
        await playIntroSound();
      } else {
        setIsMuted(true);
        stopIntroSound();
      }
    },
    [isMuted]
  );

  useEffect(() => {
    let active = true;

    // Attempt immediate studio Web Audio playback
    playIntroSound().then((res) => {
      if (!active) return;
      if (res.blocked) {
        setAudioBlocked(true);
      }
    });

    if (prefersReducedMotion) {
      const t1 = setTimeout(() => setPhase('lock'), 60);
      const t2 = setTimeout(() => setPhase('exit'), 500);
      const t3 = setTimeout(finishIntro, 720);
      timersRef.current = [t1, t2, t3];
    } else {
      // Frame-locked choreography (~2.35s total)
      // 0ms: Ignite crimson viewport + white play triangle cut-in
      // 260ms: Hit 2 cinema boom -> Spectral vertical ribbons sweep outward
      // 1180ms: Ribbons part & wordmark settles into crisp lockup
      // 1900ms: Smooth zoom-dissolve into the live app
      // 2350ms: Complete & unmount
      const t1 = setTimeout(() => setPhase('burst'), 260);
      const t2 = setTimeout(() => setPhase('lock'), 1180);
      const t3 = setTimeout(() => setPhase('exit'), 1900);
      const t4 = setTimeout(finishIntro, 2350);
      timersRef.current = [t1, t2, t3, t4];
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      stopIntroSound();
    };
  }, [prefersReducedMotion, finishIntro, handleSkip]);

  const isBurstOrLater = phase === 'burst' || phase === 'lock' || phase === 'exit';
  const isLockOrExit = phase === 'lock' || phase === 'exit';
  const isExiting = phase === 'exit';

  return (
    <div
      id="freetube-intro-splash"
      role="dialog"
      aria-label="FreeTube app opening"
      onClick={audioBlocked ? handleUnlockSound : undefined}
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden bg-[#050608] select-none transition-all duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
        isExiting ? 'opacity-0 scale-[1.05] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Velvet cinema radial ambient backdrop */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-700"
        style={{
          opacity: isBurstOrLater ? 1 : 0.45,
          background:
            'radial-gradient(circle at 50% 48%, rgba(220,38,38,0.24) 0%, rgba(153,27,27,0.09) 34%, rgba(5,6,8,0.98) 72%)',
        }}
      />

      {/* Netflix YouTube Outro-Inspired Spectral Light Ribbon Curtain */}
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden"
        >
          {SPECTRAL_RIBBONS.map((ribbon) => (
            <span
              key={ribbon.id}
              className="absolute top-1/2 -translate-y-1/2 will-change-transform rounded-full"
              style={{
                width: `${ribbon.widthPx}px`,
                height: `${ribbon.heightPct}vh`,
                background: `linear-gradient(180deg, transparent 0%, ${ribbon.color} 22%, ${ribbon.color} 78%, transparent 100%)`,
                filter: ribbon.blurPx ? `blur(${ribbon.blurPx}px)` : undefined,
                opacity: isLockOrExit ? 0 : isBurstOrLater ? ribbon.opacity : 0,
                transform: isLockOrExit
                  ? `translate3d(${ribbon.offsetX * 1.48}vw, 0, 0) scaleX(2.4) scaleY(1.06)`
                  : isBurstOrLater
                    ? `translate3d(${ribbon.offsetX}vw, 0, 0) scaleX(1.35) scaleY(1)`
                    : 'translate3d(0, 0, 0) scaleX(0.08) scaleY(0.18)',
                transition: `transform 920ms cubic-bezier(0.16, 1, 0.3, 1) ${ribbon.delayMs}ms, opacity 580ms ease-out ${
                  isLockOrExit ? 0 : ribbon.delayMs
                }ms`,
              }}
            />
          ))}
        </div>
      )}

      {/* Subtle horizontal anamorphic lens flare sweep on Hit 2 */}
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[2px] w-[72vw] max-w-2xl pointer-events-none will-change-transform"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(248,113,113,0.75) 30%, rgba(255,255,255,0.95) 50%, rgba(248,113,113,0.75) 70%, transparent 100%)',
            opacity: phase === 'burst' ? 0.85 : 0,
            transform: phase === 'burst' ? 'scaleX(1.15)' : phase === 'ignite' ? 'scaleX(0.05)' : 'scaleX(1.6)',
            transition: 'transform 620ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms ease-out',
          }}
        />
      )}

      {/* Top-Right Controls: Sound Unlock / Mute + Always-Available Skip Button */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 flex items-center gap-2">
        {audioBlocked ? (
          <button
            type="button"
            onClick={handleUnlockSound}
            className="yt-press min-h-[44px] px-3.5 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-zinc-100 text-xs font-semibold backdrop-blur-xl flex items-center gap-1.5 whitespace-nowrap"
          >
            <Volume2 size={15} className="text-red-400" />
            <span>Tap for sound</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute opening sound' : 'Mute opening sound'}
            className="yt-press min-h-[44px] min-w-[44px] rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-zinc-200 backdrop-blur-xl flex items-center justify-center"
          >
            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        )}

        <button
          id="intro-skip-btn"
          type="button"
          onClick={handleSkip}
          className="yt-press min-h-[44px] px-4 rounded-full bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold tracking-wide backdrop-blur-xl flex items-center gap-1.5 whitespace-nowrap shadow-lg shadow-black/40"
        >
          <span>Skip</span>
          <SkipForward size={14} />
        </button>
      </div>

      {/* Center Kinetic Brand Lockup (YouTube Premium/TV morph + Crimson Cinema Emblem) */}
      <div className="relative z-10 flex flex-col items-center gap-5 px-6">
        {/* Emblem with specular light ring */}
        <div
          className="relative flex items-center justify-center will-change-transform"
          style={{
            transform: isExiting
              ? 'scale(1.12)'
              : isBurstOrLater
                ? 'scale(1)'
                : 'scale(0.68)',
            opacity: 1,
            transition: 'transform 560ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Soft crimson aura behind emblem */}
          <div
            aria-hidden="true"
            className="absolute -inset-6 rounded-full blur-2xl pointer-events-none transition-opacity duration-500"
            style={{
              background: 'radial-gradient(circle, rgba(239,68,68,0.52) 0%, rgba(220,38,38,0) 70%)',
              opacity: isBurstOrLater ? 0.95 : 0.35,
            }}
          />

          {/* Sculpted FreeTube Play Viewport Mark */}
          <div
            className="relative w-24 h-[68px] sm:w-28 sm:h-[78px] rounded-[20px] sm:rounded-[22px] overflow-hidden flex items-center justify-center shadow-[0_18px_50px_-8px_rgba(220,38,38,0.75)]"
            style={{
              background: 'linear-gradient(145deg, #f43f5e 0%, #dc2626 48%, #991b1b 100%)',
              boxShadow:
                '0 18px 50px -8px rgba(220,38,38,0.7), inset 0 1.5px 1.5px rgba(255,255,255,0.45)',
            }}
          >
            {/* Diagonal glass light sheen sweep */}
            {!prefersReducedMotion && (
              <div
                aria-hidden="true"
                className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent -skew-x-20 pointer-events-none"
                style={{
                  transform: isBurstOrLater ? 'translateX(130px)' : 'translateX(-110px)',
                  transition: 'transform 680ms cubic-bezier(0.16, 1, 0.3, 1) 200ms',
                }}
              />
            )}

            {/* White Play Triangle cutting smoothly into focus */}
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="relative z-10 ml-1 will-change-transform"
              style={{
                transform: isBurstOrLater ? 'translateX(0) scale(1)' : 'translateX(-7px) scale(0.76)',
                opacity: isBurstOrLater ? 1 : 0.7,
                transition: 'transform 440ms cubic-bezier(0.16, 1, 0.3, 1) 90ms, opacity 300ms ease-out',
              }}
            >
              <path
                d="M7.2 5.4L19.4 12L7.2 18.6V5.4Z"
                fill="#FFFFFF"
                stroke="#FFFFFF"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Crisp Brand Wordmark */}
        <div
          className="flex flex-col items-center gap-1 will-change-transform"
          style={{
            opacity: isBurstOrLater ? 1 : 0,
            transform: isBurstOrLater ? 'translateY(0)' : 'translateY(10px)',
            transition: 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1) 180ms, opacity 420ms ease-out 180ms',
          }}
        >
          <h1
            className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
            style={{
              letterSpacing: isLockOrExit ? '-0.02em' : '0.14em',
              transition: 'letter-spacing 720ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            Free<span className="text-red-500">Tube</span>
          </h1>
          <p className="text-[11px] text-zinc-400 font-medium tracking-wide">
            Private · Distraction-Free
          </p>
        </div>
      </div>

      {/* Subtle fast bottom progress hairline */}
      {!prefersReducedMotion && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.06] overflow-hidden"
        >
          <div className="h-full bg-gradient-to-r from-red-600 via-rose-400 to-amber-400 ft-intro-progress" />
        </div>
      )}
    </div>
  );
};
