'use client';

import { memo, type RefObject } from 'react';
import Button from '@/components/ui/Button';
import { SKINS } from '@/lib/wmp/skinRegistry';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import styles from './WMPSkinPicker.module.css';

interface WMPSkinPickerProps {
  onMore: () => void;
  /** The button that opens the wardrobe, for closing it to give the focus back to. */
  moreRef: RefObject<HTMLButtonElement | null>;
}

/**
 * WMPSkinPicker
 *
 * Chooses which skin the player renders. Sits above the window rather than
 * inside it, because the skin owns every pixel of its own chrome and has no slot
 * to host a control that outlives it. The strip holds the installed skins; the
 * rest are in the wardrobe behind the last button.
 */
const WMPSkinPicker = memo(function WMPSkinPicker({ onMore, moreRef }: WMPSkinPickerProps) {
  const { skin, setSkin } = useWMPPlayerContext();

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
      <Button ref={moreRef} variant="metallic" size="sm" clickSound="unfold" onClick={onMore}>
        More skins
      </Button>
    </div>
  );
});

export { WMPSkinPicker };
