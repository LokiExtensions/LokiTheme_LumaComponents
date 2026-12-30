import {bootstrapFormKey, postAction} from '@loki/helper/request';
import type {APIRequestContext, Page} from '@playwright/test';
import {credentials, currentTheme, payAsBuyer, sandbox} from './helpers/paypal';
import {addToCart, expect, expectReplaced, open, register, test} from './helpers/storefront';

const express = {
    'payment/paypal_express/active': 1,
    'payment/paypal_express/in_context': 0,
    'payment/paypal_express/visible_on_cart': 1,
    'payment/paypal_express/visible_on_product': 1,
    'payment/paypal_express/allow_ba_signup': 'ask',
    'payment/paypal_billing_agreement/active': 1,
    'payment/paypal_billing_agreement/allow_billing_agreement_wizard': 1,
    'paypal/general/merchant_country': 'US',
    'paypal/general/business_account': 'merchant@example.com',
    'paypal/wpp/api_authentication': 0,
    'paypal/wpp/sandbox_flag': 1,
    'carriers/freeshipping/active': 1,
};

const restored = {
    ...Object.fromEntries(Object.keys(express).map(path => [path, null])),
    ...Object.fromEntries(credentials.map(path => [path, null])),
};

const question = 'Would you like to sign a billing agreement to streamline further purchases with PayPal?';

function answer(page: Page, accept: boolean) {
    const messages: string[] = [];
    page.once('dialog', dialog => {
        messages.push(dialog.message());
        return accept ? dialog.accept() : dialog.dismiss();
    });
    return messages;
}

const startRequest = (page: Page) => page.waitForRequest(
    request => request.url().includes('/paypal/express/start/button/1')
);

test.describe('PayPal billing agreements', () => {
    let harness: APIRequestContext;
    let formKey: string;
    let theme: string;

    test.beforeAll(async ({playwright}, workerInfo) => {
        expect(workerInfo.config.workers, 'PayPal changes the whole shop: run with one worker').toBe(1);
        harness = await playwright.request.newContext({ignoreHTTPSErrors: true});
        formKey = await bootstrapFormKey(harness);
        theme = await currentTheme(harness);
        await postAction(harness, 'configure', {
            theme,
            config: express,
            secure_config: Object.fromEntries(credentials.map(
                (path, index) => [path, sandbox.api[index] || 'dummy']
            )),
        }, formKey);
    });

    test.afterAll(async () => {
        if (!theme) {
            return;
        }

        await postAction(harness, 'configure', {theme, config: restored}, formKey);
        await harness.dispose();
    });

    for (const accept of [true, false]) {
        test(`asks a customer on the cart page and ${accept ? 'requests' : 'skips'} the agreement`, async ({page}) => {
            await register(page);
            await addToCart(page);
            await open(page, 'checkout/cart/');
            const asked = answer(page, accept);
            const started = startRequest(page);
            await page.locator('#maincontent').getByRole('link', {name: 'Checkout with PayPal', exact: true}).click();
            expect((await started).url().includes('paypal_ec_create_ba=1')).toBe(accept);
            expect(asked).toEqual([question]);
        });
    }

    test('asks a customer on the product page before adding to the cart', async ({page}) => {
        await register(page);
        await open(page, 'loki-sample-mjolnir.html');
        const asked = answer(page, true);
        const started = startRequest(page);
        await page.locator('#product_addtocart_form')
            .getByRole('button', {name: 'Checkout with PayPal', exact: true}).click();
        expect((await started).url()).toContain('paypal_ec_create_ba=1');
        expect(asked).toEqual([question]);
    });

    test('does not ask a guest', async ({page}) => {
        await addToCart(page);
        await open(page, 'checkout/cart/');
        const asked = answer(page, true);
        const started = startRequest(page);
        await page.locator('#maincontent').getByRole('link', {name: 'Checkout with PayPal', exact: true}).click();
        expect((await started).url()).not.toContain('paypal_ec_create_ba');
        expect(asked).toEqual([]);
    });

    test('signs an agreement with a sandbox order, shows it and cancels it', async ({page}) => {
        test.skip(!sandbox.api.every(Boolean), 'PAYPAL_NVI_API_* sandbox credentials are required');
        test.skip(!sandbox.email || !sandbox.password, 'PAYPAL_BUYER_EMAIL and _PASSWORD are required');
        test.setTimeout(300000);
        await register(page);
        await open(page, 'paypal/billing_agreement/');
        await expect(page.locator('#maincontent')).toContainText('There are no billing agreements yet.');

        await addToCart(page);
        await open(page, 'checkout/cart/');
        answer(page, true);
        await page.locator('#maincontent').getByRole('link', {name: 'Checkout with PayPal', exact: true}).click();
        await payAsBuyer(page);
        await expect(page).toHaveURL(/paypal\/express\/review/);
        await page.getByLabel('Shipping Method').selectOption('freeshipping_freeshipping');
        await page.getByRole('button', {name: 'Update Shipping Method'}).click();
        await expect(page.getByRole('button', {name: 'Place Order'})).toBeEnabled();
        await page.getByRole('button', {name: 'Place Order'}).click();
        await expect(page).toHaveURL(/checkout\/onepage\/success/, {timeout: 90000});
        await expectReplaced(page);

        const success = page.locator('#maincontent p').filter({hasText: 'Your billing agreement # is:'});
        await success.getByRole('link').click();
        await expect(page).toHaveURL(/paypal\/billing_agreement\/view/);
        await expectReplaced(page);
        const information = page.locator('.table-billing-agreements-view');
        await expect(information).toContainText('Active');
        const reference = (await information.locator('td.id').innerText()).trim();
        await expect(page.locator('.table-billing-agreements-related tbody tr')).toHaveCount(1);

        await page.locator('.block-collapsible-nav').getByRole('link', {name: 'Billing Agreements'}).click();
        await expectReplaced(page);
        const row = page.locator('#billing-agreements tbody tr').filter({hasText: reference});
        await row.getByRole('link', {name: 'View'}).click();
        await page.locator('.billing-agreement-cancel summary').click();
        await page.getByRole('link', {name: 'Cancel Billing Agreement'}).click();
        await expect(page.locator('.page.messages'))
            .toContainText(`The billing agreement "${reference}" has been canceled.`);
        await expectReplaced(page);
        await expect(information).toContainText('Canceled');
        await expect(page.locator('.billing-agreement-cancel')).toHaveCount(0);
    });

    test('sends the account page form to PayPal to create an agreement', async ({page}) => {
        test.skip(!sandbox.api.every(Boolean), 'PAYPAL_NVI_API_* sandbox credentials are required');
        test.setTimeout(180000);
        await register(page);
        await open(page, 'paypal/billing_agreement/');
        await page.locator('#payment_method').selectOption('paypal_billing_agreement');
        await page.locator('.form-new-agreement button').click();
        await page.waitForURL(/sandbox\.paypal\.com\/.*cmd=_customer-billing-agreement&token=BA-/, {timeout: 60000});
    });
});
