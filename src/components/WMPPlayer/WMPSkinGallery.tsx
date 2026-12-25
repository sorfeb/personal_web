'use client';

import { useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import { useMountEffect } from '@/hooks';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import { useSpatialNavigation } from '@/hooks/useSpatialNavigation';
import archivedSkins from '@/lib/wmp/archiveSkins.json';
import {
  ARCHIVE_PAGE,
  previewUrl,
  SKINS,
  type ArchivedSkin,
  type SkinManifest,
} from '@/lib/wmp/skinRegistry';
import styles from './WMPSkinGallery.module.css';

const ALL: SkinManifest[] = [...SKINS, ...(archivedSkins as ArchivedSkin[])].sort((a, b) =>
  a.label.localeCompare(b.label),
);

interface WMPSkinGalleryProps {
  onClose: () => void;
}

/**
 * Every skin that works here, with a picture of each. It stays open beside the
 * player, so that skins can be tried one after another.
 */
export default function WMPSkinGallery({ onClose }: WMPSkinGalleryProps) {
  const { skin, setSkin } = useWMPPlayerContext();
  const [search, setSearch] = useState('');
  const panelRef = useRef<HTMLElement>(null);

  const { moveFocus } = useSpatialNavigation({ containerRef: panelRef, enabled: true });
  useGamepadScope({
    id: 'wmp-skins',
    containerRef: panelRef,
    restoreFocusOnPop: true,
    handlers: {
      up: () => moveFocus('up'),
      down: () => moveFocus('down'),
      left: () => moveFocus('left'),
      right: () => moveFocus('right'),
      back: onClose,
    },
  });

  useMountEffect(() => {
    panelRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  });

  const wanted = search.trim().toLowerCase();
  const found = ALL.filter(({ label, credit }) =>
    `${label} ${credit}`.toLowerCase().includes(wanted),
  );

  return (
    <section ref={panelRef} className={styles.gallery} aria-label="Player skins">
      <header className={styles.header}>
        <h2 className={styles.title}>Skins</h2>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          icon={<span aria-hidden="true">✕</span>}
          aria-label="Close skins"
          onClick={onClose}
        />
      </header>

      <input
        type="search"
        className={styles.search}
        aria-label="Search skins"
        placeholder={`Search ${ALL.length} skins`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <ul className={styles.list}>
        {found.map((candidate) => {
          const preview = previewUrl(candidate);
          return (
            <li key={candidate.id}>
              <Button
                variant="ghost"
                size="sm"
                fullWidth
                className={styles.skin}
                active={candidate.id === skin.id}
                title={candidate.credit || undefined}
                onClick={() => setSkin(candidate)}
              >
                <span className={styles.preview}>
                  <span aria-hidden="true">♪</span>
                  {preview && (
                    // eslint-disable-next-line @next/next/no-img-element -- another site's thumbnail, already small
                    <img src={preview} alt="" loading="lazy" decoding="async" />
                  )}
                </span>
                <span className={styles.name}>{candidate.label}</span>
              </Button>
            </li>
          );
        })}
      </ul>
      {found.length === 0 && <p className={styles.empty}>No skin has that name.</p>}

      <footer className={styles.credit}>
        Skins from the{' '}
        <a href={ARCHIVE_PAGE} target="_blank" rel="noreferrer">
          Windows Media Player Skins Archive
        </a>{' '}
        on the Internet Archive. Each belongs to the people who made it.
      </footer>
    </section>
  );
}
