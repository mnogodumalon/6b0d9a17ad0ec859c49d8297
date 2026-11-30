/**
 * Interaktionen vorbereiten — 3-Schritt-Wizard.
 * Steps: 1) Veranstaltung wählen → 2) Interaktionen mit Reihenfolge, Frage, Erläuterung, Vorprompt, Endprompt erfassen → 3) Prüfen & speichern.
 * Reads: veranstaltungen. Writes: interaktionen (mehrere pro Durchlauf, über flow.lists.interaktionen).
 * Composes: IntentWizardShell, EntitySelectStep, ListEntries, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { ListEntries } from '@/components/blocks/ListEntries';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate } from '@/lib/journey';
import { useInteraktionenVorbereitenFlow } from '@/lib/journey/flows/InteraktionenVorbereiten';
import { tx } from '@/i18n';

export default function InteraktionenVorbereitenPage() {
  const [step, setStep] = useState(1);
  const flow = useInteraktionenVorbereitenFlow({
    steps: { veranstaltung: 1, reihenfolge: 2, frage: 2, erlaeuterung: 2, vorprompt: 2, endprompt: 2 },
    items: {
      veranstaltung: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldDate(r, 'datum'), fieldText(r, 'ort')].filter(Boolean).join(' · '),
      }),
    },
    where: {
      // nur Veranstaltungen mit Titel anbieten
      veranstaltung: r => fieldText(r, 'titel') !== '',
    },
  });

  return (
    <IntentWizardShell
      title={tx('Interaktionen vorbereiten')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lege für eine Veranstaltung mehrere Interaktionen in fester Reihenfolge an.'),
        needs: [tx('Die Veranstaltung'), tx('Fragen mit Reihenfolge'), tx('Optional Erläuterung, Vorprompt und Endprompt')],
      }}
    >
      <WizardStep label={tx('Veranstaltung')} description={tx('Für welche Veranstaltung bereitest du Interaktionen vor?')}>
        <EntitySelectStep
          {...flow.picks.veranstaltung.select}
          {...flow.pick('veranstaltung')}
          searchPlaceholder={tx('Titel der Veranstaltung …')}
        />
      </WizardStep>

      <WizardStep
        label={tx('Interaktionen')}
        description={tx('Erfasse jede Interaktion mit Reihenfolge und Frage und füge sie hinzu.')}
        needs={['veranstaltung']}
      >
        <ListEntries list={flow.lists.interaktionen}>
          <Bound form={flow.forms.interaktionen} name="reihenfolge" hint={tx('Position innerhalb der Veranstaltung, z. B. 1')} />
          <Bound form={flow.forms.interaktionen} name="frage" rows={3} />
          <Bound form={flow.forms.interaktionen} name="erlaeuterung" rows={3} />
          <Bound form={flow.forms.interaktionen} name="vorprompt" rows={3} />
          <Bound form={flow.forms.interaktionen} name="endprompt" rows={3} />
        </ListEntries>
        <StepNav
          onBack={() => setStep(1)}
          onNext={() => flow.validateStep(2)}
          nextStepLabel={tx('Prüfen')}
        />
      </WizardStep>

      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Alle Interaktionen werden mit der gewählten Veranstaltung verknüpft und in der festgelegten Reihenfolge gespeichert.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          whatHappensNext={tx('Zum Start einer Interaktion nutze den Ablauf „Interaktion aktivieren“.')}
          next={[
            { label: tx('Interaktion aktivieren'), href: '#/intents/interaktion-aktivieren' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
