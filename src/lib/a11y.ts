/** Screen-reader announcements through one polite live region rendered by the app shell. */
export function announce(msg: string) {
  const el = document.getElementById('sr-live');
  if (!el) return;
  el.textContent = '';
  // A fresh text node after a tick makes repeated identical messages be read again.
  setTimeout(() => (el.textContent = msg), 30);
}
