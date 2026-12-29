const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

const root = path.join(__dirname, '../../view/frontend');

function page(html) {
    const dom = new JSDOM(html, {url: 'https://shop.example/product.html', runScripts: 'outside-only'});
    dom.window.eval(fs.readFileSync(path.join(root, 'web/js/catalog.js'), 'utf8'));
    return dom.window;
}

test('the shell form enhancer does not require every checkbox of a product option group', () => {
    const window = page(`<form id="product_addtocart_form"><div class="field required">
        <input type="checkbox" name="links[]" value="1"><input type="checkbox" name="links[]" value="2"></div></form>`);
    const template = fs.readFileSync(path.join(root, 'templates/script/component/customer/forms.phtml'), 'utf8');
    const script = template.split('<script>')[1].split('</script>')[0].replace(/<\?=[\s\S]*?\?>/g, '');
    let factory;
    window.Alpine = {data: (name, callback) => { factory = callback; }};
    window.eval(script);
    window.document.dispatchEvent(new window.Event('alpine:init'));
    factory().enhance(window.document.querySelector('form'));
    assert.deepEqual(Array.from(window.document.querySelectorAll('input'), input => input.required), [false, false]);
});

test('bundle checkbox selections named per selection are priced and summarised', () => {
    const window = page(`<form id="product_addtocart_form"><div data-loki-bundle data-currency="USD">
        <input type="checkbox" name="bundle_option[2][3]" value="3"></div>
        <span data-price-type="finalPrice" data-price-amount="0"><span class="price">$0</span></span><ul data-loki-bundle-summary></ul></form>`);
    window.document.querySelector('[data-loki-bundle]').dataset.lokiBundle = JSON.stringify({
        prices: {finalPrice: {amount: 0}},
        options: {2: {selections: {3: {name: 'Membership', qty: 1, prices: {finalPrice: {amount: 49}}}}}}
    });
    window.LokiCatalog.init(window.document);
    const box = window.document.querySelector('input');
    box.checked = true;
    box.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(window.document.querySelector('[data-price-amount]').dataset.priceAmount, '49');
    assert.equal(window.document.querySelector('ul').textContent, '1 × Membership');
});

test('grouped rows left at zero are not held to the minimum quantity', () => {
    const attributes = `class="qty" data-no-validation-for-zero-qty="true" data-validate='{"validate-item-quantity":{"minAllowed":1}}'`;
    const window = page(`<form id="product_addtocart_form"><input name="super_group[5]" value="2" ${attributes}>
        <input name="super_group[6]" value="0" ${attributes}></form>`);
    window.LokiCatalog.init(window.document);
    const form = window.document.querySelector('form');
    assert.equal(window.LokiCatalog.validate(form), true);
    form.querySelector('input').value = '0';
    assert.equal(window.LokiCatalog.validate(form), false);
});
