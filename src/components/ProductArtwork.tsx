import React from 'react';
import { useLocale } from '../lib/i18n';

interface ProductArtworkProps {
  artworkKey: string;
  className?: string;
  compact?: boolean;
}

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  artworkKey,
  className = 'w-full h-full',
  compact = false,
}) => {
  const idSuffix = React.useId().replace(/:/g, '');
  const [failedPhotoKey, setFailedPhotoKey] = React.useState('');
  const { t } = useLocale();
  const marketArt: Record<string, { label: string; tone: string }> = {
    coffee: { label: 'artCoffee', tone: 'bg-[#E8D2B5]' },
    jebena: { label: 'artJebena', tone: 'bg-[#D5B08A]' },
    berbere: { label: 'artBerbere', tone: 'bg-[#F0C1A1]' },
    teff: { label: 'artTeff', tone: 'bg-[#E5D9B6]' },
    shiro: { label: 'artShiro', tone: 'bg-[#E7D5B8]' },
    netela: { label: 'artNetela', tone: 'bg-[#D5E0D4]' },
    gabi: { label: 'artGabi', tone: 'bg-[#D7C9B6]' },
    mitad: { label: 'artMitad', tone: 'bg-[#E5C8A8]' },
    solar: { label: 'artSolar', tone: 'bg-[#F0D99A]' },
    phone: { label: 'artPhone', tone: 'bg-[#C9D6D1]' },
    powerbank: { label: 'artPowerbank', tone: 'bg-[#D2D7C2]' },
    butter: { label: 'artButter', tone: 'bg-[#E8D8A7]' },
  };
  const localArt = marketArt[artworkKey];

  if (localArt && failedPhotoKey !== artworkKey) {
    return (
      <div className={`relative overflow-hidden ${className} ${localArt.tone}`}>
        <img
          src={`/product-images/${artworkKey}.jpg`}
          alt={t(localArt.label)}
          loading={compact ? 'lazy' : 'eager'}
          className="h-full w-full object-cover"
          onError={() => setFailedPhotoKey(artworkKey)}
        />
      </div>
    );
  }

  if (localArt) {
    return (
      <div
        role="img"
        aria-label={`${t(localArt.label)} · ${t('noImage')}`}
        className={`relative flex flex-col items-center justify-center overflow-hidden ${className} ${localArt.tone}`}
      >
        <svg viewBox="0 0 280 210" className="relative w-full h-full p-3" aria-hidden="true">
          <defs>
            <linearGradient id={`market-clay-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C98552" />
              <stop offset="48%" stopColor="#9E5939" />
              <stop offset="100%" stopColor="#633A2B" />
            </linearGradient>
            <linearGradient id={`market-paper-${idSuffix}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F5E6C9" />
              <stop offset="100%" stopColor="#C99C67" />
            </linearGradient>
            <linearGradient id={`market-metal-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#64716C" />
              <stop offset="50%" stopColor="#273C3A" />
              <stop offset="100%" stopColor="#122927" />
            </linearGradient>
            <linearGradient id={`market-cloth-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFDF4" />
              <stop offset="100%" stopColor="#D8D2C3" />
            </linearGradient>
          </defs>
          <ellipse cx="140" cy="183" rx="72" ry="10" fill="#573D2D" opacity="0.18" />
          {artworkKey === 'coffee' && (
            <g>
              <path d="M92 52 112 36h57l20 16v112H92Z" fill={`url(#market-paper-${idSuffix})`} stroke="#9D744E" strokeWidth="2" />
              <path d="m92 52 20-16v18H92m77-18 20 16h-20Z" fill="#B78651" />
              <path d="M103 78h75v62h-75Z" fill="#F7F1E5" stroke="#B49A76" />
              <path d="M111 87h59M111 94h59" stroke="#8E6845" strokeWidth="2" opacity=".65" />
              <ellipse cx="140" cy="115" rx="11" ry="14" fill="#6F4229" />
              <path d="M135 105q9 10 0 20m11-20q-9 10 0 20" fill="none" stroke="#D6A36B" strokeWidth="2" />
              <path d="M106 151h68" stroke="#9D744E" strokeWidth="3" />
            </g>
          )}
          {artworkKey === 'jebena' && (
            <g>
              <path d="M125 54h30v20l12 10q8 6 8 20v40q0 26-35 26t-35-26v-40q0-14 8-20l12-10Z" fill={`url(#market-clay-${idSuffix})`} stroke="#633A2B" strokeWidth="3" />
              <path d="M124 54q0-18 16-18t16 18m-32 19h32" fill="none" stroke="#633A2B" strokeWidth="7" strokeLinecap="round" />
              <path d="M103 100H86q-17 0-17 20v17q0 20 17 20h15" fill="none" stroke="#7C4934" strokeWidth="9" />
              <path d="M174 101q22-4 30 9l-17 11-13-5" fill="#A8603D" stroke="#633A2B" strokeWidth="3" />
              <path d="M113 105h52m-50 13h48m-44 13h40" stroke="#E4B27D" strokeWidth="3" opacity=".6" />
              <path d="M63 163h26l-3 15H67Zm126-2h27l-4 17h-19Z" fill="#B8754C" stroke="#75452F" strokeWidth="2" />
            </g>
          )}
          {artworkKey === 'berbere' && (
            <g>
              <path d="M104 70h72l-5 99h-62Z" fill="#A62C1D" stroke="#6F261D" strokeWidth="3" />
              <path d="M108 76h64v76h-64Z" fill="#C64625" />
              <path d="M98 64h84v17H98Z" rx="4" fill="#4B3930" />
              <path d="M108 98h64v43h-64Z" fill="#F7E6C8" stroke="#C9986A" strokeWidth="2" />
              <path d="M117 108h46m-46 7h46" stroke="#9B3D25" strokeWidth="3" />
              <circle cx="126" cy="128" r="4" fill="#C95331" /><circle cx="140" cy="128" r="4" fill="#A93622" /><circle cx="154" cy="128" r="4" fill="#C95331" />
            </g>
          )}
          {artworkKey === 'teff' && (
            <g>
              <path d="M95 65h90l-9 103q-36 19-72 0Z" fill={`url(#market-paper-${idSuffix})`} stroke="#9D744E" strokeWidth="3" />
              <path d="M95 65q45 15 90 0l-4 17q-41 13-82 0Z" fill="#B78651" />
              <path d="M111 102h58v44h-58Z" fill="#F5EEDC" stroke="#B49A76" strokeWidth="2" />
              <path d="M121 135q15-24 32 0m-16-25v26m-12-19q13 5 24 0" fill="none" stroke="#7B6B42" strokeWidth="3" strokeLinecap="round" />
              <g fill="#B89858"><circle cx="118" cy="91" r="2"/><circle cx="132" cy="94" r="2"/><circle cx="146" cy="91" r="2"/><circle cx="160" cy="95" r="2"/></g>
            </g>
          )}
          {artworkKey === 'shiro' && (
            <g>
              <ellipse cx="140" cy="145" rx="72" ry="23" fill="#F8F3E9" stroke="#A88A63" strokeWidth="4" />
              <path d="M70 142q7 41 70 42t70-42" fill="#E8D9C1" stroke="#A88A63" strokeWidth="4" />
              <ellipse cx="140" cy="139" rx="59" ry="17" fill="#D9A94F" />
              <ellipse cx="140" cy="133" rx="50" ry="12" fill="#EBC66C" />
              <g fill="#9B7138"><circle cx="116" cy="132" r="2.5"/><circle cx="137" cy="139" r="2"/><circle cx="158" cy="130" r="2.5"/><circle cx="173" cy="138" r="2"/></g>
              <path d="M145 73q-12-14 0-25m17 25q-12-14 0-25" fill="none" stroke="#FFF9E8" strokeWidth="5" strokeLinecap="round" opacity=".8" />
            </g>
          )}
          {artworkKey === 'netela' && (
            <g>
              <path d="M82 75 119 48h48l33 27-16 101H96Z" fill={`url(#market-cloth-${idSuffix})`} stroke="#A7A18F" strokeWidth="3" />
              <path d="m119 48 21 32 27-32m-27 32-19 96" fill="none" stroke="#C8C0AF" strokeWidth="3" />
              <path d="M94 151h94l-2 16H96Z" fill="#276C47" />
              <path d="M96 157h90m-74-6v15m17-15v15m17-15v15m17-15v15" stroke="#E3B63E" strokeWidth="4" />
              <path d="M99 171h84" stroke="#B64032" strokeWidth="4" />
            </g>
          )}
          {artworkKey === 'gabi' && (
            <g>
              <path d="M72 115 102 81h114l-22 36Z" fill="#6A6F68" />
              <path d="M72 115h122v47H72Z" fill="#D8D1C4" stroke="#A69D8D" strokeWidth="3" />
              <path d="m102 81 122 1-30 34H72Z" fill="#F1ECE1" stroke="#A69D8D" strokeWidth="3" />
              <path d="M82 128h102m-102 9h102m-102 9h102m-102 9h102" stroke="#9D9586" strokeWidth="2" opacity=".7" />
              <path d="M185 117v44m7-44v44m7-44v44" stroke="#A94436" strokeWidth="3" />
            </g>
          )}
          {artworkKey === 'mitad' && (
            <g>
              <ellipse cx="140" cy="128" rx="87" ry="38" fill="#253633" />
              <path d="M53 128v22q0 27 87 27t87-27v-22" fill={`url(#market-metal-${idSuffix})`} stroke="#172724" strokeWidth="4" />
              <ellipse cx="140" cy="126" rx="73" ry="28" fill="#D3A867" />
              <ellipse cx="140" cy="122" rx="64" ry="22" fill="#E7C783" />
              <path d="M86 121q54-24 108 0m-100 9q46-18 92 0m-72-19q30 10 0 22m45-24q-30 10 0 22" fill="none" stroke="#B68A51" strokeWidth="2" opacity=".8" />
              <circle cx="202" cy="159" r="7" fill="#E1A447" stroke="#132522" strokeWidth="3" />
            </g>
          )}
          {artworkKey === 'solar' && (
            <g>
              <path d="M98 88h84v82H98Z" fill="#E7C66B" stroke="#705C35" strokeWidth="4" />
              <path d="M106 94h68v62h-68Z" fill="#F8E9AC" />
              <path d="M112 105h56v40h-56Z" fill="#D5E2D9" stroke="#495C53" strokeWidth="3" />
              <path d="M119 110v30m13-30v30m13-30v30m13-30v30m-39-20h52m-52 10h52" stroke="#445954" strokeWidth="2" />
              <path d="M108 84q32-34 64 0" fill="none" stroke="#66563A" strokeWidth="6" strokeLinecap="round" />
              <path d="M122 171h36" stroke="#7F6840" strokeWidth="5" />
              <path d="M127 71h26" stroke="#FFF9D8" strokeWidth="4" strokeLinecap="round" opacity=".8" />
            </g>
          )}
          {artworkKey === 'phone' && (
            <g>
              <rect x="99" y="30" width="82" height="151" rx="14" fill="#172624" stroke="#71827A" strokeWidth="3" />
              <rect x="105" y="39" width="70" height="132" rx="8" fill="#DCE9DF" />
              <path d="M108 136q27-54 66-15v47h-66Z" fill="#78A486" />
              <path d="M108 150q33-27 66-6v24h-66Z" fill="#D8B867" />
              <path d="M119 45h42" stroke="#182A27" strokeWidth="5" strokeLinecap="round" />
              <circle cx="140" cy="162" r="3" fill="#263A35" />
              <circle cx="168" cy="47" r="2" fill="#A7B9AD" />
            </g>
          )}
          {artworkKey === 'powerbank' && (
            <g>
              <rect x="73" y="65" width="134" height="94" rx="18" fill={`url(#market-metal-${idSuffix})`} stroke="#142724" strokeWidth="4" />
              <path d="M88 79h104v66H88Z" fill="#344B45" />
              <rect x="116" y="94" width="49" height="22" rx="5" fill="#142724" />
              <rect x="121" y="99" width="35" height="12" rx="2" fill="#82B68B" />
              <circle cx="101" cy="130" r="4" fill="#9AD19B" />
              <circle cx="114" cy="130" r="4" fill="#9AD19B" />
              <circle cx="127" cy="130" r="4" fill="#D7D6A0" />
              <path d="M179 100h12m-12 9h12" stroke="#B3C4B9" strokeWidth="3" strokeLinecap="round" />
            </g>
          )}
          {artworkKey === 'butter' && (
            <g>
              <path d="M96 76h88v87q0 12-12 12h-64q-12 0-12-12Z" fill="#E6C976" stroke="#9C7D3F" strokeWidth="3" />
              <path d="M103 90h74v68h-74Z" fill="#F4E2A0" opacity=".9" />
              <rect x="90" y="63" width="100" height="23" rx="6" fill="#6D5133" />
              <path d="M103 105h74v39h-74Z" fill="#FFF8E4" stroke="#C9AA5C" strokeWidth="2" />
              <path d="M116 117h48m-40 8h32" stroke="#8E7741" strokeWidth="3" strokeLinecap="round" />
              <path d="M125 67h30" stroke="#9F8150" strokeWidth="3" />
            </g>
          )}
        </svg>
        {!compact && (
          <span className="relative mb-2 text-[10px] font-semibold tracking-[0.16em] uppercase text-[#5B4635] opacity-80">
            {t(localArt.label)}
          </span>
        )}
      </div>
    );
  }

  const bg = compact ? 'bg-[#F3F4F6]' : 'bg-gradient-to-b from-[#F8FAFC] via-[#F3F4F6] to-[#E9EDF2]';

  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${bg} ${className}`}>
      <svg
        viewBox="0 0 280 210"
        className="w-full h-full max-w-[92%] max-h-[92%] select-none"
        role="img"
        aria-label={`${artworkKey} studio product illustration`}
      >
        <defs>
          <radialGradient id={`shadow-${idSuffix}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0F172A" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`metal-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="50%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id={`silver-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F1F5F9" />
            <stop offset="50%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          <linearGradient id={`brass-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="55%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
          <linearGradient id={`screen-${idSuffix}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="65%" stopColor="#1E3A5F" />
            <stop offset="100%" stopColor="#0E7490" />
          </linearGradient>
        </defs>

        {/* Ground contact shadow */}
        <ellipse cx="140" cy="176" rx="76" ry="11" fill={`url(#shadow-${idSuffix})`} />

        {artworkKey === 'headphones' && (
          <g>
            <path d="M84 114 C84 52, 196 52, 196 114" fill="none" stroke={`url(#metal-${idSuffix})`} strokeWidth="14" strokeLinecap="round" />
            <path d="M90 108 C90 58, 190 58, 190 108" fill="none" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
            <rect x="74" y="106" width="12" height="24" rx="4" fill={`url(#silver-${idSuffix})`} />
            <rect x="194" y="106" width="12" height="24" rx="4" fill={`url(#silver-${idSuffix})`} />
            <rect x="68" y="114" width="32" height="54" rx="15" fill={`url(#metal-${idSuffix})`} />
            <rect x="92" y="118" width="14" height="46" rx="7" fill="#334155" />
            <rect x="180" y="114" width="32" height="54" rx="15" fill={`url(#metal-${idSuffix})`} />
            <rect x="174" y="118" width="14" height="46" rx="7" fill="#334155" />
            <circle cx="82" cy="141" r="7" fill="none" stroke="#D97706" strokeWidth="1.8" />
            <circle cx="198" cy="141" r="7" fill="none" stroke="#D97706" strokeWidth="1.8" />
          </g>
        )}

        {artworkKey === 'keyboard' && (
          <g transform="translate(0, 6)">
            <path d="M36 128 L66 78 L214 78 L244 128 L244 150 L36 150 Z" fill={`url(#metal-${idSuffix})`} />
            <path d="M40 126 L68 82 L212 82 L240 126 Z" fill="#1E293B" />
            <rect x="36" y="144" width="208" height="8" rx="2" fill="#0F172A" />
            {[0, 1, 2, 3].map((row) => (
              <g key={row}>
                {Array.from({ length: row === 3 ? 8 : 11 }).map((_, col) => {
                  const y = 89 + row * 9;
                  const inset = (3 - row) * 6;
                  const totalW = 148 + row * 12;
                  const xStart = 140 - totalW / 2;
                  const w = row === 3 && col === 3 ? 42 : 11;
                  const x =
                    row === 3 && col > 3
                      ? xStart + col * 14 + 32
                      : xStart + col * (row === 3 ? 14 : (totalW - inset * 0.2) / 11);
                  const isAccent = (row === 0 && col === 0) || (row === 2 && col === 10);
                  return (
                    <rect
                      key={`${row}-${col}`}
                      x={x}
                      y={y}
                      width={w}
                      height={7}
                      rx="1.5"
                      fill={isAccent ? '#F59E0B' : '#E2E8F0'}
                      opacity={isAccent ? 1 : 0.92}
                    />
                  );
                })}
              </g>
            ))}
            <circle cx="204" cy="91" r="6" fill={`url(#brass-${idSuffix})`} />
          </g>
        )}

        {artworkKey === 'espresso' && (
          <g>
            <rect x="76" y="34" width="128" height="136" rx="10" fill={`url(#silver-${idSuffix})`} />
            <rect x="82" y="40" width="116" height="54" rx="6" fill={`url(#metal-${idSuffix})`} />
            <circle cx="140" cy="67" r="17" fill="#0F172A" stroke="#94A3B8" strokeWidth="2.5" />
            <line x1="140" y1="67" x2="150" y2="57" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
            <rect x="96" y="58" width="14" height="6" rx="3" fill="#CBD5E1" />
            <rect x="170" y="58" width="14" height="6" rx="3" fill="#CBD5E1" />
            <rect x="92" y="102" width="96" height="56" rx="4" fill="#1E293B" />
            <rect x="122" y="96" width="36" height="14" rx="3" fill="#94A3B8" />
            <rect x="152" y="100" width="44" height="6" rx="3" fill="#0F172A" />
            <rect x="125" y="128" width="26" height="24" rx="3" fill="#FFFFFF" />
            <path d="M151 134 C159 134, 159 144, 151 144" fill="none" stroke="#FFFFFF" strokeWidth="3" />
            <rect x="74" y="156" width="132" height="16" rx="3" fill="#334155" />
            <line x1="88" y1="162" x2="192" y2="162" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="4 4" />
          </g>
        )}

        {artworkKey === 'monitor' && (
          <g>
            <rect x="108" y="158" width="64" height="8" rx="2" fill={`url(#silver-${idSuffix})`} />
            <polygon points="128,132 152,132 156,162 124,162" fill="#94A3B8" />
            <rect x="46" y="34" width="188" height="114" rx="8" fill={`url(#metal-${idSuffix})`} />
            <rect x="52" y="40" width="176" height="96" rx="3" fill={`url(#screen-${idSuffix})`} />
            <rect x="66" y="54" width="68" height="44" rx="3" fill="#FFFFFF" fillOpacity="0.14" />
            <rect x="142" y="54" width="72" height="20" rx="3" fill="#F59E0B" fillOpacity="0.82" />
            <rect x="142" y="80" width="72" height="18" rx="3" fill="#FFFFFF" fillOpacity="0.18" />
            <rect x="66" y="106" width="148" height="18" rx="3" fill="#FFFFFF" fillOpacity="0.10" />
            <rect x="46" y="138" width="188" height="10" rx="2" fill="#CBD5E1" />
          </g>
        )}

        {artworkKey === 'watch' && (
          <g>
            <rect x="116" y="22" width="48" height="42" rx="8" fill="#334155" />
            <rect x="116" y="140" width="48" height="42" rx="8" fill="#334155" />
            <rect x="98" y="56" width="84" height="94" rx="22" fill={`url(#silver-${idSuffix})`} stroke="#64748B" strokeWidth="2" />
            <rect x="182" y="82" width="8" height="18" rx="3" fill={`url(#brass-${idSuffix})`} />
            <rect x="104" y="62" width="72" height="82" rx="17" fill="#0F172A" />
            <circle cx="140" cy="103" r="24" fill="none" stroke="#1E293B" strokeWidth="5" />
            <circle cx="140" cy="103" r="24" fill="none" stroke="#F59E0B" strokeWidth="5" strokeDasharray="106 150" strokeLinecap="round" transform="rotate(-90 140 103)" />
            <text x="140" y="107" textAnchor="middle" fill="#F8FAFC" fontSize="14" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              10:09
            </text>
          </g>
        )}

        {artworkKey === 'backpack' && (
          <g>
            <path d="M120 42 C120 26, 160 26, 160 42" fill="none" stroke="#0F172A" strokeWidth="8" strokeLinecap="round" />
            <rect x="86" y="42" width="108" height="132" rx="24" fill={`url(#metal-${idSuffix})`} />
            <path d="M88 76 C122 88, 158 88, 192 76" fill="none" stroke="#475569" strokeWidth="2.5" />
            <rect x="98" y="96" width="84" height="62" rx="12" fill="#334155" />
            <line x1="106" y1="112" x2="174" y2="112" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
            <rect x="133" y="108" width="14" height="8" rx="2" fill="#FBBF24" />
            <rect x="76" y="114" width="12" height="44" rx="5" fill="#1E293B" />
            <rect x="192" y="114" width="12" height="44" rx="5" fill="#1E293B" />
          </g>
        )}

        {artworkKey === 'speaker' && (
          <g>
            <rect x="84" y="48" width="112" height="118" rx="14" fill="#78350F" />
            <rect x="92" y="56" width="96" height="102" rx="9" fill="#1E293B" />
            <circle cx="140" cy="118" r="28" fill="#0F172A" stroke="#475569" strokeWidth="3" />
            <circle cx="140" cy="118" r="19" fill={`url(#brass-${idSuffix})`} opacity="0.88" />
            <circle cx="140" cy="118" r="8" fill="#0F172A" />
            <circle cx="140" cy="74" r="11" fill="#0F172A" stroke="#64748B" strokeWidth="2" />
            <circle cx="140" cy="74" r="4" fill="#94A3B8" />
            <rect x="100" y="166" width="16" height="6" rx="2" fill="#334155" />
            <rect x="164" y="166" width="16" height="6" rx="2" fill="#334155" />
          </g>
        )}

        {artworkKey === 'lamp' && (
          <g>
            <ellipse cx="116" cy="166" rx="44" ry="8" fill={`url(#metal-${idSuffix})`} />
            <line x1="114" y1="162" x2="82" y2="96" stroke="#334155" strokeWidth="7" strokeLinecap="round" />
            <line x1="82" y1="96" x2="152" y2="54" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
            <circle cx="82" cy="96" r="7" fill={`url(#brass-${idSuffix})`} />
            <polygon points="148,50 198,64 186,88 138,70" fill={`url(#metal-${idSuffix})`} />
            <polygon points="142,72 184,88 214,162 110,162" fill="#FDE68A" opacity="0.22" />
            <line x1="142" y1="71" x2="185" y2="87" stroke="#FEF08A" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}

        {artworkKey === 'kettle' && (
          <g>
            <rect x="86" y="156" width="108" height="14" rx="4" fill="#0F172A" />
            <rect x="100" y="64" width="76" height="92" rx="8" fill={`url(#metal-${idSuffix})`} />
            <rect x="104" y="54" width="68" height="12" rx="4" fill="#334155" />
            <circle cx="138" cy="48" r="7" fill="#78350F" />
            <path d="M100 132 C68 128, 66 72, 46 66" fill="none" stroke="#1E293B" strokeWidth="8" strokeLinecap="round" />
            <path d="M176 78 C206 78, 206 138, 176 138" fill="none" stroke="#78350F" strokeWidth="9" strokeLinecap="round" />
            <circle cx="116" cy="163" r="3" fill="#F59E0B" />
            <rect x="150" y="160" width="24" height="5" rx="2" fill="#334155" />
          </g>
        )}

        {artworkKey === 'mouse' && (
          <g>
            <path d="M98 110 C98 52, 182 52, 182 110 C182 152, 168 172, 140 172 C112 172, 98 152, 98 110 Z" fill={`url(#metal-${idSuffix})`} />
            <path d="M102 104 C102 60, 178 60, 178 104" fill="#334155" />
            <line x1="140" y1="60" x2="140" y2="108" stroke="#0F172A" strokeWidth="2.5" />
            <rect x="135" y="74" width="10" height="24" rx="5" fill={`url(#brass-${idSuffix})`} />
            <circle cx="140" cy="134" r="2.5" fill="#94A3B8" />
          </g>
        )}

        {artworkKey === 'dock' && (
          <g>
            <rect x="52" y="84" width="176" height="54" rx="8" fill={`url(#silver-${idSuffix})`} />
            <rect x="58" y="90" width="164" height="42" rx="5" fill={`url(#metal-${idSuffix})`} />
            <rect x="74" y="106" width="24" height="8" rx="2" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
            <rect x="108" y="106" width="18" height="8" rx="3" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
            <rect x="134" y="106" width="18" height="8" rx="3" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
            <rect x="160" y="105" width="32" height="10" rx="2" fill="#0F172A" stroke="#64748B" strokeWidth="1.5" />
            <circle cx="204" cy="110" r="4" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.5" />
            <rect x="64" y="138" width="152" height="5" rx="2" fill="#64748B" />
          </g>
        )}

        {artworkKey === 'webcam' && (
          <g>
            <rect x="108" y="128" width="64" height="18" rx="4" fill="#334155" />
            <rect x="118" y="146" width="44" height="18" rx="3" fill="#0F172A" />
            <rect x="74" y="66" width="132" height="66" rx="28" fill={`url(#metal-${idSuffix})`} />
            <circle cx="140" cy="99" r="24" fill="#0F172A" stroke="#64748B" strokeWidth="3" />
            <circle cx="140" cy="99" r="14" fill="#1E3A5F" />
            <circle cx="135" cy="94" r="4" fill="#FFFFFF" opacity="0.65" />
            <circle cx="140" cy="99" r="6" fill="#0F172A" />
            <circle cx="182" cy="99" r="3" fill="#F59E0B" />
            <circle cx="96" cy="99" r="2.5" fill="#64748B" />
          </g>
        )}
      </svg>
    </div>
  );
};
