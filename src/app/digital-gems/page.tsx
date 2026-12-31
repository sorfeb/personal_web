import PageLayout from '@/components/PageLayout/PageLayout';
import {
  PageLayoutBody,
  PageLayoutHeader,
  PageLayoutPrompts,
} from '@/components/PageLayout/PageLayout.parts';
import coolSites from '@/data/coolSites.json';
import styles from './DigitalGems.module.css';

/** `https://www.example.com/tools/x/` reads better floating past as `example.com/tools/x`. */
const label = (link: string) => link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/** Evenly spread 0..1 by index: looks scattered, but the server and browser agree on it. */
const spread = (index: number, step: number) => (index * step) % 1;

/** Each link's own resting offset, drift and tempo. */
const drift = (index: number) =>
  ({
    '--nudge': `${(spread(index, 0.618) - 0.5) * 24}px`,
    '--drift-x': `${(spread(index, 0.755) - 0.5) * 44}px`,
    '--drift-y': `${(spread(index, 0.569) - 0.5) * 30}px`,
    '--drift-time': `${4 + spread(index, 0.367) * 5}s`,
  }) as React.CSSProperties;

export default function DigitalGemsPage() {
  return (
    <PageLayout title="Digital Gems" size="wide" variant="open">
      <PageLayoutHeader />
      <PageLayoutBody>
        <p className={styles.caption}>Websites worth a visit.</p>
        <div className={styles.field}>
          {coolSites.links.map((link, index) => (
            <a
              key={link}
              href={link}
              title={link}
              className={styles.gem}
              style={drift(index)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {label(link)}
            </a>
          ))}
        </div>
      </PageLayoutBody>
      <PageLayoutPrompts />
    </PageLayout>
  );
}
