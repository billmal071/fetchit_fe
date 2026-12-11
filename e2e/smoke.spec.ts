import { test, expect } from '@playwright/test';

test.describe('smoke', () => {
  test('landing page loads', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.ok()).toBeTruthy();
    await expect(page).toHaveTitle(/Fetchit/i);
    await expect(
      page.getByRole('heading', { level: 1, name: /Personal Shopping/ })
    ).toBeVisible();
  });

  test('login renders its form', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back!' })).toBeVisible();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In', exact: true })).toBeVisible();
  });

  test('login shows validation errors on empty submit', async ({ page }) => {
    await page.goto('/login');
    // Clicking before hydration submits the form natively (a GET that reloads
    // the page), so the zod errors never render. Retry the click until client
    // JS has taken over and produced the errors.
    await expect(async () => {
      await page.getByRole('button', { name: 'Sign In', exact: true }).click();
      await expect(page.getByText('Email is required')).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 30_000 });
    await expect(page.getByText('Password is required')).toBeVisible();
    // Native-submit recovery may leave ?email=&password= on the URL; check path only.
    expect(new URL(page.url()).pathname).toBe('/login');
  });
});
