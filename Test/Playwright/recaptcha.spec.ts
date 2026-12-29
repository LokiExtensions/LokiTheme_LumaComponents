import {bootstrapFormKey, postAction} from '@loki/helper/request';
import type {APIRequestContext, Page} from '@playwright/test';
import {expect, expectReplaced, open, password, register, test, uniqueEmail} from './helpers/storefront';

const siteKey = '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI';
const secretKey = '6LeIxAcTAAAAAGG-vFI1TnRWxMZNFuojJ4WifJWe';
const forms = {customer_login: 'recaptcha', contact: 'invisible', newsletter: 'invisible'};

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

async function postWithoutToken(page: Page, path: string, data: Record<string, string>) {
    const formKey = (await page.context().cookies()).find(cookie => cookie.name === 'form_key')?.value;
    expect(formKey, 'form key cookie').toBeTruthy();
    const response = await page.request.post(path, {form: {form_key: formKey!, ...data}, maxRedirects: 0});
    expect(response.status()).toBeLessThan(400);
}

const messages = (page: Page) => page.locator('.page.messages');

test.describe('reCAPTCHA', () => {
    let harness: APIRequestContext;
    let formKey: string;
    let theme: string;

    test.beforeAll(async ({playwright}, workerInfo) => {
        expect(workerInfo.config.workers, 'reCAPTCHA changes the whole shop: run with one worker').toBe(1);
        harness = await playwright.request.newContext({ignoreHTTPSErrors: true});
        formKey = await bootstrapFormKey(harness);
        theme = await currentTheme(harness);
        await configure(harness, formKey, theme, true);
    });

    test.afterAll(async () => {
        if (!theme) {
            return;
        }

        await configure(harness, formKey, theme, false);
        const response = await harness.get(`${process.env.TEST_URL!.replace(/\/?$/, '/')}customer/account/login/`);
        expect(response.status(), 'storefront after restoring reCAPTCHA').toBe(200);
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
        await expect(page.locator('#contact-form [data-loki-recaptcha] iframe[title="reCAPTCHA"]')).toHaveCount(1);
        await page.locator('#contact-form #name').fill('Ada');
        await page.locator('#contact-form #email').fill(uniqueEmail());
        await page.locator('#contact-form #comment').fill('Hello');
        const posted = page.waitForRequest(request => request.url().includes('contact/index/post'));
        await page.getByRole('button', {name: 'Submit'}).click();
        expect((await posted).postData()).toContain('g-recaptcha-response');
        await expect(page.getByText('Thanks for contacting us with your comments and questions.')).toBeVisible();
        await expectReplaced(page);
    });

    test('rejects a sign in without a token on the server', async ({page}) => {
        const customer = await register(page);
        await page.context().clearCookies();
        await open(page, 'customer/account/login/');
        await postWithoutToken(page, 'customer/account/loginPost/', {
            'login[username]': customer.email,
            'login[password]': password,
        });
        await open(page, 'customer/account/login/');
        await expect(messages(page)).toContainText(/reCAPTCHA/i);
        await page.goto('customer/account/');
        await expect(page).toHaveURL(/customer\/account\/login/);
    });

    test('rejects a contact request without a token on the server', async ({page}) => {
        await open(page, 'contact/');
        await postWithoutToken(page, 'contact/index/post/', {
            name: 'Ada', email: uniqueEmail(), comment: 'No token', hideit: '',
        });
        await open(page, 'contact/');
        await expect(messages(page)).toContainText(/reCAPTCHA/i);
        await expect(messages(page)).not.toContainText('Thanks for contacting us');
    });

    test('rejects a newsletter subscription without a token on the server', async ({page}) => {
        await open(page, 'contact/');
        await postWithoutToken(page, 'newsletter/subscriber/new/', {email: uniqueEmail()});
        await open(page, 'contact/');
        await expect(messages(page)).toContainText(/reCAPTCHA/i);
        await expect(messages(page)).not.toContainText('Thank you for your subscription');
    });
});
