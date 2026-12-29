import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Presses Start on a game's page and waits until its emulator runs. */
export const startGame = async (page: Page) => {
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('[data-status=running]')).toBeVisible({ timeout: 20_000 });
};
