import RollingCredits from '@/components/RollingCredits/RollingCredits';
import credits from '@/data/credits.json';

export default function CreditsAssetsPage() {
  return <RollingCredits title="Assets" items={credits.assets} />;
}
