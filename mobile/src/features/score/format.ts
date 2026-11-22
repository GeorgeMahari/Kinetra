/** A short local date ("24 Oct 2026"), for the score's dates. */
export function formatDate(iso: string, lang: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Whether a retest is due: the battery's oldest result is at least RETEST days old. */
export function retestDue(retestDueAt: string | null, now: Date = new Date()): boolean {
  if (!retestDueAt) return false;
  const due = new Date(retestDueAt);
  return !Number.isNaN(due.getTime()) && due.getTime() <= now.getTime();
}
