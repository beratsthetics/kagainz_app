import { LegalDoc } from '@/components/LegalDoc';
import { PRIVACY } from '@/lib/legalText';

export default function PrivacyScreen() {
  return <LegalDoc updated={PRIVACY.updated} intro={PRIVACY.intro} sections={PRIVACY.sections} />;
}
