import { z } from 'zod';
import { createTRPCRouter, publicProcedure, protectedProcedure } from '../trpc';
import { AVAILABLE_AVATARS } from '../config/userConfig';

/**
 * User router for handling profile operations.
 */
export const userRouter = createTRPCRouter({
  /**
   * Fetches the current user's profile or a guest profile.
   * Reads from the database rather than the cached better-auth session so
   * gamerscore/avatar are never stale after a write.
   */
  getProfile: publicProcedure.query(async ({ ctx }) => {
    return ctx.services.user.findUserById(ctx.user?.id);
  }),

  /**
   * Changes the signed-in user's gamer picture. The name comes from GitHub.
   */
  updateProfile: protectedProcedure
    .input(
      z.object({
        avatar: z.enum(AVAILABLE_AVATARS as [string, ...string[]]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.user.update({
        where: { id: ctx.user.id },
        data: { avatar: input.avatar },
        select: { id: true, avatar: true },
      });
    }),

  /**
   * Returns a list of available avatars.
   */
  getAvailableAvatars: publicProcedure.query(() => {
    return AVAILABLE_AVATARS.map((avatar) => ({
      id: avatar,
      name: avatar.split('.')[0],
      path: `/assets/avatars/${avatar}`,
    }));
  }),
});
