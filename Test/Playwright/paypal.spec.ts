import {bootstrapFormKey, postAction} from '@loki/helper/request';
import type {APIRequestContext, Locator, Page} from '@playwright/test';
import {credentials, currentTheme, payAsBuyer, sandbox} from './helpers/paypal';
import {addToCart, expect, expectReplaced, open, test} from './helpers/storefront';

const express = {
    'payment/paypal_express/active': 1,
    'payment/paypal_express_bml/active': 1,
    'payment/paypal_express/visible_on_cart': 1,
    'payment/paypal_express/visible_on_product': 1,
    'paypal/general/merchant_country': 'US',
    'paypal/general/business_account': 'merchant@example.com',
    'paypal/wpp/api_authentication': 0,
    'paypal/wpp/sandbox_flag': 1,
};
const payflow = {
    'payment/payflowpro/active': 1,
    'payment/payflow_express/active': 1,
    'payment/payflow_express/visible_on_cart': 1,
    'payment/payflow_express/visible_on_product': 1,
};
const payflowCredentials = ['partner', 'vendor', 'user', 'pwd'].map(field => `payment/payflowpro/${field}`);

const variants = [
    {
        title: 'classic Express buttons',
        config: {...express, 'payment/paypal_express/in_context': 0},
        secrets: credentials,
        start: 'express',
        credit: true,
    },
    {
        title: 'in-context Express buttons',
        config: {...express, 'payment/paypal_express/in_context': 1},
        secrets: credentials,
        start: 'express',
        credit: false,
    },
    {
        title: 'Payflow Express buttons',
        config: {
            ...express,
            ...payflow,
            'payment/paypal_express/active': 0,
            'payment/paypal_express/in_context': 0,
        },
        secrets: [...credentials, ...payflowCredentials],
        start: 'payflowexpress',
        credit: false,
    },
];

const restored = {
    ...Object.fromEntries([...credentials, ...payflowCredentials].map(path => [path, null])),
    'paypal/general/merchant_country': null,
    'paypal/general/business_account': null,
    'payment/paypal_express/active': 0,
    'payment/paypal_express_bml/active': 0,
    'payment/paypal_express/in_context': 0,
    'payment/payflowpro/active': 0,
    'payment/payflow_express/active': 0,
    'carriers/freeshipping/active': 0,
};

async function expectStart(page: Page, control: Locator, start: string) {
    const requested = page.waitForRequest(request => request.url().includes(`/paypal/${start}/start/button/1`));
    await control.click();
    await requested;
}

test.describe('PayPal Express shortcuts', () => {
    let harness: APIRequestContext;
    let formKey: string;
    let theme: string;

    test.beforeAll(async ({playwright}, workerInfo) => {
        expect(workerInfo.config.workers, 'PayPal changes the whole shop: run with one worker').toBe(1);
        harness = await playwright.request.newContext({ignoreHTTPSErrors: true});
        formKey = await bootstrapFormKey(harness);
        theme = await currentTheme(harness);
    });

    test.afterAll(async () => {
        if (!theme) {
            return;
        }

        await postAction(harness, 'configure', {theme, config: restored}, formKey);
        await harness.dispose();
    });

    for (const variant of variants) {
        test.describe(variant.title, () => {
            test.beforeAll(async () => {
                await postAction(harness, 'configure', {
                    theme,
                    config: variant.config,
                    secure_config: Object.fromEntries(variant.secrets.map(path => [path, 'dummy'])),
                }, formKey);
            });

            test('adds the product and continues to PayPal from the product page', async ({page}) => {
                await open(page, 'loki-sample-mjolnir.html');
                const button = page.locator('#product_addtocart_form')
                    .getByRole('button', {name: 'Checkout with PayPal', exact: true});
                const added = page.waitForRequest(request => request.url().includes('/checkout/cart/add/'));
                await expectStart(page, button, variant.start);
                expect((await added).postData()).toContain('return_url');
                await page.waitForLoadState('load');
                await expectReplaced(page);
                await open(page, 'checkout/cart/');
                await expect(page.locator('#shopping-cart-table')).toContainText('Mjölnir Replica');
            });

            test('continues to PayPal from the cart page', async ({page}) => {
                await addToCart(page);
                await open(page, 'checkout/cart/');
                const main = page.locator('#maincontent');
                if (variant.credit) {
                    await expect(main.getByRole('link', {name: 'Checkout with PayPal Credit'}))
                        .toHaveAttribute('href', /\/paypal\/bml\/start\/button\/1/);
                }

                const link = main.getByRole('link', {name: 'Checkout with PayPal', exact: true});
                const prefetched: string[] = [];
                page.on('request', request => {
                    if (request.url().includes('/start/button/1')) {
                        prefetched.push(request.url());
                    }
                });
                await link.hover();
                await page.waitForTimeout(1500);
                expect(prefetched, 'hovering must not start a PayPal session').toEqual([]);
                await expectStart(page, link, variant.start);
            });

            test('continues to PayPal from the minicart', async ({page}) => {
                await addToCart(page);
                await open(page, '');
                await page.locator('.minicart-wrapper .showcart').click();
                const link = page.locator('#luma-minicart-content')
                    .getByRole('link', {name: 'Checkout with PayPal', exact: true});
                await expectStart(page, link, variant.start);
            });
        });
    }

    test.describe('returning from PayPal', () => {
        test.beforeAll(async () => {
            await postAction(harness, 'configure', {
                theme,
                config: {...express, 'payment/paypal_express/in_context': 0, 'carriers/freeshipping/active': 1},
                secure_config: Object.fromEntries(credentials.map(
                    (path, index) => [path, sandbox.api[index] || 'dummy']
                )),
            }, formKey);
        });

        test('returns to the cart when the review page is opened without a PayPal session', async ({page}) => {
            await addToCart(page);
            await page.goto('paypal/express/review/');
            await expect(page).toHaveURL(/checkout\/cart/);
            await expect(page.locator('.page.messages .message-error')).toBeVisible();
            await expectReplaced(page);
        });

        test('rejects canceling without a PayPal session', async ({page}) => {
            await addToCart(page);
            await page.goto('paypal/express/cancel/');
            await expect(page).toHaveURL(/checkout\/cart/);
            await expect(page.locator('.page.messages'))
                .toContainText('PayPal Express Checkout Token does not exist.');
            await expectReplaced(page);
        });

        test('returns to the cart after canceling at the PayPal sandbox', async ({page}) => {
            test.skip(!sandbox.api.every(Boolean), 'PAYPAL_NVI_API_* sandbox credentials are required');
            test.setTimeout(180000);
            await addToCart(page);
            await open(page, 'checkout/cart/');
            await page.locator('#maincontent').getByRole('link', {name: 'Checkout with PayPal', exact: true}).click();
            await page.waitForURL(/sandbox\.paypal\.com\/.*token=EC-/, {timeout: 60000});
            await page.goto(`${process.env.TEST_URL!.replace(/\/?$/, '/')}paypal/express/cancel/`);
            await expect(page).toHaveURL(/checkout\/cart/);
            await expect(page.locator('.page.messages')).toContainText('Express Checkout has been canceled.');
            await expectReplaced(page);
        });

        test('selects a shipping method and places a sandbox order', async ({page}) => {
            test.skip(!sandbox.api.every(Boolean), 'PAYPAL_NVI_API_* sandbox credentials are required');
            test.skip(!sandbox.email || !sandbox.password, 'PAYPAL_BUYER_EMAIL and _PASSWORD are required');
            test.setTimeout(300000);
            await addToCart(page);
            await open(page, 'checkout/cart/');
            await page.locator('#maincontent').getByRole('link', {name: 'Checkout with PayPal', exact: true}).click();
            await payAsBuyer(page);

            await expect(page).toHaveURL(/paypal\/express\/review/);
            await expectReplaced(page);
            await expect(page.locator('.box-order-shipping-address address')).not.toBeEmpty();
            const method = page.getByLabel('Shipping Method');
            const place = page.getByRole('button', {name: 'Place Order'});
            const update = page.getByRole('button', {name: 'Update Shipping Method'});
            for (const value of ['freeshipping_freeshipping', 'flatrate_flatrate']) {
                await method.selectOption(value);
                await expect(place).toBeDisabled();
                await update.click();
                await expect(page).toHaveURL(/paypal\/express\/review/);
                await expect(method).toHaveValue(value);
                await expect(place).toBeEnabled();
            }

            await expect(page.locator('#details-table tfoot')).toContainText('Grand Total');
            for (const agreement of await page.locator('#order-review-form input[type="checkbox"]').all()) {
                await place.click();
                await expect(page).toHaveURL(/paypal\/express\/review/);
                await agreement.check();
            }

            await place.click();
            await expect(page).toHaveURL(/checkout\/onepage\/success/, {timeout: 90000});
            await expectReplaced(page);
        });
    });
});
