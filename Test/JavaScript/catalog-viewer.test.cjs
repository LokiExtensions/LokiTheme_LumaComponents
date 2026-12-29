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

test('the gallery opens a fullscreen viewer with navigation and zoom, and keeps video links', () => {
    const window = page(`<div data-loki-gallery data-close-text="Close" data-zoom-text="Zoom" data-next-text="Next" data-previous-text="Previous">
        <a data-gallery-full href="/one-full.jpg"><img data-gallery-main></a><div data-gallery-thumbnails></div></div>`);
    const root = window.document.querySelector('[data-loki-gallery]');
    root.dataset.lokiGallery = JSON.stringify([
        {img: '/one.jpg', full: '/one-full.jpg', caption: 'One'},
        {img: '/two.jpg', full: '/two-full.jpg', caption: 'Two'},
        {img: '/poster.jpg', full: '/poster.jpg', videoUrl: 'https://video.example/v', caption: 'Film'}
    ]);
    window.LokiCatalog.init(window.document);
    const link = root.querySelector('[data-gallery-full]');
    const open = () => {
        const event = new window.MouseEvent('click', {bubbles: true, cancelable: true});
        link.dispatchEvent(event);
        return event.defaultPrevented;
    };
    assert.equal(open(), true);
    const dialog = window.document.querySelector('dialog.loki-viewer');
    const image = dialog.querySelector('img');
    const button = name => dialog.querySelector('[aria-label="' + name + '"]');
    assert.equal(dialog.open, true);
    assert.equal(image.getAttribute('src'), '/one-full.jpg');
    button('Next').click();
    assert.equal(image.getAttribute('src'), '/two-full.jpg');
    assert.equal(image.alt, 'Two');
    button('Zoom').click();
    assert.equal(dialog.classList.contains('loki-zoomed'), true);
    assert.equal(button('Zoom').getAttribute('aria-pressed'), 'true');
    button('Zoom').click();
    dialog.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'ArrowLeft', bubbles: true}));
    assert.equal(image.getAttribute('src'), '/one-full.jpg');
    assert.equal(dialog.classList.contains('loki-zoomed'), false);
    button('Close').click();
    assert.equal(dialog.open, false);
    root.querySelectorAll('[data-gallery-thumbnails] button')[2].click();
    assert.equal(open(), false);
});

test('dialog triggers open and close their popup', () => {
    const window = page(`<button type="button" data-loki-dialog="map-1">Click for price</button>
        <dialog id="map-1"><p>1.00</p><button type="button" data-loki-dialog-close>Close</button></dialog>`);
    window.LokiCatalog.init(window.document);
    const dialog = window.document.getElementById('map-1');
    window.document.querySelector('[data-loki-dialog]').click();
    assert.equal(dialog.open, true);
    dialog.querySelector('[data-loki-dialog-close]').click();
    assert.equal(dialog.open, false);
});

test('text options limit their length and count the remaining characters', () => {
    const window = page(`<form id="product_addtocart_form"><div data-loki-options data-remaining-text="%1 characters remaining">
        <div class="field"><textarea name="options[4]" data-validate='{"maxlength":"10"}'></textarea>
        <p class="note">Maximum 10 characters <span class="character-counter no-display"></span></p></div></div></form>`);
    window.document.querySelector('[data-loki-options]').dataset.lokiOptions = '{}';
    window.LokiCatalog.init(window.document);
    const field = window.document.querySelector('textarea');
    const counter = window.document.querySelector('.character-counter');
    assert.equal(field.maxLength, 10);
    field.value = 'abcd';
    field.dispatchEvent(new window.Event('input', {bubbles: true}));
    assert.equal(counter.textContent, '6 characters remaining');
    assert.equal(counter.classList.contains('no-display'), false);
});

const widget = (type, extra = '') => `<div data-loki-recent="${type}" data-url="https://shop.example/rest/fr/V1/products-render-info"
    data-store-id="2" data-currency="EUR" data-size="2" hidden><strong>Recently</strong><ol></ol></div>${extra}`;
const tick = window => new Promise(resolve => window.setTimeout(resolve, 0));

test('viewed products are remembered and listed newest first without the current one', async () => {
    const window = page(widget('viewed', '<form id="product_addtocart_form"><input type="hidden" name="product" value="9"></form>'));
    window.localStorage.setItem('loki_recently_viewed', JSON.stringify(['5', '7', '8']));
    let requested;
    window.fetch = async url => {
        requested = new URL(url);
        return {ok: true, json: async () => ({items: ['5', '7'].map(id => ({
            id: Number(id), name: '<b>Product ' + id + '</b>', url: 'https://shop.example/fr/' + id + '.html',
            images: [{url: 'https://shop.example/' + id + '.jpg', code: 'x'}],
            price_info: {formatted_prices: {final_price: '<span class="price">€' + id + '.00</span>'}}
        })).reverse()})};
    };
    window.LokiCatalog.init(window.document);
    await tick(window);
    await tick(window);
    const root = window.document.querySelector('[data-loki-recent]');
    assert.equal(root.hidden, false);
    assert.equal(requested.pathname, '/rest/fr/V1/products-render-info');
    assert.equal(requested.searchParams.get('searchCriteria[filterGroups][0][filters][0][value]'), '5,7');
    assert.equal(requested.searchParams.get('storeId'), '2');
    assert.equal(requested.searchParams.get('currencyCode'), 'EUR');
    assert.deepEqual(Array.from(root.querySelectorAll('li a.product-item-link'), link => link.textContent),
        ['<b>Product 5</b>', '<b>Product 7</b>']);
    assert.equal(root.querySelector('li .price').textContent, '€5.00');
    assert.deepEqual(JSON.parse(window.localStorage.getItem('loki_recently_viewed')), ['9', '5', '7', '8']);
});

test('products added to compare are remembered and an empty history stays hidden', async () => {
    const window = page(widget('compared',
        `<a href="#" data-post='{"action":"https://shop.example/fr/catalog/product_compare/add/","data":{"product":"12"}}'><span>Compare</span></a>`));
    window.fetch = async () => assert.fail('nothing to request');
    window.LokiCatalog.init(window.document);
    assert.equal(window.document.querySelector('[data-loki-recent]').hidden, true);
    window.document.querySelector('[data-post] span').click();
    assert.deepEqual(JSON.parse(window.localStorage.getItem('loki_recently_compared')), ['12']);
});
