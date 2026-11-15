// Datas financeiras são dias civis: o payload nunca passa por conversão de fuso.
export function calendarDate(iso: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
  const [year, month, day] = iso.split("-").map(Number);
  if (year < 1900 || year > 9999) return;
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  if (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
    return date;
}
export function isoFromCalendar(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}
export function dateText(iso: string): string {
  return calendarDate(iso) ? iso.split("-").reverse().join("/") : "";
}
export function dateISO(text: string): string {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return "";
  const iso = text.split("/").reverse().join("-");
  return calendarDate(iso) ? iso : "";
}
export function localToday(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
