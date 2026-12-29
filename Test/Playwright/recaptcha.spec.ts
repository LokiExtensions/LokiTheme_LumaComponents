import {bootstrapFormKey, postAction} from '@loki/helper/request';
import type {APIRequestContext, Page} from '@playwright/test';
import {expect, expectReplaced, open, password, register, test, uniqueEmail} from './helpers/storefront';

const siteKey = '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI';
const secretKey = '6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe';
const forms = {customer_login: 'recaptcha', contact: 'invisible'};

async function currentTheme(request: APIRequestContext) {
    const html = await (await request.get(process.env.TEST_URL!)).text();
    const theme = html.match(/\/static\/(?:version\d+\/)?frontend\/([^/]+\/[^/]+)\//)?.[1];
    expect(theme, 'active storefront theme').toBeTruthy();
    return theme!;
}

async function configure(request: APIRequestContext, formKey: string, theme: string, enabled: boolean) {
    const settings: Record<string, unknown> = {
        theme,
        config: Object.fromEntries(Object.entries(forms).map(
            ([form, type]) => [`recaptcha_frontend/type_for/${form}`, enabled ? type : null]
        )),
    };

    if (enabled) {
        settings.secure_config = Object.fromEntries(['recaptcha', 'invisible'].flatMap(type => [
            [`recaptcha_frontend/type_${type}/public_key`, siteKey],
            [`recaptcha_frontend/type_${type}/private_key`, secretKey],
        ]));
    }

    await postAction(request, 'configure', settings, formKey);
}

async function fillLogin(page: Page, email: string) {
    await open(page, 'customer/account/login/');
    await page.locator('#email').fill(email);
    await page.locator('input[name="login[password]"]').fill(password);
}

test.describe('reCAPTCHA', () => {
    let harness: APIRequestContext;
    let formKey: string;
    let theme: string;

    test.beforeAll(async ({playwright}) => {
        harness = await playwright.request.newContext({ignoreHTTPSErrors: true});
        formKey = await bootstrapFormKey(harness);
        theme = await currentTheme(harness);
        await configure(harness, formKey, theme, true);
    });

    test.afterAll(async () => {
        await configure(harness, formKey, theme, false);
        await harness.dispose();
    });

    test('requires the checkbox before signing in', async ({page}) => {
        const customer = await register(page);
        await page.context().clearCookies();
        await fillLogin(page, customer.email);
        const widget = page.frameLocator('form.form-login iframe[title="reCAPTCHA"]');
        const anchor = widget.locator('#recaptcha-anchor');
        await expect(anchor).toBeVisible();

        await page.getByRole('button', {name: 'Sign In'}).click();
        await expect(page.getByText('Please complete the reCAPTCHA.')).toBeVisible();
        await expect(page).toHaveURL(/customer\/account\/login/);

        await anchor.click();
        await expect(anchor).toHaveAttribute('aria-checked', 'true');
        await page.getByRole('button', {name: 'Sign In'}).click();
        await expect(page.locator('.box-information')).toContainText(customer.email);
        await expectReplaced(page);
    });

    test('sends the contact form after the invisible check', async ({page}) => {
        await open(page, 'contact/');
        await expect(page.locator('#contact-form [data-loki-recaptcha] iframe')).toHaveCount(1);
        await page.locator('#contact-form #name').fill('Ada');
        await page.locator('#contact-form #email').fill(uniqueEmail());
        await page.locator('#contact-form #comment').fill('Hello');
        const posted = page.waitForRequest(request => request.url().includes('contact/index/post'));
        await page.getByRole('button', {name: 'Submit'}).click();
        expect((await posted).postData()).toContain('g-recaptcha-response');
        await expect(page.getByText('Thanks for contacting us with your comments and questions.')).toBeVisible();
        await expectReplaced(page);
    });
});
