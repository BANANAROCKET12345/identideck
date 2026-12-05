import { useEffect, useId, useState } from 'react';
import { Mail } from 'lucide-react';
import {
  getFullColorLogoDomain,
  getLocalIdentityLogoPath,
  getRealBrandSvg,
  getRealLogoUrls,
  prefersFullColorLogo,
} from '../../data/brandIcons';
import type { CardNetwork } from '../../types/vault';

/**
 * Real Official Mail Provider Mark using local 128x128 App Store icons first,
 * with fallback to verified simple-icons SVGs & full-color domain logos.
 */
export function MailProviderLogo({
  provider,
  identifier,
  isLight,
}: {
  provider: string;
  identifier?: string;
  isLight: boolean;
}) {
  const key = provider.trim().toLowerCase();
  const localLogoPath = getLocalIdentityLogoPath(provider, identifier);
  const brandSvg = getRealBrandSvg(key);
  const preferColorImg = prefersFullColorLogo(key);
  const logoDomain = getFullColorLogoDomain(key);
  const logoUrls = getRealLogoUrls(logoDomain);
  const [localFailed, setLocalFailed] = useState(false);
  const [imgIdx, setImgIdx] = useState(0);

  useEffect(() => {
    setLocalFailed(false);
    setImgIdx(0);
  }, [key, logoDomain, localLogoPath]);

  if (localLogoPath && !localFailed) {
    return (
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[26%] bg-white shadow-[0_2px_8px_-2px_rgba(0,0,0,0.32)] ring-1 ring-inset ring-black/12">
        <img
          src={localLogoPath}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setLocalFailed(true)}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  if ((preferColorImg || !brandSvg) && logoUrls.length > 0 && imgIdx < logoUrls.length) {
    return (
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[26%] bg-white p-[5px] shadow-2xs ring-1 ring-inset ring-black/10">
        <img
          src={logoUrls[imgIdx]}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgIdx((i) => i + 1)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  if (brandSvg) {
    const isColorfulBrand =
      key === 'gmail' || key === 'proton' || key === 'proton-mail' || key === 'zoho';
    if (isColorfulBrand) {
      return (
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[26%] bg-white/95 shadow-2xs ring-1 ring-inset ring-black/10">
          <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill={`#${brandSvg.hex}`} aria-hidden="true">
            <path d={brandSvg.path} />
          </svg>
        </span>
      );
    }

    return (
      <span
        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[26%] ring-1 ring-inset ${
          isLight
            ? 'bg-white/85 ring-black/10 shadow-2xs'
            : 'bg-white/[0.13] ring-white/16 backdrop-blur-xs'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-[17px] w-[17px]"
          fill={isLight ? '#111113' : '#FFFFFF'}
          aria-hidden="true"
        >
          <path d={brandSvg.path} />
        </svg>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[26%] ring-1 ring-inset ${
        isLight
          ? 'bg-white/80 ring-black/10 shadow-2xs'
          : 'bg-white/[0.12] ring-white/15 backdrop-blur-xs'
      }`}
    >
      <Mail className="h-4 w-4" style={{ color: isLight ? '#111113' : '#FAFAFA' }} />
    </span>
  );
}

/**
 * Precision ISO-7816 Nano-SIM Gold Metal Contact Chip SVG (unique gradient IDs via useId)
 */
export function SimGoldChip({ compact }: { compact?: boolean }) {
  const uid = useId();
  const goldId = `${uid}-gold`;
  const glossId = `${uid}-gloss`;

  return (
    <svg
      viewBox="0 0 64 48"
      fill="none"
      className={compact ? 'h-8 w-11 shrink-0' : 'h-[40px] w-[52px] shrink-0'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={goldId} x1="0" y1="0" x2="64" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBEAB0" />
          <stop offset="35%" stopColor="#E4B854" />
          <stop offset="68%" stopColor="#C28824" />
          <stop offset="100%" stopColor="#F4D880" />
        </linearGradient>
        <linearGradient id={glossId} x1="4" y1="2" x2="54" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
        </linearGradient>
      </defs>

      <rect
        x="1"
        y="1"
        width="62"
        height="46"
        rx="8"
        fill={`url(#${goldId})`}
        stroke="#8C5F13"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <rect x="2" y="2" width="60" height="44" rx="7" fill={`url(#${glossId})`} />

      <g stroke="#6B470D" strokeOpacity="0.66" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 2V46" />
        <path d="M42 2V46" />
        <path d="M2 17H22" />
        <path d="M2 31H22" />
        <path d="M42 17H62" />
        <path d="M42 31H62" />
        <rect x="25.5" y="13.5" width="13" height="21" rx="3.2" fill="#E8C262" fillOpacity="0.4" />
        <path d="M32 2V13.5" />
        <path d="M32 34.5V46" />
      </g>

      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="43"
        rx="6.5"
        stroke="#FFF7D6"
        strokeOpacity="0.5"
        strokeWidth="0.75"
      />
    </svg>
  );
}

/**
 * Precision Metallic EMV Smartcard Payment Chip SVG for Physical Bank Cards
 */
export function BankEmvChip({ compact, warm }: { compact?: boolean; warm?: boolean }) {
  const uid = useId();
  const baseId = `${uid}-emv`;
  const shineId = `${uid}-emv-shine`;

  return (
    <svg
      viewBox="0 0 52 38"
      fill="none"
      className={compact ? 'h-6 w-8.5 shrink-0' : 'h-[30px] w-[42px] shrink-0'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={baseId} x1="0" y1="0" x2="52" y2="38" gradientUnits="userSpaceOnUse">
          {warm ? (
            <>
              <stop offset="0%" stopColor="#F9E59E" />
              <stop offset="48%" stopColor="#D7A747" />
              <stop offset="100%" stopColor="#F0CE73" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#F4F4F6" />
              <stop offset="46%" stopColor="#C8CCD4" />
              <stop offset="100%" stopColor="#E4E7EE" />
            </>
          )}
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="48" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
        </linearGradient>
      </defs>

      <rect
        x="1"
        y="1"
        width="50"
        height="36"
        rx="6.5"
        fill={`url(#${baseId})`}
        stroke={warm ? '#7A5412' : '#64748B'}
        strokeOpacity="0.55"
        strokeWidth="1.1"
      />
      <rect x="2" y="2" width="48" height="34" rx="5.5" fill={`url(#${shineId})`} />
      <g
        stroke={warm ? '#6B470D' : '#475569'}
        strokeOpacity="0.62"
        strokeWidth="1.15"
        strokeLinecap="round"
      >
        <path d="M17 1.5V36.5" />
        <path d="M35 1.5V36.5" />
        <path d="M1.5 13H17" />
        <path d="M1.5 25H17" />
        <path d="M35 13H50.5" />
        <path d="M35 25H50.5" />
        <rect x="20.5" y="10.5" width="11" height="17" rx="2.5" />
      </g>
    </svg>
  );
}

/**
 * Contactless NFC Payment Waves SVG
 */
export function ContactlessNfcIcon({
  isLight,
  inkColor,
}: {
  isLight: boolean;
  inkColor?: string;
}) {
  const stroke = inkColor ?? (isLight ? '#111113' : '#FFFFFF');
  return (
    <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true">
      <path d="M6.2 12.6a3.5 3.5 0 0 0 0-5.2" stroke={stroke} strokeWidth="1.55" strokeLinecap="round" />
      <path d="M9.3 14.5a6.2 6.2 0 0 0 0-9" stroke={stroke} strokeWidth="1.55" strokeLinecap="round" />
      <path d="M12.5 16.4a8.9 8.9 0 0 0 0-12.8" stroke={stroke} strokeWidth="1.55" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Authentic 1:1 Vector Card Network Mark (Visa / Mastercard / AMEX / UnionPay / MyDebit / eWallet)
 */
export function CardNetworkLogo({
  network,
  isLight,
  inkColor,
  visaInkColor,
}: {
  network?: CardNetwork;
  isLight: boolean;
  inkColor?: string;
  visaInkColor?: string;
}) {
  const ink = inkColor ?? (isLight ? '#111113' : '#FFFFFF');
  const resolved = network ?? 'visa';

  if (resolved === 'mastercard') {
    return (
      <span className="inline-flex flex-col items-center leading-none shrink-0">
        <svg viewBox="0 0 36 22" fill="none" className="h-[20px] w-[32px]" aria-hidden="true">
          <circle cx="13" cy="11" r="8.5" fill="#EB001B" fillOpacity="0.96" />
          <circle cx="23" cy="11" r="8.5" fill="#F79E1B" fillOpacity="0.96" />
          <path
            d="M18 4.2a8.5 8.5 0 0 0 0 13.6 8.5 8.5 0 0 0 0-13.6Z"
            fill="#FF5F00"
          />
        </svg>
      </span>
    );
  }

  if (resolved === 'visa') {
    const visaFill = visaInkColor ?? (isLight ? '#1A1F71' : '#FFFFFF');
    const visaSvg = getRealBrandSvg('visa');
    if (visaSvg) {
      return (
        <svg viewBox="0 0 24 24" className="h-[22px] w-10 shrink-0" fill={visaFill} aria-hidden="true">
          <path d={visaSvg.path} />
        </svg>
      );
    }
    return (
      <span
        className="font-mono text-xs font-extrabold italic tracking-wider"
        style={{ color: visaFill }}
      >
        VISA
      </span>
    );
  }

  if (resolved === 'amex') {
    const amexSvg = getRealBrandSvg('amex');
    if (amexSvg) {
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-6 shrink-0" fill={ink} aria-hidden="true">
          <path d={amexSvg.path} />
        </svg>
      );
    }
    return (
      <span
        className={`rounded px-1.5 py-0.5 font-mono text-xs font-bold tracking-wider ring-1 ring-inset ${
          isLight ? 'ring-black/25 text-[#111113]' : 'ring-white/30 text-white'
        }`}
      >
        AMEX
      </span>
    );
  }

  if (resolved === 'unionpay') {
    return (
      <span className="inline-flex h-5 items-center overflow-hidden rounded-[4px] bg-[#007B84] ring-1 ring-inset ring-white/25 shadow-2xs">
        <span className="flex h-full items-center bg-[#D91F26] px-1 text-xs font-bold italic text-white">
          Union
        </span>
        <span className="flex h-full items-center bg-[#00447C] px-1 text-xs font-bold italic text-white">
          Pay
        </span>
      </span>
    );
  }

  if (resolved === 'mydebit') {
    return (
      <span className="inline-flex h-5 items-center gap-0.5 rounded-[4px] bg-white/95 px-1.5 font-sans text-xs font-extrabold tracking-tight text-[#00338D] ring-1 ring-inset ring-black/15 shadow-2xs">
        <span>My</span>
        <span className="text-[#E31837]">Debit</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-xs font-bold tracking-tight ring-1 ring-inset ${
        isLight
          ? 'bg-black/[0.08] text-[#111113] ring-black/15'
          : 'bg-white/[0.14] text-white ring-white/22'
      }`}
    >
      eWallet
    </span>
  );
}

export function Signal5GBars({ isLight }: { isLight: boolean }) {
  const fill = isLight ? '#111113' : '#FFFFFF';
  return (
    <svg viewBox="0 0 22 14" fill="none" className="h-3.5 w-5 shrink-0" aria-hidden="true">
      <rect x="1" y="9" width="3" height="4" rx="1" fill={fill} fillOpacity="0.45" />
      <rect x="6" y="6.5" width="3" height="6.5" rx="1" fill={fill} fillOpacity="0.65" />
      <rect x="11" y="4" width="3" height="9" rx="1" fill={fill} fillOpacity="0.84" />
      <rect x="16" y="1.5" width="3" height="11.5" rx="1" fill={fill} />
    </svg>
  );
}
