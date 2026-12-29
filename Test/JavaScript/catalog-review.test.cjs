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
