// Generated from the plan — the page „feedback“: its workings are the hook, its look the design.
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { ENTRY_DESIGNS } from '@/config/designs';
import { useFeedbackPage } from '@/lib/journey/pages/Feedback';

export default function Feedback() {
  return <DesignedEntry page={useFeedbackPage()} design={ENTRY_DESIGNS['feedback']} />;
}
