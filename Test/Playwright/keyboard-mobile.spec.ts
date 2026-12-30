import type {Page} from '@playwright/test';
import {
    cartRow,
    expect,
    fullPageCacheIgnoresVaryCookie,
    ignoredVaryCookieReason,
    open,
    openCart,
    register,
    submitAddToCart,
    test,
} from './helpers/storefront';

const noOverflow = async (page: Page) => expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    'horizontal overflow'
).toBeLessThanOrEqual(1);

test.describe('Keyboard', () => {
    test('opens and closes a navigation submenu', async ({page}) => {
        await open(page, '');
        const button = page.getByRole('button', {name: 'Toggle submenu: Luma E2E Category'});
        const link = page.locator('.navigation a', {hasText: 'Luma E2E Sub'});
        await expect(link).toBeHidden();
        await button.focus();
        await page.keyboard.press('Enter');
        await expect(button).toHaveAttribute('aria-expanded', 'true');
        await expect(link).toBeVisible();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Escape');
        await expect(link).toBeHidden();
        await expect(button).toBeFocused();
    });

    test('operates the account menu', async ({page}) => {
        test.skip(fullPageCacheIgnoresVaryCookie, ignoredVaryCookieReason);
        await register(page);
        await open(page, '');
        const toggle = page.locator('.page-header .customer-welcome .action.switch');
        const signOut = page.locator('.page-header').getByRole('link', {name: 'Sign Out'});
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(signOut).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(signOut).toBeHidden();
    });

    test('operates product tabs with arrow keys', async ({page}) => {
        await open(page, 'loki-sample-mjolnir.html');
        const tabs = page.locator('.product.data.items').getByRole('tab');
        expect(await tabs.count()).toBeGreaterThan(1);
        await tabs.first().focus();
        await page.keyboard.press('ArrowRight');
        await expect(tabs.nth(1)).toBeFocused();
        await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
        await page.keyboard.press('Home');
        await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    });
});

test.describe('Mobile', () => {
    test.use({viewport: {width: 375, height: 812}, hasTouch: true});

    test('opens and closes the off-canvas navigation', async ({page}) => {
        await open(page, '');
        const toggle = page.locator('[data-action="toggle-nav"]');
        const navigation = page.locator('.nav-sections');
        const closed = () => navigation.evaluate((element: HTMLElement) => element.inert);
        await expect.poll(closed).toBe(true);
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect.poll(closed).toBe(false);
        await page.keyboard.press('Escape');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(toggle).toBeFocused();
        await expect.poll(closed).toBe(true);
        await page.setViewportSize({width: 1280, height: 800});
        await expect.poll(closed).toBe(false);
    });

    for (const path of ['', 'luma-e2e-category.html', 'loki-sample-mjolnir.html', 'customer/account/login/']) {
        test(`fits /${path} in a narrow viewport`, async ({page}) => {
            await open(page, path);
            await noOverflow(page);
        });
    }

    test('buys on a touch device', async ({page}) => {
        await open(page, 'loki-sample-mjolnir.html');
        await submitAddToCart(page);
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica')).toHaveCount(1);
        await noOverflow(page);
    });
});
