const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

function page(html, url = 'https://shop.example/fr/product.html', referrer = undefined) {
    const dom = new JSDOM(html, {url, referrer, runScripts: 'outside-only'});
    dom.window.eval(fs.readFileSync(path.join(__dirname, '../../view/frontend/web/js/catalog.js'), 'utf8'));
    return dom.window;
}

const change = (window, element) => element.dispatchEvent(new window.Event('change', {bubbles: true}));

test('related and upsell items hidden for legacy widgets are revealed up to their limit', () => {
    const window = page(`<style>li.item { display: none; }</style>
        <div class="block upsell" data-limit="1"><ol><li class="item product-item">A</li><li class="item product-item">B</li></ol></div>
        <div class="block related" data-limit="0"><ol><li class="item product-item">C</li><li class="item product-item">D</li></ol></div>`);
    window.LokiCatalog.init(window.document);
    const visible = selector => Array.from(window.document.querySelectorAll(selector + ' li'))
        .map(item => window.getComputedStyle(item).display !== 'none');
    assert.deepEqual(visible('.upsell'), [true, false]);
    assert.deepEqual(visible('.related'), [true, true]);
});

test('checked related products and select all are submitted with the product form', () => {
    const window = page(`<form id="product_addtocart_form"><input id="related-products-field" name="related_product" type="hidden"></form>
        <div class="block related" data-limit="0"><button type="button" data-role="select-all"><span>select all</span></button>
        <input type="checkbox" class="related" name="related_products[]" value="4">
        <input type="checkbox" class="related" name="related_products[]" value="7"></div>`);
    window.LokiCatalog.init(window.document);
    const field = window.document.getElementById('related-products-field');
    const [first] = window.document.querySelectorAll('.related[type="checkbox"]');
    first.checked = true;
    change(window, first);
    assert.equal(field.value, '4');
    window.document.querySelector('[data-role="select-all"] span').click();
    assert.equal(field.value, '4,7');
    window.document.querySelector('[data-role="select-all"]').click();
    assert.equal(field.value, '');
});

test('swatches mirror the dependent selects, are keyboard buttons and expose their state', () => {
    const window = page(`<form id="product_addtocart_form"><div data-loki-configurable>
        <div class="field configurable"><span class="label">Color</span><select name="super_attribute[10]"></select></div>
        <div class="field configurable"><span class="label">Size</span><select name="super_attribute[20]"></select></div></div></form>`);
    const root = window.document.querySelector('[data-loki-configurable]');
    root.dataset.lokiConfigurable = JSON.stringify({attributes: {
        10: {options: [{id: '1', label: 'Red', products: ['a']}, {id: '2', label: 'Blue', products: ['b']}]},
        20: {options: [{id: '3', label: 'Small', products: ['a']}, {id: '4', label: 'Large', products: ['b']}]}
    }});
    root.dataset.lokiSwatches = JSON.stringify({
        10: {1: {type: '1', value: '#ff0000', label: 'Red'}, 2: {type: '2', value: '/blue.png', thumb: '/blue-thumb.png', label: 'Blue'}}
    });
    window.LokiCatalog.init(window.document);
    const [color, size] = root.querySelectorAll('select');
    const swatches = () => Array.from(root.querySelectorAll('button.swatch-option'));
    assert.deepEqual(swatches().map(button => button.getAttribute('aria-label')), ['Red', 'Blue']);
    assert.equal(swatches()[0].type, 'button');
    assert.equal(size.classList.contains('loki-swatch-select'), false);
    swatches()[1].click();
    assert.equal(color.value, '2');
    assert.deepEqual(swatches().map(button => button.getAttribute('aria-pressed')), ['false', 'true']);
    assert.deepEqual(Array.from(size.options, option => option.value), ['', '4']);
});

test('listing swatch choices are added to that product form and switch the tile image', async () => {
    const window = page(`<div class="product-item-info"><img class="product-image-photo" src="/base.jpg">
        <div data-loki-configurable data-media-url="/fr/swatches/ajax/media/"><select name="super_attribute[10]"></select></div>
        <form data-role="tocart-form"><input name="product" value="5"><button type="submit" disabled>Add</button></form></div>`);
    const root = window.document.querySelector('[data-loki-configurable]');
    root.dataset.lokiConfigurable = JSON.stringify({attributes: {10: {options: [{id: '1', label: 'Red', products: ['9']}]}}});
    let requested;
    window.fetch = async url => {
        requested = new URL(url);
        return {ok: true, json: async () => ({medium: 'https://shop.example/red.jpg'})};
    };
    window.LokiCatalog.init(window.document);
    const select = root.querySelector('select');
    select.value = '1';
    change(window, select);
    await new Promise(resolve => window.setTimeout(resolve, 0));
    const form = window.document.querySelector('form');
    assert.equal(new window.FormData(form).get('super_attribute[10]'), '1');
    assert.equal(requested.searchParams.get('product_id'), '9');
    assert.equal(window.document.querySelector('img').getAttribute('src'), 'https://shop.example/red.jpg');
    assert.equal(select.required, false);
});

test('variant tier prices are listed for the selected child only', () => {
    const window = page(`<form id="product_addtocart_form"><div data-loki-configurable data-currency="USD" data-tier-text="Buy %1 for %2 each">
        <select name="super_attribute[10]"></select><ul data-loki-tier-prices></ul></div></form>`);
    const root = window.document.querySelector('[data-loki-configurable]');
    root.dataset.lokiConfigurable = JSON.stringify({attributes: {10: {options: [{id: '1', label: 'Red', products: ['a']}]}},
        optionPrices: {a: {finalPrice: {amount: 10}, tierPrices: [{qty: 3, price: 8}]}}});
    window.LokiCatalog.init(window.document);
    const select = root.querySelector('select');
    select.value = '1';
    change(window, select);
    assert.equal(root.querySelector('[data-loki-tier-prices]').textContent, 'Buy 3 for $8.00 each');
    select.value = '';
    change(window, select);
    assert.equal(root.querySelector('[data-loki-tier-prices]').textContent, '');
});

test('product breadcrumbs gain the category trail of the referring menu entry', () => {
    const window = page(`<nav class="navigation"><ul><li><a href="https://shop.example/fr/gear.html">Gear</a>
        <ul><li><a href="https://shop.example/fr/gear/bags.html">Bags</a></li></ul></li></ul></nav>
        <div class="breadcrumbs" data-loki-breadcrumbs><ul class="items"><li class="item home">Home</li><li class="item product">Bag</li></ul></div>`,
    'https://shop.example/fr/bag.html', 'https://shop.example/fr/gear/bags.html?p=2');
    window.LokiCatalog.init(window.document);
    assert.deepEqual(Array.from(window.document.querySelectorAll('.breadcrumbs li'), item => item.textContent.trim()),
        ['Home', 'Gear', 'Bags', 'Bag']);
});

test('the reviews summary link opens the reviews tab', () => {
    const window = page(`<div class="product-info-main"><div class="reviews-actions"><a class="action view" href="https://shop.example/fr/product.html#reviews"><span>2 reviews</span></a></div></div>
        <div class="product data items"><div class="data item title"><a data-toggle="trigger" href="#description">D</a></div><div id="description" class="data item content">x</div>
        <div class="data item title"><a data-toggle="trigger" href="#reviews">R</a></div><div id="reviews" class="data item content">y</div></div>`);
    window.LokiCatalog.init(window.document);
    assert.equal(window.document.getElementById('reviews').hidden, true);
    window.document.querySelector('.reviews-actions span').click();
    assert.equal(window.document.getElementById('reviews').hidden, false);
});

test('cached search result pages report their search term once', () => {
    const window = page(`<div data-loki-search-log="/fr/catalogsearch/searchTermsLog/save/"></div>`,
        'https://shop.example/fr/catalogsearch/result/?q=bag');
    const requested = [];
    window.fetch = async url => {
        requested.push(new URL(url));
        return {ok: true};
    };
    window.LokiCatalog.init(window.document);
    window.LokiCatalog.init(window.document);
    assert.equal(requested.length, 1);
    assert.equal(requested[0].pathname, '/fr/catalogsearch/searchTermsLog/save/');
    assert.equal(requested[0].searchParams.get('q'), 'bag');
});
