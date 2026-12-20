import { useEffect, useState } from 'react';
import { Coffee, Power } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { Button, NumField, Panel, Segmented, Status, Toggle, ToolBody, Toolbar } from '@/design/ui';
import { NativeErrorBox, useNative } from '@/design/native-ui';
import { nget, npost } from '@/lib/native';
import { hms } from '@/lib/ffmpeg';
import type { ToolProps } from '@/lib/types';

type Action = 'shutdown' | 'restart' | 'hibernate';

export default function PowerTimer(_: ToolProps) {
  const { lang } = useI18n();
  const tr = lang === 'tr';
  const awake = useNative(() => nget<{ on: boolean }>('keepawake'), []);
  const [display, setDisplay] = useState(true);
  const [action, setAction] = useState<Action>('shutdown');
  const [mins, setMins] = useState(60);
  const [at, setAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!at) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [at]);

  const setAwake = async (on: boolean) => {
    try {
      awake.setData(await npost<{ on: boolean }>('keepawake', { on, display }));
    } catch (e) {
      setError(e);
    }
  };
  const schedule = async () => {
    try {
      await npost('shutdown', { action, seconds: Math.round(mins * 60) });
      setAt(action === 'hibernate' ? null : Date.now() + mins * 60000);
    } catch (e) {
      setError(e);
    }
  };
  const cancel = async () => {
    await npost('shutdown', { action: 'cancel' }).catch(setError);
    setAt(null);
  };

  return (
    <ToolBody>
      <NativeErrorBox error={awake.error ?? error} />
      <div className="grid gap-3 md:grid-cols-2">
        <Panel label={tr ? 'Uyku modunu engelle' : 'Keep awake'} bodyClassName="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-3">
            <Coffee size={28} className={awake.data?.on ? 'text-accent' : 'text-faint'} />
            <div>
              <p className="text-sm">{awake.data?.on ? (tr ? 'Bilgisayar uyumayacak' : 'This PC will stay awake') : tr ? 'Normal güç ayarları' : 'Normal power settings'}</p>
              <p className="text-2xs text-faint">{tr ? 'İndirme, sunum veya uzun işlemler için. Uygulama kapanınca biter.' : 'For downloads, talks or long jobs. Ends when the app quits.'}</p>
            </div>
          </div>
          <Toggle checked={display} onChange={setDisplay} label={tr ? 'Ekranı da açık tut' : 'Keep the screen on too'} />
          <Button variant={awake.data?.on ? 'solid' : 'accent'} onClick={() => void setAwake(!awake.data?.on)}>{awake.data?.on ? (tr ? 'Kapat' : 'Turn off') : tr ? 'Uyanık tut' : 'Keep awake'}</Button>
        </Panel>
        <Panel label={tr ? 'Zamanlı kapatma' : 'Shutdown timer'} bodyClassName="flex flex-col gap-3 p-4">
          <Segmented id="pact" value={action} onChange={setAction} options={[{ value: 'shutdown', label: tr ? 'Kapat' : 'Shut down' }, { value: 'restart', label: tr ? 'Yeniden başlat' : 'Restart' }, { value: 'hibernate', label: tr ? 'Hazırda beklet (hemen)' : 'Hibernate (now)' }]} />
          {action !== 'hibernate' && (
            <Toolbar>
              <NumField lang={lang} label={tr ? 'Dakika sonra' : 'In minutes'} value={mins} onChange={setMins} className="w-20" />
              {[15, 30, 60, 120].map((m) => (
                <Button key={m} variant="ghost" onClick={() => setMins(m)}>{m < 60 ? `${m} dk` : `${m / 60} ${tr ? 'sa' : 'h'}`}</Button>
              ))}
            </Toolbar>
          )}
          <Toolbar>
            <Button variant="accent" onClick={() => void schedule()}><Power size={13} /> {tr ? 'Zamanla' : 'Schedule'}</Button>
            <Button onClick={() => void cancel()}>{tr ? 'İptal et' : 'Cancel'}</Button>
          </Toolbar>
          {at && <Status tone="warn" items={[`${tr ? 'Kalan' : 'Remaining'} ${hms(Math.max(0, (at - now) / 1000), false)}`, tr ? 'Windows ayrıca bir uyarı gösterir' : 'Windows shows its own notice too']} />}
        </Panel>
      </div>
    </ToolBody>
  );
}
