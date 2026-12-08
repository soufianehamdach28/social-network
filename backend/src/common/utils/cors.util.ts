export function getCorsOrigins(): string | string[] {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw) return 'http://localhost:3000';

  const origins = raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (origins.length === 0) return 'http://localhost:3000';
  return origins.length === 1 ? origins[0] : origins;
}
