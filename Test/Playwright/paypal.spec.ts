import {bootstrapFormKey, postAction} from '@loki/helper/request';
import type {APIRequestContext, Locator, Page} from '@playwright/test';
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
const credentials = ['api_username', 'api_password', 'api_signature'].map(field => `paypal/wpp/${field}`);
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
};

async function currentTheme(request: APIRequestContext) {
    const html = await (await request.get(process.env.TEST_URL!)).text();
    const theme = html.match(/\/static\/(?:version\d+\/)?frontend\/([^/]+\/[^/]+)\//)?.[1];
    expect(theme, 'active storefront theme').toBeTruthy();
    return theme!;
}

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

                await expectStart(
                    page,
                    main.getByRole('link', {name: 'Checkout with PayPal', exact: true}),
                    variant.start
                );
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
});
