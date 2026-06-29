/** "time ago" formatting and avatar helpers — no external date lib needed. */
import {avatarPalette} from '../theme';

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return '';
  }
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));

  if (seconds < 45) {
    return 'just now';
  }
  const units: [number, string][] = [
    [60, 's'],
    [60, 'm'],
    [24, 'h'],
    [7, 'd'],
    [4.345, 'w'],
    [12, 'mo'],
    [Number.POSITIVE_INFINITY, 'y'],
  ];

  let value = seconds;
  let unit = 's';
  for (let i = 0; i < units.length; i++) {
    const [size, label] = units[i];
    if (value < size) {
      unit = label;
      break;
    }
    value = value / size;
    unit = label;
  }
  return `${Math.floor(value)}${unit} ago`;
}

export function initials(name: string, username: string | null): string {
  const source = (name || username || '?').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function avatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return avatarPalette[Math.abs(hash) % avatarPalette.length];
}
