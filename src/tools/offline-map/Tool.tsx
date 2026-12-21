import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bike, Car, Download, Footprints, LocateFixed, MapPin, Navigation, Search, Trash2, Undo2, X } from 'lucide-react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useI18n } from '@/lib/i18n';
import { settings } from '@/lib/settings';
import { startJob } from '@/lib/jobs';
import { loadCities, searchCities } from '@/data/world';
import { Button, cx, downloadBlob, IconButton, Input, NumField, Panel, Segmented, Select, Status, ToolBody, Toolbar, formatBytes } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { parseLatLon, pathKm, toGpx, tripCost, type Pt } from './core';
import type { Profile } from './graph';
import type { RouteMessage, RouteRequest } from './router.worker';
import { DETAIL, estimateBytes, REGIONS, type Region } from './regions';

interface Hit {
  name: string;
  detail: string;
  lat: number;
  lon: number;
}
interface Step {
  text: string;
  km: number;
}
interface RouteResult {
  coords: [number, number][];
  alts: [number, number][][];
  meters: number;
  seconds: number;
  source: 'online' | 'offline' | 'straight';
  steps: Step[];
}
interface RegionState {
  id: string;
  name: string;
  maxzoom: number;
  tiles: number;
  done?: number;
  failed?: number;
  bytes: number;
  downloading?: boolean;
  complete?: boolean;
}

/** The theme accent as rgb(): MapLibre can't parse oklch() colours. */
function accentRgb() {
  const c = document.createElement('canvas').getContext('2d');
  if (!c) return '#b4e33d';
  c.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#b4e33d';
  c.fillRect(0, 0, 1, 1);
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
  return `rgb(${r},${g},${b})`;
}

const darkThemes = new Set(['dark', 'dim', 'midnight', 'contrast']);

async function loadStyle(name: string, lang: string): Promise<maplibregl.StyleSpecification> {
  const r = await fetch(`/api/geo/style/${name}`);
  if (!r.ok) throw new Error('style');
  const txt = (await r.text()).replaceAll('"/api/geo/', `"${location.origin}/api/geo/`);
  const style = JSON.parse(txt) as maplibregl.StyleSpecification;
  // labels in the UI language when the map has them
  for (const l of style.layers) {
    if (l.type === 'symbol' && l.layout?.['text-field'] && JSON.stringify(l.layout['text-field']).includes('name')) {
      l.layout['text-field'] = ['coalesce', ['get', `name:${lang}`], ['get', 'name:latin'], ['get', 'name']];
    }
  }
  return style;
}

function stepText(s: { maneuver: { type: string; modifier?: string }; name: string }, tr: boolean): string {
  const mod: Record<string, [string, string]> = {
    left: ['sola', 'left'],
    right: ['sağa', 'right'],
    'slight left': ['hafif sola', 'slight left'],
    'slight right': ['hafif sağa', 'slight right'],
    'sharp left': ['keskin sola', 'sharp left'],
    'sharp right': ['keskin sağa', 'sharp right'],
    straight: ['düz', 'straight'],
    uturn: ['U dönüşü', 'U-turn'],
  };
  const m = s.maneuver.modifier ? (mod[s.maneuver.modifier] ?? [s.maneuver.modifier, s.maneuver.modifier]) : null;
  const on = s.name ? (tr ? ` · ${s.name}` : ` onto ${s.name}`) : '';
  switch (s.maneuver.type) {
    case 'depart':
      return (tr ? 'Yola çık' : 'Depart') + (s.name ? (tr ? ` · ${s.name}` : ` on ${s.name}`) : '');
    case 'arrive':
      return tr ? 'Varış' : 'Arrive';
    case 'roundabout':
    case 'rotary':
      return (tr ? 'Döner kavşağa gir' : 'Enter the roundabout') + on;
    case 'merge':
      return (tr ? 'Katıl' : 'Merge') + on;
    case 'on ramp':
    case 'off ramp':
      return (tr ? `Rampaya ${m?.[0] ?? ''} gir` : `Take the ramp ${m?.[1] ?? ''}`) + on;
    default:
      if (s.maneuver.modifier === 'straight') return (tr ? 'Düz devam et' : 'Continue straight') + on;
      return m ? (tr ? `${m[0][0].toUpperCase()}${m[0].slice(1)} dön` : `Turn ${m[1]}`) + on : (tr ? 'Devam et' : 'Continue') + on;
  }
}

export default function MapTool({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { theme } = settings.use();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const markers = useRef<maplibregl.Marker[]>([]);
  const [pts, setPts] = useState<Pt[]>([]);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [profile, setProfile] = useState<Profile>('car');
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [routing, setRouting] = useState<string | null>(null);
  const [tab, setTab] = useState<'route' | 'regions'>('route');
  const [mapErr, setMapErr] = useState('');
  const [cons, setCons] = useState(6.5);
  const [price, setPrice] = useState(48);
  const [people, setPeople] = useState(1);
  const [regions, setRegions] = useState<RegionState[]>([]);

  useEffect(() => {
    const t = input?.text && parseLatLon(input.text);
    if (t) setPts((p) => [...p, t]);
  }, [input]);

  /* map ──────────────────────────────────────────────── */
  useEffect(() => {
    if (!box.current) return;
    let m: maplibregl.Map | null = null;
    let cancelled = false;
    const prev = map.current;
    const view = prev ? { center: prev.getCenter(), zoom: prev.getZoom() } : { center: [32, 39] as [number, number], zoom: 4.5 };
    loadStyle(darkThemes.has(theme) ? 'dark' : 'liberty', lang)
      .then((style) => {
        if (cancelled || !box.current) return;
        setMapErr('');
        m = new maplibregl.Map({ container: box.current, style, ...view, attributionControl: { compact: true }, maxZoom: 19 });
        m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
        m.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
        m.on('load', () => {
          m!.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          m!.addLayer({ id: 'route-alt', type: 'line', source: 'route', filter: ['==', ['get', 'kind'], 'alt'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#8a93a0', 'line-width': 5, 'line-opacity': 0.5 } });
          m!.addLayer({ id: 'route-casing', type: 'line', source: 'route', filter: ['==', ['get', 'kind'], 'main'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#0b0d10', 'line-width': 8, 'line-opacity': 0.6 } });
          m!.addLayer({ id: 'route-line', type: 'line', source: 'route', filter: ['==', ['get', 'kind'], 'main'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': accentRgb(), 'line-width': 5, 'line-dasharray': ['case', ['==', ['get', 'src'], 'straight'], ['literal', [1, 1.5]], ['literal', [1, 0]]] } });
          drawRoute.current();
        });
        m.on('click', (e) => setPts((p) => [...p, { lat: e.lngLat.lat, lon: e.lngLat.lng }]));
        map.current = m;
      })
      .catch(() => !cancelled && setMapErr(tr ? 'Harita stili yüklenemedi: uygulama açık değil veya hiç çevrimdışı bölge indirilmemiş ve internet yok.' : 'Could not load the map style: the app is not running, or there is no internet and no offline region yet.'));
    return () => {
      cancelled = true;
      m?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme, lang]);

  /* markers ─────────────────────────────────────────── */
  useEffect(() => {
    markers.current.forEach((mk) => mk.remove());
    const m = map.current;
    if (!m) return;
    markers.current = pts.map((p, i) => {
      const el = document.createElement('div');
      el.className = 'grid size-6 place-items-center rounded-full border-2 border-black/60 bg-accent font-mono text-[11px] font-bold text-accent-fg shadow';
      el.textContent = i === 0 ? 'A' : i === pts.length - 1 && pts.length > 1 ? 'B' : String(i);
      const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat([p.lon, p.lat]).addTo(m);
      mk.on('dragend', () => {
        const ll = mk.getLngLat();
        setPts((x) => x.map((y, j) => (j === i ? { ...y, lat: ll.lat, lon: ll.lng } : y)));
      });
      return mk;
    });
  }, [pts, theme, lang]);

  /* routing ─────────────────────────────────────────── */
  const offlineZoom = useMemo(() => Math.max(0, ...regions.filter((r) => !r.downloading).map((r) => r.maxzoom)), [regions]);

  useEffect(() => {
    if (pts.length < 2) return setRoute(null);
    let stale = false;
    const t = setTimeout(async () => {
      setRouting(tr ? 'Rota hesaplanıyor…' : 'Finding a route…');
      const coords = pts.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
      try {
        const ctl = new AbortController();
        const to = setTimeout(() => ctl.abort(), 9000);
        const r = await fetch(`/api/geo/route?profile=${profile}&coords=${coords}`, { signal: ctl.signal });
        clearTimeout(to);
        if (!r.ok) throw new Error('offline');
        const j = await r.json();
        if (j.code !== 'Ok' || !j.routes?.length) throw new Error(j.code);
        if (stale) return;
        const [best, ...alts] = j.routes;
        const steps: Step[] = best.legs.flatMap((l: { steps: { maneuver: { type: string; modifier?: string }; name: string; distance: number }[] }) =>
          l.steps.map((s) => ({ text: stepText(s, tr), km: s.distance / 1000 })),
        );
        setRoute({ coords: best.geometry.coordinates, alts: alts.map((a: { geometry: { coordinates: [number, number][] } }) => a.geometry.coordinates), meters: best.distance, seconds: best.duration, source: 'online', steps });
      } catch {
        if (stale) return;
        const off = await offlineRoute(pts, profile, offlineZoom || 14, tr).catch(() => null);
        if (stale) return;
        if (off) setRoute(off);
        else {
          const km = pathKm(pts) * 1.25;
          setRoute({ coords: pts.map((p) => [p.lon, p.lat]), alts: [], meters: km * 1000, seconds: (km / (profile === 'car' ? 70 : profile === 'bike' ? 15 : 5)) * 3600, source: 'straight', steps: [] });
        }
      } finally {
        if (!stale) setRouting(null);
      }
    }, 350);
    return () => {
      stale = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pts, profile, offlineZoom]);

  const drawRoute = useRef(() => {});
  drawRoute.current = () => {
    const src = map.current?.getSource('route') as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: 'FeatureCollection',
      features: route
        ? [
            ...route.alts.map((c) => ({ type: 'Feature' as const, properties: { kind: 'alt' }, geometry: { type: 'LineString' as const, coordinates: c } })),
            { type: 'Feature' as const, properties: { kind: 'main', src: route.source }, geometry: { type: 'LineString' as const, coordinates: route.coords } },
          ]
        : [],
    });
  };
  useEffect(() => {
    drawRoute.current();
    if (route && route.coords.length > 1 && map.current) {
      const b = route.coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(route.coords[0], route.coords[0]));
      map.current.fitBounds(b, { padding: 60, maxZoom: 15, duration: 600 });
    }
  }, [route]);

  /* search ──────────────────────────────────────────── */
  const doSearch = useCallback(
    async (text: string) => {
      const ll = parseLatLon(text);
      if (ll) return setHits([{ name: `${ll.lat.toFixed(5)}, ${ll.lon.toFixed(5)}`, detail: tr ? 'Koordinat' : 'Coordinates', ...ll }]);
      if (text.trim().length < 2) return setHits([]);
      const c = map.current?.getCenter();
      try {
        const r = await fetch(`/api/geo/search?q=${encodeURIComponent(text)}&lang=${lang}${c ? `&lat=${c.lat}&lon=${c.lng}` : ''}`);
        if (!r.ok) throw new Error();
        const j = (await r.json()) as { features: { properties: Record<string, string>; geometry: { coordinates: [number, number] } }[] };
        setHits(
          j.features.map((f) => ({
            name: f.properties.name ?? f.properties.street ?? '?',
            detail: [f.properties.city, f.properties.state, f.properties.country].filter(Boolean).join(', '),
            lon: f.geometry.coordinates[0],
            lat: f.geometry.coordinates[1],
          })),
        );
      } catch {
        // offline: bundled list of world cities
        const cities = await loadCities().catch(() => []);
        setHits(searchCities(cities, text, 8).map((x) => ({ name: x.name, detail: x.country, lat: x.lat, lon: x.lon })));
      }
    },
    [lang, tr],
  );
  useEffect(() => {
    const t = setTimeout(() => void doSearch(q), 300);
    return () => clearTimeout(t);
  }, [q, doSearch]);

  const pick = (h: Hit) => {
    map.current?.flyTo({ center: [h.lon, h.lat], zoom: 13 });
    setPts((p) => [...p, { lat: h.lat, lon: h.lon, name: h.name }]);
    setQ('');
    setHits([]);
  };

  const locate = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => {
        map.current?.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 14 });
        setPts((x) => [{ lat: p.coords.latitude, lon: p.coords.longitude, name: tr ? 'Konumum' : 'My location' }, ...x]);
      },
      () => setMapErr(tr ? 'Konum alınamadı (Ayarlar › İzinler’den konuma izin verin).' : 'Location unavailable (allow it in Settings › Permissions).'),
    );

  /* regions ─────────────────────────────────────────── */
  const refreshRegions = useCallback(async () => {
    const r = await fetch('/api/geo/regions').catch(() => null);
    if (r?.ok) setRegions(((await r.json()) as { regions: RegionState[] }).regions);
  }, []);
  useEffect(() => {
    void refreshRegions();
  }, [refreshRegions]);
  const anyDownloading = regions.some((r) => r.downloading);
  useEffect(() => {
    if (!anyDownloading) return;
    const id = setInterval(() => void refreshRegions(), 1000);
    return () => clearInterval(id);
  }, [anyDownloading, refreshRegions]);

  const fmtN = (n: number, d = 0) => n.toLocaleString(tr ? 'tr-TR' : 'en-GB', { maximumFractionDigits: d });
  const km = route ? route.meters / 1000 : 0;
  const cost = tripCost(km, cons, price, people);
  const dur = route ? `${Math.floor(route.seconds / 3600)} ${tr ? 'sa' : 'h'} ${Math.round((route.seconds % 3600) / 60)} ${tr ? 'dk' : 'min'}` : '';

  return (
    <ToolBody>
      <Toolbar>
        <div className="relative w-80 max-w-full">
          <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-faint" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && hits[0] && pick(hits[0])}
            placeholder={tr ? 'Yer, adres veya koordinat ara (dünya geneli)' : 'Search places, addresses or coordinates (worldwide)'}
            className="w-full pl-7"
          />
          {hits.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-72 overflow-auto rounded-lg bg-surface p-1 shadow-pop">
              {hits.map((h, i) => (
                <button key={i} type="button" onClick={() => pick(h)} className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-surface-2">
                  <MapPin size={13} className="mt-0.5 shrink-0 text-accent" />
                  <span className="min-w-0">
                    <span className="block truncate">{h.name}</span>
                    <span className="block truncate text-2xs text-faint">{h.detail}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <Segmented<Profile>
          id="map-profile"
          value={profile}
          onChange={setProfile}
          options={[
            { value: 'car', label: (<span className="flex items-center gap-1"><Car size={13} /> {tr ? 'Araç' : 'Car'}</span>) },
            { value: 'bike', label: (<span className="flex items-center gap-1"><Bike size={13} /> {tr ? 'Bisiklet' : 'Bike'}</span>) },
            { value: 'foot', label: (<span className="flex items-center gap-1"><Footprints size={13} /> {tr ? 'Yürüyüş' : 'Walk'}</span>) },
          ]}
        />
        <Button variant="ghost" onClick={locate}>
          <LocateFixed size={13} /> {tr ? 'Konumum' : 'My location'}
        </Button>
      </Toolbar>
      {mapErr && <p className="text-2xs text-warn">{mapErr}</p>}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_320px]">
        <div className="relative min-h-[480px] overflow-hidden rounded-lg border border-line">
          {/* inline: maplibre adds position:relative via its own class */}
          <div ref={box} style={{ position: 'absolute', inset: 0 }} />
          {routing && <div className="absolute left-2 top-2 rounded-md bg-surface/90 px-2 py-1 text-2xs text-muted shadow-pop">{routing}</div>}
        </div>
        <div className="flex min-h-0 flex-col gap-3">
          <Segmented
            id="map-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'route', label: tr ? 'Rota' : 'Route' },
              { value: 'regions', label: tr ? 'Çevrimdışı bölgeler' : 'Offline regions' },
            ]}
          />
          {tab === 'route' ? (
            <>
              <Panel
                label={tr ? 'Duraklar' : 'Stops'}
                actions={
                  <>
                    <IconButton label={tr ? 'Geri al' : 'Undo'} disabled={!pts.length} onClick={() => setPts((p) => p.slice(0, -1))}>
                      <Undo2 size={13} />
                    </IconButton>
                    <IconButton label={tr ? 'Temizle' : 'Clear'} disabled={!pts.length} onClick={() => setPts([])}>
                      <Trash2 size={13} />
                    </IconButton>
                  </>
                }
                bodyClassName="flex max-h-44 flex-col gap-1 overflow-auto p-2"
              >
                {pts.length ? (
                  pts.map((p, i) => (
                    <div key={i} className="group flex items-center gap-2 text-2xs">
                      <span className="w-4 font-mono text-faint">{i === 0 ? 'A' : i === pts.length - 1 ? 'B' : i}</span>
                      <span className="flex-1 truncate">{p.name ?? `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`}</span>
                      <button type="button" aria-label="remove" className="text-faint opacity-0 hover:text-fg group-hover:opacity-100" onClick={() => setPts((x) => x.filter((_, j) => j !== i))}>
                        <X size={12} />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="p-1 text-2xs text-faint">{tr ? 'Haritaya tıklayın veya arayın; işaretleri sürükleyebilirsiniz.' : 'Click the map or search; markers can be dragged.'}</p>
                )}
              </Panel>
              {route && (
                <Panel label={tr ? 'Özet' : 'Summary'} bodyClassName="flex flex-col gap-2 p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-2xs text-faint">{tr ? 'Mesafe' : 'Distance'}</p>
                      <p className="font-mono text-lg">{route.source === 'straight' ? '~' : ''}{fmtN(km, 1)} km</p>
                    </div>
                    <div>
                      <p className="text-2xs text-faint">{tr ? 'Süre' : 'Time'}</p>
                      <p className="font-mono text-lg">{dur}</p>
                    </div>
                  </div>
                  <p className={cx('flex items-center gap-1 text-2xs', route.source === 'online' ? 'text-accent' : 'text-warn')}>
                    <Navigation size={11} />
                    {route.source === 'online'
                      ? tr ? 'Gerçek yol ağı (OSRM)' : 'Real road network (OSRM)'
                      : route.source === 'offline'
                        ? tr ? 'Çevrimdışı rota (indirilen haritadan, yaklaşık)' : 'Offline route (from downloaded map, approximate)'
                        : tr ? 'Tahmin: internet yok ve bu alan indirilmemiş' : 'Estimate: no internet and this area is not downloaded'}
                  </p>
                  {profile === 'car' && (
                    <>
                      <Toolbar>
                        <NumField lang={lang} label="L/100km" value={cons} onChange={setCons} className="w-16" />
                        <NumField lang={lang} label={tr ? 'Fiyat/L' : 'Price/L'} value={price} onChange={setPrice} className="w-16" />
                        <NumField lang={lang} label={tr ? 'Kişi' : 'People'} value={people} onChange={setPeople} className="w-12" />
                      </Toolbar>
                      <Status items={[`${fmtN(cost.litres, 1)} L`, `${fmtN(cost.cost)}`, people > 1 && `${fmtN(cost.perPerson)} / ${tr ? 'kişi' : 'person'}`]} />
                    </>
                  )}
                  <Button onClick={() => downloadBlob(toGpx(route.coords.map(([lon, lat]) => ({ lat, lon }))), 'route.gpx', 'application/gpx+xml')}>
                    <Download size={13} /> GPX
                  </Button>
                </Panel>
              )}
              {route && route.steps.length > 0 && (
                <Panel label={tr ? 'Yol tarifi' : 'Directions'} className="min-h-0 flex-1" bodyClassName="overflow-auto p-1">
                  {route.steps.map((s, i) => (
                    <div key={i} className="flex gap-2 rounded px-2 py-1 text-2xs hover:bg-surface-2">
                      <span className="flex-1">{s.text}</span>
                      {s.km > 0 && <span className="shrink-0 font-mono text-faint">{s.km < 1 ? `${Math.round(s.km * 1000)} m` : `${fmtN(s.km, 1)} km`}</span>}
                    </div>
                  ))}
                </Panel>
              )}
            </>
          ) : (
            <RegionsPanel regions={regions} refresh={refreshRegions} tr={tr} />
          )}
        </div>
      </div>
    </ToolBody>
  );
}

function offlineRoute(pts: Pt[], profile: Profile, maxZoom: number, tr: boolean): Promise<RouteResult> {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('./router.worker.ts', import.meta.url), { type: 'module' });
    const job = startJob(tr ? 'Çevrimdışı rota' : 'Offline route', { cancel: () => w.terminate() });
    w.onmessage = (e: MessageEvent<RouteMessage>) => {
      const m = e.data;
      if (m.type === 'progress') job.update(m.done / m.total, `${m.done} / ${m.total} ${tr ? 'harita parçası' : 'tiles'}`);
      else {
        w.terminate();
        if (m.type === 'done') {
          job.done();
          resolve({ coords: m.coords, alts: [], meters: m.meters, seconds: m.seconds, source: 'offline', steps: [] });
        } else {
          job.fail(m.message === 'no-tiles' ? (tr ? 'Bu alan indirilmemiş' : 'This area is not downloaded') : m.message);
          reject(new Error(m.message));
        }
      }
    };
    w.postMessage({ stops: pts.map((p) => ({ lat: p.lat, lon: p.lon })), profile, maxZoom } satisfies RouteRequest);
  });
}

function RegionsPanel({ regions, refresh, tr }: { regions: RegionState[]; refresh: () => Promise<void>; tr: boolean }) {
  const [detail, setDetail] = useState('11');
  const byId = new Map(regions.map((r) => [r.id, r]));
  const groups: [Region['group'], string][] = [
    ['tr', tr ? 'Türkiye' : 'Turkey'],
    ['europe', tr ? 'Avrupa' : 'Europe'],
    ['america', tr ? 'Amerika' : 'Americas'],
    ['asia', tr ? 'Asya' : 'Asia'],
    ['other', tr ? 'Diğer' : 'Other'],
  ];
  const start = async (r: Region) => {
    await fetch(`/api/geo/regions/${r.id}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: tr ? r.tr : r.en, bbox: r.bbox, maxzoom: +detail }),
    });
    await refresh();
  };
  const remove = async (id: string) => {
    await fetch(`/api/geo/regions/${id}`, { method: 'DELETE' });
    await refresh();
  };
  return (
    <Panel label={tr ? 'Çevrimdışı haritalar' : 'Offline maps'} className="min-h-0 flex-1" bodyClassName="flex flex-col gap-3 overflow-auto p-3">
      <p className="text-2xs text-faint">
        {tr
          ? 'İndirilen bölgeler internetsiz görüntülenir, aranır ve rota hesaplanır. Ayrıntı arttıkça boyut büyür.'
          : 'Downloaded regions work with no internet: viewing, city search and approximate routing. More detail means bigger downloads.'}
      </p>
      <label className="flex items-center gap-2 text-2xs text-muted">
        {tr ? 'Ayrıntı' : 'Detail'}
        <Select className="ml-auto" value={detail} onChange={setDetail} options={DETAIL.map((d) => ({ value: String(d.z), label: tr ? d.tr : d.en }))} />
      </label>
      {groups.map(([g, label]) => (
        <div key={g} className="flex flex-col gap-1">
          <div className="text-2xs font-medium text-faint">{label}</div>
          {REGIONS.filter((r) => r.group === g).map((r) => {
            const s = byId.get(r.id);
            const pct = s?.downloading && s.tiles ? Math.round(((s.done ?? 0) / s.tiles) * 100) : null;
            return (
              <div key={r.id} className="flex flex-col gap-1 rounded-md border border-line px-2 py-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="flex-1 truncate">{tr ? r.tr : r.en}</span>
                  {s && !s.downloading ? (
                    <>
                      <span className={cx('font-mono text-2xs', s.complete ? 'text-accent' : 'text-warn')}>
                        {formatBytes(s.bytes)} · z{s.maxzoom}
                      </span>
                      <IconButton label={tr ? 'Sil' : 'Delete'} onClick={() => void remove(r.id)}>
                        <Trash2 size={13} />
                      </IconButton>
                    </>
                  ) : s?.downloading ? (
                    <>
                      <span className="font-mono text-2xs text-muted">{pct}%</span>
                      <IconButton label={tr ? 'İptal' : 'Cancel'} onClick={() => void remove(r.id)}>
                        <X size={13} />
                      </IconButton>
                    </>
                  ) : (
                    <>
                      <span className="font-mono text-2xs text-faint">~{formatBytes(estimateBytes(r.bbox, +detail))}</span>
                      <IconButton label={tr ? 'İndir' : 'Download'} onClick={() => void start(r)}>
                        <Download size={13} />
                      </IconButton>
                    </>
                  )}
                </div>
                {s?.downloading && (
                  <div className="h-1 overflow-hidden rounded-full bg-sunken">
                    <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
                  </div>
                )}
                {s?.downloading && (
                  <span className="font-mono text-2xs text-faint">
                    {(s.done ?? 0).toLocaleString()} / {s.tiles.toLocaleString()} · {formatBytes(s.bytes)}
                    {s.failed ? ` · ${s.failed} ${tr ? 'hata' : 'failed'}` : ''}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </Panel>
  );
}


