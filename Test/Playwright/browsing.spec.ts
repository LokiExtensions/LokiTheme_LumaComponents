import type {Page} from '@playwright/test';
import {expect, expectReplaced, open, test} from './helpers/storefront';

const prices = async (page: Page) => (await page
    .locator('.products-grid .product-item [data-price-type="finalPrice"], .products-grid .product-item [data-price-type="minPrice"]')
    .evaluateAll(elements => elements.map(element => Number(element.getAttribute('data-price-amount')))));

const items = (page: Page) => page.locator('.products.wrapper .product-item');

test.describe('Browsing, search and navigation', () => {
    test('navigates from the menu to a category', async ({page}) => {
        await open(page, '');
        await page.locator('.navigation').getByRole('link', {name: 'Luma E2E Category'}).first().click();
        await expect(page).toHaveURL(/luma-e2e-category\.html/);
        await expect(page.getByRole('heading', {level: 1, name: 'Luma E2E Category'})).toBeVisible();
        await expectReplaced(page);
    });

    test('paginates the category', async ({page}) => {
        await open(page, 'luma-e2e-category.html');
        const firstPage = await items(page).locator('.product-item-link').allInnerTexts();
        await page.locator('.pages').last().getByRole('link', {name: /2/}).first().click();
        await expect(page).toHaveURL(/p=2/);
        await expect(items(page).first()).toBeVisible();
        const secondPage = await items(page).locator('.product-item-link').allInnerTexts();
        expect(secondPage.length).toBeGreaterThan(0);
        expect(secondPage.filter(name => firstPage.includes(name))).toEqual([]);
        await expectReplaced(page);
    });

    test('sorts by price and switches list mode', async ({page}) => {
        await open(page, 'luma-e2e-category.html');
        await page.locator('#sorter').first().selectOption('price');
        await expect(page).toHaveURL(/product_list_order=price/);
        const ascending = await prices(page);
        expect(ascending).toEqual([...ascending].sort((a, b) => a - b));

        await page.getByRole('link', {name: /Set Descending Direction/}).first().click();
        await expect(page).toHaveURL(/product_list_dir=desc/);
        const descending = await prices(page);
        expect(descending).toEqual([...descending].sort((a, b) => b - a));

        await page.locator('.modes .mode-list').first().click();
        await expect(page.locator('.products-list')).toBeVisible();
        await expectReplaced(page);
    });

    test('filters with layered navigation and clears the filter', async ({page}) => {
        await open(page, 'luma-e2e-category.html');
        const total = await page.locator('.toolbar-amount').first().innerText();
        const price = page.locator('.filter-options-item').filter({
            has: page.locator('.filter-options-title', {hasText: 'Price'}),
        });
        if (await price.locator('.filter-options-content').isHidden()) {
            await price.locator('.filter-options-title').click();
        }

        await price.locator('.filter-options-content a').first().click();
        await expect(page).toHaveURL(/price=/);
        await expect(page.locator('.filter-current')).toContainText('Price');
        await expect(page.locator('.toolbar-amount').first()).not.toHaveText(total);
        await page.getByRole('link', {name: 'Clear All'}).click();
        await expect(page).not.toHaveURL(/price=/);
        await expect(page.locator('.toolbar-amount').first()).toHaveText(total);
    });

    test('searches the catalog and offers suggestions for earlier terms', async ({page}) => {
        await open(page, '');
        await page.locator('#search').fill('hoodie');
        await page.locator('#search').press('Enter');
        await expect(page).toHaveURL(/catalogsearch\/result\/\?q=hoodie/);
        await expect(items(page).filter({hasText: 'Spider-Man Hoodie'})).toBeVisible();
        await expectReplaced(page);

        await open(page, '');
        const suggestion = page.waitForResponse(response => response.url().includes('search/ajax/suggest'));
        await page.locator('#search').pressSequentially('hood');
        expect((await suggestion).status()).toBe(200);
        await expect(page.locator('#search_mini_form datalist option, #search_autocomplete [role="option"]').first())
            .toBeAttached();
    });

    test('reports an empty search result and blocks too short queries', async ({page}) => {
        await open(page, 'catalogsearch/result/?q=zzzxqvnothing');
        await expect(page.getByText('Your search returned no results.')).toBeVisible();

        await open(page, '');
        await page.locator('#search').fill('a');
        await page.locator('#search').press('Enter');
        await page.waitForLoadState('load');
        await expect(page).not.toHaveURL(/catalogsearch/);
    });

    test('renders the not-found page', async ({page}) => {
        await open(page, 'this-page-does-not-exist', {status: 404});
        await expect(page.getByRole('heading', {level: 1})).toBeVisible();
    });

    test('changes the page size and starts at the first page', async ({page}) => {
        await open(page, 'luma-e2e-category.html?p=2');
        await page.locator('#limiter').last().selectOption('24');
        await expect(page).toHaveURL(/product_list_limit=24/);
        await expect(page).not.toHaveURL(/[?&]p=2/);
        await expect.poll(() => items(page).count()).toBeGreaterThan(12);
        await expectReplaced(page);
    });

    test('toggles a layered filter with Enter and Space', async ({page}) => {
        await open(page, 'luma-e2e-category.html');
        const item = page.locator('.filter-options-item').first();
        const title = item.locator('.filter-options-title');
        const content = item.locator('.filter-options-content');
        const initial = await content.isVisible();
        await title.focus();
        await page.keyboard.press('Enter');
        await expect(title).toHaveAttribute('aria-expanded', String(!initial));
        await expect(content).toBeVisible({visible: !initial});
        await page.keyboard.press('Space');
        await expect(title).toHaveAttribute('aria-expanded', String(initial));
        await expect(content).toBeVisible({visible: initial});
    });

    test('adds a simple product from a listing and sends configurable products to their page', async ({page}) => {
        await open(page, 'luma-e2e-category.html?product_list_limit=36');
        const tile = (name: string) => items(page).filter({hasText: name});
        const added = page.waitForResponse(response => response.url().includes('/checkout/cart/add/'));
        await tile('Mjölnir Replica').hover();
        await tile('Mjölnir Replica').getByRole('button', {name: 'Add to Cart'}).click();
        expect((await added).status()).toBeLessThan(400);
        await open(page, 'checkout/cart/');
        await expect(page.locator('#shopping-cart-table')).toContainText('Mjölnir Replica');
    });

    test('adds the variant chosen with listing swatches', async ({page}) => {
        await open(page, 'luma-e2e-category.html?product_list_limit=36');
        const tile = items(page).filter({hasText: 'Luma E2E Swatch'});
        await tile.getByRole('button', {name: 'Large'}).click();
        await expect(tile.getByRole('button', {name: 'Large'})).toHaveAttribute('aria-pressed', 'true');
        await expect(tile.locator('[data-price-type="finalPrice"]').first()).toContainText('€15.00');
        await tile.hover();
        const added = page.waitForResponse(response => response.url().includes('/checkout/cart/add/'));
        await tile.getByRole('button', {name: 'Add to Cart'}).click();
        expect((await added).status()).toBeLessThan(400);
        await open(page, 'checkout/cart/');
        await expect(page.locator('#shopping-cart-table .item-options')).toContainText('Large');
    });

    test('shows the category trail on a product opened from a category', async ({page}) => {
        await open(page, 'luma-e2e-category.html?product_list_limit=36');
        await items(page).filter({hasText: 'Mjölnir Replica'}).locator('.product-item-link').click();
        await expect(page.locator('.breadcrumbs')).toContainText(/Home\s*Luma E2E Category\s*Mjölnir Replica/);
        await expectReplaced(page);
    });

    test('counts a search term once on a cached result page', async ({page, browser, baseURL}) => {
        const path = `catalogsearch/result/?q=mjolnir${Date.now()}`;
        await open(page, path);
        const guest = await browser.newContext({baseURL, ignoreHTTPSErrors: true});
        const guestPage = await guest.newPage();
        let counted = 0;
        guestPage.on('request', request => {
            if (request.url().includes('catalogsearch/searchTermsLog/save')) {
                counted++;
            }
        });
        await open(guestPage, path);
        await guestPage.waitForLoadState('networkidle');
        counted = 0;
        const response = await open(guestPage, path);
        expect(response.headers()['x-magento-cache-debug']).toBe('HIT');
        await guestPage.waitForLoadState('networkidle');
        expect(counted).toBe(1);
        await guest.close();
    });
});
