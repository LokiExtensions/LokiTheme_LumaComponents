const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, click, fire, tick} = require('./support/dom.cjs');

const script = ['script/function/safe-nodes.phtml', 'script/component/storefront.phtml'];

function reviews(response) {
    const requests = [];
    const result = page(
        '<div id="product-review-container" data-url="https://shop.test/review/product/listAjax/id/1/">'
        + '<div class="pages"><a href="https://shop.test/review/product/listAjax/id/1/?p=2">2</a>'
        + '<a href="https://evil.test/review/product/listAjax/id/1/">x</a>'
        + '<a href="https://shop.test/media/upload.html">y</a></div></div>',
        script,
        window => {
            window.IntersectionObserver = class {observe() {}};
            window.fetch = async url => {
                requests.push(String(url));
                return {ok: true, text: async () => response};
            };
        }
    );

    return {...result, requests, links: [...result.document.querySelectorAll('.pages a')]};
}

test('review paging only loads the review list endpoint', async () => {
    const {window, requests, links} = reviews('<p>next</p>');
    click(window, links[1]);
    click(window, links[2]);
    await tick();
    assert.deepEqual(requests, []);
});

test('loaded review markup is stripped of scripts and handlers and receives focus', async () => {
    const {window, document, links} = reviews(
        '<div class="block-title"><strong>Customer Reviews</strong></div>'
        + '<script>window.bad = 1</script><img src="/a.png" onerror="bad()"><a href=" JavaScript:bad()">l</a>'
    );
    click(window, links[0]);
    await tick();
    const container = document.getElementById('product-review-container');
    assert.equal(container.querySelector('script'), null);
    assert.equal(container.querySelector('img').getAttribute('onerror'), null);
    assert.equal(container.querySelector('a').getAttribute('href'), null);
    assert.equal(document.activeElement, container.querySelector('.block-title strong'));
});

test('the pager page size select opens the chosen same origin url', () => {
    const opened = [];
    const {window, document} = page(
        '<select data-loki-redirect=\'{"redirectUrl": {"event":"change"}}\'><option value="https://shop.test/o?limit=20">20</option>'
        + '<option value="https://evil.test/">e</option></select>',
        script,
        w => {w.open = (url, target) => opened.push([url, target]);}
    );
    const select = document.querySelector('select');
    fire(window, select, 'change');
    select.selectedIndex = 1;
    fire(window, select, 'change');
    assert.deepEqual(opened, [['https://shop.test/o?limit=20', '_self']]);
});

test('the fixed product tax details toggle by mouse and keyboard', () => {
    const {window, document} = page(
        '<span class="price-including-tax"><span class="cart-tax-total"><span class="price">5</span></span>'
        + '<div class="cart-tax-info no-display">weee</div></span><span class="cart-tax-total">plain</span>',
        script
    );
    const [toggle, plain] = document.querySelectorAll('.cart-tax-total');
    const info = document.querySelector('.cart-tax-info');
    assert.equal(plain.hasAttribute('role'), false);
    assert.equal(toggle.getAttribute('role'), 'button');
    assert.equal(toggle.tabIndex, 0);
    click(window, toggle.querySelector('.price'));
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(info.classList.contains('no-display'), false);
    toggle.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(info.classList.contains('no-display'), true);
});

test('cancelling an order asks for a reason and calls the GraphQL mutation', async () => {
    const requests = [];
    const {window, document} = page(
        '<a href="#" class="cancel-order" id="cancel-order-12"><span>Cancel Order</span></a>'
        + '<div id="cancel-order-modal-12"><form><select name="reason"><option>Changed my mind</option></select></form></div>',
        script,
        w => {
            w.HTMLDialogElement.prototype.showModal = function () {this.open = true;};
            w.HTMLDialogElement.prototype.close = function () {this.open = false;};
            w.fetch = async (url, options) => {
                requests.push([String(url), JSON.parse(options.body).variables]);
                return {ok: true, json: async () => ({data: {cancelOrder: {error: 'Too late', order: null}}})};
            };
        }
    );
    const dialog = document.querySelector('dialog');
    assert.ok(!dialog.open, 'the reason form is not shown inline');
    click(window, document.querySelector('.cancel-order span'));
    assert.equal(dialog.open, true);
    click(window, dialog.querySelector('[data-role="confirm"]'));
    await tick();
    assert.equal(requests.length, 1);
    assert.equal(requests[0][0].endsWith('graphql'), true);
    assert.deepEqual(requests[0][1], {order_id: window.btoa('12'), reason: 'Changed my mind'});
    assert.equal(dialog.querySelector('[role="alert"]').textContent, 'Too late');
    click(window, dialog.querySelector('[data-role="close"]'));
    assert.equal(dialog.open, false);
});

test('cancelling an order sends the plain order id where Magento expects it', async () => {
    const requests = [];
    const {window, document} = page(
        '<a href="#" class="cancel-order" id="cancel-order-12">Cancel Order</a>'
        + '<div id="cancel-order-modal-12"><form><select name="reason"><option>Changed my mind</option></select></form></div>',
        script,
        w => {
            w.HTMLDialogElement.prototype.showModal = function () {this.open = true;};
            w.fetch = async (url, options) => {
                requests.push(JSON.parse(options.body).variables);
                return {ok: true, json: async () => ({data: {cancelOrder: {error: 'Too late'}}})};
            };
        },
        expression => expression.includes('isCancelOrderIdEncoded') ? 'plain' : null
    );
    click(window, document.querySelector('.cancel-order'));
    click(window, document.querySelector('[data-role="confirm"]'));
    await tick();
    assert.deepEqual(requests, [{order_id: '12', reason: 'Changed my mind'}]);
});
