const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, read, exists} = require('./support/dom.cjs');

const layout = read('layout/loki_theme_default.xml');

test('the header compare link is driven by the compare section', () => {
    assert.match(layout, /name="catalog\.compare\.link" template="LokiTheme_LumaComponents::compare\/link\.phtml"/);
    const template = read('templates/compare/link.phtml');
    assert.match(template, /x-data="LumaSidebar" data-section="compare-products" x-show="filled"/);
    assert.match(template, /x-text="section\.countCaption"/);
    assert.doesNotMatch(template, /no-display|data-bind|x-magento-init/);
});

test('the success page offers account creation as an ordinary link', () => {
    assert.ok(exists('templates/checkout/registration.phtml'));
    assert.match(layout, /name="checkout\.registration"\s+template="LokiTheme_LumaComponents::checkout\/registration\.phtml"/);
    const template = read('templates/checkout/registration.phtml');
    assert.match(template, /href="<\?= \$escaper->escapeUrl\(\$block->getCreateAccountUrl\(\)\) \?>"/);
    assert.match(template, /getEmailAddress\(\)/);
});

test('an empty wishlist counter is hidden so no empty parentheses remain', async () => {
    const {window, document, factories} = page(
        '<ul><li class="link wishlist"><a>My Wish List <span class="counter qty">1 item</span></a></li></ul>',
        'script/component/top-links.phtml',
        w => {w.Alpine.store = () => ({get: async () => ({counter: null})});}
    );
    const style = document.createElement('style');
    style.textContent = read('web/css/catalog.css').match(/\.link\.wishlist \.counter:empty \{[^}]*\}/)?.[0] || '';
    document.head.append(style);
    const links = factories.LumaTopLinks();
    links.$el = document.querySelector('ul');
    await links.showWishlistText();
    const counter = document.querySelector('.counter');
    assert.equal(counter.textContent, '');
    assert.equal(window.getComputedStyle(counter).display, 'none');
});
