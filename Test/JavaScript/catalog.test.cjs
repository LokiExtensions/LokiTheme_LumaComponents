const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

const source = path.join(__dirname, '../../view/frontend/web/js/catalog.js');
function page(html) {
    const dom = new JSDOM(html, {url: 'https://shop.example/fr/category?p=3&color=red', runScripts: 'outside-only'});
    if (fs.existsSync(source)) {
        dom.window.eval(fs.readFileSync(source, 'utf8'));
    }
    return dom;
}

test('cart submits natively, refreshes the form key and preserves successful multipart controls', () => {
    const {window} = page(`<form id="product_addtocart_form" action="/fr/checkout/cart/add/" method="post">
        <input name="form_key" value="cached"><input name="options[1]" value="yes" type="checkbox">
        <input name="disabled" value="no" disabled><input name="options_2_file" type="file">
        <select name="options[3][]" multiple><option selected value="a">A</option><option selected value="b">B</option></select>
        <button type="submit" disabled>Add</button></form>`);
    assert.ok(window.LokiCatalog, 'catalog behavior is registered');
    window.document.cookie = 'form_key=current; path=/';
    window.LokiCatalog.init(window.document);
    const form = window.document.querySelector('form');
    const event = new window.Event('submit', {bubbles: true, cancelable: true});
    form.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
    assert.equal(form.enctype, 'multipart/form-data');
    const data = new window.FormData(form);
    assert.equal(data.get('form_key'), 'current');
    assert.equal(data.has('options[1]'), false);
    assert.equal(data.has('disabled'), false);
    assert.deepEqual(data.getAll('options[3][]'), ['a', 'b']);
    assert.ok(data.get('options_2_file') instanceof window.File);
    assert.equal(form.querySelector('button').disabled, false);
});

test('required checkbox groups require one selection, not every selection', () => {
    const {window} = page(`<form id="product_addtocart_form"><div class="field required"><input type="checkbox" name="links[]" value="1"><input type="checkbox" name="links[]" value="2"></div><button type="submit">Add</button></form>`);
    assert.ok(window.LokiCatalog);
    window.LokiCatalog.init(window.document);
    const form = window.document.querySelector('form');
    const submit = () => {
        const event = new window.Event('submit', {cancelable: true});
        form.dispatchEvent(event);
        return event.defaultPrevented;
    };
    assert.equal(submit(), true);
    form.querySelector('input').checked = true;
    assert.equal(submit(), false);
});

test('tabs select the anchor even when a nested span is clicked and support arrow keys', () => {
    const {window} = page(`<div class="product data items"><div class="data item title"><a data-toggle="trigger" href="#one"><span>One</span></a></div><div id="one" class="data item content">First</div><div class="data item title"><a data-toggle="trigger" href="#two"><span>Two</span></a></div><div id="two" class="data item content">Second</div></div>`);
    assert.ok(window.LokiCatalog);
    window.LokiCatalog.init(window.document);
    const links = window.document.querySelectorAll('a');
    assert.ok(links[0].closest('[role="tablist"]'));
    assert.equal(links[0].closest('[role="tablist"]').contains(window.document.getElementById('one')), false);
    assert.equal(window.document.getElementById('one').getAttribute('aria-labelledby'), links[0].id);
    links[1].querySelector('span').click();
    assert.equal(window.document.getElementById('one').hidden, true);
    assert.equal(window.document.getElementById('two').hidden, false);
    assert.equal(links[1].getAttribute('aria-selected'), 'true');
    links[1].dispatchEvent(new window.KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true}));
    assert.equal(window.document.activeElement, links[0]);
    assert.equal(window.document.getElementById('two').hidden, true);
});

test('toolbar changes retain filters and store path while resetting pagination', () => {
    const {window} = page('');
    assert.ok(window.LokiCatalog);
    const result = new URL(window.LokiCatalog.toolbarUrl(window.location.href, 'product_list_order', 'price'));
    assert.equal(result.pathname, '/fr/category');
    assert.equal(result.searchParams.get('color'), 'red');
    assert.equal(result.searchParams.has('p'), false);
    assert.equal(result.searchParams.get('product_list_order'), 'price');
});

test('configurable selections constrain later choices and clear incompatible selections', () => {
    const {window} = page(`<form id="product_addtocart_form"><div data-loki-configurable><select name="super_attribute[10]"></select><select name="super_attribute[20]"></select></div></form>`);
    assert.ok(window.LokiCatalog);
    const root = window.document.querySelector('[data-loki-configurable]');
    root.dataset.lokiConfigurable = JSON.stringify({chooseText: 'Choose', attributes: {
        10: {id: '10', options: [{id: '1', label: 'Red', products: ['a']}, {id: '2', label: 'Blue', products: ['b']}]},
        20: {id: '20', options: [{id: '3', label: 'Small', products: ['a']}, {id: '4', label: 'Large', products: ['b']}]}
    }});
    window.LokiCatalog.init(window.document);
    const [color, size] = root.querySelectorAll('select');
    assert.equal(size.disabled, true);
    color.value = '1';
    color.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(size.disabled, false);
    assert.deepEqual(Array.from(size.options, option => option.value), ['', '3']);
    size.value = '3';
    color.value = '2';
    color.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(size.value, '');
    assert.deepEqual(Array.from(size.options, option => option.value), ['', '4']);
});

test('layered navigation toggles through Enter and keeps its expanded state accessible', () => {
    const {window} = page(`<div class="filter-options"><div class="filter-options-item"><div class="filter-options-title">Color</div><div class="filter-options-content">Red</div></div></div>`);
    assert.ok(window.LokiCatalog);
    window.LokiCatalog.init(window.document);
    const title = window.document.querySelector('.filter-options-title');
    const content = window.document.querySelector('.filter-options-content');
    assert.equal(content.hidden, false);
    title.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
    assert.equal(content.hidden, true);
    assert.equal(title.getAttribute('aria-expanded'), 'false');
});

test('quantity constraints reject invalid increments and grouped carts require a positive row', () => {
    const {window} = page(`<form id="product_addtocart_form"><input name="super_group[1]" class="qty" value="0" data-validate='{"validate-item-quantity":{"minAllowed":0,"maxAllowed":10,"qtyIncrements":2}}'><button type="submit">Add</button></form>`);
    window.LokiCatalog.init(window.document);
    const form = window.document.querySelector('form');
    const qty = form.querySelector('input');
    assert.equal(window.LokiCatalog.validate(form), false);
    qty.value = '3';
    assert.equal(window.LokiCatalog.validate(form), false);
    qty.value = '4';
    assert.equal(window.LokiCatalog.validate(form), true);
    qty.value = '11';
    assert.equal(window.LokiCatalog.validate(form), false);
});

test('configurable preconfigured attributes select the saved child and emit its prices', () => {
    const {window} = page(`<form id="product_addtocart_form"><div data-loki-configurable><select name="super_attribute[10]"></select></div></form>`);
    const root = window.document.querySelector('[data-loki-configurable]');
    root.dataset.lokiConfigurable = JSON.stringify({
        defaultValues: {10: '2'}, attributes: {10: {options: [{id: '2', label: 'Blue', products: ['b']}]}},
        optionPrices: {b: {finalPrice: {amount: 12}}}
    });
    let variant;
    root.addEventListener('loki:variant', event => { variant = event.detail; });
    window.LokiCatalog.init(window.document);
    assert.equal(root.querySelector('select').value, '2');
    assert.equal(variant.product, 'b');
    assert.equal(variant.prices.finalPrice.amount, 12);
});
