'use client';

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import Button, { ButtonBadge } from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import { useMountEffect } from '@/hooks';
import { useAudioManager } from '@/hooks/useAudioManager';
import { useGamepadScope } from '@/hooks/useGamepadScope';
import { useSpatialNavigation, type SpatialDirection } from '@/hooks/useSpatialNavigation';
import archivedSkins from '@/lib/wmp/archiveSkins.json';
import { loadImage } from '@/lib/wmp/assetLoader';
import {
  ARCHIVE_PAGE,
  previewUrl,
  SKIN_GROUPS,
  SKINS,
  type ArchivedSkin,
  type SkinGroup,
  type SkinManifest,
} from '@/lib/wmp/skinRegistry';
import styles from './WMPSkinGallery.module.css';

/** By name, those with a picture first: a rack of blank tiles invites nobody. */
const ALL: SkinManifest[] = [...SKINS, ...(archivedSkins as ArchivedSkin[])].sort(
  (a, b) => Number(b.hasPreview) - Number(a.hasPreview) || a.label.localeCompare(b.label),
);

const COLUMNS = 3;
const ROWS = 3;
const PER_PAGE = COLUMNS * ROWS;

const STEPS: Record<SpatialDirection, [down: number, right: number]> = {
  up: [-1, 0],
  down: [1, 0],
  left: [0, -1],
  right: [0, 1],
};

const CATEGORIES: { value: SkinGroup | 'all'; label: string }[] = [
  { value: 'all', label: 'All Skins' },
  ...SKIN_GROUPS,
];

/** The Windows desktop, which every screenshot on the Archive was taken in front of. */
const DESKTOP_COLOR = '#3A6EA5';

/**
 * A skin as it hangs on the rack: the skin alone, cut out of the desktop behind
 * it. A silver note stands in until it is here, and for a skin without a picture.
 */
const SkinLook = ({ skin }: { skin: SkinManifest }) => {
  const url = previewUrl(skin);
  const { data: picture } = useQuery({
    queryKey: ['skin-look', url],
    enabled: url !== null,
    staleTime: Infinity,
    queryFn: async () => {
      const image = await loadImage(url ?? '', [DESKTOP_COLOR]);
      // The Archive drops one now and then. Throwing has it asked for again.
      if (image.width === 0) throw new Error(`No picture of ${skin.label}`);
      return image.url;
    },
  });

  // eslint-disable-next-line @next/next/no-img-element -- made here, nothing to optimise
  if (picture) return <img className={styles.look} src={picture} alt={skin.label} />;
  return (
    <span className={styles.unseen}>
      <Icon name="note" className={styles.look} />
      <span className={styles.name}>{skin.label}</span>
    </span>
  );
};

interface WMPSkinGalleryProps {
  onClose: () => void;
}

/**
 * The wardrobe: every skin that works here, nine to a page, beside the player
 * trying them on. Laid out like the Xbox 360 avatar editor of 2008, where the
 * clothes hang in a curved grid next to whoever is wearing them.
 */
export default function WMPSkinGallery({ onClose }: WMPSkinGalleryProps) {
  const { skin, setSkin } = useWMPPlayerContext();
  const { playSound } = useAudioManager();
  const panelRef = useRef<HTMLElement>(null);

  const [category, setCategory] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(() =>
    Math.max(0, Math.floor(ALL.findIndex(({ id }) => id === skin.id) / PER_PAGE)),
  );
  /** The skin under the pointer or the focus, for the heading to name. */
  const [lit, setLit] = useState<SkinManifest>(skin);

  const wanted = search.trim().toLowerCase();
  const { value: group, label: heading } = CATEGORIES[category];
  // A search looks everywhere. Nobody knows which category a skin was put in.
  const found = ALL.filter((candidate) =>
    wanted
      ? `${candidate.label} ${candidate.credit}`.toLowerCase().includes(wanted)
      : group === 'all' || candidate.group === group,
  );
  const lastPage = Math.max(0, Math.ceil(found.length / PER_PAGE) - 1);
  const tiles = found.slice(page * PER_PAGE, (page + 1) * PER_PAGE);

  const tileAt = (index: number) =>
    panelRef.current?.querySelector<HTMLElement>(`[data-tile="${index}"]`);

  /** @param landOn - The tile to go to there. Without one, focus stays where it is. */
  const turnPage = (delta: 1 | -1, landOn?: number) => {
    const next = page + delta;
    if (next < 0 || next > lastPage) return false;
    playSound(delta > 0 ? 'channelUp' : 'channelDown');
    // The tile has to be there before it can take the focus.
    flushSync(() => setPage(next));
    if (landOn !== undefined) (tileAt(landOn) ?? tileAt(0))?.focus({ preventScroll: true });
    return true;
  };

  const turnCategory = (delta: 1 | -1) => {
    playSound(delta > 0 ? 'channelUp' : 'channelDown');
    const wasOnTile = document.activeElement?.matches('[data-tile]');
    flushSync(() => {
      setCategory((category + delta + CATEGORIES.length) % CATEGORIES.length);
      setSearch('');
      setPage(0);
    });
    if (wasOnTile) tileAt(0)?.focus({ preventScroll: true });
  };

  const { moveFocus } = useSpatialNavigation({ containerRef: panelRef, enabled: true });

  /**
   * Inside the grid by row and column: the lit tile grows over its neighbours, so
   * which of them is nearest says little. Off its side is the next page, and off
   * the top or bottom whatever lies there.
   */
  const move = (direction: SpatialDirection) => {
    const { tile } = (document.activeElement as HTMLElement | null)?.dataset ?? {};
    if (tile === undefined) return moveFocus(direction);

    const index = Number(tile);
    const row = Math.floor(index / COLUMNS);
    const column = index % COLUMNS;
    const [down, right] = STEPS[direction];
    if (column + right < 0) return turnPage(-1, index + COLUMNS - 1);
    if (column + right >= COLUMNS) return turnPage(1, index - COLUMNS + 1);
    if (row + down < 0 || row + down >= ROWS) return moveFocus(direction);

    const next = tileAt(index + down * COLUMNS + right);
    if (!next) return moveFocus(direction);
    next.focus({ preventScroll: true });
    return true;
  };

  useGamepadScope({
    id: 'wmp-skins',
    containerRef: panelRef,
    handlers: {
      up: () => move('up'),
      down: () => move('down'),
      left: () => move('left'),
      right: () => move('right'),
      pageLeft: () => turnCategory(-1),
      pageRight: () => turnCategory(1),
      back: onClose,
    },
  });

  useMountEffect(() => {
    panelRef.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true });
  });

  return (
    <section ref={panelRef} className={styles.gallery} aria-label="Player skins">
      <h2 className={styles.title}>Change My Skin</h2>

      <div className={styles.wardrobe}>
        <header className={styles.heading}>
          <Button
            variant="ghost"
            size="sm"
            shape="pill"
            className={styles.bumper}
            aria-label="Previous category"
            clickSound={null}
            onClick={() => turnCategory(-1)}
          >
            LB
          </Button>
          <h3 className={styles.category}>{wanted ? 'Search' : heading}</h3>
          <Button
            variant="ghost"
            size="sm"
            shape="pill"
            className={styles.bumper}
            aria-label="Next category"
            clickSound={null}
            onClick={() => turnCategory(1)}
          >
            RB
          </Button>
          <p className={styles.lit}>
            <strong>{lit.label}</strong>
            {lit.credit && ` by ${lit.credit}`}
          </p>
        </header>

        {/* A new key deals the tiles in again. */}
        <ul className={styles.grid} key={`${category}-${page}`}>
          {tiles.map((candidate, index) => {
            return (
              <li key={candidate.id} className={styles.slot}>
                <Button
                  variant="ghost"
                  className={styles.tile}
                  data-tile={index}
                  active={candidate.id === skin.id}
                  onFocus={() => setLit(candidate)}
                  onPointerEnter={() => setLit(candidate)}
                  onClick={() => setSkin(candidate)}
                >
                  <SkinLook skin={candidate} />
                </Button>
              </li>
            );
          })}
        </ul>

        <footer className={styles.pager}>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label="Previous page"
            disabled={page === 0}
            clickSound={null}
            onClick={() => turnPage(-1)}
          >
            <span className={styles.arrowLeft} aria-hidden="true" />
          </Button>
          <span role="status">
            {found.length === 0 ? 'No skin has that name' : `Page ${page + 1} of ${lastPage + 1}`}
          </span>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            aria-label="Next page"
            disabled={page === lastPage}
            clickSound={null}
            onClick={() => turnPage(1)}
          >
            <span className={styles.arrowRight} aria-hidden="true" />
          </Button>
          <input
            type="search"
            className={styles.search}
            aria-label="Search skins"
            placeholder={`Search ${ALL.length} skins`}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </footer>
      </div>

      <footer className={styles.legend}>
        <span className={styles.hint} aria-hidden="true">
          <ButtonBadge button="A" />
          Wear
        </span>
        <Button variant="ghost" size="sm" badge="B" onClick={onClose}>
          Done
        </Button>
        <p className={styles.credit}>
          Skins from the{' '}
          <a href={ARCHIVE_PAGE} target="_blank" rel="noreferrer">
            Windows Media Player Skins Archive
          </a>{' '}
          on the Internet Archive. Each belongs to the people who made it.
        </p>
      </footer>
    </section>
  );
}
