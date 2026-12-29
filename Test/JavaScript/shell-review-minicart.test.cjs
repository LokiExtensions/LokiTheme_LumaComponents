const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, read} = require('./support/dom.cjs');

const item = {
    item_id: '7',
    product_name: 'Fish &amp; Chips',
    product_price: '<span class="minicart-price"><span class="price">$5.00</span></span>',
    product_url: 'https://shop.test/fish.html',
    product_has_url: true,
    configure_url: 'https://shop.test/checkout/cart/configure/id/7/',
    is_visible_in_site_visibility: true,
    product_image: {src: 'https://shop.test/fish.jpg', alt: 'Fish', width: 75, height: 75},
    options: [{label: 'Size', value: 'L'}, {label: 'Extras', value: ['Salt &amp; pepper', 'Lemon']}],
    qty: 2
};

function minicart(cart, display = 'excl') {
    const {window, document, factories} = page('<div></div>', ['script/function/safe-nodes.phtml', 'script/component/cart/minicart.phtml'], w => {
        w.Alpine.store = () => ({lumaPrivacy: true, data: {cart}});
    });
    const component = factories.LumaMiniCart();
    component.$el = document.querySelector('div');
    component.$root = component.$el;
    component.$el.dataset.subtotalDisplay = display;
    component.$el.dataset.removeUrl = 'https://shop.test/checkout/cart/delete/';
    component.$el.dataset.removeLabel = 'Remove item %1';
    component.$el.dataset.editLabel = 'Edit item %1';
    component.$el.dataset.qtyLabel = 'Qty for %1';
    component.init();
    const scope = extra => Object.assign(Object.create(component), extra);

    return {window, document, component, scope};
}

test('a minicart row exposes named quantity, edit and remove controls', () => {
    const {component, scope} = minicart({summary_count: 2, items: [item]});
    const row = scope({item: component.items[0]});
    assert.equal(row.item.product_name, 'Fish & Chips');
    assert.equal(row.quantityLabel(), 'Qty for Fish & Chips');
    assert.equal(row.editLabel(), 'Edit item Fish & Chips');
    assert.equal(row.removeLabel(), 'Remove item Fish & Chips');
    assert.deepEqual(JSON.parse(row.removeData()), {action: 'https://shop.test/checkout/cart/delete/', data: {id: '7'}});
});

test('minicart options are shown as plain text', () => {
    const {component} = minicart({summary_count: 2, items: [item]});
    assert.equal(
        JSON.stringify(component.items[0].options.map(option => [option.label, option.text])),
        JSON.stringify([['Size', 'L'], ['Extras', 'Salt & pepper, Lemon']])
    );
});

test('the thumbnail is sized like the core image template', () => {
    const {component, scope} = minicart({summary_count: 2, items: [item]});
    const row = scope({item: component.items[0]});
    assert.equal(row.imageWidth(), 'width: 37.5px');
    assert.equal(row.imageRatio(), 'padding-bottom: 100%');
});

test('the server formatted item price is rendered as markup', () => {
    const {document, component, scope} = minicart({summary_count: 2, items: [item]});
    const element = document.createElement('div');
    scope({item: component.items[0], $el: element}).renderPrice();
    assert.equal(element.querySelector('.minicart-price .price').textContent, '$5.00');
});

test('price and subtotal markup is stripped of scripts and handlers', () => {
    const {document, component, scope} = minicart({summary_count: 2, items: [item]});
    const hostile = '<span class="price">5</span><img src="x" onerror="bad()"><script>bad()</script>';
    for (const render of ['renderPrice', 'renderSubtotal']) {
        const element = document.createElement('div');
        scope({item: {product_price: hostile}, subtotal: {html: hostile}, $el: element})[render]();
        assert.equal(element.querySelector('script'), null);
        assert.equal(element.querySelector('img').getAttribute('onerror'), null);
        assert.equal(element.querySelector('.price').textContent, '5');
    }
});

test('the subtotal follows the configured tax display', () => {
    const cart = {summary_count: 2, items: [], subtotal: 'S', subtotal_excl_tax: 'E', subtotal_incl_tax: 'I'};
    const prices = display => minicart(cart, display).component.subtotals.map(entry => entry.html);
    assert.equal(prices('excl').join(), 'E');
    assert.equal(prices('incl').join(), 'I');
    assert.equal(prices('both').join(), 'I,E');
    assert.equal(minicart({summary_count: 1, subtotal: 'S'}).component.subtotals[0].html, 'S');
});

test('the minicart template binds price, subtotal, image, options, edit and remove', () => {
    const template = read('templates/cart/minicart.phtml');
    for (const binding of ['x-effect="renderPrice"', 'x-effect="renderSubtotal"', ':src="item.product_image.src"',
        'x-for="option in item.options"', ':href="item.configure_url"', ':data-post="removeData"',
        ':aria-label="quantityLabel"']) {
        assert.ok(template.includes(binding), binding);
    }
});

test('reorder checkbox names start with the visible label and name the product', () => {
    const template = read('templates/sidebar/reorder.phtml');
    assert.match(template, /<input type="checkbox"[^>]*:aria-label="checkboxLabel"/);
    assert.match(template, /data-checkbox-label="<\?= \$escaper->escapeHtmlAttr\(__\('Add to Cart: %1'\)\) \?>"/);
    const {factories, document} = page(
        '<div data-checkbox-label="Add to Cart: %1"></div>',
        'script/component/sidebar.phtml'
    );
    const sidebar = factories.LumaSidebar();
    sidebar.$root = document.querySelector('div');
    assert.equal(Object.assign(Object.create(sidebar), {item: {name: 'A $& B'}}).checkboxLabel(), 'Add to Cart: A $& B');
});
