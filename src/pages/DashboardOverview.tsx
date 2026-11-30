import { useState } from 'react';
import { format } from 'date-fns';
import {
  IconPlayerPlay, IconQrcode, IconFileText, IconPencil, IconPlus, IconListDetails,
  IconMessageCircle, IconUsers, IconStars, IconCalendarEvent, IconSparkles,
} from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf, viewHref } from '@/config/plan';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDateTime } from '@/lib/formatters';
import { tx, appLabel } from '@/i18n';
import { useClock, gruss, undoToast } from '@/lib/polish';
import { DashboardGrid } from '@/components/DashboardGrid';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { AbschlussbewertungQr } from '@/components/widgets/JoinQr';

// a view opens in its OWN tab; an absolute link also works for a window opened before an async write
const absoluteHref = (hash: string) => `${window.location.origin}${window.location.pathname}${hash}`;

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { setVeranstaltungen, fetchAll } = data;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const clock = useClock();

  // advance helper is declared below; the footer only calls it lazily
  const crud = useEntityCrud(data, {
    footer: top => {
      if (top.type !== 'interaktionen') return undefined;
      const parent = extractRecordId(top.record.fields.veranstaltung);
      const v = parent ? data.veranstaltungen.find(x => x.record_id === parent) : undefined;
      if (!v || extractRecordId(v.fields.aktive_interaktion) === top.record.record_id) return undefined;
      return { label: tx('Aktivieren und QR-Code zeigen'), onClick: () => activate(v.record_id, top.record.record_id) };
    },
  });
  const veranstaltungen = crud.enriched.veranstaltungen;
  const interaktionen = crud.enriched.interaktionen;
  const feedbacks = crud.enriched.feedbacks;
  const zusammenfassungen = crud.enriched.zusammenfassungen;
  const abschlussbewertungen = crud.enriched.abschlussbewertungen;

  // the Veranstaltung in focus: the picked one, else the one with an active Interaktion, else the nearest in time
  const nowMs = clock.getTime();
  const distance = (d?: string) => (d ? Math.abs(new Date(d).getTime() - nowMs) : Number.MAX_SAFE_INTEGER);
  const fallbackEvent = veranstaltungen.find(v => v.fields.aktive_interaktion)
    ?? [...veranstaltungen].sort((a, b) => distance(a.fields.datum) - distance(b.fields.datum))[0];
  const event = veranstaltungen.find(v => v.record_id === selectedId) ?? fallbackEvent;

  const eventInteraktionen = event
    ? interaktionen
        .filter(i => extractRecordId(i.fields.veranstaltung) === event.record_id)
        .sort((a, b) => (a.fields.reihenfolge ?? 0) - (b.fields.reihenfolge ?? 0) || (a.createdat ?? '').localeCompare(b.createdat ?? ''))
    : [];
  const activeId = event ? extractRecordId(event.fields.aktive_interaktion) : null;
  const activeIdx = eventInteraktionen.findIndex(i => i.record_id === activeId);
  const active = activeIdx >= 0 ? eventInteraktionen[activeIdx] : undefined;

  const feedbacksOf = (id: string) => feedbacks.filter(f => extractRecordId(f.fields.interaktion) === id);
  const eventIds = new Set(eventInteraktionen.map(i => i.record_id));
  const eventFeedbacks = feedbacks.filter(f => eventIds.has(extractRecordId(f.fields.interaktion) ?? ''));
  const teilnehmende = new Set(eventFeedbacks.map(f => f.fields.kuerzel).filter(Boolean)).size;
  const eventZus = zusammenfassungen.filter(z => eventIds.has(extractRecordId(z.fields.interaktion) ?? ''));
  const eventBewertungen = event ? abschlussbewertungen.filter(a => extractRecordId(a.fields.veranstaltung) === event.record_id) : [];
  const zusOf = (id: string) => eventZus
    .filter(z => extractRecordId(z.fields.interaktion) === id)
    .sort((a, b) => (b.createdat ?? '').localeCompare(a.createdat ?? ''));

  // ONE write path for „aktiv setzen“: hero, row buttons and the overlay footer. The flow owns the field.
  function activate(veranstaltungId: string, interaktionId: string): string | void {
    const go = flowActionFor('veranstaltungen', 'aktive_interaktion', veranstaltungId, interaktionId);
    if (!go) {
      const msg = tx('Der Ablauf „Interaktion aktivieren“ ist gerade nicht verfügbar.');
      setNotice(msg);
      return msg;
    }
    setNotice(null);
    const before = data.veranstaltungen.find(v => v.record_id === veranstaltungId)?.fields.aktive_interaktion;
    const prevId = extractRecordId(before);
    // the tab must open inside the click, before any async work
    window.open(viewHref('qr-code', veranstaltungId), '_blank', 'noopener');
    setVeranstaltungen(prev => prev.map(v => v.record_id === veranstaltungId
      ? { ...v, fields: { ...v.fields, aktive_interaktion: createRecordUrl(APP_IDS.INTERAKTIONEN, interaktionId) } }
      : v));
    go();
    const undo = prevId ? flowActionFor('veranstaltungen', 'aktive_interaktion', veranstaltungId, prevId) : null;
    undoToast(tx`Interaktion aktiv — QR-Code geöffnet`, undo ? () => {
      setVeranstaltungen(prev => prev.map(v => v.record_id === veranstaltungId ? { ...v, fields: { ...v.fields, aktive_interaktion: before } } : v));
      undo();
    } : undefined);
  }

  function showQr(veranstaltungId: string) {
    window.open(viewHref('qr-code', veranstaltungId), '_blank', 'noopener');
  }

  // the first „Zusammenfassen“ of an Interaktion creates its Zusammenfassung (record dialog, prefilled);
  // from then on the card carries a real link that opens the view in its own tab
  function startSummary(interaktionId: string) {
    crud.zusammenfassungen.openCreate({
      interaktion: interaktionId,
      erstellt_am: format(clock, "yyyy-MM-dd'T'HH:mm"),
    });
  }

  // ----- header sentence: always names the event / the question -----
  const feedbackCount = (n: number) => countOf('feedbacks', n, appLabel('feedbacks'));
  let context: string;
  if (!event) context = tx('Lege deine erste Veranstaltung an und bereite die Fragen für den Abend vor.');
  else if (active) context = tx`${event.fields.titel ?? ''}: Gerade läuft „${active.fields.frage ?? ''}“ — ${feedbackCount(feedbacksOf(active.record_id).length)} bisher.`;
  else if (eventInteraktionen.length > 0) context = tx`${event.fields.titel ?? ''}: Noch keine Frage aktiv — starte mit „${eventInteraktionen[0].fields.frage ?? ''}“.`;
  else context = tx`${event?.fields.titel ?? ''}: Bereite die erste Interaktion vor.`;

  const kuerzelCounts = (id: string) => {
    const m = new Map<string, number>();
    feedbacksOf(id).forEach(f => { const k = f.fields.kuerzel ?? '?'; m.set(k, (m.get(k) ?? 0) + 1); });
    return [...m.entries()];
  };

  const missingAnswer = eventZus.filter(z => !(z.fields.ki_antwort ?? '').trim());

  const flowHref = '#/intents/interaktionen-vorbereiten';

  // ----- empty app -----
  if (veranstaltungen.length === 0) {
    return (
      <div className="space-y-8">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-muted-foreground">{context}</p>
        </header>
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card p-10 text-center">
          <IconCalendarEvent size={48} className="text-muted-foreground" />
          <p className="max-w-md text-muted-foreground">{tx('Eine Veranstaltung ist der Rahmen für deine Fragen, das Feedback und die Abschlussbewertung.')}</p>
          {crud.veranstaltungen.canWrite && (
            <Button onClick={() => crud.veranstaltungen.openCreate({})}>
              <IconPlus size={16} className="shrink-0" /> {tx('Erste Veranstaltung anlegen')}
            </Button>
          )}
        </div>
        {crud.surfaces}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-muted-foreground">{context}</p>
          {event?.fields.datum && (
            <p className="text-sm text-muted-foreground">{formatDateTime(event.fields.datum)}{event.fields.ort ? ` · ${event.fields.ort}` : ''}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <a href={flowHref}><IconListDetails size={16} className="shrink-0" /> {tx('Interaktionen vorbereiten')}</a>
          </Button>
          {crud.veranstaltungen.canWrite && (
            <Button variant="outline" onClick={() => crud.veranstaltungen.openCreate({})}>
              <IconPlus size={16} className="shrink-0" /> {tx('Neue Veranstaltung')}
            </Button>
          )}
        </div>
      </header>

      {veranstaltungen.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={appLabel('veranstaltungen')}>
          {veranstaltungen.map(v => (
            <Button key={v.record_id} size="sm" role="tab" aria-selected={event?.record_id === v.record_id}
              variant={event?.record_id === v.record_id ? 'default' : 'outline'}
              onClick={() => setSelectedId(v.record_id)}>
              {v.fields.titel ?? '—'}
            </Button>
          ))}
        </div>
      )}

      <DashboardGrid
        variant="wide"
        hero={event && !active && eventInteraktionen.length > 0 ? (
          <HeroBanner
            icon={<IconPlayerPlay size={18} />}
            action={{ label: tx('Erste Frage aktivieren'), onClick: () => { activate(event.record_id, eventInteraktionen[0].record_id); } }}
          >
            {tx`Bei „${event.fields.titel ?? ''}“ ist gerade keine Frage aktiv — als Erstes kommt „${eventInteraktionen[0].fields.frage ?? ''}“.`}
          </HeroBanner>
        ) : undefined}
        kpis={event ? (
          <StatStrip>
            <StatStripItem
              title={active ? tx('Aktive Interaktion') : tx('Interaktionen')}
              value={active ? `${activeIdx + 1} / ${eventInteraktionen.length}` : eventInteraktionen.length}
              icon={<IconSparkles size={18} className="text-muted-foreground" />}
              tone={active ? 'primary' : 'default'}
            />
            <StatStripItem
              title={active ? tx('Feedbacks zur aktiven Frage') : tx('Feedbacks')}
              value={active ? feedbacksOf(active.record_id).length : eventFeedbacks.length}
              icon={<IconMessageCircle size={18} className="text-muted-foreground" />}
            />
            <StatStripItem title={tx('Teilnehmende')} value={teilnehmende} icon={<IconUsers size={18} className="text-muted-foreground" />} />
            <StatStripItem title={appLabel('abschlussbewertungen')} value={eventBewertungen.length} icon={<IconStars size={18} className="text-muted-foreground" />} />
          </StatStrip>
        ) : undefined}
        primary={
          <section className="overflow-hidden rounded-2xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
              <h2 className="font-semibold">{appLabel('interaktionen')}</h2>
              {crud.interaktionen.canWrite && event && (
                <Button size="sm" variant="outline" onClick={() => crud.interaktionen.openCreate({
                  veranstaltung: event.record_id,
                  reihenfolge: eventInteraktionen.length + 1,
                })}>
                  <IconPlus size={16} className="shrink-0" /> {tx('Interaktion hinzufügen')}
                </Button>
              )}
            </div>
            {notice && <p role="alert" className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">{notice}</p>}
            {eventInteraktionen.length === 0 ? (
              <div className="flex flex-col items-center gap-3 p-10 text-center">
                <IconListDetails size={48} className="text-muted-foreground" />
                <p className="text-muted-foreground">{tx('Für diese Veranstaltung gibt es noch keine Interaktion.')}</p>
                <Button asChild><a href={flowHref}>{tx('Interaktionen vorbereiten')}</a></Button>
              </div>
            ) : (
              <ol className="divide-y">
                {eventInteraktionen.map((i, idx) => {
                  const isActive = i.record_id === activeId;
                  const fb = feedbacksOf(i.record_id);
                  const kuerzel = kuerzelCounts(i.record_id);
                  const lastZus = zusOf(i.record_id)[0];
                  return (
                    <li key={i.record_id} className={`space-y-3 p-4 ${isActive ? 'bg-primary/5' : ''}`}>
                      <div
                        role="button" tabIndex={0}
                        className="flex min-w-0 cursor-pointer items-start gap-3"
                        onClick={() => crud.interaktionen.openDetail(i)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); crud.interaktionen.openDetail(i); } }}
                      >
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                          {i.fields.reihenfolge ?? idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 font-medium">{i.fields.frage}</p>
                          {i.fields.erlaeuterung && <p className="line-clamp-1 text-sm text-muted-foreground">{i.fields.erlaeuterung}</p>}
                          <p className="mt-1 text-sm">
                            {isActive && <span className="font-medium text-emerald-600">{tx('Aktiv')} · </span>}
                            <span className="text-muted-foreground">{feedbackCount(fb.length)}</span>
                          </p>
                        </div>
                      </div>
                      {kuerzel.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pl-11">
                          {kuerzel.slice(0, 12).map(([k, n]) => (
                            <span key={k} className="rounded-full bg-muted px-2 py-0.5 font-mono text-xs">{k}{n > 1 ? ` ×${n}` : ''}</span>
                          ))}
                          {kuerzel.length > 12 && <span className="px-1 text-xs text-muted-foreground">{tx`+${kuerzel.length - 12} weitere`}</span>}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2 pl-11">
                        {event && (isActive ? (
                          <Button size="sm" variant="outline" onClick={() => showQr(event.record_id)}>
                            <IconQrcode size={16} className="shrink-0" /> {tx('QR-Code zeigen')}
                          </Button>
                        ) : (
                          <Button size="sm" onClick={() => { activate(event.record_id, i.record_id); }}>
                            <IconPlayerPlay size={16} className="shrink-0" /> {tx('Aktivieren und QR-Code')}
                          </Button>
                        ))}
                        {lastZus ? (
                          <Button size="sm" variant="outline" asChild>
                            <a href={`#/ansicht/zusammenfassung?record=${lastZus.record_id}`} target="_blank" rel="noopener">
                              <IconFileText size={16} className="shrink-0" /> {tx('Zusammenfassen')}
                            </a>
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => startSummary(i.record_id)}>
                            <IconFileText size={16} className="shrink-0" /> {tx('Zusammenfassen')}
                          </Button>
                        )}
                        {crud.interaktionen.canWrite && (
                          <Button size="sm" variant="ghost" onClick={() => crud.interaktionen.openEdit(i)}>
                            <IconPencil size={16} className="shrink-0" /> {tx('Bearbeiten')}
                          </Button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        }
        aside={
          <>
            <WorkList
              title={tx('KI-Antwort fehlt noch')}
              items={missingAnswer.map(z => ({
                id: z.record_id,
                title: z.interaktionName || z.record_id,
                secondLine: <span className="text-muted-foreground">{tx`Zusammenfassung vom ${formatDateTime(z.fields.erstellt_am ?? z.createdat)}`}</span>,
                action: { label: tx('Antwort eintragen'), onClick: () => { window.open(viewHref('zusammenfassung', z.record_id), '_blank', 'noopener'); } },
              }))}
              onItemClick={id => { const z = zusammenfassungen.find(r => r.record_id === id); if (z) crud.zusammenfassungen.openDetail(z); }}
              empty={{ text: eventZus.length === 0
                ? tx('Noch nichts zusammengefasst — klicke bei einer Interaktion auf Zusammenfassen.')
                : tx('Alle Zusammenfassungen haben eine KI-Antwort.') }}
            />
            <section className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex items-center justify-between gap-2 border-b p-4">
                <h2 className="font-semibold">{appLabel('abschlussbewertungen')}</h2>
                <span className="text-sm text-muted-foreground">{countOf('abschlussbewertungen', eventBewertungen.length, appLabel('abschlussbewertungen'))}</span>
              </div>
              {eventBewertungen.length > 0 && (
                <ul className="divide-y">
                  {eventBewertungen.slice(0, 4).map(b => (
                    <li key={b.record_id}>
                      <button type="button" className="w-full min-w-0 p-3 text-left hover:bg-muted/50" onClick={() => crud.abschlussbewertungen.openDetail(b)}>
                        <p className="font-mono text-xs text-muted-foreground">{b.fields.kuerzel ?? '?'}</p>
                        <p className="line-clamp-2 text-sm">{b.fields.referenzstatement || b.fields.besonders_toll || b.fields.verbesserung || '—'}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {event && (
                <div className="flex flex-col items-center gap-2 p-4">
                  <p className="text-center text-sm text-muted-foreground">{tx('QR-Code für die Abschlussbewertung am Ende des Abends')}</p>
                  <AbschlussbewertungQr recordId={event.record_id} size={140} showLink={false} />
                </div>
              )}
            </section>
          </>
        }
      />
      {crud.surfaces}
    </div>
  );
}
