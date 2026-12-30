import {existsSync} from 'node:fs';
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

function themeOptimizationIsAbsent() {
    const root = process.env.MAGENTO_ROOT;

    return Boolean(root) && !existsSync(`${root}/vendor/mage-os/module-theme-optimization`);
}

async function choosePayment(page: Page) {
    const payment = page.locator('#p_method_checkmo');
    if (await payment.isVisible()) {
        await payment.check();
    }

    await expect(payment).toBeChecked();
}

test.describe('Multishipping checkout', () => {
    test('does not prefetch address links that change the quote', async ({page}) => {
        await register(page);
        await addToCart(page);
        await page.goto('multishipping/checkout/');
        await fillAddress(page, '1 First Street', 'Los Angeles', 'California', '90001');
        await expect(page).toHaveURL(/multishipping\/checkout\/addresses/);
        await page.goto('multishipping/checkout_address/selectBilling/');
        await expectReplaced(page, {shell: false});
        const rules = page.locator('script[type="speculationrules"]');
        if (!themeOptimizationIsAbsent()) {
            expect(await rules.textContent()).toContain('multishipping');
        }

        const requested: string[] = [];
        page.on('request', request => {
            if (request.url().includes('/setBilling/')) {
                requested.push(request.url());
            }
        });
        await page.getByRole('link', {name: 'Select Address'}).first().hover();
        await page.waitForTimeout(1500);
        expect(requested, 'hovering must not select the address').toEqual([]);
    });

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
        await choosePayment(page);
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

    test('saves gift messages for the order and for an item', async ({page}) => {
        await register(page);
        await addToCart(page);
        await page.goto('multishipping/checkout/');
        await fillAddress(page, '1 First Street', 'Los Angeles', 'California', '90001');
        await expect(page).toHaveURL(/multishipping\/checkout\/addresses/);
        await expectReplaced(page, {shell: false});
        await page.getByRole('button', {name: 'Go to Shipping Information'}).click();
        await expect(page).toHaveURL(/multishipping\/checkout\/shipping/);
        await expectReplaced(page, {shell: false});

        const titles = ['Add Gift Options for the Entire Order', 'Gift Message for Mjölnir Replica'];
        const messages = ['Enjoy the whole order', 'This one is for the hammer'];
        const gift = (index: number) => page.locator('.gift-message details').filter({hasText: titles[index]});
        for (const [index, message] of messages.entries()) {
            await gift(index).locator('summary').click();
            await gift(index).getByLabel('From').fill('Ada');
            await gift(index).getByLabel('To').fill('Grace');
            await gift(index).getByLabel('Message').fill(message);
        }

        await page.locator('#shipping_method_form input[type="radio"][value="flatrate_flatrate"]').check();
        await page.getByRole('button', {name: 'Continue to Billing Information'}).click();
        await expect(page).toHaveURL(/multishipping\/checkout\/billing/);

        await page.goto('multishipping/checkout/shipping/');
        for (const [index, message] of messages.entries()) {
            await expect(gift(index).getByLabel('From')).toHaveValue('Ada');
            await expect(gift(index).getByLabel('To')).toHaveValue('Grace');
            await expect(gift(index).getByLabel('Message')).toHaveValue(message);
        }

        await page.locator('#shipping_method_form input[type="radio"][value="flatrate_flatrate"]').check();
        await page.getByRole('button', {name: 'Continue to Billing Information'}).click();
        await expect(page).toHaveURL(/multishipping\/checkout\/billing/);
        await expectReplaced(page, {shell: false});
        await choosePayment(page);
        await page.getByRole('button', {name: 'Go to Review Your Order'}).click();
        await page.getByRole('button', {name: 'Place Order'}).click();
        await expect(page).toHaveURL(/multishipping\/checkout\/success/);

        await open(page, 'sales/order/history/');
        await page.getByRole('link', {name: 'View Order'}).first().click();
        for (const message of messages) {
            await expect(page.locator('#maincontent')).toContainText(message);
        }
    });
});
