/**
 * src/pages/views/ZusammenfassungView.tsx — „Zusammenfassung“ of ONE zusammenfassungen record
 * (`#/ansicht/zusammenfassung?record=<id>`): Frage + Erläuterung on top, the composed, editable text
 * (Vorprompt, Feedbacks mit Kürzel, Endprompt) and the field for the AI's answer.
 */
import { useLiveRecords } from '@/hooks/useLiveRecords';
import { tx } from '@/i18n';
import { LivingAppsService, extractRecordId } from '@/services/livingAppsService';
import { countOf } from '@/config/plan';
import { ViewTextEditor } from '@/components/blocks/ViewTextEditor';

const BIG = { fontSize: 'clamp(1.5rem, 2.8vh, 3rem)' } as const;
const MID = { fontSize: 'clamp(1.25rem, 2.2vh, 2.25rem)' } as const;
const HEAD = { fontSize: 'clamp(2rem, 4.5vh, 4.5rem)' } as const;

export default function ZusammenfassungView() {
  const pinned = (new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') ?? '').replace(/["\\]/g, '');
  const interaktionen = useLiveRecords('interaktionen', { intervalMs: 0 });
  const feedbacks = useLiveRecords('feedbacks', { intervalMs: 0 });
  const zusammenfassungen = useLiveRecords('zusammenfassungen', { intervalMs: 0 });
  // the record whose texts this view edits — the one `?record=` names, never the first row (EF-30)
  const zus = zusammenfassungen.records.find(r => r.record_id === pinned) ?? null;
  const interaktionId = extractRecordId(zus?.fields.interaktion);
  const interaktion = interaktionId ? interaktionen.records.find(i => i.record_id === interaktionId) ?? null : null;
  const own = feedbacks.records
    .filter(f => extractRecordId(f.fields.interaktion) === interaktionId)
    .sort((a, b) => (a.createdat ?? '').localeCompare(b.createdat ?? ''));
  const loading = interaktionen.loading || feedbacks.loading || zusammenfassungen.loading;
  const anyError = [interaktionen, feedbacks, zusammenfassungen].some(x => x.error);

  const compose = (): string | null => {
    if (loading || !interaktion) return null;
    const parts: string[] = [];
    if (interaktion.fields.vorprompt?.trim()) parts.push(interaktion.fields.vorprompt.trim());
    const lines = own.map(f => `${f.fields.kuerzel ?? '?'}: ${(f.fields.feedback_text ?? '').trim()}`);
    if (lines.length) parts.push(lines.join('\n'));
    if (interaktion.fields.endprompt?.trim()) parts.push(interaktion.fields.endprompt.trim());
    return parts.join('\n\n');
  };

  const errBlock = (x: { unauthorized: boolean }) => (
    <p role="alert" data-live-error className="text-destructive" style={BIG}>
      {x.unauthorized ? tx('Bitte melde dich an, um diese Ansicht zu sehen.') : tx('Die Daten konnten nicht geladen werden.')}
    </p>
  );

  return (
    <main className="flex min-h-dvh flex-col gap-6 bg-background p-6 text-foreground md:p-10">
      {!pinned && <p data-view-no-record style={BIG}>{tx('Bitte über die Übersicht öffnen — diese Ansicht zeigt einen bestimmten Datensatz.')}</p>}
      {interaktionen.error && interaktionen.records.length === 0 && errBlock(interaktionen)}
      {feedbacks.error && feedbacks.records.length === 0 && errBlock(feedbacks)}
      {zusammenfassungen.error && zusammenfassungen.records.length === 0 && errBlock(zusammenfassungen)}
      {pinned && !loading && !anyError && !zus && (
        <p style={BIG}>{tx('Diese Zusammenfassung wurde nicht gefunden.')}</p>
      )}

      {zus && (
        <>
          <header className="space-y-3">
            <p className="text-muted-foreground" style={MID}>
              {tx('Zusammenfassung')} · {countOf('feedbacks', own.length, tx('Feedbacks'))}
            </p>
            <h1 className="font-semibold leading-tight" style={HEAD}>{interaktion?.fields.frage ?? '…'}</h1>
            {interaktion?.fields.erlaeuterung && (
              <p className="whitespace-pre-line text-muted-foreground" style={BIG}>{interaktion.fields.erlaeuterung}</p>
            )}
          </header>

          <section className="space-y-2">
            <h2 className="font-semibold" style={MID}>{tx('Text für den Chatbot')}</h2>
            <ViewTextEditor
              field="zusammenfassung_text"
              recordId={zus.record_id}
              minHeight="35vh"
              value={String(zus.fields.zusammenfassung_text ?? '')}
              save={async text => {
                await LivingAppsService.updateZusammenfassungenEntry(zus.record_id, { zusammenfassung_text: text });
                zusammenfassungen.apply(zus.record_id, { zusammenfassung_text: text });
              }}
              compose={compose}
              refresh={() => Promise.all([interaktionen.reload(), feedbacks.reload(), zusammenfassungen.reload()])}
              blocked={anyError ? tx('Die Daten konnten nicht geladen werden — es wird nichts zusammengeführt oder gespeichert.') : null}
            />
          </section>

          <section className="space-y-2">
            <h2 className="font-semibold" style={MID}>{tx('Antwort der KI')}</h2>
            <ViewTextEditor
              field="ki_antwort"
              recordId={zus.record_id}
              minHeight="35vh"
              value={String(zus.fields.ki_antwort ?? '')}
              save={async text => {
                await LivingAppsService.updateZusammenfassungenEntry(zus.record_id, { ki_antwort: text });
                zusammenfassungen.apply(zus.record_id, { ki_antwort: text });
              }}
            />
          </section>
        </>
      )}
    </main>
  );
}
