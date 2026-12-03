import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CornerDownLeft, Sparkles, Terminal, X } from 'lucide-react';
import { useT } from '../i18n/translations';
import { ScrambleText, usePrefersReducedMotion } from './MotionPrimitives';
import { VariableWeightWave } from './MicroMechanical';

export interface VibeCodingIntroProps {
  isOpen: boolean;
  onComplete: () => void;
}

type IntroStage = 'prompt' | 'build' | 'reveal';

const SHOWCASE_LOGOS = [
  { id: 'maybank', src: '/bank-logos/maybank.webp', label: 'Maybank' },
  { id: 'gxbank', src: '/bank-logos/gxbank.webp', label: 'GXBank' },
  { id: 'rytbank', src: '/bank-logos/rytbank.webp', label: 'Ryt Bank' },
  { id: 'wise', src: '/bank-logos/wise.webp', label: 'Wise' },
  { id: 'cimb', src: '/bank-logos/cimb.webp', label: 'CIMB' },
  { id: 'gmail', src: '/identity-logos/gmail.webp', label: 'Gmail' },
  { id: 'icloud', src: '/identity-logos/icloud.webp', label: 'iCloud' },
  { id: 'maxis', src: '/identity-logos/maxis.webp', label: 'Maxis 5G' },
] as const;

const BUILD_LOGS = [
  {
    file: 'src/crypto/vaultCrypto.ts',
    detailZh: 'AES-256-GCM · 零密码策略校验',
    detailEn: 'AES-256-GCM · Zero-Password Guard',
    badge: 'E2EE',
  },
  {
    file: 'src/data/bankCatalog.ts',
    detailZh: '52 家真实银行 Logo · 52 张实体卡面',
    detailEn: '52 Official Logos · 52 Physical Cards',
    badge: '52/52',
  },
  {
    file: 'src/components/WalletDeck.tsx',
    detailZh: 'Apple Wallet 3D 叠卡 · View Transitions',
    detailEn: 'Apple Wallet 3D Deck · View Transitions',
    badge: '60fps',
  },
  {
    file: 'vitest run',
    detailZh: '34 / 34 单元测试全通过 · 零报错',
    detailEn: '34 / 34 unit tests passed · 0 errors',
    badge: 'PASS',
  },
] as const;

export function VibeCodingIntro({ isOpen, onComplete }: VibeCodingIntroProps) {
  const { t, language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();

  const promptText = useMemo(
    () =>
      language === 'zh'
        ? 'vibe build IdentiDeck --zero-password --52-real-bank-cards --apple-wallet-3d'
        : 'vibe build IdentiDeck --zero-password --52-real-bank-cards --apple-wallet-3d',
    [language],
  );

  const [stage, setStage] = useState<IntroStage>('prompt');
  const [typedCount, setTypedCount] = useState(0);
  const [visibleLogCount, setVisibleLogCount] = useState(0);
  const completedRef = useRef(false);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  // Escape key immediately skips intro
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, finish]);

  // Orchestrate the 3-beat Vibe Coding choreography (~3.9s total, crisp & exhilarating)
  useEffect(() => {
    if (!isOpen) return;
    completedRef.current = false;

    // Preload real hero card photos immediately so Stage 3 has 0ms decode latency
    if (typeof Image !== 'undefined') {
      ['/bank-cards/maybank.webp', '/bank-cards/gxbank.webp', '/bank-cards/wise.webp'].forEach(
        (url) => {
          const img = new Image();
          img.src = url;
        },
      );
    }

    if (prefersReducedMotion) {
      setStage('reveal');
      setTypedCount(promptText.length);
      setVisibleLogCount(BUILD_LOGS.length);
      const quickTimer = window.setTimeout(finish, 900);
      return () => window.clearTimeout(quickTimer);
    }

    setStage('prompt');
    setTypedCount(0);
    setVisibleLogCount(0);

    const timers: number[] = [];

    // Beat 1: Ultra-crisp Vibe Prompt typewriter (~980ms total)
    const charStepMs = Math.max(10, Math.floor(920 / promptText.length));
    let currentChar = 0;
    const typeInterval = window.setInterval(() => {
      currentChar += 2;
      if (currentChar >= promptText.length) {
        setTypedCount(promptText.length);
        window.clearInterval(typeInterval);
      } else {
        setTypedCount(currentChar);
      }
    }, charStepMs * 2);

    // Beat 2: Enter Build Telemetry Stage at 1050ms & stream 4 real build steps
    timers.push(
      window.setTimeout(() => {
        setStage('build');
        setVisibleLogCount(1);
      }, 1050),
    );
    timers.push(window.setTimeout(() => setVisibleLogCount(2), 1290));
    timers.push(window.setTimeout(() => setVisibleLogCount(3), 1530));
    timers.push(window.setTimeout(() => setVisibleLogCount(4), 1770));

    // Beat 3: Materialize Real 3D Fanned Physical Bank Cards + IdentiDeck Lock-in at 2380ms
    timers.push(
      window.setTimeout(() => {
        setStage('reveal');
      }, 2380),
    );

    // Beat 4: Dissolve seamlessly into live interactive IdentiDeck at 3950ms
    timers.push(
      window.setTimeout(() => {
        finish();
      }, 3950),
    );

    return () => {
      window.clearInterval(typeInterval);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [isOpen, promptText, prefersReducedMotion, finish]);

  const activeStageIndex = stage === 'prompt' ? 0 : stage === 'build' ? 1 : 2;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="vibe-coding-intro"
          role="dialog"
          aria-modal="true"
          aria-label="IdentiDeck Vibe Coding Intro"
          data-testid="vibe-intro-overlay"
          data-intro-stage={stage}
          initial={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.15 } }
              : {
                  clipPath: 'inset(0% 0% 100% 0%)',
                  opacity: 0.96,
                  transition: { duration: 0.46, ease: [0.76, 0, 0.24, 1] },
                }
          }
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-[#F5F5F7] text-[#111113] select-none dark:bg-[#050507] dark:text-[#FAFAFA]"
        >
          {/* Luminous Curtain Shutter Light Edge on Exit Sweep */}
          {!prefersReducedMotion && (
            <motion.span
              aria-hidden="true"
              initial={{ opacity: 0, y: 0 }}
              animate={{ opacity: 0, y: 0 }}
              exit={{
                opacity: [0.95, 0.85, 0],
                y: '-100dvh',
                transition: { duration: 0.46, ease: [0.76, 0, 0.24, 1] },
              }}
              className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-[2px]"
              style={{
                background:
                  'linear-gradient(90deg, transparent 4%, rgba(16,185,129,0.75) 28%, rgba(255,255,255,0.92) 50%, rgba(245,158,11,0.7) 72%, transparent 96%)',
                boxShadow: '0 -4px 20px rgba(16,185,129,0.45)',
              }}
            />
          )}
          {/* Architectural Micro-Dot Engineering Backdrop */}
          <div
            aria-hidden="true"
            className="dot-matrix-bg pointer-events-none absolute inset-0 opacity-75 [mask-image:radial-gradient(ellipse_78%_68%_at_50%_46%,#000_48%,transparent_100%)]"
          />

          {/* Subtle Apple Studio Ambient Aura (OLED Obsidian / Apple Ceramic Harmonic) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <div className="absolute left-1/2 top-[44%] h-[420px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/[0.08] blur-[110px] dark:bg-emerald-500/[0.11]" />
            <div className="absolute left-[56%] top-[52%] h-[320px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-500/[0.07] blur-[100px] dark:bg-amber-400/[0.08]" />
          </div>

          {/* Top Minimalist HUD Bar */}
          <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-5 safe-pt">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white/80 px-3 py-1 font-mono text-xs text-[#52525B] backdrop-blur-md dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#A1A1AA]">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>vibe-coding · identideck</span>
            </div>

            <button
              type="button"
              onClick={finish}
              data-testid="intro-skip-btn"
              className="tactile-press inline-flex h-8 items-center gap-1.5 rounded-full border border-black/[0.1] bg-white/85 px-3 text-xs font-medium text-[#52525B] backdrop-blur-md transition-colors hover:border-black/20 hover:text-[#111113] dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-[#A1A1AA] dark:hover:border-white/25 dark:hover:text-[#FAFAFA]"
            >
              <span>{t('introSkip')}</span>
              <kbd className="hidden sm:inline font-mono text-xs opacity-65">ESC</kbd>
              <X className="h-3.5 w-3.5 sm:hidden" />
            </button>
          </div>

          {/* Main Centerpiece Stage */}
          <div className="relative z-10 w-full max-w-[660px] px-4 sm:px-6">
            <AnimatePresence mode="wait">
              {stage !== 'reveal' ? (
                /* ======================== BEAT 1 & 2: VIBE CODING PROMPT + LIVE BUILD STREAM ======================== */
                <motion.div
                  key="vibe-composer"
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: -16,
                          scale: 0.96,
                          filter: 'blur(6px)',
                          transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                        }
                  }
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="relative overflow-hidden rounded-[24px] border border-black/[0.09] bg-white/90 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.18)] backdrop-blur-2xl dark:border-white/[0.11] dark:bg-[#101015]/92 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_32px_80px_-20px_rgba(0,0,0,0.88)]"
                >
                  {/* Top Specular Edge */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px"
                    style={{
                      background:
                        'linear-gradient(90deg, transparent, rgba(16,185,129,0.55), rgba(255,255,255,0.45), transparent)',
                    }}
                  />

                  {/* macOS Agent Window Chrome */}
                  <div className="flex items-center justify-between border-b border-black/[0.06] px-4 py-3 dark:border-white/[0.07]">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FF5F56]/85" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FFBD2E]/85" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#27C93F]/85" />
                      <span className="ml-2 font-mono text-xs text-[#71717A] dark:text-[#8E8E98]">
                        antigravity — identideck/src
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {stage === 'prompt'
                          ? language === 'zh'
                            ? '输入灵感'
                            : 'Prompting'
                          : language === 'zh'
                            ? '实时编译中'
                            : 'Building'}
                      </span>
                    </span>
                  </div>

                  {/* Prompt Line */}
                  <div className="px-4 py-4 sm:px-5 sm:py-5">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#111113] text-white dark:bg-[#FAFAFA] dark:text-[#09090B]">
                        <Terminal className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[13px] sm:text-[15px] font-medium leading-relaxed text-[#111113] dark:text-[#FAFAFA] break-words">
                          <span className="mr-1.5 text-emerald-600 dark:text-emerald-400">❯</span>
                          <span>{promptText.slice(0, typedCount)}</span>
                          <span
                            aria-hidden="true"
                            className={`ml-0.5 inline-block h-[15px] w-[7px] translate-y-[2px] rounded-[1px] bg-emerald-500 ${
                              stage === 'prompt' ? 'animate-pulse' : 'opacity-0'
                            }`}
                          />
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#71717A] dark:text-[#8E8E98]">
                          <span>
                            {language === 'zh'
                              ? '零密码本地加密 · Apple Wallet 原生交互 · 52 银行真卡面'
                              : 'Zero-password E2EE · Apple Wallet native · 52 real bank cards'}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs font-medium transition-colors ${
                              stage === 'build'
                                ? 'bg-emerald-500/14 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                                : 'bg-black/[0.045] text-[#52525B] dark:bg-white/[0.06] dark:text-[#A1A1AA]'
                            }`}
                          >
                            <CornerDownLeft className="h-3 w-3" />
                            <span>{stage === 'build' ? 'Running' : 'Enter'}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Beat 2: Live Agent Build Telemetry + Real Official Logo Fan */}
                  <AnimatePresence initial={false}>
                    {stage === 'build' && (
                      <motion.div
                        key="build-telemetry"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden border-t border-black/[0.06] bg-black/[0.02] dark:border-white/[0.07] dark:bg-white/[0.02]"
                      >
                        <div className="space-y-2 px-4 py-3.5 sm:px-5">
                          {BUILD_LOGS.slice(0, visibleLogCount).map((row) => (
                            <motion.div
                              key={row.file}
                              initial={{ opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                              className="flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/18 dark:text-emerald-400">
                                  <Check className="h-3 w-3" strokeWidth={2.5} />
                                </span>
                                <span className="shrink-0 font-mono font-semibold text-[#111113] dark:text-[#FAFAFA]">
                                  {row.file}
                                </span>
                                <span className="hidden sm:inline truncate text-[#71717A] dark:text-[#8E8E98]">
                                  — {language === 'zh' ? row.detailZh : row.detailEn}
                                </span>
                              </div>
                              <span className="shrink-0 font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                                {row.badge}
                              </span>
                            </motion.div>
                          ))}

                          {/* Real Official Bundled Logos Fan Strip */}
                          <div className="flex flex-col gap-2 border-t border-black/[0.05] pt-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.06]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {SHOWCASE_LOGOS.map((logo, idx) => (
                                <motion.span
                                  key={logo.id}
                                  initial={{ opacity: 0, scale: 0.6, y: 6 }}
                                  animate={{ opacity: 1, scale: 1, y: 0 }}
                                  transition={{
                                    duration: 0.2,
                                    delay: idx * 0.045,
                                    ease: [0.22, 1, 0.36, 1],
                                  }}
                                  className="inline-flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center overflow-hidden rounded-[26%] bg-white shadow-xs ring-1 ring-inset ring-black/10 dark:ring-white/15"
                                >
                                  <img
                                    src={logo.src}
                                    alt={logo.label}
                                    loading="eager"
                                    decoding="async"
                                    className="h-full w-full object-cover"
                                  />
                                </motion.span>
                              ))}
                            </div>
                            <span className="shrink-0 font-mono text-xs font-medium text-[#52525B] dark:text-[#A1A1AA]">
                              {language === 'zh' ? '125+ 官方真资产' : '125+ Real Assets'}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ) : (
                /* ======================== BEAT 3: REAL 3D PHYSICAL CARD FAN + IDENTIDECK REVEAL ======================== */
                <motion.div
                  key="vibe-reveal"
                  initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.94, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center text-center"
                >
                  {/* 3D Fanned Authentic Physical Bank Cards Stage — Expanding Rounded Shutter Mask Reveal */}
                  <motion.div
                    data-testid="intro-mask-reveal"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { clipPath: 'inset(18% 22% 18% 22% round 28px)', opacity: 0.2 }
                    }
                    animate={{ clipPath: 'inset(0% 0% 0% 0% round 0px)', opacity: 1 }}
                    transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                    className="relative flex h-[212px] sm:h-[244px] w-full max-w-[460px] items-center justify-center"
                  >
                    {/* Crisp Luminous Mask-Rim Specular Pulse */}
                    {!prefersReducedMotion && (
                      <motion.span
                        aria-hidden="true"
                        initial={{ opacity: 0.85, scale: 0.82 }}
                        animate={{ opacity: 0, scale: 1.04 }}
                        transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute inset-3 rounded-[28px] border border-emerald-400/55 shadow-[0_0_32px_rgba(16,185,129,0.28),inset_0_0_18px_rgba(255,255,255,0.24)] dark:border-white/35"
                      />
                    )}
                    {/* Back-Left Card: GXBank Real Physical Card */}
                    <motion.div
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, x: 0, rotate: 0, scale: 0.8 }
                      }
                      animate={{ opacity: 0.92, x: -54, rotate: -9, scale: 0.84 }}
                      transition={{ duration: 0.42, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
                      className="pointer-events-none absolute w-[228px] sm:w-[272px] aspect-[1.586/1] overflow-hidden rounded-[18px] shadow-[0_20px_44px_-14px_rgba(0,0,0,0.45)] ring-1 ring-white/20"
                    >
                      <img
                        src="/bank-cards/gxbank.webp"
                        alt="GXBank Card"
                        loading="eager"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </motion.div>

                    {/* Back-Right Card: Wise Real Physical Card */}
                    <motion.div
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, x: 0, rotate: 0, scale: 0.8 }
                      }
                      animate={{ opacity: 0.92, x: 54, rotate: 9, scale: 0.84 }}
                      transition={{ duration: 0.42, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                      className="pointer-events-none absolute w-[228px] sm:w-[272px] aspect-[1.586/1] overflow-hidden rounded-[18px] shadow-[0_20px_44px_-14px_rgba(0,0,0,0.45)] ring-1 ring-white/20"
                    >
                      <img
                        src="/bank-cards/wise.webp"
                        alt="Wise Card"
                        loading="eager"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </motion.div>

                    {/* Center Foreground Hero Card: Maybank MAE Real Physical Card + Specular Shimmer */}
                    <motion.div
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, y: 18, scale: 0.9 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                      className="relative z-20 w-[264px] sm:w-[316px] aspect-[1.586/1] overflow-hidden rounded-[20px] shadow-[0_28px_64px_-14px_rgba(0,0,0,0.55)] ring-1 ring-white/30"
                    >
                      <img
                        src="/bank-cards/maybank.webp"
                        alt="Maybank MAE Card"
                        loading="eager"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                      <span
                        aria-hidden="true"
                        className="card-shimmer-sweep z-10"
                      />
                    </motion.div>
                  </motion.div>

                  {/* Crisp Editorial Brand Lock-In */}
                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-5 space-y-2"
                  >
                    <div className="inline-flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[26%] bg-[#111113] text-white shadow-sm dark:bg-[#FAFAFA] dark:text-[#09090B]">
                        <svg viewBox="0 0 28 28" fill="none" className="h-4.5 w-4.5" aria-hidden="true">
                          <rect
                            x="6"
                            y="5.5"
                            width="16"
                            height="9.5"
                            rx="2.6"
                            fill="currentColor"
                            fillOpacity="0.28"
                          />
                          <path
                            d="M6.8 11.2H18.9L22.5 14.8V20.2C22.5 21.4 21.5 22.4 20.3 22.4H7.2C6 22.4 5 21.4 5 20.2V13C5 12 5.8 11.2 6.8 11.2Z"
                            fill="currentColor"
                          />
                          <rect x="8.2" y="14.9" width="4.6" height="3.6" rx="0.9" fill="#F59E0B" />
                        </svg>
                      </span>
                      <h1 className="text-2xl sm:text-3xl font-semibold tracking-[-0.03em] text-[#111113] dark:text-[#FAFAFA]">
                        <VariableWeightWave text="IdentiDeck" trigger="mount" />
                      </h1>
                    </div>

                    <p className="font-mono text-xs sm:text-sm text-[#52525B] dark:text-[#A1A1AA]">
                      <ScrambleText
                        text={
                          language === 'zh'
                            ? '零密码 · 本地加密 · 你的数字身份卡包'
                            : 'Zero-Password · Local E2EE · Your Identity Deck'
                        }
                        triggerKey={stage}
                      />
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-1 font-mono text-xs text-[#71717A] dark:text-[#8E8E98]">
                      <span>{language === 'zh' ? '52 家银行真卡面' : '52 Real Bank Cards'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{language === 'zh' ? '21 家邮箱 / 5G SIM' : '21 Email & 5G SIM'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {language === 'zh' ? '34/34 测试通过' : '34/34 Verified'}
                      </span>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom Minimalist 3-Segment Timeline Bar */}
          <div className="absolute inset-x-0 bottom-6 z-20 flex flex-col items-center gap-2 px-6 safe-pb">
            <div className="grid w-56 sm:w-64 grid-cols-3 gap-1.5">
              {(['prompt', 'build', 'reveal'] as const).map((stepName, idx) => {
                const isPast = idx < activeStageIndex;
                const isCurrent = idx === activeStageIndex;
                return (
                  <div
                    key={stepName}
                    className="h-1 overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.12]"
                  >
                    <motion.div
                      className="h-full rounded-full bg-[#111113] dark:bg-[#FAFAFA]"
                      initial={{ width: '0%' }}
                      animate={{
                        width: isPast ? '100%' : isCurrent ? '100%' : '0%',
                      }}
                      transition={{
                        duration: isCurrent
                          ? stepName === 'prompt'
                            ? 1.05
                            : stepName === 'build'
                              ? 1.3
                              : 1.5
                          : 0.15,
                        ease: 'linear',
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <span className="font-mono text-xs text-[#71717A] dark:text-[#8E8E98]">
              {stage === 'prompt'
                ? '01 / PROMPT'
                : stage === 'build'
                  ? '02 / VIBE BUILD'
                  : '03 / WALLET READY'}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
