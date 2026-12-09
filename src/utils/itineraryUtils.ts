import type { ItineraryItem, Trip, TripDay } from '../types/itinerary';

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Formats the date for a specific day index (0-based) based on trip.startDate (YYYY-MM-DD).
 */
export function formatDayDate(startDate: string, dayIndex: number): string {
  if (!startDate) return '';
  const parts = startDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const [year, month, day] = parts;
  const date = new Date(year, month - 1, day + dayIndex);
  if (Number.isNaN(date.getTime())) return '';
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const w = WEEKDAYS_ZH[date.getDay()];
  return `${m}月${d}日 (${w})`;
}

export function formatTripDateRange(trip: Trip): string {
  if (!trip.startDate || trip.days.length === 0) {
    return `共 ${trip.days.length} 天`;
  }
  const parts = trip.startDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return `共 ${trip.days.length} 天`;
  }
  const [year, month, day] = parts;
  const start = new Date(year, month - 1, day);
  const end = new Date(year, month - 1, day + trip.days.length - 1);
  const startStr = `${start.getFullYear()}/${String(start.getMonth() + 1).padStart(2, '0')}/${String(start.getDate()).padStart(2, '0')}`;
  const endStr =
    start.getFullYear() === end.getFullYear()
      ? `${String(end.getMonth() + 1).padStart(2, '0')}/${String(end.getDate()).padStart(2, '0')}`
      : `${end.getFullYear()}/${String(end.getMonth() + 1).padStart(2, '0')}/${String(end.getDate()).padStart(2, '0')}`;
  return `${startStr} – ${endStr}`;
}

export function formatTimeDisplay(item: ItineraryItem): string {
  const start = item.time?.trim() || '--:--';
  const end = item.endTime?.trim();
  return end ? `${start} – ${end}` : start;
}

export function getDayTimeSpan(day: TripDay): string {
  const times = day.items
    .map((item) => item.time?.trim())
    .filter((t): t is string => Boolean(t && /^\d{2}:\d{2}$/.test(t)));
  if (times.length === 0) return '';
  const endTimes = day.items
    .map((item) => item.endTime?.trim() || item.time?.trim())
    .filter((t): t is string => Boolean(t && /^\d{2}:\d{2}$/.test(t)));
  const first = times[0];
  const last = endTimes[endTimes.length - 1] || times[times.length - 1];
  return first === last ? first : `${first} – ${last}`;
}

export function sortItemsByTime(items: ItineraryItem[]): ItineraryItem[] {
  return [...items].sort((a, b) => {
    const tA = a.time || '99:99';
    const tB = b.time || '99:99';
    return tA.localeCompare(tB);
  });
}

export function formatTripAsPlainText(trip: Trip): string {
  const lines: string[] = [trip.name, formatTripDateRange(trip), ''];
  trip.days.forEach((day, idx) => {
    const dateLabel = formatDayDate(trip.startDate, idx);
    const headerParts = [`Day ${idx + 1}`];
    if (dateLabel) headerParts.push(dateLabel);
    if (day.title.trim()) headerParts.push(day.title.trim());
    lines.push(headerParts.join(' · '));

    if (day.items.length === 0) {
      lines.push('  （尚無行程）');
    } else {
      day.items.forEach((item) => {
        const timeStr = formatTimeDisplay(item);
        lines.push(`  ${timeStr}  ${item.location}`);
        if (item.notes.trim()) {
          lines.push(`           備註：${item.notes.trim()}`);
        }
      });
    }
    lines.push('');
  });
  return lines.join('\n').trim();
}
