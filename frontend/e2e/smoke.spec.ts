import { test, expect } from '@playwright/test';

test.describe('public shell', () => {
  test('login page loads when not authenticated', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /good to see you again/i })).toBeVisible();
  });
});
