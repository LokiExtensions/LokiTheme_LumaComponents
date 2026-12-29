const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, click, exists} = require('./support/dom.cjs');

test('add to wishlist and compare post exactly once through the delegated data-post handler', () => {
    const data = JSON.stringify({action: 'https://shop.test/wishlist/index/add/', data: {product: 1}});
    const {window, document, posted} = page(
        '<a href="#" data-js-component="LumaAddToWishlist">x</a>',
        'script/function/data-post.phtml'
    );
    const link = document.querySelector('a');
    link.setAttribute('data-post', data);
    click(window, link);
    assert.equal(posted.length, 1);
    for (const file of ['wishlist', 'compare']) {
        assert.equal(exists('templates/script/component/category/add-to-' + file + '.phtml'), false);
    }
});
