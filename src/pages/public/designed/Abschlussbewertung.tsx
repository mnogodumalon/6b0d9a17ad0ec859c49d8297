// Generated from the plan — the page „abschlussbewertung“: its workings are the hook, its look the design.
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { ENTRY_DESIGNS } from '@/config/designs';
import { useAbschlussbewertungPage } from '@/lib/journey/pages/Abschlussbewertung';

export default function Abschlussbewertung() {
  return <DesignedEntry page={useAbschlussbewertungPage()} design={ENTRY_DESIGNS['abschlussbewertung']} />;
}
