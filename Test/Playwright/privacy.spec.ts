import type {Page} from '@playwright/test';
import {addToCart, expect, open, register, test} from './helpers/storefront';

const header = (page: Page) => page.locator('.page-header');
const counter = (page: Page) => page.locator('.minicart-wrapper .showcart .counter');
const signOut = async (page: Page) => {
    await page.locator('.page-header .customer-welcome .action.switch').click();
    await page.locator('.page-header').getByRole('link', {name: 'Sign Out'}).click();
    await expect(page.getByText('You are signed out')).toBeVisible();
};
const storedSections = (page: Page) =>
    page.evaluate(() => localStorage.getItem('mage-cache-storage') ?? '');

async function signedInWithCart(page: Page) {
    const firstname = `Zelda${Date.now()}`;
    await register(page, firstname);
    await addToCart(page);
    await open(page, '');
    await expect(header(page)).toContainText(firstname, {useInnerText: true});
    await expect(counter(page)).toHaveText('1');
    return firstname;
}

test.describe('Full page cache and private content', () => {
    test('does not leak private data into cached pages', async ({page, browser, baseURL}) => {
        const firstname = await signedInWithCart(page);
        await open(page, 'luma-e2e-category.html');

        const guest = await browser.newContext({baseURL, ignoreHTTPSErrors: true});
        const guestPage = await guest.newPage();
        await open(guestPage, 'luma-e2e-category.html');
        const cached = await open(guestPage, 'luma-e2e-category.html');
        expect(cached.headers()['x-magento-cache-debug']).toBe('HIT');
        expect(await cached.text()).not.toContain(firstname);
        await expect(header(guestPage)).not.toContainText(firstname, {useInnerText: true});
        await expect(counter(guestPage)).not.toHaveText(/[1-9]/);
        await guest.close();
    });

    test('clears private data in another tab after logout', async ({page, context}) => {
        const firstname = await signedInWithCart(page);
        const other = await context.newPage();
        await open(other, '');
        await expect(header(other)).toContainText(firstname, {useInnerText: true});
        await expect(counter(other)).toHaveText('1');

        await signOut(page);

        await expect(header(other)).not.toContainText(firstname, {useInnerText: true});
        await expect(counter(other)).not.toHaveText(/[1-9]/);
        await expect(other.locator('#luma-minicart-content')).not.toContainText('Mjölnir Replica');
        expect(await storedSections(other)).not.toContain(firstname);
    });

    test('ignores a delayed private response that predates logout', async ({page, context}) => {
        const firstname = await signedInWithCart(page);
        const other = await context.newPage();
        await open(other, '');
        await other.evaluate(() => localStorage.removeItem('mage-cache-storage'));
        await context.clearCookies({name: 'section_data_ids'});

        let release!: () => void;
        const released = new Promise<void>(resolve => release = resolve);
        let held = 0;
        let delivered = 0;
        await other.route('**/customer/section/load**', async route => {
            const response = await route.fetch();
            held++;
            await released;
            await route.fulfill({response});
            delivered++;
        });
        await other.reload();
        await expect.poll(() => held, {message: 'a section request must be in flight'}).toBeGreaterThan(0);

        await signOut(page);
        release();
        await expect.poll(() => held - delivered).toBe(0);
        await other.waitForLoadState('networkidle');

        await expect(header(other)).not.toContainText(firstname, {useInnerText: true});
        await expect(counter(other)).not.toHaveText(/[1-9]/);
        expect(await storedSections(other)).not.toContain(firstname);
    });
});
