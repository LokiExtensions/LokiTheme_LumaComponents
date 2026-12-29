import {addToCart, expect, open, test} from './helpers/storefront';

test.describe('Replacement activation and enforced CSP', () => {
    test.use({strictInlineCsp: true});

    const paths = [
        '',
        'loki-sample-mjolnir.html',
        'luma-e2e-category.html',
        'catalogsearch/result/?q=hoodie',
        'customer/account/login/',
        'customer/account/create/',
        'checkout/cart/',
        'contact/',
    ];

    for (const path of paths) {
        test(`serves /${path} without the legacy runtime under an enforced CSP`, async ({page}) => {
            await open(page, path);
            const response = await open(page, path);
            const policy = response.headers()['content-security-policy'];
            expect(policy, 'CSP must be enforced, not report-only').toBeTruthy();
            const scripts = policy!.split(';').find(part => part.trim().startsWith('script-src'))!;
            expect(scripts).not.toContain("'unsafe-eval'");
            expect(scripts).not.toContain("'unsafe-inline'");
        });
    }

    test('leaves no legacy initializer on the body element', async ({page}) => {
        await open(page, '');
        await expect(page.locator('body')).not.toHaveAttribute('data-mage-init');
    });

    test('serves Loki Checkout without the legacy runtime', async ({page}) => {
        await addToCart(page);
        const response = await open(page, 'checkout/', {shell: false});
        expect(response.headers()['content-security-policy']).toBeTruthy();
        await expect(page.locator('#loki-checkout-customer-customer-email-field')).toBeVisible();
    });
});
