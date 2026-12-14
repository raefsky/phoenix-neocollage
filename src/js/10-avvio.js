// Dopo la prima apertura l'app funziona anche senza internet.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => { /* senza service worker l'app funziona lo stesso, solo non senza rete */ });
  });
}

// Chi chiede al sistema meno movimento non vede animazioni.
const menoMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
