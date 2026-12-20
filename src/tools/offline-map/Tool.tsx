import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FolderOpen, MapPin, Trash2, Undo2 } from 'lucide-react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { FileSource, PMTiles, Protocol } from 'pmtiles';
import { layers, namedFlavor } from '@protomaps/basemaps';
import { useI18n } from '@/lib/i18n';
import { settings } from '@/lib/settings';
import { CITIES } from '@/data/tr/cities';
import { Button, downloadBlob, IconButton, Input, NumField, Panel, Status, ToolBody, Toolbar } from '@/design/ui';
import type { ToolProps } from '@/lib/types';
import { parseLatLon, pathKm, ROAD_FACTOR, toGpx, tripCost, type Pt } from './core';

let protocol: Protocol | null = null;

export default function OfflineMap({ input }: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const { theme } = settings.use();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pts, setPts] = useState<Pt[]>([]);
  const [q, setQ] = useState('');
  const [cons, setCons] = useState(6.5);
  const [price, setPrice] = useState(48);
  const [people, setPeople] = useState(1);

  useEffect(() => {
    const f = input?.files?.find((x) => /\.pmtiles$/i.test(x.name));
    if (f) setFile(f);
  }, [input]);

  // Build the map; a .pmtiles file gives the full basemap, otherwise a plain canvas with provinces.
  useEffect(() => {
    if (!box.current) return;
    if (!protocol) {
      protocol = new Protocol();
      maplibregl.addProtocol('pmtiles', protocol.tile);
    }
    const dark = theme !== 'light';
    const style: maplibregl.StyleSpecification = { version: 8, glyphs: `${location.origin}/api/models/pm/fonts/{fontstack}/{range}.pbf`, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': dark ? '#15171a' : '#eef0f2' } }] };
    if (file) {
      const p = new PMTiles(new FileSource(file));
      protocol.add(p);
      style.sources.protomaps = { type: 'vector', url: `pmtiles://${p.source.getKey()}`, attribution: '© OpenStreetMap' };
      style.sprite = `${location.origin}/api/models/pm/sprites/v4/${dark ? 'dark' : 'light'}`;
      style.layers = layers('protomaps', namedFlavor(dark ? 'dark' : 'light'), { lang }) as maplibregl.LayerSpecification[];
    }
    const m = new maplibregl.Map({ container: box.current, style, center: [35.2, 39], zoom: 5, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), 'top-right');
    m.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    m.on('load', () => {
      m.addSource('cities', { type: 'geojson', data: { type: 'FeatureCollection', features: CITIES.map((c) => ({ type: 'Feature', properties: { name: c.name }, geometry: { type: 'Point', coordinates: [c.lng, c.lat] } })) } });
      m.addLayer({ id: 'cities', type: 'circle', source: 'cities', paint: { 'circle-radius': 3, 'circle-color': dark ? '#8a93a0' : '#5a6270' } });
      m.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      m.addLayer({ id: 'route-line', type: 'line', source: 'route', filter: ['==', '$type', 'LineString'], paint: { 'line-color': '#b4e33d', 'line-width': 3, 'line-dasharray': [2, 1] } });
      m.addLayer({ id: 'route-pts', type: 'circle', source: 'route', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 6, 'circle-color': '#b4e33d', 'circle-stroke-color': '#000', 'circle-stroke-width': 1.5 } });
    });
    m.on('click', (e) => setPts((p) => [...p, { lat: e.lngLat.lat, lon: e.lngLat.lng }]));
    m.on('mousemove', 'cities', (e) => {
      m.getCanvas().title = String(e.features?.[0]?.properties?.name ?? '');
    });
    map.current = m;
    return () => m.remove();
  }, [file, theme, lang]);

  // Draw the route.
  useEffect(() => {
    const m = map.current;
    const upd = () => {
      const src = m?.getSource('route') as maplibregl.GeoJSONSource | undefined;
      src?.setData({
        type: 'FeatureCollection',
        features: [
          ...(pts.length > 1 ? [{ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: pts.map((p) => [p.lon, p.lat]) } }] : []),
          ...pts.map((p) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] } })),
        ],
      });
    };
    if (m?.isStyleLoaded()) upd();
    else m?.once('load', upd);
  }, [pts]);

  const go = () => {
    const ll = parseLatLon(q);
    const city = CITIES.find((c) => c.name.toLocaleLowerCase('tr') === q.trim().toLocaleLowerCase('tr'));
    const target = ll ?? (city ? { lat: city.lat, lon: city.lng, name: city.name } : null);
    if (!target) return;
    map.current?.flyTo({ center: [target.lon, target.lat], zoom: ll ? 13 : 10 });
    setPts((p) => [...p, target]);
    setQ('');
  };

  const km = useMemo(() => pathKm(pts), [pts]);
  const road = km * ROAD_FACTOR;
  const cost = tripCost(road, cons, price, people);
  const fmt = (n: number, d = 0) => n.toLocaleString(tr ? 'tr-TR' : 'en-GB', { maximumFractionDigits: d });

  return (
    <ToolBody>
      <Toolbar>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-surface-2 px-2.5 py-1 text-xs text-fg hover:bg-surface-2/70">
          <FolderOpen size={13} /> {file ? file.name : tr ? 'Harita dosyası aç (.pmtiles)' : 'Open map file (.pmtiles)'}
          <input type="file" accept=".pmtiles" className="hidden" onChange={(e) => e.target.files?.[0] && setFile(e.target.files[0])} />
        </label>
        <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} placeholder={tr ? 'İl adı veya koordinat (41.01, 28.97)' : 'Province or coordinates (41.01, 28.97)'} className="w-72" />
        <Button variant="ghost" onClick={go}><MapPin size={13} /> {tr ? 'Ekle' : 'Add'}</Button>
      </Toolbar>
      {!file && (
        <p className="text-2xs text-faint">
          {tr
            ? 'Haritayı tamamen çevrimdışı görmek için bir OpenStreetMap .pmtiles dosyası açın (ör. protomaps.com/downloads üzerinden Türkiye bölgesini seçip indirin). Dosya olmadan da il merkezleri üzerinde rota ve mesafe hesaplayabilirsiniz.'
            : 'Open an OpenStreetMap .pmtiles file for a fully offline basemap (e.g. pick a region at protomaps.com/downloads). Without one you can still plan routes between provinces.'}
        </p>
      )}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_300px]">
        <div ref={box} className="min-h-[480px] overflow-hidden rounded-lg border border-line" />
        <div className="flex flex-col gap-3">
          <Panel label={tr ? 'Rota' : 'Route'} actions={<><IconButton label={tr ? 'Geri al' : 'Undo'} disabled={!pts.length} onClick={() => setPts((p) => p.slice(0, -1))}><Undo2 size={13} /></IconButton><IconButton label={tr ? 'Temizle' : 'Clear'} disabled={!pts.length} onClick={() => setPts([])}><Trash2 size={13} /></IconButton></>} bodyClassName="flex max-h-56 flex-col gap-1 overflow-auto p-2">
            {pts.length ? pts.map((p, i) => (
              <div key={i} className="flex items-center gap-2 font-mono text-2xs">
                <span className="w-5 text-faint">{i + 1}</span>
                <span className="flex-1 truncate">{p.name ?? `${p.lat.toFixed(4)}, ${p.lon.toFixed(4)}`}</span>
              </div>
            )) : <p className="p-1 text-2xs text-faint">{tr ? 'Haritaya tıklayarak durak ekleyin' : 'Click the map to add stops'}</p>}
          </Panel>
          <Panel label={tr ? 'Mesafe & yakıt' : 'Distance & fuel'} bodyClassName="flex flex-col gap-3 p-3">
            <div className="grid grid-cols-2 gap-2">
              <div><p className="text-2xs text-faint">{tr ? 'Kuş uçuşu' : 'Straight line'}</p><p className="font-mono text-lg">{fmt(km, 1)} km</p></div>
              <div><p className="text-2xs text-faint">{tr ? 'Tahmini yol' : 'Est. road'}</p><p className="font-mono text-lg">~{fmt(road)} km</p></div>
            </div>
            <Toolbar>
              <NumField lang={lang} label="L/100km" value={cons} onChange={setCons} className="w-16" />
              <NumField lang={lang} label={tr ? '₺/litre' : 'Price/L'} value={price} onChange={setPrice} className="w-16" />
              <NumField lang={lang} label={tr ? 'Kişi' : 'People'} value={people} onChange={setPeople} className="w-12" />
            </Toolbar>
            <Status items={[`${fmt(cost.litres, 1)} L`, `${fmt(cost.cost)} ₺`, people > 1 && `${fmt(cost.perPerson)} ₺/${tr ? 'kişi' : 'person'}`]} />
            <p className="text-2xs text-faint">{tr ? 'Yol mesafesi kuş uçuşunun ~1,25 katı varsayılır; gerçek güzergâh için navigasyon uygulamasına GPX aktarın.' : 'Road distance assumes ~1.25× the straight line; export GPX to a navigation app for exact routing.'}</p>
            <Button disabled={pts.length < 2} onClick={() => downloadBlob(toGpx(pts), 'route.gpx', 'application/gpx+xml')}><Download size={13} /> GPX</Button>
          </Panel>
        </div>
      </div>
    </ToolBody>
  );
}
