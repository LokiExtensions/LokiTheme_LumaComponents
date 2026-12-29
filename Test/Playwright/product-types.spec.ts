import type {Page} from '@playwright/test';
import {cartRow, expect, open, openCart, submitAddToCart, test} from './helpers/storefront';

const finalPrice = (page: Page) => page.locator('.product-info-main [data-price-type="finalPrice"] .price').first();

async function expectNoAddRequest(page: Page) {
    let requests = 0;
    page.on('request', request => {
        if (request.url().includes('/checkout/cart/add/')) {
            requests++;
        }
    });
    await page.locator('#product-addtocart-button').click();
    await page.waitForLoadState('networkidle');
    expect(requests, 'invalid product form must not be posted').toBe(0);
}

test.describe('Product types', () => {
    test('adds a simple product with a quantity', async ({page}) => {
        await open(page, 'loki-sample-mjolnir.html');
        await page.locator('#qty').fill('2');
        await submitAddToCart(page);
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica').locator('input.qty')).toHaveValue('2');
    });

    test('adds a virtual product without shipping estimation', async ({page}) => {
        await open(page, 'loki-sample-shield-membership.html');
        await submitAddToCart(page);
        await openCart(page);
        await expect(cartRow(page, 'Agent Membership')).toHaveCount(1);
        await expect(page.getByRole('heading', {name: 'Estimate Shipping and Tax'})).toHaveCount(0);
    });

    test('requires and keeps configurable options', async ({page}) => {
        await open(page, 'loki-sample-spider-man-hoodie.html');
        const selects = page.locator('#product_addtocart_form select.super-attribute-select');
        await expect(selects).toHaveCount(2);
        await expectNoAddRequest(page);

        const chosen: string[] = [];
        for (const select of await selects.all()) {
            await expect(select).toBeEnabled();
            await select.selectOption({index: 1});
            chosen.push(await select.locator('option:checked').innerText());
        }

        await submitAddToCart(page);
        await openCart(page);
        const options = cartRow(page, 'Spider-Man Hoodie').locator('.item-options');
        for (const label of chosen) {
            await expect(options).toContainText(label.trim());
        }
    });

    test('prices and adds the chosen bundle selections', async ({page}) => {
        await open(page, 'loki-sample-avengers-starter-kit.html');
        const radios = page.locator('input[name="bundle_option[1]"]');
        await radios.nth(1).check();
        const price = page.locator('.price-configured_price .price, .price-as-configured .price').first();
        const withoutExtra = await price.innerText();
        await page.locator('input[name^="bundle_option[2]"]').check();
        await expect(price).not.toHaveText(withoutExtra);
        await expect(page.locator('#bundleSummary [data-loki-bundle-summary] li')).toHaveCount(2);
        const summary = await page.locator('#bundleSummary [data-loki-bundle-summary] li').allInnerTexts();

        await submitAddToCart(page);
        await openCart(page);
        const row = cartRow(page, 'Avengers Starter Kit');
        for (const line of summary) {
            await expect(row).toContainText(line.replace(/^\d+\s*×\s*/, ''));
        }
    });

    test('adds the chosen quantities of a grouped product', async ({page}) => {
        await open(page, 'loki-sample-guardians-collection.html');
        const quantities = page.locator('input[name^="super_group["]');
        await expect(quantities).toHaveCount(3);
        const rows = page.locator('#super-product-table tbody tr, .table.grouped tbody tr').filter({
            has: page.locator('input[name^="super_group["]'),
        });
        const names = await rows.locator('.product-item-name').allInnerTexts();
        for (const [index, quantity] of ['1', '2', '0'].entries()) {
            await quantities.nth(index).fill(quantity);
        }

        await submitAddToCart(page);
        await openCart(page);
        await expect(cartRow(page, names[0].trim()).locator('input.qty')).toHaveValue('1');
        await expect(cartRow(page, names[1].trim()).locator('input.qty')).toHaveValue('2');
        await expect(cartRow(page, names[2].trim())).toHaveCount(0);
    });

    test('prices and adds only the purchased downloadable links', async ({page}) => {
        await open(page, 'luma-e2e-download.html');
        await expectNoAddRequest(page);
        const before = await finalPrice(page).innerText();
        await page.getByRole('checkbox', {name: /Chapter two/}).check();
        await expect(finalPrice(page)).toHaveText('€14.00');
        expect(before).not.toBe('€14.00');

        await submitAddToCart(page);
        await openCart(page);
        const row = cartRow(page, 'Luma E2E Download');
        await expect(row).toContainText('Chapter two');
        await expect(row).not.toContainText('Chapter one');
        await expect(row).toContainText('€14.00');
    });

    test('validates, prices and submits required custom options with a file', async ({page}) => {
        await open(page, 'luma-e2e-options.html');
        await expectNoAddRequest(page);
        await page.getByRole('textbox', {name: /Engraving/}).fill('For Ada');
        await page.getByRole('combobox', {name: /Finish/}).selectOption({label: (await page
            .locator('option', {hasText: 'Gloss'}).innerText()).trim()});
        await page.locator('#product_addtocart_form input[type="file"]').setInputFiles({
            name: 'artwork.txt', mimeType: 'text/plain', buffer: Buffer.from('luma artwork'),
        });
        await expect(finalPrice(page)).toHaveText('€17.00');

        await submitAddToCart(page);
        await openCart(page);
        const row = cartRow(page, 'Luma E2E Options');
        await expect(row).toContainText('For Ada');
        await expect(row).toContainText('Gloss');
        await expect(row).toContainText('artwork.txt');
        await expect(row).toContainText('€17.00');
    });

    test('rejects a disallowed file type', async ({page}) => {
        await open(page, 'luma-e2e-options.html');
        await page.getByRole('textbox', {name: /Engraving/}).fill('For Ada');
        await page.getByRole('combobox', {name: /Finish/}).selectOption({index: 1});
        await page.locator('#product_addtocart_form input[type="file"]').setInputFiles({
            name: 'artwork.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('nope'),
        });
        await page.locator('#product-addtocart-button').click();
        await expect(page.getByText(/invalid extension|not allowed|Please upload|is not valid/i).first()).toBeVisible();
        await openCart(page);
        await expect(cartRow(page, 'Luma E2E Options')).toHaveCount(0);
    });

    test('switches gallery images by pointer and keyboard', async ({page}) => {
        await open(page, 'luma-e2e-options.html');
        const main = page.locator('[data-gallery-main]');
        const thumbnails = page.locator('[data-gallery-thumbnails] button, [data-gallery-thumbnails] a');
        await expect(thumbnails).toHaveCount(2);
        const first = (await main.getAttribute('src'))!;
        await thumbnails.nth(1).click();
        await expect(main).not.toHaveAttribute('src', first);
        await thumbnails.nth(0).focus();
        await page.keyboard.press('Enter');
        await expect(main).toHaveAttribute('src', first);
        await expect.poll(() => main.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    });

    test('selects a swatch variant and follows its price', async ({page}) => {
        await open(page, 'luma-e2e-swatch.html');
        await expectNoAddRequest(page);
        await page.getByRole('button', {name: 'Large'}).click();
        await expect(page.getByRole('button', {name: 'Large'})).toHaveAttribute('aria-pressed', 'true');
        await expect(finalPrice(page)).toHaveText('€15.00');
        await submitAddToCart(page);
        await openCart(page);
        const row = cartRow(page, 'Luma E2E Swatch');
        await expect(row.locator('.item-options')).toContainText('Large');
        await expect(row).toContainText('€15.00');
    });

    test('requires and submits date and time options', async ({page}) => {
        await open(page, 'luma-e2e-dates.html');
        await expectNoAddRequest(page);
        const dates = page.locator('[data-loki-date-option]');
        await expect(dates).toHaveCount(3);
        for (const input of await dates.locator('input[type="date"]').all()) {
            await input.fill('2030-05-17');
        }

        for (const select of await dates.locator('select').all()) {
            await select.selectOption({index: 1});
        }

        await submitAddToCart(page);
        await openCart(page);
        const options = cartRow(page, 'Luma E2E Dates').locator('.item-options');
        await expect(options).toContainText('Delivery date');
        await expect(options).toContainText('2030');
        await expect(options).toContainText('Appointment');
        await expect(options).toContainText('Pickup time');
    });

    test('reveals the actual price behind the minimum advertised price', async ({page}) => {
        await open(page, 'luma-e2e-msrp.html');
        const info = page.locator('.product-info-main');
        await expect(info.locator('.map-old-price').first()).toContainText('€20.00');
        const dialog = page.getByRole('dialog', {name: 'Luma E2E Minimum Advertised'});
        await expect(dialog).toBeHidden();
        await info.getByRole('button', {name: 'Click for price'}).click();
        await expect(dialog).toContainText('€10.00');
        await dialog.getByRole('button', {name: 'Close'}).click();
        await expect(dialog).toBeHidden();
        await submitAddToCart(page);
        await openCart(page);
        await expect(cartRow(page, 'Luma E2E Minimum Advertised')).toContainText('€10.00');
    });

    test('adds the checked related products together with the product', async ({page}) => {
        await open(page, 'luma-e2e-related.html');
        const related = page.locator('.block.related');
        const boxes = related.locator('input.related');
        await expect(boxes).toHaveCount(2);
        const selectAll = related.locator('[data-role="select-all"]');
        await selectAll.click();
        await expect(related.locator('input.related:checked')).toHaveCount(2);
        await selectAll.click();
        await expect(related.locator('input.related:checked')).toHaveCount(0);

        await related.locator('li.item').filter({hasText: 'Mjölnir Replica'}).locator('input.related').check();
        await submitAddToCart(page);
        await openCart(page);
        await expect(cartRow(page, 'Luma E2E With Related')).toHaveCount(1);
        await expect(cartRow(page, 'Mjölnir Replica')).toHaveCount(1);
        await expect(cartRow(page, 'Groot')).toHaveCount(0);
    });
});
