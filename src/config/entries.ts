/**
 * entries — the plan's ENTRY pages as data (public-page-design, shape `entry`), generated from
 * plan + structure (`orchestrator/entries.py`).
 *
 * A page where a visitor makes ONE entry — feedback on the linked event's active question, a
 * registration through a workshop's door, a plain guest book — is not hand-built: its hook
 * (`@/lib/journey/pages/<Page>`) runs `usePublicEntry` with this spec, and everything the entry
 * carries besides the typed fields is decided here, never by a surface.
 */
import type { EntrySpec } from '@/lib/journey';

/** slug → the page's entry pattern. Empty when the plan has no such page. */
export const ENTRIES: Record<string, EntrySpec> = {
  "feedback": {
    "entity": "feedbacks",
    "fields": [
      {
        "key": "feedback_text",
        "required": true
      }
    ],
    "linkRef": null,
    "shownRef": "interaktion",
    "subject": {
      "entity": "interaktionen",
      "parentRef": "veranstaltung",
      "mode": "all",
      "conditions": [],
      "maxRecords": null,
      "title": "frage",
      "body": [
        "erlaeuterung"
      ],
      "scopedByDoor": false
    },
    "keyField": "absende_kennung",
    "deviceFields": [
      "kuerzel"
    ],
    "entries": null,
    "reads": {
      "interaktionen": [
        "veranstaltung"
      ]
    }
  },
  "abschlussbewertung": {
    "entity": "abschlussbewertungen",
    "fields": [
      {
        "key": "besonders_toll",
        "required": false
      },
      {
        "key": "verbesserung",
        "required": false
      },
      {
        "key": "referenzstatement",
        "required": false
      },
      {
        "key": "email",
        "required": false
      },
      {
        "key": "einwilligung",
        "required": false
      }
    ],
    "linkRef": {
      "field": "veranstaltung",
      "preset": true
    },
    "shownRef": null,
    "subject": null,
    "keyField": null,
    "deviceFields": [
      "kuerzel"
    ],
    "entries": null,
    "reads": {}
  }
};
