export const CURRENCY_CODE = 'ETB';
export const FREE_SHIPPING_THRESHOLD_ETB = 15000;
export const STANDARD_SHIPPING_FEE_ETB = 350;
export const TAX_RATE = 0.15;

export function formatETB(amount: number, decimals = 2, locale: 'en' | 'am' = 'en'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-ET', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return locale === 'am' ? `ብር ${formatted}` : `${formatted} ETB`;
}
