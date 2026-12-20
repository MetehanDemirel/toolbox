import { settings } from './settings';
import type { L10n } from './types';

const ui = {
  search: { tr: 'Araç ara…', en: 'Search tools…' },
  favorites: { tr: 'Favoriler', en: 'Favorites' },
  recents: { tr: 'Son kullanılanlar', en: 'Recent' },
  allTools: { tr: 'Tüm araçlar', en: 'All tools' },
  home: { tr: 'Ana sayfa', en: 'Home' },
  settings: { tr: 'Ayarlar', en: 'Settings' },
  copy: { tr: 'Kopyala', en: 'Copy' },
  copied: { tr: 'Kopyalandı', en: 'Copied' },
  download: { tr: 'İndir', en: 'Download' },
  clear: { tr: 'Temizle', en: 'Clear' },
  sendTo: { tr: 'Gönder', en: 'Send to' },
  input: { tr: 'Girdi', en: 'Input' },
  output: { tr: 'Çıktı', en: 'Output' },
  dropHere: { tr: 'Dosya bırak veya yapıştır (Ctrl+V)', en: 'Drop a file or paste (Ctrl+V)' },
  suggested: { tr: 'Bunu açabilecek araçlar', en: 'Tools that can open this' },
  noMatch: { tr: 'Eşleşen araç yok', en: 'No matching tools' },
  actions: { tr: 'Eylemler', en: 'Actions' },
  toggleTheme: { tr: 'Temayı değiştir', en: 'Toggle theme' },
  toggleLang: { tr: 'Switch to English', en: 'Türkçe’ye geç' },
  toggleLan: { tr: 'Yerel ağda paylaş', en: 'Share on LAN' },
  openBrowser: { tr: 'Tarayıcıda aç', en: 'Open in browser' },
  lanOn: { tr: 'Ağda paylaşılıyor', en: 'Shared on LAN' },
  lanOff: { tr: 'Yalnızca bu cihaz', en: 'This device only' },
  lanHint: {
    tr: 'Aynı Wi‑Fi’deki cihazlar bu QR kodla bağlanabilir. Bağlantı bu oturuma özel bir anahtar içerir.',
    en: 'Devices on the same Wi‑Fi can connect with this QR code. The link carries a key unique to this session.',
  },
  greeting: { tr: 'Ne yapıyoruz?', en: 'What are we doing?' },
  homeSub: {
    tr: 'Her şey bu cihazda çalışır. Hiçbir veri dışarı gönderilmez.',
    en: 'Everything runs on this device. Nothing leaves it.',
  },
  loading: { tr: 'Yükleniyor…', en: 'Loading…' },
  unsupported: {
    tr: 'Bu pencere gerekli bir özelliği desteklemiyor. Tarayıcıda açmayı deneyin.',
    en: 'This window lacks a required feature. Try opening it in a browser.',
  },
  pipe: { tr: 'Zincir', en: 'Pipe' },
  language: { tr: 'Dil', en: 'Language' },
  theme: { tr: 'Tema', en: 'Theme' },
  dark: { tr: 'Koyu', en: 'Dark' },
  light: { tr: 'Açık', en: 'Light' },
  network: { tr: 'Ağ', en: 'Network' },
  localAddr: { tr: 'Yerel adres', en: 'Local address' },
  browserOnly: {
    tr: 'Sunucusuz mod: ayarlar yalnızca bu tarayıcıda saklanır.',
    en: 'Server-less mode: settings are kept in this browser only.',
  },
  tools: { tr: 'araç', en: 'tools' },
  invalid: { tr: 'Geçersiz', en: 'Invalid' },
  valid: { tr: 'Geçerli', en: 'Valid' },
  notFound: { tr: 'Araç bulunamadı', en: 'Tool not found' },
  addFav: { tr: 'Favorilere ekle', en: 'Add to favorites' },
  removeFav: { tr: 'Favorilerden çıkar', en: 'Remove from favorites' },
} satisfies Record<string, L10n>;

export type UiKey = keyof typeof ui;

export function useI18n() {
  const { lang } = settings.use();
  return {
    lang,
    t: (k: UiKey) => ui[k][lang],
    L: (v: L10n) => v[lang],
  };
}

export const categoryNames: Record<string, L10n> = {
  text: { tr: 'Metin', en: 'Text' },
  data: { tr: 'Veri', en: 'Data' },
  developer: { tr: 'Geliştirici', en: 'Developer' },
  image: { tr: 'Görsel', en: 'Image' },
  design: { tr: 'Tasarım', en: 'Design' },
  pdf: { tr: 'PDF', en: 'PDF' },
  media: { tr: 'Ses & Video', en: 'Audio & Video' },
  security: { tr: 'Güvenlik & Ağ', en: 'Security & Network' },
  math: { tr: 'Hesap & Dönüşüm', en: 'Math & Convert' },
  finance: { tr: 'Finans & Para', en: 'Finance & Money' },
  daily: { tr: 'Günlük', en: 'Daily' },
  system: { tr: 'Sistem', en: 'System' },
};

export const categoryOrder = [
  'text',
  'data',
  'developer',
  'image',
  'design',
  'pdf',
  'media',
  'security',
  'math',
  'finance',
  'daily',
  'system',
] as const;
