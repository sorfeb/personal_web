import RollingCredits from '@/components/RollingCredits/RollingCredits';
import credits from '@/data/credits.json';

export default function CreditsTechPage() {
  return <RollingCredits title="Technologies" items={credits.technologies} />;
}
