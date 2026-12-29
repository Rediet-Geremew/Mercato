import { Request } from 'express';

export type AppLocale = 'en' | 'am';

export function requestLocale(req: Request): AppLocale {
  const header = req.headers['accept-language'];
  if (typeof header === 'string' && header.toLowerCase().startsWith('en')) {
    return 'en';
  }
  return 'am';
}

export function isEnglishRequest(req: Request): boolean {
  return requestLocale(req) === 'en';
}

export function localizedError(req: Request, english: string, amharic: string): string {
  return isEnglishRequest(req) ? english : amharic;
}

export function localeError(
  locale: AppLocale,
  english: string,
  amharic: string,
): string {
  return locale === 'en' ? english : amharic;
}
