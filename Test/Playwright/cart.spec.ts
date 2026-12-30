import {addToCart, cartRow, expect, expectReplaced, openCart, open, submitAddToCart, test} from './helpers/storefront';

test.describe('Cart and minicart', () => {
    test('updates and removes items on the cart page', async ({page}) => {
        await addToCart(page);
        await openCart(page);
        const row = cartRow(page, 'Mjölnir Replica');
        await row.locator('input.qty').fill('3');
        await page.getByRole('button', {name: 'Update Shopping Cart'}).last().click();
        await expect(row.locator('input.qty')).toHaveValue('3');
        await row.locator('a.action-delete').click();
        await expect(page.locator('#maincontent').getByText('You have no items in your shopping cart.')).toBeVisible();
        await expectReplaced(page);
    });

    test('updates and removes items in the minicart', async ({page}) => {
        await addToCart(page);
        await open(page, '');
        const toggle = page.locator('.minicart-wrapper .showcart');
        await expect(toggle.locator('.counter')).toHaveText('1');
        await toggle.click();
        const panel = page.locator('#luma-minicart-content');
        const item = panel.locator('li.product-item').filter({hasText: 'Mjölnir Replica'});
        const updateMinicart = async () => {
            const updated = page.waitForResponse(response => response.url().includes('/checkout/cart/updatePost'));
            await panel.getByRole('button', {name: 'Update Shopping Cart'}).click();
            expect((await updated).status()).toBeLessThan(400);
            await page.waitForLoadState('load');
        };
        await expect(item).toContainText('€199.99');
        await item.getByRole('spinbutton').fill('4');
        await updateMinicart();
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica').locator('input.qty')).toHaveValue('4');

        await toggle.click();
        await item.getByRole('spinbutton').fill('0');
        await updateMinicart();
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica')).toHaveCount(0);
        await expect(toggle.locator('.counter')).not.toHaveText(/[1-9]/);
    });

    test('closes the minicart with Escape and returns focus', async ({page}) => {
        await addToCart(page);
        await open(page, '');
        const toggle = page.locator('.minicart-wrapper .showcart');
        await toggle.focus();
        await page.keyboard.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('#luma-minicart-content')).toBeVisible();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Escape');
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(toggle).toBeFocused();
    });

    test('applies, rejects and cancels coupons', async ({page}) => {
        await addToCart(page);
        await openCart(page);
        await page.locator('#coupon_code').fill('NOPE');
        await page.getByRole('button', {name: 'Apply Discount'}).click();
        await expect(page.getByText('The coupon code "NOPE" is not valid.')).toBeVisible();
        await page.locator('#coupon_code').fill('TEST');
        await page.getByRole('button', {name: 'Apply Discount'}).click();
        await expect(page.getByText('You used coupon code "TEST".')).toBeVisible();
        await page.getByRole('button', {name: 'Cancel Coupon'}).click();
        await expect(page.getByText('You canceled the coupon code.')).toBeVisible();
        await expectReplaced(page);
    });

    test('estimates shipping rates for an address', async ({page}) => {
        await addToCart(page);
        await openCart(page);
        await page.locator('select[name="country_id"]').selectOption('US');
        await page.getByRole('combobox', {name: 'State/Province'}).selectOption({label: 'New York'});
        await page.locator('#shipping-postcode').fill('10001');
        await page.getByRole('button', {name: 'Estimate', exact: true}).click();
        await page.getByRole('radio', {name: /Flat Rate/}).check();
        await page.getByRole('button', {name: 'Update Shipping'}).click();
        await expect(page.locator('table.totals')).toContainText('Shipping');
        await expect(page.locator('table.totals')).toContainText('€5.00');
    });

    test('refuses a quantity above the allowed maximum', async ({page}) => {
        await open(page, 'loki-sample-mjolnir.html');
        await page.locator('#qty').fill('999999');
        await page.locator('#product-addtocart-button').click();
        await expect.poll(() => page.locator('#qty').evaluate((input: HTMLInputElement) => input.validationMessage))
            .not.toBe('');
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica')).toHaveCount(0);
    });

    test('edits the options and quantity of a configured cart item', async ({page}) => {
        await open(page, 'loki-sample-spider-man-hoodie.html');
        const selects = page.locator('#product_addtocart_form select.super-attribute-select');
        await expect(selects).toHaveCount(2);
        for (const select of await selects.all()) {
            await expect(select).toBeEnabled();
            await select.selectOption({index: 1});
        }

        const first = await selects.locator('option:checked').allInnerTexts();
        await submitAddToCart(page);
        await openCart(page);
        const row = cartRow(page, 'Spider-Man Hoodie');
        await row.locator('a.action-edit').click();
        await expect(page).toHaveURL(/checkout\/cart\/configure/);
        await expectReplaced(page);
        await expect.poll(() => selects.locator('option:checked').allInnerTexts()).toEqual(first);
        await expect(page.locator('#qty')).toHaveValue('1');

        await selects.last().selectOption({index: 2});
        const second = await selects.locator('option:checked').allInnerTexts();
        await page.locator('#qty').fill('3');
        await page.getByRole('button', {name: 'Update Cart'}).click();
        await expect(page.getByText(/was updated in your shopping cart/)).toBeVisible();
        await openCart(page);
        await expect(row).toHaveCount(1);
        await expect(row.locator('input.qty')).toHaveValue('3');
        for (const label of second) {
            await expect(row.locator('.item-options')).toContainText(label.trim());
        }
    });
});
