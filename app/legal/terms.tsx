import { LegalDoc } from '@/components/LegalDoc';
import { TERMS } from '@/lib/legalText';

export default function TermsScreen() {
  return <LegalDoc updated={TERMS.updated} intro={TERMS.intro} sections={TERMS.sections} />;
}
