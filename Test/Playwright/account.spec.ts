import type {Page} from '@playwright/test';
import {placeOrder} from './helpers/checkout';
import {
    addToCart, cartRow, expect, expectReplaced, open, openCart, password, register, test, uniqueEmail,
} from './helpers/storefront';

async function signOut(page: Page) {
    await page.locator('.page-header .customer-welcome .action.switch').click();
    await page.locator('.page-header').getByRole('link', {name: 'Sign Out'}).click();
    await expect(page.getByText('You are signed out')).toBeVisible();
    await expectReplaced(page);
}

async function signIn(page: Page, email: string, secret: string) {
    await page.locator('#email').fill(email);
    await page.locator('input[name="login[password]"]').fill(secret);
    await page.getByRole('button', {name: 'Sign In'}).click();
    await page.waitForLoadState('load');
}

test.describe('Customer account', () => {
    test('blocks invalid registration', async ({page}) => {
        await open(page, 'customer/account/create/');
        await page.getByRole('button', {name: 'Create an Account'}).click();
        await expect(page.locator('#firstname:invalid')).toHaveCount(1);
        await page.locator('#firstname').fill('Ada');
        await page.locator('#lastname').fill('Lovelace');
        await page.locator('#email_address').fill(uniqueEmail());
        await page.locator('#password').fill(password);
        await page.locator('#password-confirmation').fill(password + 'x');
        await page.getByRole('button', {name: 'Create an Account'}).click();
        await expect(page.locator('#password-confirmation:invalid')).toHaveCount(1);
        await expect(page).toHaveURL(/customer\/account\/create/);
    });

    test('registers, signs out, rejects a wrong password and signs in', async ({page}) => {
        const customer = await register(page);
        await signOut(page);
        await open(page, 'customer/account/login/');
        await signIn(page, customer.email, 'Wrong-passw0rd!');
        await expect(page.getByText('The account sign-in was incorrect')).toBeVisible();
        await signIn(page, customer.email, password);
        await expect(page).toHaveURL(/customer\/account/);
        await expect(page.locator('.box-information')).toContainText(customer.email);
        await expectReplaced(page);
    });

    test('keeps credential fields disabled until selected', async ({page}) => {
        await register(page);
        await open(page, 'customer/account/edit/');
        await expect(page.locator('#current-password')).toBeDisabled();
        await page.locator('#firstname').fill('Grace');
        await page.getByRole('button', {name: 'Save'}).click();
        await expect(page.getByText('You saved the account information.')).toBeVisible();
        await open(page, 'customer/account/edit/');
        await expect(page.locator('#firstname')).toHaveValue('Grace');
        await page.getByRole('checkbox', {name: 'Change Password'}).check();
        await expect(page.locator('#current-password')).toBeEnabled();
    });

    test('adds an address with a country dependent region', async ({page}) => {
        await register(page);
        await open(page, 'customer/address/new/');
        await page.locator('#country').selectOption('US');
        await expect(page.locator('#region_id')).toBeVisible();
        await page.locator('#country').selectOption('NL');
        await expect(page.locator('#region')).toBeVisible();
        await expect(page.locator('#region_id')).toBeHidden();
        await page.locator('#country').selectOption('US');
        await page.locator('#region_id').selectOption({label: 'California'});
        await page.locator('#telephone').fill('5551234567');
        await page.locator('#street_1').fill('1 Test Boulevard');
        await page.locator('#city').fill('Los Angeles');
        await page.locator('#zip').fill('90001');
        await page.getByRole('button', {name: 'Save Address'}).click();
        await expect(page.getByText('You saved the address.')).toBeVisible();
        await open(page, 'customer/address/');
        await expect(page.locator('.box-address-billing')).toContainText('1 Test Boulevard');
        await expect(page.locator('.box-address-billing')).toContainText('California');
    });

    test('places a guest order through Loki Checkout', async ({page}) => {
        await addToCart(page);
        await placeOrder(page, uniqueEmail());
        await expect(page.getByText(/Your order (number is|#)/)).toBeVisible();
    });

    test('shows an order in the account and reorders it', async ({page}) => {
        await register(page);
        await addToCart(page);
        await placeOrder(page);
        await open(page, 'sales/order/history/');
        await page.getByRole('link', {name: 'View Order'}).first().click();
        await expect(page.locator('.table-order-items')).toContainText('Mjölnir Replica');
        await expectReplaced(page);
        await page.getByRole('link', {name: 'Reorder'}).first().click();
        await openCart(page);
        await expect(cartRow(page, 'Mjölnir Replica')).toHaveCount(1);
    });
});
