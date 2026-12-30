import type {Page} from '@playwright/test';
import {
    addToCart,
    expect,
    expectReplaced,
    fullPageCacheIgnoresVaryCookie,
    ignoredVaryCookieReason,
    open,
    openCart,
    forgetSession,
    register,
    test,
    uniqueEmail,
} from './helpers/storefront';

async function openSecondStore(page: Page, baseURL: string, path: string) {
    await page.context().addCookies([{name: 'store', value: 'luma_second', url: baseURL}]);
    await open(page, path);
}

async function fillContactForm(page: Page) {
    await page.locator('#contact-form #name').fill('Ada Lovelace');
    await page.locator('#contact-form #email').fill(uniqueEmail());
    await page.locator('#contact-form #comment').fill('Hello from the browser suite.');
}

test.describe('Contact, CAPTCHA, cookie consent, password reset and gift messages', () => {
    test('validates and submits the contact form', async ({page}) => {
        await open(page, 'contact/');
        await page.getByRole('button', {name: 'Submit'}).click();
        await expect(page.locator('#contact-form #name:invalid')).toHaveCount(1);
        await fillContactForm(page);
        await page.getByRole('button', {name: 'Submit'}).click();
        await expect(page.getByText('Thanks for contacting us with your comments and questions.')).toBeVisible();
        await expectReplaced(page);
    });

    test('reloads the CAPTCHA and rejects a wrong answer', async ({page, baseURL}) => {
        await openSecondStore(page, baseURL!, 'contact/');
        const image = page.locator('#contact-form .captcha-img');
        await expect(image).toBeVisible();
        await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
            .toBeGreaterThan(0);
        const first = (await image.getAttribute('src'))!;
        await page.locator('#contact-form .captcha-reload').click();
        await expect(image).not.toHaveAttribute('src', first);

        await fillContactForm(page);
        await page.locator('#contact-form input[name="captcha[contact_us]"]').fill('wrong');
        await page.getByRole('button', {name: 'Submit'}).click();
        await expect(page.getByText('Incorrect CAPTCHA')).toBeVisible();
    });

    test('remembers cookie consent', async ({page, baseURL}) => {
        test.skip(fullPageCacheIgnoresVaryCookie, ignoredVaryCookieReason);
        await open(page, '');
        await page.locator('#switcher-language-trigger').first().click();
        await page.locator('.switcher-language a', {hasText: 'Luma Second'}).first().click();
        const notice = page.locator('#notice-cookie-block');
        await expect(notice).toBeVisible();
        await notice.getByRole('button', {name: 'Allow Cookies'}).click();
        await expect(notice).toBeHidden();
        await open(page, '');
        await expect(notice).toBeHidden();
        expect((await page.context().cookies()).map(cookie => cookie.name)).toContain('user_allowed_save_cookie');
    });

    test('requests a password reset', async ({page}) => {
        const customer = await register(page);
        await forgetSession(page);
        await open(page, 'customer/account/forgotpassword/');
        await page.getByRole('button', {name: 'Reset My Password'}).click();
        await expect(page.locator('#email_address:invalid')).toHaveCount(1);
        await page.locator('#email_address').fill(customer.email);
        await page.getByRole('button', {name: 'Reset My Password'}).click();
        await expect(page.getByText(/If there is an account associated with/)).toBeVisible();
        await expectReplaced(page);
    });

    test('rejects an invalid password reset link', async ({page}) => {
        await open(page, 'customer/account/createPassword/?token=invalid');
        await expect(page.getByText('Your password reset link has expired.')).toBeVisible();
    });

    test('saves and removes a gift message for the order', async ({page}) => {
        await addToCart(page);
        await openCart(page);
        const options = page.locator('details.gift-options');
        await options.locator('summary').click();
        const form = options.locator('form.luma-gift-message[data-item=""]');
        await form.getByLabel('From').fill('Ada');
        await form.getByLabel('To').fill('Grace');
        await form.getByLabel('Message').fill('Enjoy your gift');
        await form.getByRole('button', {name: 'Update'}).click();
        await expect(form.getByRole('status')).toHaveText('Your gift message has been saved.');
        await openCart(page);
        await options.locator('summary').click();
        await expect(form.getByLabel('Message')).toHaveValue('Enjoy your gift');
        const removed = page.waitForResponse(response => response.url().includes('gift-message'));
        await form.getByRole('button', {name: 'Remove'}).click();
        expect((await removed).status()).toBeLessThan(400);
        await openCart(page);
        await options.locator('summary').click();
        await expect(form.getByLabel('Message')).toHaveValue('');
    });
});
