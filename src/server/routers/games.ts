import { z } from 'zod';
import { createTRPCRouter, protectedProcedure } from '../trpc';
import { GAMES } from '../../data/gamesList';

const slugs = GAMES.map(({ slug }) => slug) as [string, ...string[]];

/**
 * The game a signed-in user started last, and when. Only the last one is kept.
 */
export const gamesRouter = createTRPCRouter({
  /** Called when the user presses Start on a game. */
  recordPlay: protectedProcedure
    .input(z.object({ slug: z.enum(slugs) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.services.user.recordPlay(ctx.user.id, input.slug);
    }),

  /** Null when they have not played yet. */
  lastPlayed: protectedProcedure.query(async ({ ctx }) => {
    return ctx.services.user.getLastPlayed(ctx.user.id);
  }),
});
