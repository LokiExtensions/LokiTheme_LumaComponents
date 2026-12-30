import type {Locator, Page} from '@playwright/test';
import {placeOrder} from './helpers/checkout';
import {addToCart, expect, expectReplaced, open, password, register, test, uniqueEmail} from './helpers/storefront';

const focusInside = (container: Locator) => container.evaluate(element => element.contains(document.activeElement));

const focusStyle = (page: Page) => page.evaluate(() => {
    const element = document.activeElement as HTMLElement;
    const style = getComputedStyle(element);
    const outline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
    return {
        element: element.outerHTML.slice(0, 120),
        visible: outline || style.boxShadow !== 'none',
        control: element.matches('a[href], button, [role="button"], [role="tab"]'),
    };
});

async function openDrawer(page: Page) {
    const toggle = page.locator('[data-action="toggle-nav"]');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    return {toggle, drawer: page.locator('.nav-sections')};
}

async function showAccountLinks(page: Page) {
    const {drawer} = await openDrawer(page);
    const tab = drawer.locator('.section-item-title', {hasText: 'Account'});
    if (await tab.isVisible()) {
        await tab.click();
    }

    return drawer;
}

test.describe('Keyboard focus', () => {
    for (const path of ['', 'loki-sample-mjolnir.html']) {
        test(`shows focus on links and buttons of /${path}`, async ({page}) => {
            await open(page, path);
            const invisible: string[] = [];
            let checked = 0;
            for (let step = 0; step < 30; step++) {
                await page.keyboard.press('Tab');
                const focus = await focusStyle(page);
                if (!focus.control) {
                    continue;
                }

                checked++;
                if (!focus.visible) {
                    invisible.push(focus.element);
                }
            }

            expect(checked).toBeGreaterThan(5);
            expect(invisible, 'controls without a visible focus indicator').toEqual([]);
        });
    }
});

test.describe('Mobile access', () => {
    test.use({viewport: {width: 375, height: 812}, hasTouch: true});

    test('opens and closes the layered navigation filters', async ({page}) => {
        await open(page, 'luma-e2e-category.html');
        const toggle = page.getByRole('button', {name: 'Shop By'});
        const price = page.locator('.filter-options-title', {hasText: 'Price'});
        await expect(price).toBeHidden();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');

        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(price).toBeVisible();

        await page.keyboard.press('Escape');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(price).toBeHidden();
        await expect(toggle).toBeFocused();
    });

    test('offers sign in and registration to guests', async ({page}) => {
        await open(page, '');
        const drawer = await showAccountLinks(page);
        await expect(drawer.getByRole('link', {name: 'Sign In'})).toBeVisible();
        await expect(drawer.getByRole('link', {name: 'Create an Account'})).toBeVisible();
        await drawer.getByRole('link', {name: 'Sign In'}).click();
        await expect(page).toHaveURL(/customer\/account\/login/);
    });

    test('offers account and sign out links to customers', async ({page}) => {
        await register(page);
        await open(page, '');
        const drawer = await showAccountLinks(page);
        await expect(drawer.getByRole('link', {name: 'My Account'})).toBeVisible();
        await drawer.getByRole('link', {name: 'Sign Out'}).click();
        await expect(page.getByText('You are signed out')).toBeVisible();
    });

    test('keeps focus inside the open drawer and returns it', async ({page}) => {
        await open(page, '');
        const {toggle, drawer} = await openDrawer(page);
        await expect.poll(() => focusInside(drawer)).toBe(true);
        for (let step = 0; step < 4; step++) {
            await page.keyboard.press('Shift+Tab');
            const behind = await drawer.evaluate(element => document.activeElement !== document.body
                && !element.contains(document.activeElement));
            expect(behind, 'focus must not move behind the drawer').toBe(false);
        }

        await page.keyboard.press('Escape');
        await expect(toggle).toBeFocused();
    });

    test('brings the focused search field on screen', async ({page}) => {
        await open(page, '');
        const input = page.locator('#search');
        await input.focus();
        await expect(input).toBeInViewport({ratio: 1});
        await expect(input).toBeFocused();
    });
});

test.describe('Order tracking', () => {
    test.use({viewport: {width: 375, height: 812}, hasTouch: true});

    test('links to the tracking page from a shipped order on a narrow screen', async ({page}) => {
        await open(page, 'customer/account/login/');
        await page.locator('#email').fill('luma-e2e-shipped@example.com');
        await page.locator('input[name="login[password]"]').fill(password);
        await page.getByRole('button', {name: 'Sign In'}).click();
        await expect(page.locator('.box-information')).toBeVisible();
        await open(page, 'sales/order/history/');
        await page.getByRole('link', {name: 'View Order'}).first().click();
        const link = page.getByRole('link', {name: 'Track your order'});
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('href', /shipping\/tracking\/popup/);
        const opened = page.waitForEvent('popup');
        await link.click();
        const tracking = await opened;
        await expect(tracking.locator('body')).toContainText('LUMA-E2E-TRACK');
        await expectReplaced(tracking, {shell: false});
    });
});

test.describe('Guest orders', () => {
    test('looks up a guest order', async ({page}) => {
        const email = uniqueEmail();
        await addToCart(page);
        await placeOrder(page, email);
        const confirmation = page.getByText(/Your order (number is|#)/);
        await expect(confirmation).toBeVisible();
        const order = (await confirmation.innerText()).match(/[A-Z0-9-]*\d{6,}/)![0];

        await open(page, 'sales/guest/form/');
        await page.locator('#oar-order-id').fill(order);
        await page.locator('#oar-billing-lastname').fill('Lovelace');
        await page.locator('#oar_email').fill(email);
        const looked = page.waitForResponse(response => response.url().includes('/sales/guest/view'));
        await page.getByRole('button', {name: 'Continue'}).click();
        expect((await looked).status(), 'guest order lookup').toBeLessThan(400);
        await expect(page.getByRole('heading', {level: 1})).toContainText(order);
        await expect(page.locator('.table-order-items')).toContainText('Mjölnir Replica');
        await expectReplaced(page);
    });

    test('offers the billing postcode as an alternative to the email', async ({page}) => {
        await open(page, 'sales/guest/form/');
        const email = page.locator('#oar_email');
        const postcode = page.locator('#oar_zip');
        await expect(email).toBeVisible();
        await expect(postcode).toBeHidden();
        await page.locator('#quick-search-type-id').selectOption('zip');
        await expect(postcode).toBeVisible();
        await expect(email).toBeHidden();
    });
});
