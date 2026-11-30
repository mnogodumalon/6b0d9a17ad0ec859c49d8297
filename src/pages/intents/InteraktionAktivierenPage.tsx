/**
 * Interaktion aktivieren — 3-Schritt-Wizard.
 * Steps: 1) Veranstaltung wählen → 2) Interaktion dieser Veranstaltung wählen → 3) Prüfen & aktivieren.
 * Reads: veranstaltungen, interaktionen. Writes: veranstaltungen.aktive_interaktion (update).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldRef } from '@/lib/journey';
import { useInteraktionAktivierenFlow } from '@/lib/journey/flows/InteraktionAktivieren';
import { tx } from '@/i18n';

export default function InteraktionAktivierenPage() {
  const [step, setStep] = useState(1);
  const flow = useInteraktionAktivierenFlow({
    steps: { veranstaltungen: 1, aktive_interaktion: 2 },
    items: {
      veranstaltungen: r => ({ id: r.id, title: fieldText(r, 'titel') }),
      aktive_interaktion: r => ({
        id: r.id,
        title: fieldText(r, 'frage'),
        subtitle: tx`Nr. ${fieldNumber(r, 'reihenfolge') ?? '?'}`,
      }),
    },
    where: {
      aktive_interaktion: r => {
        const eventId = flow.targets.veranstaltungen.record?.id;
        return !eventId || fieldRef(r, 'veranstaltung') === eventId;
      },
    },
  });

  const eventId = flow.targets.veranstaltungen.record?.id;

  const openQr = (id: string) => {
    const link = `${window.location.origin}${window.location.pathname}#/public/feedback?veranstaltung=${id}`;
    window.open(link, '_blank', 'noopener');
  };

  return (
    <IntentWizardShell
      title={tx('Interaktion aktivieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Interaktion live schalten, damit der QR-Code ihre Frage zeigt.'),
        needs: [tx('Veranstaltung'), tx('Vorbereitete Interaktion')],
      }}
    >
      <WizardStep label={tx('Veranstaltung')} description={tx('Für welche Veranstaltung willst du eine Interaktion aktivieren?')}>
        <EntitySelectStep
          {...flow.picks.veranstaltungen.select}
          {...flow.pick('veranstaltungen')}
          searchPlaceholder={tx('Titel suchen …')}
        />
      </WizardStep>
      <WizardStep label={tx('Interaktion')} description={tx('Welche Frage soll jetzt aktiv sein? Sie ersetzt die bisherige.')}>
        {eventId ? (
          <EntitySelectStep
            {...flow.picks.aktive_interaktion.select}
            {...flow.pick('aktive_interaktion')}
            searchPlaceholder={tx('Frage suchen …')}
            emptyText={tx('Für diese Veranstaltung gibt es noch keine Interaktion. Bereite sie zuerst vor.')}
          />
        ) : (
          <StepNav onBack={() => setStep(1)} nextDisabled>
            {tx('Dieser Schritt braucht die Auswahl aus Schritt 1.')}
          </StepNav>
        )}
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            confirmLabel={tx('Jetzt aktivieren')}
            whatHappensNext={tx('Die bisher aktive Interaktion wird ersetzt. Die QR-Code-Ansicht zeigt danach die neue Frage und das Feedback-Formular.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          title={tx('Interaktion aktiviert')}
          whatHappensNext={tx('Die QR-Code-Ansicht zeigt jetzt die Frage und das Feedback-Formular.')}
          next={[
            {
              label: tx('QR-Code öffnen'),
              onClick: () => openQr(flow.submit.result?.primary.id ?? eventId ?? ''),
            },
            { label: tx('Interaktionen vorbereiten'), href: '#/intents/interaktionen-vorbereiten' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
