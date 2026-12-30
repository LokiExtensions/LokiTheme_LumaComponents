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

function submission() {
    const gates = {};
    const gate = name => new Promise(resolve => {gates[name] = resolve;});
    const store = {data: {}, refreshPromises: {}, reset() {this.data = {};}};
    const {window, document, factories} = page(
        '<form method="post" action="https://shop.test/contact/index/post/">'
        + '<button name="send" value="1">Submit</button></form>',
        'script/component/customer/forms.phtml',
        w => {
            w.Alpine.store = () => store;
            w.fetch = async () => {
                await gate('own');
                return {ok: true, json: async () => ({})};
            };
        }
    );
    const component = factories.LumaNativeForms();
    component.installPrivacy(store);
    const posted = [];
    document.addEventListener('submit', event => component.prepareForm(event), true);
    document.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        posted.push(event.submitter?.name);
    });
    const submit = () => document.querySelector('form').requestSubmit(document.querySelector('button'));

    return {store, gates, gate, posted, submit};
}

test('a form is only posted once no request can still consume its messages', async () => {
    const {store, gates, gate, posted, submit} = submission();
    store.refreshPromises.messages = gate('original');
    store.refresh('cart,messages').catch(() => {});
    await tick();
    submit();
    submit();
    gates.own();
    await tick();
    assert.deepEqual(posted, [], 'the request started before our loader is still running');
    delete store.refreshPromises.messages;
    gates.original();
    await tick();
    assert.deepEqual(posted, ['send']);
});

test('a request forgotten by an invalidation is still awaited', async () => {
    const {store, gates, posted, submit} = submission();
    store.refresh('messages').catch(() => {});
    await tick();
    store.reset();
    submit();
    await tick();
    assert.deepEqual(posted, []);
    gates.own();
    await tick();
    assert.deepEqual(posted, ['send']);
});

test('a form is posted straight away when nothing is loading', () => {
    const {posted, submit} = submission();
    submit();
    assert.deepEqual(posted, ['send']);
});
