const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

const root = path.join(__dirname, '../../view/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function page(html, prepare = () => {}) {
    const dom = new JSDOM(html, {url: 'https://shop.example/fr/product.html', runScripts: 'outside-only'});
    prepare(dom.window);
    dom.window.eval(read('web/js/catalog.js'));
    dom.window.LokiCatalog.init(dom.window.document);
    return dom.window;
}

const press = (window, element, key) => {
    const event = new window.KeyboardEvent('keydown', {key, bubbles: true, cancelable: true});
    element.dispatchEvent(event);
    return event;
};

test('the mobile Shop By title opens and closes the layered navigation', () => {
    const window = page(`<div class="block filter"><div class="block-title filter-title"><strong data-role="title">Shop By</strong></div>
        <div class="block-content filter-content"><div class="filter-options"></div></div></div>`);
    const block = window.document.querySelector('.block.filter');
    const title = block.querySelector('strong');
    assert.equal(title.getAttribute('role'), 'button');
    assert.equal(title.tabIndex, 0);
    assert.equal(title.getAttribute('aria-expanded'), 'false');
    assert.equal(window.document.getElementById(title.getAttribute('aria-controls')).className, 'block-content filter-content');
    title.click();
    assert.equal(block.classList.contains('active'), true);
    assert.equal(window.document.body.classList.contains('filter-active'), true);
    assert.equal(title.getAttribute('aria-expanded'), 'true');
    press(window, block.querySelector('.filter-options'), 'Escape');
    assert.equal(block.classList.contains('active'), false);
    assert.equal(window.document.body.classList.contains('filter-active'), false);
    assert.equal(window.document.activeElement, title);
    press(window, title, 'Enter');
    assert.equal(title.getAttribute('aria-expanded'), 'true');
});

test('time option selects are named', () => {
    const window = page(`<form id="product_addtocart_form"><div data-loki-date-option data-hour-text="Heure" data-minute-text="Minute" data-day-part-text="AM ou PM">
        <select name="options[6][hour]"></select><select name="options[6][minute]"></select><select name="options[6][day_part]"></select></div></form>`);
    assert.deepEqual(Array.from(window.document.querySelectorAll('select'), select => select.getAttribute('aria-label')),
        ['Heure', 'Minute', 'AM ou PM']);
    const template = read('templates/catalog/date.phtml');
    for (const name of ['data-hour-text', 'data-minute-text', 'data-day-part-text']) {
        assert.match(template, new RegExp(name + '="<\\?= \\$escaper->escapeHtmlAttr\\(__\\('));
    }
});

const gallery = images => {
    const window = page(`<div data-loki-gallery data-close-text="Close" data-zoom-text="Zoom" data-next-text="Next" data-previous-text="Previous"
        data-viewer-text="Product image viewer" data-stage-text="Image, use the arrow keys to pan">
        <a data-gallery-full href="/one.jpg"><img data-gallery-main></a><div data-gallery-thumbnails></div></div>`, window => {
        window.document.querySelector('[data-loki-gallery]').dataset.lokiGallery = JSON.stringify(images);
    });
    const link = window.document.querySelector('[data-gallery-full]');
    const open = () => {
        const event = new window.MouseEvent('click', {bubbles: true, cancelable: true});
        link.dispatchEvent(event);
        return event.defaultPrevented;
    };
    return {window, open, dialog: () => window.document.querySelector('dialog.loki-viewer')};
};
const photos = [{img: '/one.jpg', full: '/one-full.jpg', caption: 'One'}, {img: '/two.jpg', full: '/two-full.jpg', caption: 'Two'}];

test('the image viewer dialog has a translated name', () => {
    const {open, dialog} = gallery(photos);
    open();
    assert.equal(dialog().getAttribute('aria-label'), 'Product image viewer');
    assert.match(read('templates/catalog/gallery.phtml'), /data-viewer-text="<\?= \$escaper->escapeHtmlAttr\(__\(/);
});
