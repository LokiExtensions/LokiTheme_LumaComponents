import type {Page} from '@playwright/test';
import {addToCart, expect, expectReplaced, open, register, test} from './helpers/storefront';

async function fillAddress(page: Page, street: string, city: string, region: string, postcode: string) {
    await expect(page).toHaveURL(/multishipping\/checkout_address\/newShipping/i);
    await expectReplaced(page, {shell: false});
    await page.locator('#country').selectOption('US');
    await expect(page.locator('#region_id')).toBeVisible();
    await page.locator('#region_id').selectOption({label: region});
    await page.locator('#telephone').fill('5551234567');
    await page.locator('#street_1').fill(street);
    await page.locator('#city').fill(city);
    await page.locator('#zip').fill(postcode);
    await page.getByRole('button', {name: 'Save Address'}).click();
}

test.describe('Multishipping checkout', () => {
    test('ships two items to two addresses and places the order', async ({page}) => {
        await register(page);
        await addToCart(page, 'loki-sample-mjolnir', 2);

        await page.goto('multishipping/checkout/');
        await fillAddress(page, '1 First Street', 'Los Angeles', 'California', '90001');

        await expect(page).toHaveURL(/multishipping\/checkout\/addresses/);
        await expectReplaced(page, {shell: false});
        await page.getByRole('button', {name: 'Enter a New Address'}).click();
        await fillAddress(page, '2 Second Avenue', 'New York', 'New York', '10001');

        await expect(page).toHaveURL(/multishipping\/checkout\/addresses/);
        const destinations = page.locator('#multiship-addresses-table select[name$="[address]"]');
        await expect(destinations).toHaveCount(2);
        for (const [index, street] of ['1 First Street', '2 Second Avenue'].entries()) {
            const destination = destinations.nth(index);
            const value = await destination.locator('option', {hasText: street}).getAttribute('value');
            await destination.selectOption(value!);
        }

        await page.getByRole('button', {name: 'Go to Shipping Information'}).click();

        await expect(page).toHaveURL(/multishipping\/checkout\/shipping/);
        await expectReplaced(page, {shell: false});
        const rates = page.locator('#shipping_method_form input[type="radio"][value="flatrate_flatrate"]');
        await expect(rates).toHaveCount(2);
        for (const rate of await rates.all()) {
            await rate.check();
        }

        await page.getByRole('button', {name: 'Continue to Billing Information'}).click();

        await expect(page).toHaveURL(/multishipping\/checkout\/billing/);
        await expectReplaced(page, {shell: false});
        const payment = page.locator('#p_method_checkmo');
        if (await payment.isVisible()) {
            await payment.check();
        }

        await expect(payment).toBeChecked();
        await page.getByRole('button', {name: 'Go to Review Your Order'}).click();

        await expect(page).toHaveURL(/multishipping\/checkout\/overview/);
        await expectReplaced(page, {shell: false});
        const review = page.locator('#review-order-form');
        await expect(review).toContainText('1 First Street');
        await expect(review).toContainText('2 Second Avenue');
        await page.getByRole('button', {name: 'Place Order'}).click();

        await expect(page).toHaveURL(/multishipping\/checkout\/success/);
        await expect(page.getByRole('heading', {level: 1})).toContainText(/Thank you|Your order/i);
        await expectReplaced(page, {shell: false});
        await open(page, 'sales/order/history/');
        await expect(page.locator('#my-orders-table tbody tr')).toHaveCount(2);
    });
});
