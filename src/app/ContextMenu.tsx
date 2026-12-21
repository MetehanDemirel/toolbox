import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardPaste,
  Columns2,
  Copy,
  ExternalLink,
  Palette,
  Plus,
  RotateCw,
  Scissors,
  Search,
  Settings,
  Star,
  TextSelect,
  Wand2,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { settings, toggleFavorite, updateSettings } from '@/lib/settings';
import { toolById } from '@/tools/registry';
import { cx, Kbd } from '@/design/ui';
import { paletteOpen, smartInput } from './uiState';
import { activePane, back, canBack, canForward, closeTab, forward, openBeside, openPage, openTab, split, workspace } from './wsStore';

interface Item {
  label: string;
  icon?: ReactNode;
  keys?: string;
  disabled?: boolean;
  danger?: boolean;
  run: () => void;
}
type Entry = Item | 'sep';

const editable = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement =>
  !!el && (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|url|email|tel|password|number|)$/.test(el.type)));

/**
 * The app's own right-click menu: edit commands in text fields, open-in-tab/beside on tool links,
 * tab commands on tabs, and navigation everywhere else. Elements can opt out with
 * `data-native-menu` (e.g. the map canvas, which uses right-drag to rotate).
 */
export function ContextMenu() {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const [menu, setMenu] = useState<{ x: number; y: number; items: Entry[] } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMenu = (e: MouseEvent) => {
      const t = e.target as Element;
      if (t.closest('[data-native-menu], .maplibregl-canvas, .monaco-editor')) return;
      e.preventDefault();
      setMenu({ x: e.clientX, y: e.clientY, items: build(t, tr) });
    };
    const close = () => setMenu(null);
    window.addEventListener('contextmenu', onMenu);
    window.addEventListener('blur', close);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('contextmenu', onMenu);
      window.removeEventListener('blur', close);
      window.removeEventListener('resize', close);
    };
  }, [tr]);

  useEffect(() => {
    if (!menu) return;
    const down = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setMenu(null);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(null);
    window.addEventListener('mousedown', down, true);
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', () => setMenu(null), { once: true, capture: true });
    return () => {
      window.removeEventListener('mousedown', down, true);
      window.removeEventListener('keydown', key);
    };
  }, [menu]);

  // keep the menu inside the window
  useLayoutEffect(() => {
    if (!menu || !box.current) return;
    const r = box.current.getBoundingClientRect();
    setPos({ x: Math.min(menu.x, innerWidth - r.width - 6), y: menu.y + r.height > innerHeight - 6 ? Math.max(6, menu.y - r.height) : menu.y });
  }, [menu]);

  if (!menu) return null;
  return (
    <m.div
      ref={box}
      role="menu"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.08 }}
      style={{ left: pos.x, top: pos.y, transformOrigin: 'top left' }}
      className="fixed z-[60] min-w-52 rounded-lg border border-line bg-surface/95 p-1 shadow-pop backdrop-blur-md"
    >
      {menu.items.map((it, i) =>
        it === 'sep' ? (
          <div key={i} className="mx-2 my-1 h-px bg-line" />
        ) : (
          <button
            key={i}
            type="button"
            role="menuitem"
            disabled={it.disabled}
            onClick={() => {
              setMenu(null);
              it.run();
            }}
            className={cx(
              'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs disabled:opacity-35',
              it.danger ? 'text-err hover:bg-err/10' : 'text-fg hover:bg-accent hover:text-accent-fg',
            )}
          >
            <span className="grid w-4 place-items-center opacity-80">{it.icon}</span>
            <span className="flex-1">{it.label}</span>
            {it.keys && <Kbd>{it.keys}</Kbd>}
          </button>
        ),
      )}
    </m.div>
  );
}

function build(t: Element, tr: boolean): Entry[] {
  const L = (a: string, b: string) => (tr ? a : b);
  const out: Entry[] = [];
  const sel = getSelection()?.toString() ?? '';

  // text field
  const field = editable(t) ? t : editable(t.closest('input, textarea')) ? (t.closest('input, textarea') as HTMLInputElement) : null;
  if (field) {
    const has = field.selectionStart !== field.selectionEnd;
    field.focus();
    out.push(
      { label: L('Kes', 'Cut'), icon: <Scissors size={13} />, keys: 'Ctrl X', disabled: !has || field.readOnly, run: () => document.execCommand('cut') },
      { label: L('Kopyala', 'Copy'), icon: <Copy size={13} />, keys: 'Ctrl C', disabled: !has, run: () => document.execCommand('copy') },
      {
        label: L('Yapıştır', 'Paste'),
        icon: <ClipboardPaste size={13} />,
        keys: 'Ctrl V',
        disabled: field.readOnly,
        run: () =>
          void navigator.clipboard
            ?.readText()
            .then((x) => document.execCommand('insertText', false, x))
            .catch(() => {}),
      },
      { label: L('Tümünü seç', 'Select all'), icon: <TextSelect size={13} />, keys: 'Ctrl A', run: () => field.select() },
      'sep',
    );
  } else if (sel.trim()) {
    out.push(
      { label: L('Kopyala', 'Copy'), icon: <Copy size={13} />, keys: 'Ctrl C', run: () => void navigator.clipboard?.writeText(sel) },
      { label: L('Uygun aracı bul', 'Find a tool for this'), icon: <Wand2 size={13} />, run: () => smartInput.set({ text: sel }) },
      'sep',
    );
  }

  // tool link (sidebar, home, search results)
  const link = t.closest('a[href^="/t/"]') as HTMLAnchorElement | null;
  if (link) {
    const href = link.getAttribute('href')!;
    const id = href.split('/')[2];
    const fav = settings.get().favorites.includes(id);
    out.push(
      ...([
      { label: L('Aç', 'Open'), icon: <ExternalLink size={13} />, run: () => openPage(href) },
      { label: L('Yeni sekmede aç', 'Open in new tab'), icon: <Plus size={13} />, run: () => openTab(href) },
      { label: L('Yanında aç', 'Open beside'), icon: <Columns2 size={13} />, run: () => openBeside(href) },
      toolById.has(id) && { label: fav ? L('Favorilerden çıkar', 'Remove from favourites') : L('Favorilere ekle', 'Add to favourites'), icon: <Star size={13} />, run: () => toggleFavorite(id) },
      'sep',
    ].filter(Boolean) as Entry[]),
    );
  }

  // tab chip
  const tab = t.closest('[role="tab"][data-tab]') as HTMLElement | null;
  if (tab) {
    const id = tab.dataset.tab!;
    out.push(
      { label: L('Sekmeyi kapat', 'Close tab'), icon: <X size={13} />, keys: 'Ctrl W', run: () => closeTab(id) },
      {
        label: L('Diğer sekmeleri kapat', 'Close other tabs'),
        run: () => workspace.get().tabs.filter((x) => x.id !== id).forEach((x) => closeTab(x.id)),
      },
      'sep',
    );
  }

  const p = activePane();
  out.push(
    { label: L('Geri', 'Back'), icon: <ArrowLeft size={13} />, keys: 'Alt ←', disabled: !canBack(p), run: () => back() },
    { label: L('İleri', 'Forward'), icon: <ArrowRight size={13} />, keys: 'Alt →', disabled: !canForward(p), run: () => forward() },
    { label: L('Yeni sekme', 'New tab'), icon: <Plus size={13} />, keys: 'Ctrl T', run: () => openTab() },
    { label: L('Yan yana böl', 'Split side by side'), icon: <Columns2 size={13} />, keys: 'Ctrl \\', run: () => split('v') },
    'sep',
    { label: L('Araç ara', 'Search tools'), icon: <Search size={13} />, keys: 'Ctrl K', run: () => paletteOpen.set(true) },
    {
      label: L('Temayı değiştir', 'Switch theme'),
      icon: <Palette size={13} />,
      run: () => updateSettings({ theme: ['light', 'paper'].includes(settings.get().theme) ? 'dark' : 'light' }),
    },
    { label: L('Ayarlar', 'Settings'), icon: <Settings size={13} />, run: () => openPage('/settings') },
    { label: L('Yenile', 'Reload'), icon: <RotateCw size={13} />, keys: 'F5', run: () => location.reload() },
  );
  return out;
}
