import type {Page} from '@playwright/test';
import {addToCart, cartRow, expect, expectReplaced, open, openCart, test} from './helpers/storefront';

async function addToCompare(page: Page, urlKey: string) {
    await open(page, `${urlKey}.html`);
    await page.locator('.product-info-main .action.tocompare').click();
    await expect(page.getByText(/You added product .* to the comparison list/)).toBeVisible();
}

const widget = (page: Page, history: 'viewed' | 'compared') => page.locator(`[data-loki-recent="${history}"]`);

test.describe('Checkout entry and comparison', () => {
    test('proceeds to checkout from the cart page and the minicart', async ({page}) => {
        await addToCart(page);
        await openCart(page);
        const proceed = page.getByRole('button', {name: 'Proceed to Checkout'})
            .or(page.getByRole('link', {name: 'Proceed to Checkout'}))
            .filter({visible: true});
        await proceed.first().click();
        await expect(page).toHaveURL(/\/checkout\/?(#.*)?$/);
        await expectReplaced(page, {shell: false});

        await open(page, '');
        await page.locator('.minicart-wrapper .showcart').click();
        await page.locator('#luma-minicart-content').getByRole('link', {name: 'Proceed to Checkout'}).click();
        await expect(page).toHaveURL(/\/checkout\/?(#.*)?$/);
        await expectReplaced(page, {shell: false});
    });

    test('buys a product from the compare page', async ({page}) => {
        await addToCompare(page, 'loki-sample-mjolnir');
        await open(page, 'catalog/product_compare/index/');
        await page.locator('#product-comparison').getByRole('button', {name: 'Add to Cart'}).first().click();
        await page.waitForLoadState('load');
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica')).toHaveCount(1);
    });

    test('opens the print dialog for the comparison', async ({page}) => {
        await page.addInitScript(() => {
            window.print = () => {
                (window as any).printed = ((window as any).printed ?? 0) + 1;
            };
        });
        await addToCompare(page, 'loki-sample-mjolnir');
        await open(page, 'catalog/product_compare/index/');
        await page.getByRole('link', {name: 'Print This Page'}).click();
        await expect.poll(() => page.evaluate(() => (window as any).printed)).toBe(1);
        await expect(page).toHaveURL(/product_compare\/index\/?$/);
    });
});

test.describe('Widgets', () => {
    test('lists recently viewed and compared products newest first', async ({page}) => {
        await open(page, 'luma-e2e-widgets');
        await expect(widget(page, 'viewed')).toBeHidden();
        await expect(widget(page, 'compared')).toBeHidden();

        await addToCompare(page, 'loki-sample-mjolnir');
        await open(page, 'loki-sample-groot-plant-pot.html');
        await open(page, 'luma-e2e-widgets');
        const viewed = widget(page, 'viewed').locator('.product-item-link');
        await expect(viewed).toHaveText([/Groot/, /Mjölnir/]);
        await expect(widget(page, 'viewed').locator('.price').first()).toContainText('€');
        await expect(widget(page, 'compared').locator('.product-item-link')).toHaveText([/Mjölnir/]);
    });

    test('adds the chosen swatch variant from a product widget', async ({page}) => {
        await open(page, 'luma-e2e-widgets');
        const tile = page.locator('.block.widget .product-item', {hasText: 'Luma E2E Swatch'});
        await tile.getByRole('button', {name: 'Large'}).click();
        await expect(tile.getByRole('button', {name: 'Large'})).toHaveAttribute('aria-pressed', 'true');
        await expect(tile.locator('.price').first()).toContainText('€15.00');
        await tile.hover();
        await tile.getByRole('button', {name: 'Add to Cart'}).click();
        await page.waitForLoadState('load');
        await openCart(page);
        const row = cartRow(page, 'Luma E2E Swatch');
        await expect(row.locator('.item-options')).toContainText('Large');
        await expect(row).toContainText('€15.00');
    });
});

test.describe('Product page extras', () => {
    test('moves to the review form from the review link', async ({page}) => {
        await open(page, 'loki-sample-mjolnir.html');
        const tab = page.locator('.product.data.items').getByRole('tab', {name: /Reviews/});
        await expect(tab).toHaveAttribute('aria-selected', 'false');
        await page.locator('.product-info-main .reviews-actions a.add').click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
        await expect(page.locator('#review-form')).toBeFocused();
        await expectReplaced(page);
    });

    test('limits a text option and counts the remaining characters', async ({page}) => {
        await open(page, 'luma-e2e-limited.html');
        const input = page.getByRole('textbox', {name: /Initials/});
        const counter = page.locator('.character-counter');
        await expect(counter).toContainText('5');
        await input.pressSequentially('ABC');
        await expect(counter).toContainText('2');
        await input.pressSequentially('DEFG');
        await expect(input).toHaveValue('ABCDE');
        await expect(counter).toContainText('0');
    });

    test('plays a product video in the viewer and stops it on close', async ({page}) => {
        const requested: string[] = [];
        await page.context().route(/^https:\/\/([\w-]+\.)*(youtube(-nocookie)?\.com|ytimg\.com)\//, route => {
            requested.push(route.request().url());
            return route.fulfill({contentType: 'text/html', body: '<!doctype html><title>stub</title>'});
        });
        await open(page, 'luma-e2e-video.html');
        await page.getByRole('button', {name: 'Video: Trailer'}).click();
        await page.locator('[data-gallery-full]').click();
        const viewer = page.getByRole('dialog', {name: 'Product image viewer'});
        await expect(viewer.locator('iframe')).toHaveAttribute('src', 'https://www.youtube.com/embed/aqz-KE-bpKQ');
        await expect.poll(() => requested.some(url => url.includes('/embed/aqz-KE-bpKQ'))).toBe(true);
        await viewer.getByRole('button', {name: /close/i}).click();
        await expect(viewer).toBeHidden();
        await expect(page.locator('iframe[src*="youtube.com"]')).toHaveCount(0);
    });

    test('shows and hides the fixed product tax details in the cart', async ({page}) => {
        await addToCart(page, 'luma-e2e-fee');
        await openCart(page);
        const row = cartRow(page, 'Luma E2E Recycling Fee');
        const toggle = row.locator('.cart-tax-total').first();
        const details = row.locator('.cart-tax-info .weee[data-label="Luma recycling fee"]').first();
        await expect(details).toBeHidden();
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(details).toBeVisible();
        await expect(details).toContainText('€2.00');
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(details).toBeHidden();
    });
});
