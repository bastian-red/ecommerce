const DAY = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** `27 Dec 2026`, in UTC: the server has no way to know the reader's zone. */
export function dayLabel(iso: string): string {
  return DAY.format(new Date(iso));
}

/** `2026-12-27 15:15` in UTC. The console compares times line by line. */
export function stampLabel(iso: string): string {
  return iso.slice(0, 16).replace('T', ' ');
}
