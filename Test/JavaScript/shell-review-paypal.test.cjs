const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, read} = require('./support/dom.cjs');

test('the minicart renders the server side checkout shortcuts of the cart section', () => {
    const template = read('templates/cart/minicart.phtml');
    assert.match(template, /x-show="!empty" x-effect="renderActions"/);
    const {document, factories} = page(
        '<div></div>',
        ['script/function/safe-nodes.phtml', 'script/component/cart/minicart.phtml']
    );
    const minicart = factories.LumaMiniCart();
    const element = document.querySelector('div');
    minicart.cart = {extra_actions: '<a href="https://shop.test/paypal/express/start/">PayPal</a><script>bad()</script>'};
    minicart.renderActions.call({$el: element, cart: minicart.cart});
    assert.equal(element.querySelector('a').getAttribute('href'), 'https://shop.test/paypal/express/start/');
    assert.equal(element.querySelector('script'), null);
    minicart.renderActions.call({$el: element, cart: {}});
    assert.equal(element.children.length, 0);
});
