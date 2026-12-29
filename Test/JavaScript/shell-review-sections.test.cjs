const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, tick} = require('./support/dom.cjs');

function setup() {
    const requests = [];
    const {window, factories} = page('', 'script/component/customer/forms.phtml', w => {
        w.fetch = async url => {
            const names = new URL(url).searchParams.get('sections');
            requests.push(names);
            return {ok: true, json: async () => Object.fromEntries(names.split(',').map(name => [name, {name}]))};
        };
    });
    const store = {data: {}, reset() {this.data = {};}};
    factories.LumaNativeForms().installPrivacy(store);
    const receive = value => window.dispatchEvent(Object.assign(new window.Event('storage'), {
        key: 'luma-private-invalidation', newValue: value
    }));

    return {window, store, requests, receive};
}

test('sections requested in the same turn share one request and are never requested twice', async () => {
    const {store, requests} = setup();
    const first = store.refresh('customer,cart,wishlist,messages');
    const all = [first, store.refresh('wishlist'), store.refresh('compare-products'), store.refresh('last-ordered-items')];
    await Promise.all(all);
    assert.deepEqual(requests, ['customer,cart,wishlist,messages,compare-products,last-ordered-items']);
    assert.equal(store.data['compare-products'].name, 'compare-products');
});

test('a section already in flight is not requested again', async () => {
    const {store, requests} = setup();
    const first = store.refresh('cart');
    await Promise.resolve();
    await Promise.resolve();
    await Promise.all([first, store.refresh('cart,wishlist')]);
    assert.deepEqual(requests, ['cart', 'wishlist']);
});

test('an invalidation names its sections for other tabs', () => {
    const {window, store} = setup();
    store.invalidateSections(['compare-products']);
    assert.deepEqual(JSON.parse(window.localStorage.getItem('luma-private-invalidation')).sections, ['compare-products']);
});

test('a receiving tab drops and reloads only the named sections', async () => {
    const {store, requests, receive} = setup();
    store.data = {customer: {name: 'customer'}, 'compare-products': {name: 'old'}};
    receive(JSON.stringify({at: 1, sections: ['compare-products', 'messages']}));
    assert.equal(store.data.customer.name, 'customer');
    await tick();
    assert.deepEqual(requests, ['compare-products']);
    assert.equal(store.data['compare-products'].name, 'compare-products');
});

test('an unnamed invalidation still clears everything', async () => {
    const {store, requests, receive} = setup();
    store.data = {customer: {name: 'customer'}};
    receive('123');
    assert.equal(store.data.customer, undefined);
    await tick();
    assert.deepEqual(requests, ['customer,cart,wishlist,messages']);
});

test('a full invalidation reloads the sections the tab holds or is still loading', async () => {
    const {store, requests, receive} = setup();
    store.data = {'compare-products': {name: 'old'}};
    const inFlight = store.refresh('last-ordered-items');
    await Promise.resolve();
    await Promise.resolve();
    receive('123');
    await inFlight;
    await tick();
    assert.deepEqual(requests, [
        'last-ordered-items',
        'customer,cart,wishlist,messages,compare-products,last-ordered-items'
    ]);
    assert.equal(store.data['last-ordered-items'].name, 'last-ordered-items');
});
