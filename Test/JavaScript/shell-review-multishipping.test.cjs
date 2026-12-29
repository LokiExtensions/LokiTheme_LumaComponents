const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, click, fire, tick, read, exists} = require('./support/dom.cjs');

const files = ['script/function/safe-nodes.phtml', 'script/component/multishipping.phtml'];

function form(body) {
    const submitted = [];
    const result = page(body, files.slice(1), window => {
        window.HTMLFormElement.prototype.requestSubmit = function () {submitted.push(this.id);};
    });

    return {...result, submitted};
}

test('the address step tells the server whether to continue, update or add an address', () => {
    const {window, document, submitted} = form(
        '<form id="checkout_multishipping_form"><input name="continue" value="0" id="can_continue_flag">'
        + '<input name="new_address" value="0" id="add_new_address_flag">'
        + '<button type="button" data-role="can-continue" data-flag="1"><span>Continue</span></button>'
        + '<button type="button" data-role="can-continue" data-flag="0">Update</button>'
        + '<button type="button" data-role="add-new-address">New</button></form>'
    );
    const [next, update, add] = document.querySelectorAll('button');
    click(window, next.querySelector('span'));
    assert.equal(document.getElementById('can_continue_flag').value, '1');
    click(window, update);
    assert.equal(document.getElementById('can_continue_flag').value, '0');
    click(window, add);
    assert.equal(document.getElementById('add_new_address_flag').value, '1');
    assert.deepEqual(submitted, ['checkout_multishipping_form']);
});

const billing = '<div id="checkout-loader" data-role="checkout-loader">loading</div>'
    + '<form id="multishipping-billing-form"><dl id="payment-methods">'
    + '<dt><input type="radio" name="payment[method]" value="checkmo" id="a"></dt><dd class="item-content no-display"><input name="payment[a]"></dd>'
    + '<dt><input type="radio" name="payment[method]" value="bank" id="b"></dt><dd class="item-content no-display"><input name="payment[b]" required></dd>'
    + '</dl><button id="payment-continue" type="button"><span>Review</span></button></form>';

test('the billing step drops the loading mask and requires a payment method', () => {
    const {window, document, submitted} = form(billing);
    assert.equal(document.getElementById('checkout-loader'), null);
    const inputs = () => [...document.querySelectorAll('dd input')].map(input => input.disabled);
    assert.deepEqual(inputs(), [true, true]);
    click(window, document.querySelector('#payment-continue span'));
    assert.deepEqual(submitted, []);
    assert.equal(document.querySelector('[role="alert"]').textContent, 'translation');
    const radio = document.getElementById('a');
    radio.checked = true;
    fire(window, radio, 'change');
    assert.deepEqual(inputs(), [false, true]);
    assert.deepEqual([...document.querySelectorAll('dd')].map(dd => dd.classList.contains('no-display')), [false, true]);
    click(window, document.getElementById('payment-continue'));
    assert.deepEqual(submitted, ['multishipping-billing-form']);
});

test('the order cannot be placed twice', async () => {
    const {window, document} = form(
        '<form id="review-order-form"><button type="submit" id="review-button">Place Order'
        + '<span id="review-please-wait" style="display: none;">wait</span></button></form>'
    );
    fire(window, document.querySelector('form'), 'submit');
    await tick();
    assert.equal(document.getElementById('review-button').disabled, true);
    assert.equal(document.getElementById('review-please-wait').style.display, 'inline-block');
});

test('address selection links to the multishipping address form and agreements are real checkboxes', () => {
    const layout = read('layout/loki_theme_multishipping_checkout_address_select.xml')
        + read('layout/loki_theme_multishipping_checkout_address_selectbilling.xml')
        + read('layout/loki_theme_multishipping_checkout_overview.xml');
    assert.ok(layout.includes('<update handle="loki_theme_luma_multishipping_address_select"/>'));
    assert.ok(exists('templates/multishipping/address-select.phtml'));
    const select = read('templates/multishipping/address-select.phtml');
    assert.match(select, /class="action add primary" href="<\?= \$escaper->escapeUrl\(\$block->getAddNewUrl\(\)\) \?>"/);
    assert.doesNotMatch(select, /role="add-address"|x-magento-init/);
    const agreements = read('templates/multishipping/agreements.phtml');
    assert.match(agreements, /type="checkbox" name="agreement\[<\?=/);
    assert.match(agreements, /required/);
});
