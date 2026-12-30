import type {Page} from '@playwright/test';
import {placeOrder} from './helpers/checkout';
import {
    addToCart, cartRow, chooseHoodieOptions, expect, expectReplaced, open, openCart, register,
    signInShippedCustomer, test,
} from './helpers/storefront';

async function addAddress(page: Page, street: string) {
    await open(page, 'customer/address/new/');
    await page.locator('#country').selectOption('NL');
    await page.locator('#telephone').fill('0612345678');
    await page.locator('#street_1').fill(street);
    await page.locator('#city').fill('Amsterdam');
    await page.locator('#zip').fill('1012 AB');
    await page.getByRole('button', {name: 'Save Address'}).click();
    await expect(page.getByText('You saved the address.')).toBeVisible();
}

test.describe('Account features', () => {
    test('deletes an additional address only after confirmation', async ({page}) => {
        await register(page);
        await addAddress(page, 'Default Street 1');
        await addAddress(page, 'Extra Street 2');
        await open(page, 'customer/address/');
        const row = page.locator('tr', {hasText: 'Extra Street 2'});
        const remove = row.getByRole('link', {name: 'Delete'}).or(row.getByRole('button', {name: 'Delete'}));

        const asked: string[] = [];
        page.once('dialog', dialog => {
            asked.push(dialog.message());
            return dialog.dismiss();
        });
        await remove.click();
        expect(asked).toEqual(['Are you sure you want to delete this address?']);
        await expect(row).toBeVisible();

        page.once('dialog', dialog => dialog.accept());
        await remove.click();
        await expect(page.getByText('You deleted the address.')).toBeVisible();
        await expect(row).toHaveCount(0);
        await expectReplaced(page);
    });

    test('keeps the chosen options and quantity of a wish list product', async ({page}) => {
        await register(page);
        const chosen = await chooseHoodieOptions(page);
        await page.locator('#qty').fill('2');
        await page.locator('.product-info-main .action.towishlist').click();
        await expect(page).toHaveURL(/wishlist/);
        await expectReplaced(page);
        const item = page.locator('#wishlist-view-form .product-item', {hasText: 'Spider-Man Hoodie'});
        await expect(item.locator('input.qty')).toHaveValue('2');
        for (const label of chosen) {
            await expect(item).toContainText(label);
        }

        await item.hover();
        await item.getByRole('button', {name: 'Add to Cart'}).click();
        await page.waitForLoadState('load');
        await openCart(page);
        const row = cartRow(page, 'Spider-Man Hoodie');
        await expect(row.locator('input.qty')).toHaveValue('2');
        for (const label of chosen) {
            await expect(row.locator('.item-options')).toContainText(label);
        }
    });

    test('cancels a pending order', async ({page}) => {
        await register(page);
        await addToCart(page);
        await placeOrder(page);
        await open(page, 'sales/order/history/');
        await page.getByRole('link', {name: 'View Order'}).first().click();
        const link = page.getByRole('link', {name: 'Cancel Order'});
        const dialog = page.getByRole('dialog', {name: 'Cancel Order'});
        await expect(dialog).toBeHidden();

        await link.click();
        await dialog.getByRole('button', {name: 'Close'}).click();
        await expect(dialog).toBeHidden();

        await link.click();
        await dialog.getByRole('combobox', {name: 'Provide a cancellation reason:'}).selectOption({index: 0});
        await dialog.getByRole('button', {name: 'Confirm'}).click();
        await expect(page.locator('.order-status')).toHaveText('Canceled');
        await expect(link).toHaveCount(0);
        await expectReplaced(page);
    });

    test('changes the page size of the order history', async ({page}) => {
        await signInShippedCustomer(page);
        await open(page, 'sales/order/history/');
        const limiter = page.locator('#limiter');
        await limiter.selectOption({label: '20'});
        await expect(page).toHaveURL(/limit=20/);
        await expectReplaced(page);
        await expect(limiter.locator('option:checked')).toHaveText('20');
    });
});
