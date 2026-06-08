const TZ = 'America/New_York';

/** Format a UTC date string as a localized date in EST/EDT */
export function formatDateEST(
  dateString: string,
  options: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' }
): string {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return dateString;
  return d.toLocaleDateString('en-US', { ...options, timeZone: TZ });
}

/** Format a UTC date string as a localized time in EST/EDT */
export function formatTimeEST(
  dateString: string,
  options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true }
): string {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return dateString;
  return d.toLocaleTimeString('en-US', { ...options, timeZone: TZ });
}

/** Format a UTC date string as date + time in EST/EDT */
export function formatDateTimeEST(
  dateString: string,
  options: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }
): string {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return dateString;
  return d.toLocaleString('en-US', { ...options, timeZone: TZ });
}
