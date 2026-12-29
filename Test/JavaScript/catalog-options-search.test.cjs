const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

function page(html) {
    const dom = new JSDOM(html, {url: 'https://shop.example/fr/', runScripts: 'outside-only'});
    dom.window.eval(fs.readFileSync(path.join(__dirname, '../../view/frontend/web/js/catalog.js'), 'utf8'));
    return dom.window;
}

test('downloadable select-all selects links and updates price without charging the select-all checkbox', () => {
    const window = page(`<div class="product-info-main"><span data-price-type="finalPrice" data-price-amount="10"><span class="price">$10</span></span></div>
        <form id="product_addtocart_form"><div class="field required" data-loki-downloadable data-currency="USD"><input name="links[]" type="checkbox" value="1"><input name="links[]" type="checkbox" value="2"><input id="links_all" type="checkbox"></div></form>`);
    const root = window.document.querySelector('[data-loki-downloadable]');
    root.dataset.lokiDownloadable = JSON.stringify({links: {1: {finalPrice: 3}, 2: {finalPrice: 4}}});
    window.LokiCatalog.init(window.document);
    const all = window.document.getElementById('links_all');
    all.click();
    assert.equal(root.querySelectorAll('[name="links[]"]:checked').length, 2);
    assert.equal(window.document.querySelector('[data-price-amount]').dataset.priceAmount, '17');
    all.click();
    assert.equal(window.document.querySelector('[data-price-amount]').dataset.priceAmount, '10');
    root.querySelector('[name="links[]"]').checked = true;
    assert.equal(window.LokiCatalog.validate(window.document.querySelector('form')), true);
});

test('file option change and deletion update server action and file eligibility', () => {
    const window = page(`<form id="product_addtocart_form"><div class="field file"><a id="change-options_4_file" href="#">Change</a>
        <input id="delete-options_4_file" type="checkbox"><div id="input-box-options_4_file"><input id="options_4_file" name="options_4_file" type="file" disabled>
        <input name="options_4_file_action" value="save_old"></div></div></form>`);
    window.LokiCatalog.init(window.document);
    window.document.getElementById('change-options_4_file').click();
    assert.equal(window.document.getElementById('options_4_file').disabled, false);
    assert.equal(window.document.querySelector('[name="options_4_file_action"]').value, 'save_new');
    window.document.getElementById('delete-options_4_file').click();
    assert.equal(window.document.getElementById('options_4_file').disabled, true);
    assert.equal(window.document.querySelector('[name="options_4_file_action"]').value, '');
});

test('search suggestions render text safely and retain the store endpoint', async () => {
    const window = page(`<form data-loki-search data-suggest-url="/fr/search/ajax/suggest/" data-min-length="2">
        <input name="q" list="suggestions"><datalist id="suggestions"></datalist></form>`);
    let requested;
    window.fetch = async url => {
        requested = new URL(url);
        return {ok: true, json: async () => [{title: '<img src=x onerror=alert(1)>', num_results: 2}]};
    };
    window.LokiCatalog.init(window.document);
    const input = window.document.querySelector('input');
    input.value = 'shirt';
    await window.LokiCatalog.suggest(window.document.querySelector('form'));
    assert.equal(requested.pathname, '/fr/search/ajax/suggest/');
    assert.equal(requested.searchParams.get('q'), 'shirt');
    assert.equal(window.document.querySelector('option').value, '<img src=x onerror=alert(1)>');
    assert.equal(window.document.querySelector('datalist img'), null);
});

test('native date option synchronizes the server internal date and rejects partial optional date-time', () => {
    const window = page(`<form id="product_addtocart_form"><div data-loki-date-option>
        <input type="date" name="options[1][date]"><input type="hidden" name="options[1][date_internal]">
        <select name="options[1][hour]"><option value="">Hour</option><option value="12">12</option></select>
        <select name="options[1][minute]"><option value="">Minute</option><option value="0">00</option></select>
        </div></form>`);
    window.LokiCatalog.init(window.document);
    const form = window.document.querySelector('form');
    const date = form.querySelector('[type="date"]');
    date.value = '2027-01-02';
    date.dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(form.querySelector('[type="hidden"]').value, '2027-01-02 00:00:00');
    assert.equal(window.LokiCatalog.validate(form), false);
    form.querySelector('[name="options[1][hour]"]').value = '12';
    form.querySelector('[name="options[1][minute]"]').value = '0';
    form.querySelector('[name="options[1][minute]"]').dispatchEvent(new window.Event('change', {bubbles: true}));
    assert.equal(form.querySelector('[type="hidden"]').value, '2027-01-02 12:00:00');
    assert.equal(window.LokiCatalog.validate(form), true);
});
