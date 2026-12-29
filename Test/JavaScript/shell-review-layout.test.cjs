const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, fire, read} = require('./support/dom.cjs');

const layout = name => read('layout/' + name + '.xml');

test('knockout only core blocks are removed instead of rendered and stripped', () => {
    const xml = layout('loki_theme_remove_legacy_js');
    for (const block of ['authentication-popup', 'customer.section.config', 'customer.customer.data',
        'customer.data.invalidation.rules', 'pageCache']) {
        assert.ok(xml.includes('<referenceBlock name="' + block + '" remove="true"/>'), block);
    }
});

test('the bfcache block is removed once', () => {
    const count = [layout('loki_theme_default'), layout('loki_theme_remove_legacy_js')]
        .join('').match(/theme-optimization\.bfcache\.main/g).length;
    assert.equal(count, 1);
});

test('region data is only shipped to pages with a country select', () => {
    assert.doesNotMatch(layout('loki_theme_default'), /script\.component\.regions/);
    assert.match(layout('loki_theme_luma_regions'), /name="loki\.script\.component\.regions"/);
    for (const handle of ['customer_account_create', 'customer_address_form', 'checkout_cart_index',
        'multishipping_checkout_customer_address']) {
        assert.match(layout('loki_theme_' + handle), /<update handle="loki_theme_luma_regions"\/>/, handle);
    }
});

test('the estimate form shows only the label of the visible region field', () => {
    const {window, document, factories} = page(
        '<form><select name="country_id"><option value="US">US</option><option value="GB">GB</option></select>'
        + '<label for="region_id">State</label><select name="region_id" id="region_id"></select>'
        + '<label for="region">State</label><input name="region" id="region"></form><div></div>',
        'script/component/customer/regions.phtml'
    );
    const component = factories.LumaRegions();
    component.$el = document.querySelector('div');
    component.$el.dataset.regions = JSON.stringify({US: {1: {name: 'Texas'}}});
    component.init();
    const labels = () => [...document.querySelectorAll('label')].map(label => label.style.display);
    assert.deepEqual(labels(), ['block', 'none']);
    const country = document.querySelector('[name="country_id"]');
    country.value = 'GB';
    fire(window, country, 'change');
    assert.deepEqual(labels(), ['none', 'block']);
});
