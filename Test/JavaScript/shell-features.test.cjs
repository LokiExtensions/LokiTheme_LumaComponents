const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {JSDOM} = require('jsdom');

const root = join(__dirname, '../../view/frontend/templates');

function source(file) {
    return readFileSync(join(root, file), 'utf8')
        .match(/<script>([\s\S]*?)<\/script>/)[1]
        .replace(/<\?=[\s\S]*?\?>/g, 'translation');
}

function page(body, scripts, setup = () => {}) {
    const dom = new JSDOM('<!doctype html><body>' + body + '</body>', {
        url: 'https://shop.test/page',
        runScripts: 'outside-only'
    });
    const {window} = dom;
    const posted = [];
    window.LOKI_FORM_KEY = 'fresh';
    window.HTMLFormElement.prototype.submit = function () {
        posted.push({action: this.getAttribute('action'), data: Object.fromEntries(new window.FormData(this))});
    };
    window.HTMLElement.prototype.scrollIntoView = () => {};
    setup(window);
    scripts.forEach(file => window.eval(source(file)));
    return {window, document: window.document, posted};
}

const click = (window, element) => element.dispatchEvent(new window.MouseEvent('click', {bubbles: true, cancelable: true}));
const dataPost = 'script/function/data-post.phtml';
const storefront = 'script/component/storefront.phtml';
const tick = () => new Promise(resolve => setImmediate(resolve));

test('wishlist remove links post once through the global handler', () => {
    const {window, document, posted} = page(
        '<a href="#" data-post-remove=\'{"action":"https://shop.test/wishlist/index/remove","data":{"item":"5"}}\'><span>x</span></a>',
        [dataPost]
    );
    click(window, document.querySelector('span'));
    assert.equal(posted.length, 1);
    assert.equal(posted[0].data.item, '5');
    assert.equal(posted[0].data.form_key, 'fresh');
});

test('handled component clicks are not posted twice but shared wishlist links still post', () => {
    const post = '{"action":"https://shop.test/wishlist/index/add","data":{"product":"1"}}';
    const {window, document, posted} = page(
        '<a id="handled" href="#" data-post=\'' + post + '\'>a</a>'
        + '<a id="wishlist-shared-item-3" href="#" data-post=\'' + post + '\'>b</a>',
        [dataPost]
    );
    document.querySelectorAll('a').forEach(a => a.addEventListener('click', event => event.preventDefault()));
    click(window, document.getElementById('handled'));
    click(window, document.getElementById('wishlist-shared-item-3'));
    assert.equal(posted.length, 1);
});

test('add to wishlist on a product page includes the selected options and quantity', () => {
    const {window, document, posted} = page(
        '<div class="product-info-main">'
        + '<form id="product_addtocart_form"><input name="product" value="9"><input name="form_key" value="old">'
        + '<input name="qty" value="4"><select name="super_attribute[93]"><option value="50" selected>Red</option></select></form>'
        + '<a href="#" data-action="add-to-wishlist" data-post=\'{"action":"https://shop.test/wishlist/index/add","data":{"product":"1"}}\'>w</a>'
        + '</div>',
        [dataPost]
    );
    click(window, document.querySelector('a'));
    assert.equal(posted[0].data.qty, '4');
    assert.equal(posted[0].data['super_attribute[93]'], '50');
    assert.equal(posted[0].data.product, '1');
    assert.equal(posted[0].data.form_key, 'fresh');
});

test('compare list enables native add to cart forms and prints', () => {
    let printed = 0;
    const {window, document} = page(
        '<a href="#" class="action print">p</a><div class="comparison"><form data-role="tocart-form"><button type="submit" disabled>a</button></form></div>',
        [storefront],
        w => {w.print = () => printed++;}
    );
    assert.equal(document.querySelector('button').disabled, false);
    click(window, document.querySelector('.print'));
    assert.equal(printed, 1);
});

test('address book delete asks for confirmation and sends the current form key', () => {
    let answer = false;
    const {window, document, posted} = page(
        '<a href="#" role="delete-address" data-address="7"><span>Delete</span></a><button type="button" role="add-address">Add</button>',
        [dataPost, storefront],
        w => {w.confirm = () => answer;}
    );
    click(window, document.querySelector('span'));
    assert.equal(posted.length, 0);
    answer = true;
    click(window, document.querySelector('span'));
    assert.equal(posted[0].data.id, '7');
    assert.equal(posted[0].data.form_key, 'fresh');
    click(window, document.querySelector('button'));
    assert.equal(posted.length, 2);
});

test('captcha reload posts the form id and swaps the image', async () => {
    const requests = [];
    const {window, document} = page(
        '<div class="field captcha"><input value="abc"><div data-captcha="user_login">'
        + '<img class="captcha-img" src="old.png"><button type="button" class="action reload captcha-reload">r</button></div></div>',
        [storefront],
        w => {
            w.fetch = async (url, options) => {
                requests.push(options);
                return {ok: true, json: async () => ({imgSrc: 'https://shop.test/new.png'})};
            };
        }
    );
    click(window, document.querySelector('button'));
    await tick();
    await tick();
    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].body.get('formId'), 'user_login');
    assert.equal(document.querySelector('img').src, 'https://shop.test/new.png');
    assert.equal(document.querySelector('input').value, '');
});

test('order gift message links toggle their region', () => {
    const {window, document} = page(
        '<a href="#" class="action show" aria-controls="order-item-gift-message-2" aria-expanded="false">Gift</a>'
        + '<div class="order-gift-message" id="order-item-gift-message-2" aria-expanded="false"></div>',
        [storefront]
    );
    const link = document.querySelector('a');
    const region = document.getElementById('order-item-gift-message-2');
    click(window, link);
    assert.equal(region.classList.contains('expanded-content'), true);
    assert.equal(link.getAttribute('aria-expanded'), 'true');
    click(window, link);
    assert.equal(region.classList.contains('expanded-content'), false);
});

test('email fields are trimmed before native submission', () => {
    const {window, document} = page('<form><input type="email" value="x"></form>', [storefront]);
    const input = document.querySelector('input');
    Object.defineProperty(input, 'value', {value: '  a@b.test ', writable: true});
    document.querySelector('form').dispatchEvent(new window.Event('submit', {cancelable: true}));
    assert.equal(input.value, 'a@b.test');
});

test('product reviews load when visible and follow pager links', async () => {
    const urls = [];
    let visible;
    const {window, document} = page(
        '<div id="product-review-container" data-url="https://shop.test/review/product/listAjax/id/1/"></div>',
        [storefront],
        w => {
            w.IntersectionObserver = class {
                constructor(callback) {visible = callback;}
                observe() {}
                disconnect() {}
            };
            w.fetch = async url => {
                urls.push(String(url));
                return {ok: true, text: async () => '<div class="pages"><a href="https://shop.test/review/page2">2</a></div>'};
            };
        }
    );
    assert.equal(urls.length, 0);
    visible([{isIntersecting: true}]);
    await tick();
    await tick();
    click(window, document.querySelector('.pages a'));
    await tick();
    assert.deepEqual(urls, [
        'https://shop.test/review/product/listAjax/id/1/',
        'https://shop.test/review/page2'
    ]);
});

test('review anchors open the reviews tab and focus the target', () => {
    let opened = 0;
    const {window, document} = page(
        '<div class="product-info-main"><div class="reviews-actions"><a class="action add" href="https://shop.test/p#review-form">Add</a></div></div>'
        + '<a id="tab-label-reviews-title">Reviews</a><div id="review-form">form</div>',
        [storefront]
    );
    document.getElementById('tab-label-reviews-title').addEventListener('click', () => opened++);
    click(window, document.querySelector('.action.add'));
    assert.equal(opened, 1);
    assert.equal(document.activeElement.id, 'review-form');
});

function sidebar(data) {
    const calls = [];
    let factory;
    const store = {lumaPrivacy: true, data, refresh: async name => {calls.push(name);}};
    const {window} = page('', ['script/component/sidebar.phtml'], w => {
        w.Alpine = {
            data: (name, value) => {if (name === 'LumaSidebar') factory = value;},
            effect: callback => callback(),
            store: () => store
        };
    });
    window.document.dispatchEvent(new window.Event('alpine:init'));
    const component = factory();
    component.$el = window.document.createElement('div');
    return {component, calls, window};
}

test('sidebars request only their own section and show entity encoded names as text', () => {
    const missing = sidebar({});
    missing.component.$el.dataset.section = 'compare-products';
    missing.component.init();
    assert.deepEqual(missing.calls, ['compare-products']);

    const filled = sidebar({'compare-products': {count: 1, items: [{id: '1', name: 'Fish &amp; <b>Chips</b>'}]}});
    filled.component.$el.dataset.section = 'compare-products';
    filled.component.init();
    assert.deepEqual(filled.calls, []);
    assert.equal(filled.component.items[0].name, 'Fish & Chips');
    assert.equal(filled.component.empty, false);
});

test('minicart decodes escaped product names without creating markup', () => {
    let factory;
    const {window} = page('', ['script/component/cart/minicart.phtml'], w => {
        w.Alpine = {
            data: (_, value) => {factory = value;},
            effect: callback => callback(),
            store: () => ({lumaPrivacy: true, data: {cart: {summary_count: 1, items: [{item_id: 1, product_name: 'A &amp; B'}]}}})
        };
    });
    window.document.dispatchEvent(new window.Event('alpine:init'));
    const component = factory();
    component.init();
    assert.equal(component.items[0].product_name, 'A & B');
});

test('gift message form saves through the cart REST endpoint for guests and customers', async () => {
    const requests = [];
    const html = '<form class="luma-gift-message" data-item="12" data-cart="masked" data-logged-in="0" data-base="https://shop.test/" data-store="default">'
        + '<input name="sender" value="A"><input name="recipient" value="B"><textarea name="message">Hi</textarea>'
        + '<button type="submit">Save</button><p role="status"></p></form>';
    const {window, document} = page(html, [storefront], w => {
        w.fetch = async (url, options) => {
            requests.push([String(url), JSON.parse(options.body)]);
            return {ok: true, json: async () => true};
        };
    });
    const form = document.querySelector('form');
    form.dispatchEvent(new window.Event('submit', {cancelable: true, bubbles: true}));
    await tick();
    await tick();
    assert.equal(requests[0][0], 'https://shop.test/rest/default/V1/guest-carts/masked/gift-message/12');
    assert.deepEqual(requests[0][1].gift_message, {sender: 'A', recipient: 'B', message: 'Hi'});
    form.dataset.loggedIn = '1';
    delete form.dataset.item;
    form.dispatchEvent(new window.Event('submit', {cancelable: true, bubbles: true}));
    await tick();
    assert.equal(requests[1][0], 'https://shop.test/rest/default/V1/carts/mine/gift-message');
});

test('replacement readiness lists only existing files for every shell feature', () => {
    const xml = readFileSync(join(__dirname, '../../etc/frontend/di.xml'), 'utf8');
    const document = new JSDOM(xml, {contentType: 'text/xml'}).window.document;
    const features = ['cart', 'checkout', 'customer', 'wishlist', 'compare', 'reviews', 'contact', 'newsletter', 'captcha', 'giftmessages'];
    features.forEach(feature => {
        const files = [...document.querySelectorAll('argument[name="replacementFiles"] > item[name="' + feature + '"] > item')];
        assert.ok(files.length, feature);
        files.forEach(file => readFileSync(join(__dirname, '../..', file.textContent.trim())));
    });
});

test('every shell script block is authorized for strict CSP', () => {
    const read = file => new JSDOM(readFileSync(join(__dirname, '../..', file), 'utf8'), {contentType: 'text/xml'}).window.document;
    const allowed = [...read('etc/frontend/di.xml').querySelectorAll('argument[name="allowedBlocks"] > item')]
        .map(item => item.textContent.trim());
    const names = [...read('view/frontend/layout/loki_theme_default.xml').querySelectorAll('block[template*="::script/"]')]
        .map(block => block.getAttribute('name'));
    assert.ok(names.length);
    assert.deepEqual(names.filter(name => !allowed.includes(name)), []);
});

test('the legacy bfcache handler is replaced, including closing the menu on restore', () => {
    const layout = readFileSync(join(root, '../layout/loki_theme_default.xml'), 'utf8');
    assert.match(layout, /<referenceBlock name="theme-optimization\.bfcache\.main" remove="true"\/>/);
    const {window, document} = page(
        '<a data-action="toggle-nav">m</a><div class="nav-sections"></div>',
        ['script/component/mobile-menu.phtml'],
        w => {
            w.matchMedia = () => ({matches: true, addEventListener() {}});
            w.LokiTabs = () => {};
        }
    );
    const toggler = document.querySelector('[data-action="toggle-nav"]');
    click(window, toggler);
    assert.equal(toggler.getAttribute('aria-expanded'), 'true');
    const event = new window.Event('pageshow');
    Object.defineProperty(event, 'persisted', {value: true});
    window.dispatchEvent(event);
    assert.equal(toggler.getAttribute('aria-expanded'), 'false');
});

test('logout removes cached private sections even before the privacy wrapper is installed', () => {
    let factory;
    const {window} = page('', ['script/component/customer/logout.phtml'], w => {
        w.Alpine = {data: (_, value) => {factory = value;}, store: () => undefined};
        w.sessionStorage.setItem('luma-private:https://shop.test/customer/section/load', '{"data":{"customer":{}}}');
        w.sessionStorage.setItem('unrelated', '1');
    });
    window.document.dispatchEvent(new window.Event('alpine:init'));
    factory().init();
    assert.deepEqual(Object.keys(window.sessionStorage), ['unrelated']);
    assert.ok(window.localStorage.getItem('luma-private-invalidation'));
});

test('the address save button that core renders disabled is enabled for native validation', () => {
    let factory;
    const {window, document} = page(
        '<form><button type="submit" data-action="save-address" disabled>Save</button></form>',
        ['script/component/customer/forms.phtml'],
        w => {w.Alpine = {data: (_, value) => {factory = value;}};}
    );
    window.document.dispatchEvent(new window.Event('alpine:init'));
    factory().enhance(document.querySelector('form'));
    assert.equal(document.querySelector('button').disabled, false);
});

test('optional additional lines inside a required field stay optional', () => {
    let factory;
    const {window, document} = page(
        '<form><div class="field street required"><input id="street_1">'
        + '<div class="field additional"><input id="street_2"></div></div></form>',
        ['script/component/customer/forms.phtml'],
        w => {w.Alpine = {data: (_, value) => {factory = value;}};}
    );
    window.document.dispatchEvent(new window.Event('alpine:init'));
    factory().enhance(document.querySelector('form'));
    assert.equal(document.getElementById('street_1').required, true);
    assert.equal(document.getElementById('street_2').required, false);
});

test('cart gift options use the core float slot so they cannot cover the order summary', () => {
    const template = readFileSync(join(root, 'gift-message/cart.phtml'), 'utf8');
    assert.match(template, /<details class="gift-options cart-gift-item">/);
});
