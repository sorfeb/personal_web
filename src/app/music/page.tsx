'use client';

import React from 'react';
import PageLayout from '../../components/PageLayout/PageLayout';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useWMPPlayerContext } from '@/context/WMPPlayerContext';
import { trpc } from '@/utils/trpc';
import styles from './Music.module.css';

const MusicPage = () => {
  const { openWithPlaylist, currentPlaylist, isVisible, isMinimized, togglePlayer } =
    useWMPPlayerContext();
  const isShown = isVisible && !isMinimized;

  const { data: catalog, isLoading } = trpc.audio.getCatalog.useQuery();
  const { data: youtubeAlbum } = trpc.audio.getYouTubePlaylist.useQuery();

  // effect:audited — auto-load a playlist into the player on first visit so the
  // page demonstrates a working player rather than an empty UI. Prefers the
  // curated YouTube album (full-length streaming, no login); falls back to the
  // self-hosted audio catalog. Guarded so we don't trample a playlist the user
  // already loaded elsewhere.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (currentPlaylist.length > 0) return;
    if (youtubeAlbum && youtubeAlbum.length > 0) {
      openWithPlaylist(youtubeAlbum);
    } else if (catalog && catalog.length > 0) {
      openWithPlaylist(catalog);
    }
  }, [catalog, youtubeAlbum]);

  return (
    <PageLayout title="Music" size="wide" variant="open">
      <PageLayout.Header />
      <PageLayout.Body>
        <div className={styles.intro}>
          <p>Drag the player anywhere. It keeps playing while you look at other pages.</p>
          {isLoading && <p>Loading playlist...</p>}
          {!isLoading && catalog && catalog.length === 0 && (
            <p>
              No tracks in the audio catalog. Add entries to
              <code> src/server/data/audioCatalog.ts</code>.
            </p>
          )}
        </div>
      </PageLayout.Body>
      <PageLayout.Prompts>
        <Button
          variant="ghost"
          size="sm"
          icon={<Icon name="note" />}
          disabled={currentPlaylist.length === 0}
          onClick={togglePlayer}
        >
          {isShown ? 'Hide player' : 'Show player'}
        </Button>
      </PageLayout.Prompts>
    </PageLayout>
  );
};

export default MusicPage;
