const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readdirSync} = require('node:fs');
const {join} = require('node:path');
const {page, tick, read} = require('./support/dom.cjs');

test('submitting the minicart posts the quantities before the cart section is dropped', async () => {
    const {window, document, factories} = page(
        '<form method="post" action="https://shop.test/checkout/cart/updatePost/">'
        + '<input type="hidden" name="update_cart_action" value="update_qty">'
        + '<ul><li><input name="cart[7][qty]" value="4"></li></ul></form>',
        'script/component/customer/forms.phtml',
        w => {w.Alpine.store = () => ({invalidateSections: () => w.document.querySelector('li')?.remove()});}
    );
    const component = factories.LumaNativeForms();
    let posted;
    document.addEventListener('submit', event => component.prepareForm(event), true);
    document.addEventListener('submit', event => {
        event.preventDefault();
        posted = Object.fromEntries(new window.FormData(event.target));
    });
    document.querySelector('form').dispatchEvent(new window.Event('submit', {bubbles: true, cancelable: true}));
    assert.deepEqual(posted, {update_cart_action: 'update_qty', 'cart[7][qty]': '4', form_key: 'fresh'});
    await tick();
    assert.equal(document.querySelector('li'), null, 'the section is still invalidated');
});

test('every script using the shared sanitizer is loaded next to its definition', () => {
    const root = join(__dirname, '../../view/frontend/templates');
    const users = readdirSync(root, {recursive: true})
        .filter(file => file.endsWith('.phtml') && !file.endsWith('safe-nodes.phtml'))
        .filter(file => read('templates/' + file).includes('LokiSafeNodes('));
    const layout = read('layout/loki_theme_default.xml');
    assert.ok(users.length);
    for (const file of ['script/function/safe-nodes.phtml', ...users]) {
        assert.ok(layout.includes('LokiTheme_LumaComponents::' + file), file);
    }
});
