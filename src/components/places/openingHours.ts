import { Place } from "../../types/Place";

const DAY = 24 * 60;

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Is the place open on this day of the week (0 is Sunday) at this many minutes after midnight?
// Undefined if we don't know its hours.
export const isOpenAt = (place: Place, day: number, minute: number): boolean | undefined => {
  if (!place.hours) return undefined;
  const today = place.hours[day] ?? [];
  // Hours that started the day before and run past midnight
  const yesterday = place.hours[(day + 6) % 7] ?? [];
  return today.some(([opens, closes]) => minute >= opens && minute < closes) ||
    yesterday.some(([, closes]) => minute + DAY < closes);
};

// 720 → "12 pm", 1290 → "9:30 pm", 1560 → "2 am"
export const formatTime = (minutes: number) => {
  const m = minutes % DAY;
  if (m === 0) return "midnight";
  const hour = Math.floor(m / 60);
  const mins = m % 60;
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}${mins ? `:${String(mins).padStart(2, "0")}` : ""} ${hour < 12 ? "am" : "pm"}`;
};

const formatSpan = ([opens, closes]: [number, number]) =>
  closes - opens >= DAY ? "24 hours" : `${formatTime(opens)}–${formatTime(closes)}`;

// e.g. "Open now · until 10 pm", "Closed now · opens 5:30 pm", "Closed today"
export const hoursSummary = (place: Place, now: Date): string | null => {
  if (!place.hours) return null;
  const day = now.getDay();
  const minute = now.getHours() * 60 + now.getMinutes();
  const today = place.hours[day] ?? [];
  const yesterday = place.hours[(day + 6) % 7] ?? [];
  const lateFromYesterday = yesterday.find(([, closes]) => minute + DAY < closes);
  if (lateFromYesterday) return `Open now · until ${formatTime(lateFromYesterday[1])}`;
  const current = today.find(([opens, closes]) => minute >= opens && minute < closes);
  if (current) {
    return current[1] - current[0] >= DAY ? "Open 24 hours" : `Open now · until ${formatTime(current[1])}`;
  }
  const later = today.find(([opens]) => opens > minute);
  if (later) return `Closed now · opens ${formatTime(later[0])}`;
  return today.length ? `Closed now · today ${today.map(formatSpan).join(", ")}` : "Closed today";
};

// Every day's hours, for a tooltip
export const weekHours = (place: Place): string[] =>
  place.hours
    ? [1, 2, 3, 4, 5, 6, 0].map(day => {
      const spans = place.hours![day] ?? [];
      return `${DAY_NAMES[day].slice(0, 3)}: ${spans.length ? spans.map(formatSpan).join(", ") : "Closed"}`;
    })
    : [];
