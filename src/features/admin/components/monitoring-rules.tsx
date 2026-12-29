import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '@/components/ui/accordion'
import {
  ALERT_TIMING,
  INCIDENT_KIND_LABELS,
  INCIDENT_RULE_TEXT,
  incidentScopeOf
} from '@/shared/monitoring-labels'
import { INCIDENT_KINDS, type IncidentScope } from '@/shared/monitoring-schemas'

const EMAIL_RULES = [
  `Kritis: email dikirim bila belum kamu lihat dalam ${ALERT_TIMING.criticalGraceMinutes} menit.`,
  `Perlu dicek: email dikirim bila belum kamu lihat dalam ${ALERT_TIMING.warningGraceMinutes} menit.`,
  `Beberapa masalah digabung dalam satu email, dengan jarak minimal ${ALERT_TIMING.emailGapMinutes} menit.`,
  `Pengingat dikirim tiap ${ALERT_TIMING.reminderHours} jam selama masalah belum ditangani, paling banyak ${ALERT_TIMING.maxEmailsPerIncident} email per masalah.`,
  'Catatan hanya tampil di sini dan tidak dikirim lewat email.'
]

function RuleList({ scope }: { scope: IncidentScope }) {
  return (
    <dl className="flex flex-col gap-3">
      {INCIDENT_KINDS.filter((kind) => incidentScopeOf(kind) === scope).map((kind) => (
        <div key={kind} className="flex flex-col gap-0.5">
          <dt className="font-medium text-foreground">{INCIDENT_KIND_LABELS[kind]}</dt>
          <dd className="text-muted-foreground">{INCIDENT_RULE_TEXT[kind]}</dd>
        </div>
      ))}
    </dl>
  )
}

export function MonitoringRules() {
  return (
    <section aria-labelledby="monitoring-rules-title" className="flex flex-col gap-3 pt-2">
      <h2 id="monitoring-rules-title" className="type-title text-foreground">
        Cara pemantauan bekerja
      </h2>
      <Accordion>
        <AccordionItem value="email">
          <AccordionTrigger>Kapan email dikirim</AccordionTrigger>
          <AccordionContent>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
              {EMAIL_RULES.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="store">
          <AccordionTrigger>Tanda toko bermasalah</AccordionTrigger>
          <AccordionContent>
            <RuleList scope="store" />
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="system">
          <AccordionTrigger>Tanda layanan bermasalah</AccordionTrigger>
          <AccordionContent>
            <RuleList scope="system" />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </section>
  )
}
