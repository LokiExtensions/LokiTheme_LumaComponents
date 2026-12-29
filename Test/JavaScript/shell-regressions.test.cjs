const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {JSDOM} = require('jsdom');

const root = join(__dirname, '../../view/frontend/templates');
const read = file => readFileSync(join(root, file), 'utf8');

function page(body, file, setup = () => {}) {
    const dom = new JSDOM('<!doctype html><body>' + body + '</body>', {
        url: 'https://shop.test/page',
        runScripts: 'outside-only'
    });
    const {window} = dom;
    let factory;
    window.Alpine = {data: (_, value) => {factory = value;}, effect: callback => callback()};
    setup(window);
    window.eval(read(file).match(/<script>([\s\S]*?)<\/script>/)[1].replace(/<\?=[\s\S]*?\?>/g, 'translation'));
    window.document.dispatchEvent(new window.Event('alpine:init'));
    return {window, document: window.document, factory};
}

test('an open minicart carries the active class that the theme needs to show the panel', () => {
    const {factory} = page('', 'script/component/cart/minicart.phtml');
    const cart = factory();
    assert.equal(cart.wrapperClass, '');
    cart.toggle();
    assert.equal(cart.wrapperClass, 'active');
    assert.match(read('cart/minicart.phtml'), /class="minicart-wrapper"[^>]*:class="wrapperClass"/);
});

const notice = '<div id="notice-cookie-block" data-cookie-value=\'{"1":1}\' data-cookie-lifetime="60">'
    + '<button id="btn-cookie-allow">Allow</button></div>';

function cookiePage(allowed) {
    const stored = [];
    const result = page(notice, 'script/component/cookie-notice.phtml', window => {
        window.MageCookies = {isAllowedSaving: () => allowed, set: (...args) => stored.push(args)};
    });
    result.block = result.document.getElementById('notice-cookie-block');
    result.stored = stored;
    return result;
}

test('a consented visitor does not see the cookie notice again', () => {
    assert.equal(cookiePage({1: 1}).block.style.display, 'none');
});

test('consent is stored and hides the cookie notice', () => {
    const {window, document, block, stored} = cookiePage(undefined);
    assert.equal(block.style.display, 'block');
    document.getElementById('btn-cookie-allow').dispatchEvent(new window.MouseEvent('click'));
    assert.equal(stored[0][0], 'user_allowed_save_cookie');
    assert.equal(block.style.display, 'none');
});

test('logging out removes the customer name from the document', async () => {
    let customer = {fullname: 'Zelda Lovelace'};
    let effect;
    const {document, factory} = page(
        '<ul><li class="greet welcome"><span class="logged-in"></span></li></ul>',
        'script/component/top-links.phtml',
        window => {window.Alpine.effect = callback => {effect = callback;};}
    );
    document.defaultView.Alpine.store = () => ({
        lumaPrivacy: true,
        data: {customer},
        get: async () => ({fullname: 'Zelda Lovelace'})
    });
    const links = factory();
    links.$el = document.querySelector('ul');
    links.init();
    effect();
    customer = undefined;
    effect();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(document.querySelector('.logged-in').textContent, '');
});

test('gift messages resolve the guest cart id once and never for customers', () => {
    const template = read('gift-message/cart.phtml');
    assert.equal(template.match(/getGuestCartId\(\)/g).length, 1);
    assert.match(template, /empty\(\$config\['isCustomerLoggedIn'\]\);\n[^\n]*\$isGuest \? [^\n]*getGuestCartId\(\) : '';/);
    assert.ok(template.indexOf('getGuestCartId()') < template.indexOf('foreach ($targets'));
    assert.match(template, /data-cart="<\?= \$escaper->escapeHtmlAttr\(\$guestCartId\) \?>"/);
});
