const FIRESTORE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidRouteId(id?: string | null): id is string {
  if (!id) return false;
  const trimmed = id.trim();
  return trimmed === id && FIRESTORE_ID_REGEX.test(trimmed);
}

export function sanitizeSearchParam(value: string | null | undefined, maxLength = 100): string {
  if (!value) return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function parsePositiveInt(value: string | null | undefined, fallback = 1, max = 500): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}
