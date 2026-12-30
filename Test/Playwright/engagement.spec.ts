import {
    cartRow,
    expect,
    expectReplaced,
    fullPageCacheIgnoresVaryCookie,
    ignoredVaryCookieReason,
    open,
    openCart,
    register,
    test,
    uniqueEmail,
} from './helpers/storefront';

test.describe('Wishlist, compare, reviews, newsletter and switchers', () => {
    test('sends a guest wishlist request to sign in', async ({page}) => {
        await open(page, 'loki-sample-mjolnir.html');
        await page.locator('.product-info-main .action.towishlist').click();
        await expect(page).toHaveURL(/customer\/account\/login/);
        await expectReplaced(page);
    });

    test('manages, shares and bulk-adds the wishlist', async ({page}) => {
        await register(page);
        await open(page, 'loki-sample-mjolnir.html');
        await page.locator('.product-info-main .action.towishlist').click();
        await expect(page).toHaveURL(/wishlist/);
        await expect(page.locator('#wishlist-view-form')).toContainText('Mjölnir Replica');
        await expectReplaced(page);

        await page.getByRole('button', {name: 'Share Wish List'}).click();
        await page.locator('#email_address').fill(uniqueEmail());
        await page.locator('#message').fill('My list');
        await page.getByRole('button', {name: 'Share Wish List'}).click();
        await expect(page.getByText('Your wish list has been shared.')).toBeVisible();

        await page.getByRole('button', {name: 'Add All to Cart'}).click();
        await page.waitForLoadState('load');
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica')).toHaveCount(1);
    });

    test('removes a wishlist item', async ({page}) => {
        await register(page);
        await open(page, 'loki-sample-mjolnir.html');
        await page.locator('.product-info-main .action.towishlist').click();
        const form = page.locator('#wishlist-view-form');
        await expect(form).toContainText('Mjölnir Replica');
        await form.locator('.product-item').first().hover();
        await form.getByRole('link', {name: /Remove item/}).click();
        await expect(page.getByText('You have no items in your wish list.').filter({visible: true}).first()).toBeVisible();
    });

    test('compares and removes products', async ({page}) => {
        for (const urlKey of ['loki-sample-mjolnir', 'loki-sample-groot-plant-pot']) {
            await open(page, `${urlKey}.html`);
            await page.locator('.product-info-main .action.tocompare').click();
            await expect(page.getByText(/You added product .* to the comparison list/)).toBeVisible();
        }

        await open(page, 'catalog/product_compare/index/');
        const table = page.locator('#product-comparison');
        await expect(table).toContainText('Mjölnir Replica');
        await expect(table).toContainText('Baby Groot Plant Pot');
        page.on('dialog', dialog => dialog.accept());
        await table.getByRole('link', {name: /Remove Product/}).first().click();
        await expect(page.getByText(/You removed product/)).toBeVisible();
        await open(page, 'catalog/product_compare/index/');
        await expect(page.locator('#product-comparison .product-item-name')).toHaveCount(1);
    });

    test('requires a rating and submits a review for moderation', async ({page}) => {
        await open(page, 'loki-sample-mjolnir.html');
        await page.getByRole('tab', {name: /Reviews/}).click();
        const form = page.locator('#review-form');
        await form.locator('#nickname_field').fill('Ada');
        await form.locator('#summary_field').fill('Worthy');
        await form.locator('#review_field').fill('Lifts well.');
        let posts = 0;
        page.on('request', request => {
            if (request.url().includes('review/product/post')) {
                posts++;
            }
        });
        await form.getByRole('button', {name: 'Submit Review'}).click();
        await page.waitForLoadState('networkidle');
        expect(posts, 'a review without rating must not be posted').toBe(0);

        await form.locator('.review-control-vote label').last().click({force: true});
        await form.getByRole('button', {name: 'Submit Review'}).click();
        await expect(page.getByText('You submitted your review for moderation.')).toBeVisible();
        await expectReplaced(page);
    });

    test('validates and accepts a newsletter subscription', async ({page}) => {
        await open(page, '');
        const input = page.locator('#newsletter');
        const button = page.getByRole('button', {name: 'Subscribe'});
        await input.fill('not-an-address');
        await button.click();
        await expect(page.locator('#newsletter:invalid')).toHaveCount(1);
        await input.fill(uniqueEmail());
        await button.click();
        await expect(page.getByText('Thank you for your subscription.')).toBeVisible();
    });

    test('switches the display currency and back', async ({page}) => {
        test.skip(fullPageCacheIgnoresVaryCookie, ignoredVaryCookieReason);
        await open(page, 'loki-sample-mjolnir.html');
        const price = page.locator('.product-info-main .price').first();
        const euro = await price.innerText();
        const amount = Number(euro.replace(/[^0-9.]/g, ''));
        await page.locator('#switcher-currency-trigger').first().click();
        await page.locator('.switcher-currency .currency-USD a').first().click();
        await expect(price).toContainText('$');
        expect(Number((await price.innerText()).replace(/[^0-9.]/g, ''))).toBeCloseTo(amount * 2, 2);
        await expectReplaced(page);
        await page.locator('#switcher-currency-trigger').first().click();
        await page.locator('.switcher-currency .currency-EUR a').first().click();
        await expect(price).toHaveText(euro);
    });

    test('switches the store view', async ({page, context}) => {
        test.skip(fullPageCacheIgnoresVaryCookie, ignoredVaryCookieReason);
        await open(page, '');
        await page.locator('#switcher-language-trigger').first().click();
        await page.locator('.switcher-language a', {hasText: 'Luma Second'}).first().click();
        await expect(page.locator('#switcher-language-trigger').first()).toContainText('Luma Second');
        await expect.poll(async () => (await context.cookies()).find(cookie => cookie.name === 'store')?.value)
            .toBe('luma_second');
        await expectReplaced(page);
    });
});
