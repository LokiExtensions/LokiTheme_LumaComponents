const {test} = require('node:test');
const assert = require('node:assert/strict');
const {read, exists} = require('./support/dom.cjs');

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
