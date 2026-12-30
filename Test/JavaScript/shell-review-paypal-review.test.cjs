const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, fire, tick, read, exists} = require('./support/dom.cjs');

const body = '<select id="shipping-method"><option value="a" selected>A</option><option value="b">B</option></select>'
    + '<form id="order-review-form"><p id="paypal-method-changed" hidden>update</p>'
    + '<button type="submit" id="review-button">Place Order</button>'
    + '<span id="review-please-wait" hidden>wait</span></form>';

test('an unsaved shipping method blocks placing the order', () => {
    const {window, document} = page(body, 'script/component/paypal-review.phtml');
    const select = document.querySelector('select');
    const button = document.getElementById('review-button');
    const hint = document.getElementById('paypal-method-changed');
    select.value = 'b';
    fire(window, select, 'change');
    assert.equal(button.disabled, true);
    assert.equal(hint.hidden, false);
    select.value = 'a';
    fire(window, select, 'change');
    assert.equal(button.disabled, false);
    assert.equal(hint.hidden, true);
});

test('a restored unsaved shipping method blocks placing the order on load and on every page show', () => {
    const {window, document} = page(body.replace('<option value="b">', '<option value="b" data-restored>'),
        'script/component/paypal-review.phtml', window => {
            window.document.getElementById('shipping-method').value = 'b';
        });
    const button = document.getElementById('review-button');
    assert.equal(button.disabled, true);

    document.querySelector('select').value = 'a';
    fire(window, window, 'pageshow');
    assert.equal(button.disabled, false);
});

test('a PayPal order cannot be submitted twice', async () => {
    const {window, document} = page(body, 'script/component/paypal-review.phtml');
    fire(window, document.querySelector('form'), 'submit');
    await tick();
    assert.equal(document.getElementById('review-button').disabled, true);
    assert.equal(document.getElementById('review-please-wait').hidden, false);
});

test('the Express review route and the billing agreement page use native replacements', () => {
    assert.match(read('layout/loki_theme_paypal_express_review.xml'), /<update handle="loki_theme_luma_paypal_review"\/>/);
    assert.equal(exists('layout/loki_theme_paypal_payflowexpress_review.xml'), false);

    const layout = read('layout/loki_theme_luma_paypal_review.xml');
    for (const template of ['paypal/review.phtml', 'cart/coupon.phtml', 'multishipping/agreements.phtml',
        'script/component/paypal-review.phtml']) {
        assert.ok(layout.includes('LokiTheme_LumaComponents::' + template), template);
        assert.ok(exists('templates/' + template), template);
    }

    assert.match(read('layout/loki_theme_paypal_billing_agreement_view.xml'), /paypal\/billing-agreement\.phtml/);
});
