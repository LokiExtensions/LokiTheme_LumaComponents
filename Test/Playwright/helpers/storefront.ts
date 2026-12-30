import {existsSync, readFileSync} from 'node:fs';
import {test as base, expect, ExtendedPage} from '@loki/test';
import type {Page} from '@playwright/test';

export {expect};
export type {ExtendedPage};

const browserTransitionNoise = /ViewTransition opt-in disabled|Transition was (aborted|skipped)/;

type Fixtures = {cspViolations: string[], pageErrors: string[]};

export const test = base.extend<Fixtures, {compiledStylesheets: void}>({
    // Developer mode compiles a stylesheet on its first request, which blocks rendering longer than assertions wait
    compiledStylesheets: [async ({playwright}, use) => {
        const request = await playwright.request.newContext({ignoreHTTPSErrors: true});
        for (const path of ['', '?___store=luma_second']) {
            const html = await (await request.get(new URL(path, process.env.TEST_URL).href)).text();
            for (const [, href] of html.matchAll(/href="([^"]+\.css)"/g)) {
                const stylesheet = await request.get(href);
                expect(stylesheet.status(), `HTTP status of ${href}`).toBe(200);
            }
        }
        await request.dispose();
        await use();
    }, {scope: 'worker', auto: true}],

    pageErrors: [async ({page, context}, use) => {
        const errors: string[] = [];
        page.setCatchErrors(false);
        const watch = (opened: Page) => opened.on('pageerror', error => {
            if (!browserTransitionNoise.test(error.message) && !opened.url().includes('.paypal.com/')) {
                errors.push(`${new URL(opened.url()).pathname}: ${error.message.slice(0, 300)}`);
            }
        });
        watch(page);
        context.on('page', watch);
        await use(errors);
        expect([...new Set(errors)], 'uncaught page errors').toEqual([]);
    }, {auto: true}],

    cspViolations: [async ({context}, use) => {
        const violations: string[] = [];
        await context.exposeBinding('__reportCspViolation', (_source, violation: string) => {
            violations.push(violation);
        });
        await context.addInitScript(() => {
            if (/(^|\.)(google\.com|recaptcha\.net|paypal\.com)$/.test(location.hostname)) {
                return;
            }

            document.addEventListener('securitypolicyviolation', event => {
                (window as any).__reportCspViolation(
                    `${event.disposition} ${event.violatedDirective} ${event.blockedURI} ${location.pathname}`
                );
            });
        });
        await use(violations);
        expect([...new Set(violations)], 'Content Security Policy violations').toEqual([]);
    }, {auto: true}],
});

export async function expectReplaced(page: Page, {shell = true} = {}) {
    await page.waitForLoadState('load');
    await expect(
        page.locator(
            'script[src*="requirejs"], script[type="text/x-magento-init"], [data-mage-init]:not(body), [data-bind]'
        ),
        'replacement mode must be active: no legacy runtime markers'
    ).toHaveCount(0);
    const legacyGlobals = await page.evaluate(
        () => ['require', 'requirejs', 'define', 'jQuery', 'ko'].filter(name => name in window)
    );
    expect(legacyGlobals, 'replacement mode must be active: no legacy globals').toEqual([]);
    if (shell) {
        await expect(page.locator('[x-data="LumaMiniCart"]'), 'replacement minicart marker').toHaveCount(1);
    }
}

export async function open(page: Page, path: string, {shell = true, status = 200} = {}) {
    const response = await page.goto(path);
    expect(response?.status(), `HTTP status of ${path}`).toBe(status);
    await expectReplaced(page, {shell});
    return response!;
}

export const uniqueEmail = () => `luma-e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

export const password = 'Luma-E2E-Passw0rd!';

export async function register(page: Page, firstname = 'Ada') {
    const email = uniqueEmail();
    await open(page, 'customer/account/create/');
    await page.locator('#firstname').fill(firstname);
    await page.locator('#lastname').fill('Lovelace');
    await page.locator('#email_address').fill(email);
    await page.locator('#password').fill(password);
    await page.locator('#password-confirmation').fill(password);
    await page.getByRole('button', {name: 'Create an Account'}).click();
    await expect(page.getByText('Thank you for registering with')).toBeVisible();
    await expectReplaced(page);
    return {email, firstname, lastname: 'Lovelace'};
}

// Leaving the page first cancels pending requests, whose late responses would restore the session cookie
export async function forgetSession(page: Page) {
    await page.goto('about:blank');
    await page.context().clearCookies();
}

export async function submitAddToCart(page: Page) {
    const added = page.waitForResponse(
        response => response.url().includes('/checkout/cart/add/') && response.request().method() === 'POST'
    );
    await page.locator('#product-addtocart-button').click();
    expect((await added).status()).toBeLessThan(400);
    await page.waitForLoadState('load');
}

export async function addToCart(page: Page, urlKey = 'loki-sample-mjolnir', quantity = 1) {
    await open(page, `${urlKey}.html`);
    await page.locator('#qty').fill(String(quantity));
    await submitAddToCart(page);
}

export const cartRow = (page: Page, name: string) =>
    page.locator('#shopping-cart-table tbody.cart.item').filter({hasText: name});

export async function openCart(page: Page) {
    await open(page, 'checkout/cart/');
}

export async function signInShippedCustomer(page: Page) {
    await open(page, 'customer/account/login/');
    await page.locator('#email').fill('luma-e2e-shipped@example.com');
    await page.locator('input[name="login[password]"]').fill(password);
    await page.getByRole('button', {name: 'Sign In'}).click();
    await expect(page.locator('.box-information')).toBeVisible();
}

export async function chooseHoodieOptions(page: Page) {
    await open(page, 'loki-sample-spider-man-hoodie.html');
    const selects = page.locator('#product_addtocart_form select.super-attribute-select');
    await expect(selects).toHaveCount(2);
    for (const select of await selects.all()) {
        await expect(select).toBeEnabled();
        await select.selectOption({index: 1});
    }

    return (await selects.locator('option:checked').allInnerTexts()).map(label => label.trim());
}

export const fullPageCacheIgnoresVaryCookie = detectIgnoredVaryCookie();
export const ignoredVaryCookieReason = 'Magento 2.4.8 up to 2.4.8-p5 looks up built-in full page cache entries without '
    + 'the X-Magento-Vary cookie (fixed in 2.4.9), so visitors get pages cached with default settings';

function detectIgnoredVaryCookie(): boolean {
    const root = process.env.MAGENTO_ROOT;
    const pageCache = ['magento', 'mage-os']
        .map(vendor => `${root}/vendor/${vendor}/module-page-cache`)
        .find(path => existsSync(path));
    if (!root || !pageCache) {
        return false;
    }

    const read = (path: string) => readFileSync(path, 'utf8');

    const preference = 'preference for="Magento\\Framework\\App\\PageCache\\IdentifierInterface"';

    return read(`${pageCache}/etc/di.xml`).includes(preference)
        && !read(`${pageCache}/Model/App/Request/Http/IdentifierForSave.php`).includes('COOKIE_VARY_STRING')
        && /'full_page' => 1\b/.test(read(`${root}/app/etc/env.php`));
}
