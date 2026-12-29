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

test('region data is not part of every page', () => {
    assert.doesNotMatch(layout('loki_theme_default'), /script\.component\.regions/);
    assert.match(layout('loki_theme_luma_regions'), /name="loki\.script\.component\.regions"/);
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

test('a saved address keeps its region when the address form opens', () => {
    const {document, factories} = page(
        '<form><select name="country_id"><option value="US">US</option></select>'
        + '<select name="region_id"><option value="">-</option></select><input name="region"></form><div></div>',
        'script/component/customer/regions.phtml'
    );
    const component = factories.LumaRegions();
    component.$el = document.querySelector('div');
    component.$el.dataset.regions = JSON.stringify({US: {1: {name: 'Alabama'}, 57: {name: 'Texas'}}});
    component.$el.dataset.selected = '57';
    component.init();
    assert.equal(document.querySelector('[name="region_id"]').value, '57');
    const template = read('templates/script/component/customer/regions.phtml');
    assert.match(template, /getBlock\('customer_address_edit'\)/);
    assert.match(template, /data-selected="<\?= \(int\)/);
});
