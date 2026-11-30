/**
 * src/pages/views/QrCodeView.tsx — „QR-Code Feedback“: shows the active Interaktion of ONE Veranstaltung
 * (`#/ansicht/qr-code?record=<veranstaltungen id>`) with a screen-filling QR code. Polls every 5 s.
 */
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx } from '@/i18n';
import { extractRecordId } from '@/services/livingAppsService';
import { countOf } from '@/config/plan';
import { FeedbackQr } from '@/components/widgets/JoinQr';

const BIG = { fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' } as const;
const MID = { fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' } as const;
const HEAD = { fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' } as const;

export default function QrCodeView() {
  // opened for ONE record (`#/ansicht/qr-code?record=<id>`); else the control record set LAST
  const pinned = (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') ?? '').replace(/["\\]/g, '');
  const veranstaltungenControl = useLiveRecords('veranstaltungen', { intervalMs: 5000, query: pinned
    ? { filter: `r.id == "${pinned}"`, limit: 1 }
    : { filter: "r.v_aktive_interaktion is not None", orderby: ['r.updatedat desc', 'r.id desc'], limit: 1 } });
  const interaktionen = useLiveRecords('interaktionen', { intervalMs: 5000 });

  const control = veranstaltungenControl.records[0] ?? null;
  const activeId = extractRecordId(control?.fields.aktive_interaktion);
  const active = activeId ? interaktionen.records.find(i => i.record_id === activeId) ?? null : null;
  const loading = veranstaltungenControl.loading || interaktionen.loading;
  const failed = (veranstaltungenControl.error && veranstaltungenControl.records.length === 0)
    || (interaktionen.error && interaktionen.records.length === 0);
  const unauthorized = veranstaltungenControl.unauthorized || interaktionen.unauthorized;
  const live = !veranstaltungenControl.stale && !interaktionen.stale;

  return (
    <main className="flex min-h-dvh flex-col gap-6 bg-background p-6 text-foreground md:p-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="min-w-0 font-semibold" style={HEAD}>{control?.fields.titel ?? tx('QR-Code Feedback')}</h1>
        <div className="flex items-center gap-4 text-muted-foreground" style={MID}>
          <span className="inline-flex items-center gap-2" data-live-state={live ? 'live' : 'stale'}>
            <span className={`inline-block h-3 w-3 rounded-full ${live ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            {live ? tx('Live') : tx('Pause')}
          </span>
          <span>{countOf('interaktionen', interaktionen.records.filter(i => extractRecordId(i.fields.veranstaltung) === control?.record_id).length, tx('Interaktionen'))}</span>
        </div>
      </header>

      {failed && (
        <p role="alert" data-live-error className="text-destructive" style={BIG}>
          {unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
        </p>
      )}

      {!failed && !loading && !control && (
        <p data-nothing-marked style={BIG}>{tx('Nichts ausgewählt.')}</p>
      )}

      {!failed && !loading && control && !active && (
        <p className="text-muted-foreground" style={BIG}>{tx('Gerade keine Frage aktiv')}</p>
      )}

      {!failed && control && active && (
        <div className="grid flex-1 items-center gap-8 lg:grid-cols-[1fr_auto]">
          <section className="min-w-0 space-y-6">
            <p className="font-semibold leading-tight" style={{ fontSize: 'clamp(2rem, 5vh, 5rem)' }}>{active.fields.frage}</p>
            {active.fields.erlaeuterung && (
              <p className="whitespace-pre-line text-muted-foreground" style={BIG}>{active.fields.erlaeuterung}</p>
            )}
            <p style={MID}>{tx('Scanne den QR-Code und gib dein Feedback ab.')}</p>
          </section>
          <section className="flex flex-col items-center gap-4 justify-self-center">
            <FeedbackQr recordId={control.record_id} size="50vh" showLink linkClassName="break-all text-center text-lg" />
          </section>
        </div>
      )}
    </main>
  );
}
