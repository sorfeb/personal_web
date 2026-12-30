import type { PrismaClient } from '@/generated/prisma/client';
import { AVAILABLE_AVATARS, DEFAULT_AVATAR, GUEST_PROFILE } from '../config/userConfig';
import { publicName } from '../config/publicProfile';
import { computeGamerscore, isAchievementId } from '../../constants/achievements';

type DbClient =
  | PrismaClient
  | Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$use' | '$extends'>;

/**
 * UserService encapsulates all database logic for user profiles.
 */
export class UserService {
  private db: DbClient;

  constructor(db: DbClient) {
    this.db = db;
  }

  /**
   * Finds a user by their ID. Returns guest profile if not found.
   */
  async findUserById(id?: string | null) {
    if (!id) {
      return GUEST_PROFILE;
    }

    const dbUser = await this.db.user.findUnique({
      where: { id },
      select: { id: true, name: true, gamerscore: true, avatar: true },
    });

    if (!dbUser) {
      return GUEST_PROFILE;
    }

    return {
      id: dbUser.id,
      name: publicName(dbUser.name),
      gamerscore: dbUser.gamerscore,
      avatar:
        dbUser.avatar && AVAILABLE_AVATARS.includes(dbUser.avatar) ? dbUser.avatar : DEFAULT_AVATAR,
      isGuest: false,
    };
  }

  /**
   * Idempotently persists achievement unlocks and recomputes the user's
   * gamerscore from the catalog. Unknown ids are dropped; duplicates are
   * absorbed by the [userId, achievementId] unique constraint. The score is
   * only ever computed server-side from the catalog, so it is implicitly
   * capped at the catalog total.
   */
  async mergeAchievements(userId: string, ids: string[]) {
    const validIds = [...new Set(ids.filter(isAchievementId))];

    if (validIds.length > 0) {
      await this.db.userAchievement.createMany({
        data: validIds.map((achievementId) => ({ userId, achievementId })),
        skipDuplicates: true,
      });
    }

    const rows = await this.db.userAchievement.findMany({
      where: { userId },
      select: { achievementId: true, unlockedAt: true },
    });

    const gamerscore = computeGamerscore(rows.map((r) => r.achievementId));
    await this.db.user.update({
      where: { id: userId },
      data: { gamerscore },
    });

    return {
      unlockedIds: rows.map((r) => r.achievementId),
      gamerscore,
    };
  }

  /**
   * Returns the user's persisted unlocks with timestamps.
   */
  async getAchievements(userId: string) {
    return this.db.userAchievement.findMany({
      where: { userId },
      select: { achievementId: true, unlockedAt: true },
      orderBy: { unlockedAt: 'asc' },
    });
  }

  /** Remembers the game a user started, in place of the one before it. */
  async recordPlay(userId: string, gameSlug: string) {
    const play = { gameSlug, playedAt: new Date() };
    await this.db.lastPlayed.upsert({
      where: { userId },
      create: { userId, ...play },
      update: play,
      select: { userId: true },
    });
  }

  /** The game a user started last, or null. */
  async getLastPlayed(userId: string) {
    return this.db.lastPlayed.findUnique({
      where: { userId },
      select: { gameSlug: true, playedAt: true },
    });
  }
}
