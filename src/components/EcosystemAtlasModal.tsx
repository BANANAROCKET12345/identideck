import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Landmark, Plus, Search, X } from 'lucide-react';
import { BANK_CATALOG, type BankPreset } from '../data/bankCatalog';
import { getCarrierSimSkin } from '../data/bankCardSkins';
import { useDialogLayer } from '../hooks/useDialogLayer';
import { useT } from '../i18n/translations';
import type { IdentityType } from '../types/vault';
import { usePrefersReducedMotion } from './MotionPrimitives';
import { SimCardArtwork } from './SimCardArtwork';

export interface EcosystemAtlasModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddIdentityWithType: (type: IdentityType, defaultProviderId?: string) => void;
}

type AtlasTabId = 'all' | 'malaysia' | 'digital' | 'global' | 'china' | 'sim' | 'email';

interface CarrierAtlasItem {
  id: string;
  nameZh: string;
  nameEn: string;
  silkscreen: string;
  countryCode: string;
  regionLabel: string;
}

interface EmailAtlasItem {
  id: string;
  nameZh: string;
  nameEn: string;
  domain: string;
  gradient: string;
  isLightSurface?: boolean;
}

// 11 verified bundled real official 5G SIM carriers (/identity-logos/*.webp + 1:1 SimCardArtwork)
export const ATLAS_SIM_CARRIERS: ReadonlyArray<CarrierAtlasItem> = [
  { id: 'maxis', nameZh: 'Maxis 5G', nameEn: 'Maxis 5G', silkscreen: 'MAXIS 5G', countryCode: '+60', regionLabel: 'MY' },
  { id: 'hotlink', nameZh: 'Hotlink 5G', nameEn: 'Hotlink 5G', silkscreen: 'HOTLINK 5G', countryCode: '+60', regionLabel: 'MY' },
  { id: 'celcomdigi', nameZh: 'CelcomDigi', nameEn: 'CelcomDigi', silkscreen: 'CELCOMDIGI', countryCode: '+60', regionLabel: 'MY' },
  { id: 'umobile', nameZh: 'U Mobile', nameEn: 'U Mobile', silkscreen: 'U MOBILE', countryCode: '+60', regionLabel: 'MY' },
  { id: 'unifi', nameZh: 'Unifi Mobile', nameEn: 'Unifi Mobile', silkscreen: 'UNIFI 5G', countryCode: '+60', regionLabel: 'MY' },
  { id: 'yes5g', nameZh: 'Yes 5G', nameEn: 'Yes 5G', silkscreen: 'YES 5G', countryCode: '+60', regionLabel: 'MY' },
  { id: 'tunetalk', nameZh: 'Tune Talk', nameEn: 'Tune Talk', silkscreen: 'TUNE TALK', countryCode: '+60', regionLabel: 'MY' },
  { id: 'singtel', nameZh: 'Singtel 新电信', nameEn: 'Singtel 5G', silkscreen: 'SINGTEL 5G', countryCode: '+65', regionLabel: 'SG' },
  { id: 'chinamobile', nameZh: '中国移动', nameEn: 'China Mobile', silkscreen: 'CHINA MOBILE', countryCode: '+86', regionLabel: 'CN' },
  { id: 'chinaunicom', nameZh: '中国联通', nameEn: 'China Unicom', silkscreen: 'CHINA UNICOM', countryCode: '+86', regionLabel: 'CN' },
  { id: 'chinatelecom', nameZh: '中国电信', nameEn: 'China Telecom', silkscreen: 'CHINA TELECOM', countryCode: '+86', regionLabel: 'CN' },
];

// 10 verified bundled real official email providers (/identity-logos/*.webp)
export const ATLAS_EMAIL_PROVIDERS: ReadonlyArray<EmailAtlasItem> = [
  { id: 'gmail', nameZh: 'Gmail', nameEn: 'Gmail', domain: 'GMAIL.COM', gradient: 'linear-gradient(146deg, #25262C 0%, #14151A 55%, #0A0A0D 100%)' },
  { id: 'icloud', nameZh: 'iCloud 邮箱', nameEn: 'iCloud Mail', domain: 'ICLOUD.COM', gradient: 'linear-gradient(146deg, #1E3A5F 0%, #12243E 55%, #091322 100%)' },
  { id: 'outlook', nameZh: 'Outlook', nameEn: 'Outlook', domain: 'OUTLOOK.COM', gradient: 'linear-gradient(146deg, #0D4B7A 0%, #072E4E 55%, #04192C 100%)' },
  { id: 'proton', nameZh: 'Proton Mail', nameEn: 'Proton Mail', domain: 'PROTON.ME', gradient: 'linear-gradient(146deg, #3B2F63 0%, #241C40 55%, #120E22 100%)' },
  { id: 'qq', nameZh: 'QQ 邮箱', nameEn: 'QQ Mail', domain: 'QQ.COM', gradient: 'linear-gradient(146deg, #1E3654 0%, #112238 55%, #081220 100%)' },
  { id: '163', nameZh: '网易 163 邮箱', nameEn: '163 Mail', domain: '163.COM', gradient: 'linear-gradient(146deg, #4E1E22 0%, #2E1114 55%, #18080A 100%)' },
  { id: 'yahoo', nameZh: 'Yahoo Mail', nameEn: 'Yahoo Mail', domain: 'YAHOO.COM', gradient: 'linear-gradient(146deg, #3D1E5E 0%, #25113B 55%, #130820 100%)' },
  { id: 'zoho', nameZh: 'Zoho Mail', nameEn: 'Zoho Mail', domain: 'ZOHO.COM', gradient: 'linear-gradient(146deg, #1C3D35 0%, #102621 55%, #081411 100%)' },
  { id: 'fastmail', nameZh: 'Fastmail', nameEn: 'Fastmail', domain: 'FASTMAIL.COM', gradient: 'linear-gradient(146deg, #273244 0%, #161E2B 55%, #0B1017 100%)' },
  { id: 'tuta', nameZh: 'Tuta 加密邮箱', nameEn: 'Tuta Mail', domain: 'TUTA.COM', gradient: 'linear-gradient(146deg, #4A1925 0%, #2C0E16 55%, #16070B 100%)' },
];

// Featured bundled real official logos for the compact Ecosystem Marquee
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

// Iconic 10 bank cards kept exported for backwards compatibility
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

const TOTAL_ASSETS_COUNT =
  BANK_CATALOG.length + ATLAS_SIM_CARRIERS.length + ATLAS_EMAIL_PROVIDERS.length;

function matchesQuery(q: string, values: ReadonlyArray<string>): boolean {
  if (!q) return true;
  return values.some((v) => v.toLowerCase().includes(q));
}

function getNetworkLabel(network: BankPreset['defaultNetwork']): string {
  switch (network) {
    case 'visa':
      return 'Visa';
    case 'mastercard':
      return 'Mastercard';
    case 'unionpay':
      return 'UnionPay';
    case 'amex':
      return 'AMEX';
    case 'mydebit':
      return 'MyDebit';
    case 'ewallet':
      return 'eWallet';
    default:
      return String(network).toUpperCase();
  }
}

export function EcosystemAtlasModal({
  isOpen,
  onClose,
  onAddIdentityWithType,
}: EcosystemAtlasModalProps) {
  const { language } = useT();
  const prefersReducedMotion = usePrefersReducedMotion();
  const zh = language === 'zh';

  const [activeTab, setActiveTab] = useState<AtlasTabId>('all');
  const [query, setQuery] = useState('');

  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogLayer({ isOpen, onClose, containerRef: dialogRef });

  const q = query.trim().toLowerCase();

  const tabCounts = useMemo(
    () => ({
      all: TOTAL_ASSETS_COUNT,
      malaysia: BANK_CATALOG.filter((b) => b.region === 'malaysia').length,
      digital: BANK_CATALOG.filter((b) => b.isDigitalBank).length,
      global: BANK_CATALOG.filter((b) => b.region === 'global').length,
      china: BANK_CATALOG.filter((b) => b.region === 'china').length,
      sim: ATLAS_SIM_CARRIERS.length,
      email: ATLAS_EMAIL_PROVIDERS.length,
    }),
    [],
  );

  const filteredBanks = useMemo(() => {
    if (activeTab === 'sim' || activeTab === 'email') return [];
    return BANK_CATALOG.filter((bank) => {
      if (activeTab === 'digital' && !bank.isDigitalBank) return false;
      if (
        (activeTab === 'malaysia' || activeTab === 'global' || activeTab === 'china') &&
        bank.region !== activeTab
      ) {
        return false;
      }
      return matchesQuery(q, [
        bank.id,
        bank.nameZh,
        bank.nameEn,
        bank.domain,
        ...bank.aliases,
      ]);
    });
  }, [activeTab, q]);

  const filteredSims = useMemo(() => {
    if (activeTab !== 'all' && activeTab !== 'sim') return [];
    return ATLAS_SIM_CARRIERS.filter((sim) =>
      matchesQuery(q, [sim.id, sim.nameZh, sim.nameEn, sim.silkscreen, sim.countryCode, sim.regionLabel, 'sim', '5g']),
    );
  }, [activeTab, q]);

  const filteredEmails = useMemo(() => {
    if (activeTab !== 'all' && activeTab !== 'email') return [];
    return ATLAS_EMAIL_PROVIDERS.filter((mail) =>
      matchesQuery(q, [mail.id, mail.nameZh, mail.nameEn, mail.domain, 'email', 'mail', '邮箱']),
    );
  }, [activeTab, q]);

  const totalVisible = filteredBanks.length + filteredSims.length + filteredEmails.length;

  if (typeof document === 'undefined') return null;

  const handlePick = (type: IdentityType, providerId?: string) => {
    onClose();
    onAddIdentityWithType(type, providerId);
  };

  const tabs: ReadonlyArray<{ id: AtlasTabId; label: string; count: number }> = [
    { id: 'all', label: zh ? '全部' : 'All', count: tabCounts.all },
    { id: 'malaysia', label: zh ? '大马' : 'MY', count: tabCounts.malaysia },
    { id: 'digital', label: zh ? '数字银行' : 'Digital', count: tabCounts.digital },
    { id: 'global', label: zh ? '国际/SG' : 'Global', count: tabCounts.global },
    { id: 'china', label: zh ? '中国' : 'CN', count: tabCounts.china },
    { id: 'sim', label: zh ? '5G SIM' : '5G SIM', count: tabCounts.sim },
    { id: 'email', label: zh ? '邮箱' : 'Email', count: tabCounts.email },
  ];

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={
            zh
              ? '52 家银行与 21 家身份资产 1:1 图鉴'
              : '52 Banks & 21 Identity Assets 1:1 Atlas'
          }
          data-testid="ecosystem-atlas-modal"
          className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-5"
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
            className="glass-sheet relative z-10 flex h-[90dvh] sm:h-auto sm:max-h-[88dvh] w-full max-w-[960px] flex-col overflow-hidden rounded-t-[26px] text-fg sm:rounded-[26px]"
          >
            {/* Subtle Top Specular Rim */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent dark:via-white/25"
            />

            {/* Header */}
            <div className="shrink-0 border-b border-black/[0.06] px-4 py-3.5 sm:px-6 sm:py-4 dark:border-white/[0.07]">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-black/[0.05] text-fg dark:bg-white/[0.08]">
                      <Landmark className="h-3.5 w-3.5" />
                    </span>
                    <h2 className="truncate text-[15px] font-semibold tracking-tight text-fg">
                      {zh
                        ? '1:1 银行与身份资产图鉴'
                        : '1:1 Bank & Identity Asset Atlas'}
                    </h2>
                    <span className="hidden sm:inline-flex shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 text-xs font-medium tabular-nums text-fg-2 dark:bg-white/[0.08]">
                      {BANK_CATALOG.length} + {ATLAS_SIM_CARRIERS.length} + {ATLAS_EMAIL_PROVIDERS.length}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-fg-3">
                    {zh
                      ? `完整收录 ${BANK_CATALOG.length} 张真实银行卡面 · ${ATLAS_SIM_CARRIERS.length} 张实体 5G SIM · ${ATLAS_EMAIL_PROVIDERS.length} 张钛金属邮箱卡，点击任意卡片直接预选添加`
                      : `Full library: ${BANK_CATALOG.length} physical bank cards · ${ATLAS_SIM_CARRIERS.length} 5G SIMs · ${ATLAS_EMAIL_PROVIDERS.length} email passes. Click any card to pre-select.`}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  data-testid="ecosystem-atlas-close"
                  aria-label={zh ? '关闭图鉴' : 'Close atlas'}
                  className="hit-area inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/[0.05] text-fg-2 transition-colors hover:bg-black/[0.09] hover:text-fg dark:bg-white/[0.07] dark:hover:bg-white/[0.12]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Search + Category Filter Strip */}
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-[260px] shrink-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-3" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      zh ? '搜索银行、数字银行、SIM 或邮箱…' : 'Search bank, SIM, or email…'
                    }
                    data-testid="atlas-search-input"
                    aria-label={zh ? '搜索图鉴' : 'Search atlas'}
                    className="h-9 w-full rounded-xl border border-black/[0.09] bg-white/90 pl-8.5 pr-8 text-xs text-fg placeholder:text-fg-3 focus:border-fg focus:outline-none dark:border-white/[0.1] dark:bg-white/[0.05]"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label={zh ? '清空搜索' : 'Clear search'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-fg-3 hover:text-fg"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div
                  role="tablist"
                  aria-label={zh ? '图鉴分类筛选' : 'Atlas categories'}
                  className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
                >
                  {tabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`atlas-tab-${tab.id}`}
                        onClick={() => setActiveTab(tab.id)}
                        className={`touch-chip relative inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-fg/40 ${
                          active
                            ? 'text-white dark:text-[#FAFAFA]'
                            : 'bg-black/[0.045] text-fg-2 hover:bg-black/[0.08] hover:text-fg dark:bg-white/[0.05] dark:hover:bg-white/[0.1]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={prefersReducedMotion ? undefined : 'atlas-active-tab'}
                            aria-hidden="true"
                            transition={{ type: 'spring', stiffness: 520, damping: 38, mass: 0.8 }}
                            className="pointer-events-none absolute inset-0 rounded-full bg-[#111113] dark:bg-white/[0.16] dark:ring-1 dark:ring-inset dark:ring-white/[0.2]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                        <span className={`relative z-10 tabular-nums ${active ? 'opacity-75' : 'text-fg-3'}`}>
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="thin-scrollbar flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
              <motion.div
                key={activeTab}
                initial={prefersReducedMotion ? false : { opacity: 0.01, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.24, ease: [0.32, 0.72, 0, 1] }
                }
                className="space-y-6"
              >
              {/* Compact Real-Logo Marquee on All tab when not actively searching */}
              {activeTab === 'all' && !q && (
                <section aria-label={zh ? '原生支持官方图标' : 'Native Official Logos'}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium tracking-wide text-fg-3">
                      {zh
                        ? '官方品牌真标 · 悬停或聚焦暂停'
                        : 'Official Brand Marks · Hover or Focus to Pause'}
                    </span>
                    <span className="text-xs tabular-nums text-fg-3">
                      {BANK_CATALOG.length} + {ATLAS_SIM_CARRIERS.length + ATLAS_EMAIL_PROVIDERS.length}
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
                              onClick={() => handlePick(item.type, item.id)}
                              className="inline-flex h-8.5 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-black/[0.07] bg-white/85 px-2.5 text-xs font-medium text-fg transition-colors hover:border-black/18 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-fg/40 dark:border-white/[0.08] dark:bg-white/[0.04] dark:hover:border-white/18 dark:hover:bg-white/[0.08]"
                            >
                              <img
                                src={item.logo}
                                alt={dupIdx === 0 ? item.name : ''}
                                width={20}
                                height={20}
                                loading="eager"
                                decoding="async"
                                className="h-5 w-5 shrink-0 rounded-[5px] bg-white object-cover ring-1 ring-black/10"
                              />
                              <span className="whitespace-nowrap">{item.name}</span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Empty Search Fallback */}
              {totalVisible === 0 && (
                <div className="rounded-2xl border border-dashed border-black/[0.12] px-6 py-12 text-center dark:border-white/[0.12]">
                  <p className="text-sm font-medium text-fg">
                    {zh ? `没有找到「${query.trim()}」` : `No results for "${query.trim()}"`}
                  </p>
                  <p className="mt-1 text-xs text-fg-3">
                    {zh
                      ? '可以清空筛选词浏览全部 73 项官方资产，或直接添加自定义卡片'
                      : 'Clear the filter to browse all 73 bundled assets, or add a custom card.'}
                  </p>
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setActiveTab('all');
                      }}
                      className="inline-flex h-8.5 cursor-pointer items-center rounded-xl border border-black/[0.1] bg-white px-3 text-xs font-medium text-fg hover:bg-black/[0.03] dark:border-white/[0.12] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
                    >
                      {zh ? '重置筛选' : 'Reset filters'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePick('bank')}
                      className="inline-flex h-8.5 cursor-pointer items-center gap-1 rounded-xl bg-[#111113] px-3 text-xs font-medium text-white dark:bg-white/[0.16] dark:text-[#FAFAFA]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{zh ? '自定义添加' : 'Add Custom'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Section 1: ALL Real 1:1 Physical Bank Card Artworks (up to 52/52) */}
              {filteredBanks.length > 0 && (
                <section aria-label={zh ? '1:1 真实银行卡面' : '1:1 Physical Bank Cards'}>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium tracking-wide text-fg-3">
                      {zh ? '1:1 真实实体银行卡面' : '1:1 Physical Bank Cards'}
                    </span>
                    <span className="text-xs tabular-nums text-fg-3">
                      {filteredBanks.length} / {BANK_CATALOG.length}
                    </span>
                  </div>

                  <div
                    data-testid="bank-card-horizontal-strip"
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5"
                  >
                    {filteredBanks.map((bank) => (
                      <button
                        key={bank.id}
                        type="button"
                        data-testid={`atlas-bank-card-${bank.id}`}
                        onClick={() => handlePick('bank', bank.id)}
                        className="group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-2xl p-1 text-left transition-colors hover:bg-black/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-fg/45 dark:hover:bg-white/[0.04]"
                      >
                        <div
                          className={`relative aspect-[1.586/1] w-full overflow-hidden rounded-[12px] bg-black/[0.06] ring-1 ring-black/[0.09] shadow-[0_8px_20px_-12px_rgba(0,0,0,0.3)] dark:bg-white/[0.05] dark:ring-white/[0.12] dark:shadow-[0_12px_24px_-12px_rgba(0,0,0,0.85)] ${
                            prefersReducedMotion
                              ? ''
                              : 'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5'
                          }`}
                        >
                          <img
                            src={`/bank-cards/${bank.id}.webp`}
                            alt={zh ? bank.nameZh : bank.nameEn}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="flex min-w-0 items-center gap-2 px-0.5">
                          <img
                            src={`/bank-logos/${bank.id}.webp`}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-5 w-5 shrink-0 rounded-[5px] bg-white object-cover ring-1 ring-black/10 dark:ring-white/15"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-fg">
                              {zh ? bank.nameZh : bank.nameEn}
                            </div>
                            <div className="flex items-center gap-1.5 truncate text-xs text-fg-3">
                              <span>{getNetworkLabel(bank.defaultNetwork)}</span>
                              {bank.isDigitalBank && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-emerald-700 dark:text-emerald-400">
                                    {zh ? '数字银行' : 'Digital'}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Section 2: ALL 11 Authentic 1:1 Physical 5G Triple-Cut USIM Cards */}
              {filteredSims.length > 0 && (
                <section aria-label={zh ? '1:1 三合一 5G SIM 实体卡' : '1:1 Triple-Cut 5G USIM Cards'}>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium tracking-wide text-fg-3">
                      {zh ? '1:1 三合一实体 5G SIM 手机卡' : '1:1 Triple-Cut 5G USIM Cards'}
                    </span>
                    <span className="text-xs tabular-nums text-fg-3">
                      {filteredSims.length} / {ATLAS_SIM_CARRIERS.length}
                    </span>
                  </div>

                  <div
                    data-testid="atlas-sim-grid"
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5"
                  >
                    {filteredSims.map((sim) => {
                      const skin = getCarrierSimSkin(sim.id);
                      const isLight = skin?.isLightSurface ?? false;
                      return (
                        <button
                          key={sim.id}
                          type="button"
                          data-testid={`atlas-sim-card-${sim.id}`}
                          onClick={() => handlePick('phone', sim.id)}
                          className="group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-2xl p-1 text-left transition-colors hover:bg-black/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-fg/45 dark:hover:bg-white/[0.04]"
                        >
                          <div
                            style={{ background: skin?.background ?? '#14532D' }}
                            className={`relative flex aspect-[1.586/1] w-full flex-col justify-between overflow-hidden rounded-[12px] p-2.5 ring-1 ring-inset ${
                              isLight ? 'ring-black/15' : 'ring-white/18'
                            } shadow-[0_8px_20px_-12px_rgba(0,0,0,0.3)] dark:shadow-[0_12px_24px_-12px_rgba(0,0,0,0.85)] ${
                              prefersReducedMotion
                                ? ''
                                : 'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5'
                            }`}
                          >
                            {skin && (
                              <SimCardArtwork
                                artwork={skin.artwork}
                                isLightSurface={isLight}
                              />
                            )}
                            {skin && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
                                style={{ background: skin.accentBar }}
                              />
                            )}

                            <div className="relative z-10 flex items-center justify-between gap-1.5">
                              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] bg-white shadow-xs ring-1 ring-black/12">
                                <img
                                  src={`/identity-logos/${sim.id}.webp`}
                                  alt=""
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover"
                                />
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-xs font-semibold ${
                                  isLight
                                    ? 'bg-black/[0.08] text-[#111113]'
                                    : 'bg-black/30 text-white/95'
                                }`}
                              >
                                {sim.countryCode}
                              </span>
                            </div>

                            <div className="relative z-10 flex items-end justify-between gap-1">
                              {/* Mini ISO-7816 Gold Contact Chip */}
                              <span
                                aria-hidden="true"
                                className="inline-block h-5 w-7 shrink-0 rounded-[4px] border border-[#8C5F13]/65 bg-gradient-to-br from-[#FBEAB0] via-[#E4B854] to-[#C28824] shadow-2xs"
                              />
                              <span
                                className={`truncate font-mono text-xs font-semibold tracking-wider uppercase ${
                                  skin?.darkBottomBand || !isLight ? 'text-white/90' : 'text-[#111113]/85'
                                }`}
                              >
                                {sim.regionLabel} · 5G
                              </span>
                            </div>
                          </div>

                          <div className="flex min-w-0 items-center gap-2 px-0.5">
                            <img
                              src={`/identity-logos/${sim.id}.webp`}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              className="h-5 w-5 shrink-0 rounded-[5px] bg-white object-cover ring-1 ring-black/10 dark:ring-white/15"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-medium text-fg">
                                {zh ? sim.nameZh : sim.nameEn}
                              </div>
                              <div className="truncate font-mono text-xs text-fg-3">
                                {sim.countryCode} · {skin?.simSpecLabel ?? '5G NANO-SIM'}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Section 3: ALL 10 Apple Card Anodized Titanium Email Identity Passes */}
              {filteredEmails.length > 0 && (
                <section aria-label={zh ? '钛金属邮箱身份卡' : 'Titanium Email Identity Passes'}>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium tracking-wide text-fg-3">
                      {zh ? '阳极氧化钛金属邮箱身份卡' : 'Anodized Titanium Email Passes'}
                    </span>
                    <span className="text-xs tabular-nums text-fg-3">
                      {filteredEmails.length} / {ATLAS_EMAIL_PROVIDERS.length}
                    </span>
                  </div>

                  <div
                    data-testid="atlas-email-grid"
                    className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5"
                  >
                    {filteredEmails.map((mail) => (
                      <button
                        key={mail.id}
                        type="button"
                        data-testid={`atlas-email-card-${mail.id}`}
                        onClick={() => handlePick('email', mail.id)}
                        className="group flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-2xl p-1 text-left transition-colors hover:bg-black/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-fg/45 dark:hover:bg-white/[0.04]"
                      >
                        <div
                          style={{ background: mail.gradient }}
                          className={`relative flex aspect-[1.586/1] w-full flex-col justify-between overflow-hidden rounded-[12px] p-3 ring-1 ring-inset ring-white/16 shadow-[0_8px_20px_-12px_rgba(0,0,0,0.34)] dark:shadow-[0_12px_24px_-12px_rgba(0,0,0,0.88)] ${
                            prefersReducedMotion
                              ? ''
                              : 'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-0.5'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
                          />
                          <div className="email-anodized-brushed pointer-events-none absolute inset-0" />

                          <div className="relative z-10 flex items-center justify-between gap-2">
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[7px] bg-white shadow-xs ring-1 ring-black/10">
                              <img
                                src={`/identity-logos/${mail.id}.webp`}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                              />
                            </span>
                            <span
                              aria-hidden="true"
                              className="inline-flex h-4 w-6 items-center justify-center rounded-[4px] border border-white/16 bg-white/[0.04]"
                            >
                              <span className="h-2 w-3 rounded-[1.5px] border border-white/22" />
                            </span>
                          </div>

                          <div className="relative z-10">
                            <div className="truncate text-xs font-semibold text-white">
                              {zh ? mail.nameZh : mail.nameEn}
                            </div>
                            <div className="truncate font-mono text-xs tracking-wider text-white/60">
                              {mail.domain}
                            </div>
                          </div>
                        </div>

                        <div className="flex min-w-0 items-center gap-2 px-0.5">
                          <img
                            src={`/identity-logos/${mail.id}.webp`}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-5 w-5 shrink-0 rounded-[5px] bg-white object-cover ring-1 ring-black/10 dark:ring-white/15"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-fg">
                              {zh ? mail.nameZh : mail.nameEn}
                            </div>
                            <div className="truncate font-mono text-xs text-fg-3">
                              {mail.domain.toLowerCase()}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              </motion.div>
            </div>

            {/* Quiet Action Footer */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-black/[0.06] px-4 py-3 sm:px-6 sm:py-3.5 dark:border-white/[0.07]">
              <span className="text-xs text-fg-3">
                {zh
                  ? `离线可用 · 125/125 本地高清真标与卡面零外部图床`
                  : `Offline Ready · 125/125 Bundled Official Assets`}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePick('phone')}
                  className="tactile-press inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl border border-black/[0.08] bg-white px-3 text-xs font-medium text-fg transition-colors hover:border-black/18 dark:border-white/[0.1] dark:bg-white/[0.04] dark:hover:border-white/20 dark:hover:bg-white/[0.08]"
                >
                  <Plus className="h-3.5 w-3.5 opacity-75" />
                  <span>{zh ? '添加邮箱 / SIM' : 'Add Email / SIM'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePick('bank')}
                  className="tactile-press inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-xl bg-[#111113] px-3.5 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-colors hover:bg-[#27272A] dark:border dark:border-white/[0.16] dark:bg-white/[0.13] dark:text-[#FAFAFA] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] dark:hover:bg-white/[0.19]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{zh ? '添加银行卡' : 'Add Bank Card'}</span>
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
