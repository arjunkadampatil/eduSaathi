const locale = (lang) => (lang === 'hi' ? 'hi-IN' : 'en-IN');

export function formatDate(value, lang = 'en') {
  if (!value) return '';
  return new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}

export function formatTime(value, lang = 'en') {
  return new Intl.DateTimeFormat(locale(lang), { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
}

// "5 min ago", "2 days ago" in the active language.
export function timeAgo(value, lang = 'en', now = Date.now()) {
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(locale(lang), { numeric: 'auto' });
  const steps = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [7, 'day'],
    [4.35, 'week'],
    [12, 'month'],
  ];
  let amount = seconds;
  for (const [size, unit] of steps) {
    if (Math.abs(amount) < size) return rtf.format(Math.round(amount), unit);
    amount /= size;
  }
  return rtf.format(Math.round(amount), 'year');
}

// Same day: time only. Otherwise a short date.
export function chatStamp(value, lang = 'en', now = new Date()) {
  const d = new Date(value);
  return d.toDateString() === now.toDateString() ? formatTime(d, lang) : formatDate(d, lang);
}
