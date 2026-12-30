import {expect} from './storefront';
import type {APIRequestContext, Page} from '@playwright/test';

export const credentials = ['api_username', 'api_password', 'api_signature'].map(field => `paypal/wpp/${field}`);

export const sandbox = {
    api: ['PAYPAL_NVI_API_USERNAME', 'PAYPAL_NVI_API_PASSWORD', 'PAYPAL_NVI_API_SIGNATURE']
        .map(name => process.env[name] || ''),
    email: process.env.PAYPAL_BUYER_EMAIL || '',
    password: process.env.PAYPAL_BUYER_PASSWORD || '',
};

export async function currentTheme(request: APIRequestContext) {
    const html = await (await request.get(process.env.TEST_URL!)).text();
    const theme = html.match(/\/static\/(?:version\d+\/)?frontend\/([^/]+\/[^/]+)\//)?.[1];
    expect(theme, 'active storefront theme').toBeTruthy();
    return theme!;
}

export async function payAsBuyer(page: Page) {
    await page.waitForURL(/sandbox\.paypal\.com\/.*token=EC-/, {timeout: 60000});
    await page.locator('#email').fill(sandbox.email);
    const next = page.locator('#btnNext');
    const password = page.locator('#password');
    await expect(next.or(password).first()).toBeVisible({timeout: 30000});
    if (await next.isVisible()) {
        await next.click();
    }

    await password.waitFor({state: 'visible', timeout: 30000});
    await password.fill(sandbox.password);
    await page.locator('#btnLogin').click();
    const pay = page.locator('[data-id="payment-submit-btn"]').first();
    await pay.waitFor({state: 'visible', timeout: 90000});
    await pay.click();
    await page.waitForURL(url => !url.hostname.endsWith('paypal.com'), {timeout: 90000});
}
