import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Landmark, Plus, X } from 'lucide-react';
import { useT } from '../i18n/translations';
import type { IdentityType } from '../types/vault';
import { usePrefersReducedMotion } from './MotionPrimitives';

export interface EcosystemAtlasModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddIdentityWithType: (type: IdentityType) => void;
}

// Verified bundled real official logos for the Ecosystem Marquee
export const ECOSYSTEM_MARQUEE_LOGOS: ReadonlyArray<{
  id: string;
  name: string;
  logo: string;
  type: IdentityType;
}> = [
  { id: 'maybank', name: 'Maybank', logo: '/bank-logos/maybank.webp', type: 'bank' },
  { id: 'cimb', name: 'CIMB', logo: '/bank-logos/cimb.webp', type: 'bank' },
  { id: 'publicbank', name: 'Public Bank', logo: '/bank-logos/publicbank.webp', type: 'bank' },
  { id: 'rhb', name: 'RHB', logo: '/bank-logos/rhb.webp', type: 'bank' },
  { id: 'hlb', name: 'Hong Leong', logo: '/bank-logos/hlb.webp', type: 'bank' },
  { id: 'gxbank', name: 'GXBank', logo: '/bank-logos/gxbank.webp', type: 'bank' },
  { id: 'rytbank', name: 'Ryt Bank', logo: '/bank-logos/rytbank.webp', type: 'bank' },
  { id: 'kafbank', name: 'KAF Digital', logo: '/bank-logos/kafbank.webp', type: 'bank' },
  { id: 'boostbank', name: 'Boost Bank', logo: '/bank-logos/boostbank.webp', type: 'bank' },
  { id: 'aeonbank', name: 'AEON Bank', logo: '/bank-logos/aeonbank.webp', type: 'bank' },
  { id: 'wise', name: 'Wise', logo: '/bank-logos/wise.webp', type: 'bank' },
  { id: 'revolut', name: 'Revolut', logo: '/bank-logos/revolut.webp', type: 'bank' },
  { id: 'dbs', name: 'DBS', logo: '/bank-logos/dbs.webp', type: 'bank' },
  { id: 'chase', name: 'Chase', logo: '/bank-logos/chase.webp', type: 'bank' },
  { id: 'gmail', name: 'Gmail', logo: '/identity-logos/gmail.webp', type: 'email' },
  { id: 'icloud', name: 'iCloud', logo: '/identity-logos/icloud.webp', type: 'email' },
  { id: 'maxis', name: 'Maxis 5G', logo: '/identity-logos/maxis.webp', type: 'phone' },
  { id: 'celcomdigi', name: 'CelcomDigi', logo: '/identity-logos/celcomdigi.webp', type: 'phone' },
];

// Verified bundled real official 1:1 physical bank card artworks for horizontal snap showcase
export const SHOWCASE_BANK_CARDS: ReadonlyArray<{
  id: string;
  name: string;
  image: string;
}> = [
  { id: 'maybank', name: 'Maybank MAE', image: '/bank-cards/maybank.webp' },
  { id: 'gxbank', name: 'GXBank', image: '/bank-cards/gxbank.webp' },
  { id: 'rytbank', name: 'Ryt Bank', image: '/bank-cards/rytbank.webp' },
  { id: 'kafbank', name: 'KAF Digital', image: '/bank-cards/kafbank.webp' },
  { id: 'cimb', name: 'CIMB Octo', image: '/bank-cards/cimb.webp' },
  { id: 'wise', name: 'Wise', image: '/bank-cards/wise.webp' },
  { id: 'boostbank', name: 'Boost Bank', image: '/bank-cards/boostbank.webp' },
  { id: 'aeonbank', name: 'AEON Bank', image: '/bank-cards/aeonbank.webp' },
  { id: 'tng-visa', name: 'TNG Visa', image: '/bank-cards/tng-visa.webp' },
  { id: 'revolut', name: 'Revolut', image: '/bank-cards/revolut.webp' },
];

export function EcosystemAtlasModal({
  isOpen,
  onClose,
  onAddIdentityWithType,
}: EcosystemAtlasModalProps) {
  const { language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  const handleSelectType = (type: IdentityType) => {
    onClose();
    onAddIdentityWithType(type);
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            language === 'zh'
              ? '52 家真实银行与身份资产图鉴'
              : '52 Real Banks & Identity Asset Atlas'
          }
          data-testid="ecosystem-atlas-modal"
          className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6"
        >
          {/* Dimmed Frosted Backdrop */}
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm dark:bg-black/75"
          />

          {/* Liquid Glass Architectural Sheet */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 18, scale: 0.985 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.985 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 420, damping: 34 }
            }
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[780px] flex-col overflow-hidden rounded-t-[26px] border border-black/[0.08] bg-[#F8F8FA]/96 text-[#111113] shadow-[0_28px_72px_-16px_rgba(0,0,0,0.34)] backdrop-blur-2xl sm:rounded-[26px] dark:border-white/[0.11] dark:bg-[#0D0D11]/96 dark:text-[#FAFAFA] dark:shadow-[0_32px_88px_-14px_rgba(0,0,0,0.92)]"
          >
            {/* Subtle 0.5px Top Specular Rim */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent dark:via-white/25"
            />

            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-black/[0.06] px-5 py-4 sm:px-6 dark:border-white/[0.07]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-black/[0.05] text-[#111113] dark:bg-white/[0.08] dark:text-[#FAFAFA]">
                    <Landmark className="h-3.5 w-3.5" />
                  </span>
                  <h2 className="truncate text-[15px] font-semibold tracking-tight text-[#111113] dark:text-[#FAFAFA]">
                    {language === 'zh'
                      ? '52 家银行与 21 家身份资产图鉴'
                      : '52 Banks & 21 Identity Assets Atlas'}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#71717A] dark:text-[#8E8E98]">
                  {language === 'zh'
                    ? '100% 本地内置官方真标与 1:1 实体银行卡面，点击任意品牌直接添加到你的卡包'
                    : '100% locally bundled official logos & 1:1 physical card art. Click any brand to add.'}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                data-testid="ecosystem-atlas-close"
                aria-label={language === 'zh' ? '关闭图鉴' : 'Close atlas'}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/[0.05] text-[#52525B] transition-colors hover:bg-black/[0.09] hover:text-[#111113] dark:bg-white/[0.07] dark:text-[#A1A1AA] dark:hover:bg-white/[0.12] dark:hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="thin-scrollbar flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
              {/* A) Seamless GPU Infinite Real-Logo Marquee */}
              <section aria-label={language === 'zh' ? '原生支持官方图标' : 'Native Official Logos'}>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium tracking-wide text-[#71717A] dark:text-[#8E8E98]">
                    {language === 'zh'
                      ? '官方品牌真标 · 悬停暂停'
                      : 'Official Brand Marks · Hover to Pause'}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#8E8E98]">
                    52 + 21
                  </span>
                </div>

                <div
                  data-testid="logo-marquee"
                  className="identideck-marquee-wrap marquee-edge-mask relative w-full overflow-hidden py-0.5"
                >
                  <div className="identideck-marquee-track-left flex w-max items-center">
                    {[0, 1].map((dupIdx) => (
                      <div
                        key={dupIdx}
                        aria-hidden={dupIdx === 1 || undefined}
                        className="flex shrink-0 items-center gap-2 pr-2"
                      >
                        {ECOSYSTEM_MARQUEE_LOGOS.map((item) => (
                          <button
                            key={`${dupIdx}-${item.id}`}
                            type="button"
                            tabIndex={dupIdx === 1 ? -1 : undefined}
                            onClick={() => handleSelectType(item.type)}
                            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-black/[0.07] bg-white/85 px-2.5 text-xs font-medium text-[#111113] transition-colors hover:border-black/18 hover:bg-white dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:hover:border-white/18 dark:hover:bg-white/[0.08]"
                          >
                            <img
                              src={item.logo}
                              alt={dupIdx === 0 ? item.name : ''}
                              width={22}
                              height={22}
                              loading="eager"
                              decoding="async"
                              className="h-[22px] w-[22px] shrink-0 rounded-[6px] bg-white object-cover ring-1 ring-black/10"
                            />
                            <span className="whitespace-nowrap">{item.name}</span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* B) Horizontal Scroll-Snap Real Physical Bank Card Gallery */}
              <section
                aria-label={language === 'zh' ? '实体银行卡面画廊' : 'Physical Bank Card Gallery'}
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium tracking-wide text-[#71717A] dark:text-[#8E8E98]">
                    {language === 'zh'
                      ? '精选实体真卡面 · 左右滑动浏览'
                      : 'Curated 1:1 Physical Cards · Scroll Horizontally'}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#71717A] dark:text-[#8E8E98]">
                    10 / 52
                  </span>
                </div>

                <div
                  data-testid="bank-card-horizontal-strip"
                  className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 pt-1"
                >
                  {SHOWCASE_BANK_CARDS.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => handleSelectType('bank')}
                      className="group flex w-[196px] sm:w-[216px] shrink-0 snap-start cursor-pointer flex-col gap-1.5 text-left focus:outline-none"
                    >
                      <div
                        className={`relative aspect-[1.586/1] w-full overflow-hidden rounded-[14px] bg-black/[0.06] ring-1 ring-black/[0.09] shadow-[0_8px_20px_-10px_rgba(0,0,0,0.28)] dark:bg-white/[0.05] dark:ring-white/[0.12] dark:shadow-[0_12px_26px_-10px_rgba(0,0,0,0.82)] ${
                          prefersReducedMotion
                            ? ''
                            : 'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1'
                        }`}
                      >
                        <img
                          src={card.image}
                          alt={card.name}
                          loading="eager"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <span className="truncate px-0.5 text-xs font-medium text-[#52525B] transition-colors group-hover:text-[#111113] dark:text-[#A1A1AA] dark:group-hover:text-[#FAFAFA]">
                        {card.name}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Quiet Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] px-5 py-3.5 sm:px-6 dark:border-white/[0.07]">
              <span className="font-mono text-xs text-[#71717A] dark:text-[#8E8E98]">
                {language === 'zh'
                  ? '离线可用 · 零外部图床依赖'
                  : 'Offline Ready · Zero External Image Dependencies'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectType('email')}
                  className="tactile-press inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 text-xs font-medium text-[#111113] transition-colors hover:border-black/18 dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#FAFAFA] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
                >
                  <Plus className="h-3.5 w-3.5 opacity-75" />
                  <span>{language === 'zh' ? '添加邮箱 / SIM' : 'Add Email / SIM'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectType('bank')}
                  className="tactile-press inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl bg-[#111113] px-3.5 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-[#27272A] dark:border dark:border-white/[0.16] dark:bg-white/[0.13] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] dark:hover:bg-white/[0.19]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'zh' ? '添加银行卡' : 'Add Bank Card'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
