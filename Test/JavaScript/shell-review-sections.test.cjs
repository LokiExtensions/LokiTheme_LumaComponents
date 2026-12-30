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

test('a named invalidation clears everything when the session cookies changed meanwhile', async () => {
    let version = 'customer-a';
    const requests = [];
    const {window, factories} = page('', 'script/component/customer/forms.phtml', w => {
        w.MageCookies = {get: () => version};
        w.fetch = async url => {
            requests.push(new URL(url).searchParams.get('sections'));
            return {ok: true, json: async () => ({})};
        };
    });
    const store = {data: {}, reset() {this.data = {};}};
    factories.LumaNativeForms().installPrivacy(store);
    store.data = {customer: {name: 'customer'}};
    version = 'customer-b';
    window.dispatchEvent(Object.assign(new window.Event('storage'), {
        key: 'luma-private-invalidation', newValue: JSON.stringify({sections: ['cart']})
    }));
    assert.equal(store.data.customer, undefined);
    await tick();
    assert.deepEqual(requests, ['customer,cart,wishlist,messages']);
});

test('an invalidation also marks the sections stale for pages that keep the legacy scripts', () => {
    const {window, store} = setup();
    const key = 'mage-cache-storage-section-invalidation';
    window.localStorage.setItem(key, JSON.stringify({'last-ordered-items': true}));
    store.invalidateSections(['cart', 'messages']);
    assert.deepEqual(JSON.parse(window.localStorage.getItem(key)), {'last-ordered-items': true, cart: true});
});

test('a full reset marks the private sections stale for pages that keep the legacy scripts', () => {
    const {window, store} = setup();
    store.reset();
    assert.deepEqual(
        Object.keys(JSON.parse(window.localStorage.getItem('mage-cache-storage-section-invalidation'))),
        ['cart', 'compare-products', 'customer', 'wishlist']
    );
});

test('a full reset also marks every private section the legacy scripts hold', () => {
    const {window, store} = setup();
    window.localStorage.setItem('mage-cache-storage', JSON.stringify({
        'last-ordered-items': {}, 'paypal-billing-agreement': {}, cart: {}, messages: {}
    }));
    store.reset();
    assert.deepEqual(
        Object.keys(JSON.parse(window.localStorage.getItem('mage-cache-storage-section-invalidation'))).sort(),
        ['cart', 'compare-products', 'customer', 'last-ordered-items', 'paypal-billing-agreement', 'wishlist']
    );
});

test('unreadable legacy storage still marks the known sections stale', () => {
    const {window, store} = setup();
    window.localStorage.setItem('mage-cache-storage', '{');
    store.reset();
    assert.deepEqual(
        Object.keys(JSON.parse(window.localStorage.getItem('mage-cache-storage-section-invalidation'))),
        ['cart', 'compare-products', 'customer', 'wishlist']
    );
});
