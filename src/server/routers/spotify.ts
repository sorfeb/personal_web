import { z } from 'zod';
import { unstable_cache } from 'next/cache';
import { SpotifyApi } from '@spotify/web-api-ts-sdk';
import { createTRPCRouter, publicProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import type { SpotifyEmbedTrack } from '@/types/wmp';
import { env } from '../../env';

/** Seconds. Visitors share one answer, so traffic cannot use up the Spotify quota. */
const CACHE_LIFETIME = 60 * 60;

let spotifyClient: SpotifyApi | null = null;

function getSpotifyClient(): SpotifyApi {
  const clientId = env.SPOTIFY_CLIENT_ID;
  const clientSecret = env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Missing Spotify credentials in environment variables');
  }

  spotifyClient ??= SpotifyApi.withClientCredentials(clientId, clientSecret);
  return spotifyClient;
}

// Errors are not cached, so a failed call is tried again on the next visit.
const loadPlaylists = unstable_cache(
  async () => {
    const userId = env.SPOTIFY_USER_ID;
    if (!userId) throw new Error('Missing SPOTIFY_USER_ID env var');
    return getSpotifyClient().playlists.getUsersPlaylists(userId);
  },
  ['spotify-playlists'],
  { revalidate: CACHE_LIFETIME },
);

const loadPlaylistTracks = unstable_cache(
  async (playlistId: string): Promise<SpotifyEmbedTrack[]> => {
    const page = await getSpotifyClient().playlists.getPlaylistItems(playlistId);

    return page.items.flatMap((item): SpotifyEmbedTrack[] => {
      const track = item.track;
      // Episodes (podcasts) and removed-from-Spotify tracks are filtered.
      if (!track || track.type !== 'track' || !track.id) return [];

      return [
        {
          source: 'spotify-embed',
          id: track.id,
          name: track.name,
          artist: track.artists.map((a) => a.name).join(', '),
          album: track.album?.name,
          imageUrl: track.album?.images?.[0]?.url,
          spotifyTrackId: track.id,
          spotifyUrl: track.external_urls?.spotify ?? `https://open.spotify.com/track/${track.id}`,
        },
      ];
    });
  },
  ['spotify-playlist-tracks'],
  { revalidate: CACHE_LIFETIME },
);

export const spotifyRouter = createTRPCRouter({
  /**
   * Public playlists for the configured Spotify user. Returns the SDK's
   * `Page<SimplifiedPlaylist>` shape so consumers get full typing.
   */
  getPlaylists: publicProcedure.query(() => loadPlaylists()),

  /**
   * Tracks for one of those playlists, mapped to the WMP `SpotifyEmbedTrack`
   * shape. Playback runs via the Spotify embed iframe — `preview_url` is no
   * longer required (and no longer reliably returned by Client Credentials
   * since late 2024).
   *
   * Any other id is refused: the call is made with the site's own credentials.
   */
  getPlaylistTracks: publicProcedure
    .input(z.object({ playlistId: z.string().min(1).max(64) }))
    .query(async ({ input }) => {
      const { items } = await loadPlaylists();
      // Spotify leaves a null where a playlist is no longer available.
      if (!items.some((playlist) => playlist?.id === input.playlistId)) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Playlist not found' });
      }

      return loadPlaylistTracks(input.playlistId);
    }),
});
