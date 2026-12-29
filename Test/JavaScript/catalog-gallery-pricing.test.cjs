const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

function page(html) {
    const dom = new JSDOM(html, {url: 'https://shop.example/fr/product.html', runScripts: 'outside-only'});
    dom.window.eval(fs.readFileSync(path.join(__dirname, '../../view/frontend/web/js/catalog.js'), 'utf8'));
    return dom.window;
}

test('gallery selects thumbnails, supports keyboard and restores base images after variant reset', () => {
    const window = page(`<div data-loki-gallery><a data-gallery-full><img data-gallery-main></a><div data-gallery-thumbnails></div></div>`);
    const gallery = window.document.querySelector('[data-loki-gallery]');
    gallery.dataset.lokiGallery = JSON.stringify([
        {img: '/one.jpg', full: '/one-full.jpg', thumb: '/one-thumb.jpg', caption: 'One'},
        {img: '/two.jpg', full: '/two-full.jpg', thumb: '/two-thumb.jpg', caption: 'Two'}
    ]);
    window.LokiCatalog.init(window.document);
    const buttons = gallery.querySelectorAll('button');
    assert.equal(buttons.length, 2);
    buttons[1].click();
    assert.equal(gallery.querySelector('[data-gallery-main]').getAttribute('src'), '/two.jpg');
    buttons[1].dispatchEvent(new window.KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true}));
    assert.equal(gallery.querySelector('[data-gallery-main]').alt, 'One');
    window.document.dispatchEvent(new window.CustomEvent('loki:variant', {detail: {images: [
        {img: '/variant.jpg', full: '/variant.jpg', thumb: '/variant.jpg', caption: 'Variant'}
    ]}}));
    assert.equal(gallery.querySelector('img').getAttribute('src'), '/variant.jpg');
    window.document.dispatchEvent(new window.CustomEvent('loki:variant', {detail: {images: null}}));
    assert.equal(gallery.querySelector('img').getAttribute('src'), '/one.jpg');
});

test('custom option price changes and deselection do not accumulate or overwrite other product prices', () => {
    const window = page(`<div class="product-info-main"><span data-price-type="finalPrice" data-price-amount="10"><span class="price">$10.00</span></span></div>
        <form id="product_addtocart_form"><div data-loki-options><div class="field"><label><span data-price-type="finalPrice" data-price-amount="3"><span class="price">$3.00</span></span></label><input type="checkbox" name="options[1][]" value="2"></div></div></form>
        <aside><span data-price-type="finalPrice" data-price-amount="99"><span class="price">$99.00</span></span></aside>`);
    const root = window.document.querySelector('[data-loki-options]');
    root.dataset.lokiOptions = JSON.stringify({1: {2: {prices: {finalPrice: {amount: 3}}, type: 'fixed'}}});
    root.dataset.currency = 'USD';
    window.LokiCatalog.init(window.document);
    const checkbox = root.querySelector('input');
    checkbox.checked = true;
    checkbox.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(window.document.querySelector('.product-info-main [data-price-amount]').dataset.priceAmount, '13');
    checkbox.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(window.document.querySelector('.product-info-main [data-price-amount]').dataset.priceAmount, '13');
    checkbox.checked = false;
    checkbox.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(window.document.querySelector('.product-info-main [data-price-amount]').dataset.priceAmount, '10');
    assert.equal(window.document.querySelector('aside [data-price-amount]').dataset.priceAmount, '99');
});

test('bundle selection changes apply configured quantity and enable only editable quantities', () => {
    const window = page(`<div class="product-info-main"><span data-price-type="finalPrice" data-price-amount="0"><span class="price">$0</span></span></div>
        <form id="product_addtocart_form"><div data-loki-bundle><select name="bundle_option[1]"><option value="">Choose</option><option value="2">Two</option><option value="3">Three</option></select>
        <input name="bundle_option_qty[1]" type="number" value="0" disabled></div><ul data-loki-bundle-summary></ul></form>`);
    const root = window.document.querySelector('[data-loki-bundle]');
    root.dataset.lokiBundle = JSON.stringify({prices: {finalPrice: {amount: 0}}, options: {1: {selections: {
        2: {name: 'Two', qty: 2, customQty: '1', prices: {finalPrice: {amount: 5}}, tierPrice: []},
        3: {name: 'Three', qty: 3, customQty: '0', prices: {finalPrice: {amount: 7}}, tierPrice: []}
    }}}});
    root.dataset.currency = 'USD';
    window.LokiCatalog.init(window.document);
    const select = root.querySelector('select');
    const qty = root.querySelector('input');
    select.value = '2';
    select.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(qty.disabled, false);
    assert.equal(qty.value, '2');
    assert.equal(window.document.querySelector('[data-price-amount]').dataset.priceAmount, '10');
    qty.value = '4';
    qty.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(window.document.querySelector('[data-price-amount]').dataset.priceAmount, '20');
    select.value = '3';
    select.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(qty.disabled, true);
    assert.equal(qty.value, '3');
    assert.equal(window.document.querySelector('[data-price-amount]').dataset.priceAmount, '21');
    assert.equal(window.document.querySelector('[data-loki-bundle-summary]').textContent, '3 × Three');
});
