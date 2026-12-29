import {expect, expectReplaced, open, password, test, uniqueEmail} from './helpers/storefront';
import type {Page} from '@playwright/test';

async function fillRegistration(page: Page) {
    await open(page, 'customer/account/create/');
    await page.locator('#firstname').fill('Ada');
    await page.locator('#lastname').fill('Lovelace');
    await page.locator('#email_address').fill(uniqueEmail());
    await page.locator('#password').fill(password);
    await page.locator('#password-confirmation').fill(password);
}

async function createAccount(page: Page) {
    await page.getByRole('button', {name: 'Create an Account'}).click();
    await expect(page.getByText('Thank you for registering with')).toBeVisible();
    await expectReplaced(page);
}

test.describe('Date of birth and password widgets', () => {
    test('picks a date of birth and keeps it on the account', async ({page}) => {
        await fillRegistration(page);
        const picker = page.locator('#dob');
        await expect(picker).toHaveAttribute('type', 'date');
        await picker.fill('1990-05-17');
        await createAccount(page);

        await open(page, 'customer/account/edit/');
        await expect(picker).toHaveValue('1990-05-17');
        await picker.fill('1991-12-03');
        await page.getByRole('button', {name: 'Save'}).click();
        await expect(page.getByText('You saved the account information.')).toBeVisible();
        await open(page, 'customer/account/edit/');
        await expect(picker).toHaveValue('1991-12-03');
    });

    test('rejects a date of birth in the future', async ({page}) => {
        await fillRegistration(page);
        await page.locator('#dob').fill('2999-01-01');
        await page.getByRole('button', {name: 'Create an Account'}).click();
        await expect(page.locator('#dob:invalid')).toHaveCount(1);
        await expect(page).toHaveURL(/customer\/account\/create/);
    });

    test('rates the password strength and explains the requirements', async ({page}) => {
        await open(page, 'customer/account/create/');
        const input = page.locator('#password');
        const rating = page.locator('[data-role="password-strength-meter-label"]');
        await expect(rating).toHaveText('No Password');

        await input.fill('abc');
        await expect(rating).toHaveText('Weak');
        await expect(page.getByText(/Minimum length of this field must be equal or greater than 8/)).toBeVisible();

        await input.fill('abcdefghij');
        await expect(page.getByText(/Minimum of different classes of characters in password is 3/)).toBeVisible();

        await input.fill('Vq7#mZ2!pLx9@tRw4');
        await expect(rating).toHaveText(/^(Strong|Very Strong)$/);
        await expect(page.getByText(/Minimum (length|of different classes)/)).toBeHidden();
        expect(await input.evaluate((field: HTMLInputElement) => field.validity.valid)).toBe(true);
    });

    test('shows and hides the typed passwords', async ({page}) => {
        await open(page, 'customer/account/create/');
        const fields = [page.locator('#password'), page.locator('#password-confirmation')];
        const toggle = page.getByRole('checkbox', {name: 'Show Password'});
        for (const field of fields) {
            await expect(field).toHaveAttribute('type', 'password');
        }

        await toggle.check();
        for (const field of fields) {
            await expect(field).toHaveAttribute('type', 'text');
        }

        await toggle.uncheck();
        for (const field of fields) {
            await expect(field).toHaveAttribute('type', 'password');
        }
    });
});
