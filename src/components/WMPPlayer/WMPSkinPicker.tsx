'use client';

import { memo, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import Button from '@/components/ui/Button';
import { SKINS } from '@/lib/wmp/skinRegistry';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import styles from './WMPSkinPicker.module.css';

const WMPSkinGallery = dynamic(() => import('./WMPSkinGallery'), { ssr: false });

interface WMPSkinPickerProps {
  /** Where the gallery goes. The strip itself moves with the window. */
  galleryRoot: HTMLElement | null;
}

/**
 * WMPSkinPicker
 *
 * Chooses which skin the player renders. Sits above the window rather than
 * inside it, because the skin owns every pixel of its own chrome and has no slot
 * to host a control that outlives it. The strip holds the installed skins; the
 * rest are in the gallery behind the last button.
 */
const WMPSkinPicker = memo(function WMPSkinPicker({ galleryRoot }: WMPSkinPickerProps) {
  const { skin, setSkin } = useWMPPlayerContext();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className={styles.picker} role="group" aria-label="Player skin">
      <span className={styles.label}>Skin</span>

      {SKINS.map((candidate) => (
        <Button
          key={candidate.id}
          variant="metallic"
          size="sm"
          active={candidate.id === skin.id}
          onClick={() => setSkin(candidate)}
          title={`${candidate.label} — ${candidate.credit}`}
        >
          {candidate.label}
        </Button>
      ))}
      <Button
        variant="metallic"
        size="sm"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        More skins
      </Button>
      {isOpen &&
        galleryRoot &&
        createPortal(<WMPSkinGallery onClose={() => setIsOpen(false)} />, galleryRoot)}
    </div>
  );
});

export { WMPSkinPicker };
