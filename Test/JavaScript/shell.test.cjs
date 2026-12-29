const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const root = '../../view/frontend/templates/script/';
function script(file) {
    return readFileSync(require('node:path').join(__dirname, root, file), 'utf8')
        .match(/<script>([\s\S]*?)<\/script>/)[1]
        .replace(/<\?=[\s\S]*?\?>/g, 'translation');
}
function component(file, name, extra = {}) {
    let result;
    const context = {
        document: {addEventListener: (_, fn) => fn()},
        Alpine: {data: (key, factory) => {if (key === name) result = factory();}},
        ...extra
    };
    vm.runInNewContext(script(file), context);
    return result;
}
test('greeting treats customer fullname as text, never markup', async () => {
    const node = {};
    const c = component('component/top-links.phtml', 'LumaTopLinks');
    c.$el = {querySelector: selector => selector === '.logged-in' ? node : null};
    c.customer = {fullname: '<img src=x>'};
    const context = {
        document: {addEventListener: (_, fn) => fn()},
        Alpine: {data: (_, factory) => Object.assign(c, factory()), store: () => ({get: async () => c.customer})}
    };
    vm.runInNewContext(script('component/top-links.phtml'), context);
    await c.showGreeting();
    assert.equal(node.innerHTML, undefined);
    assert.equal(typeof node.textContent, 'string');
});
test('newsletter preserves native form validation instead of imperative submit', () => {
    const handlers = {};
    let submitted = false;
    const form = {
        addEventListener: (event, fn) => handlers[event] = fn,
        querySelector: () => null,
        appendChild: () => {},
        submit: () => {submitted = true;}
    };
    const c = component('component/newsletter.phtml', 'LumaNewsletter', {
        document: {
            addEventListener: (_, fn) => fn(),
            getElementById: () => form,
            createElement: () => ({})
        },
        window: {LOKI_FORM_KEY: 'fresh'},
    });
    c.$el = {getElementsByTagName: () => [{addEventListener: (event, fn) => handlers[event] = fn}]};
    c.init();
    assert.equal(typeof handlers.submit, 'function');
    assert.equal(handlers.click, undefined);
    assert.equal(submitted, false);
});
test('data-post rejects foreign actions and refreshes the form key', () => {
    const forms = [];
    const context = {
        URL, location: {href: 'https://shop.test/en/', origin: 'https://shop.test'},
        window: {LOKI_FORM_KEY: 'fresh'}, LOKI_FORM_KEY: 'fresh',
        document: {
            createElement: tag => ({tag, children: [], style: {}, appendChild(item) {this.children.push(item);}, submit() {this.submitted = true;}}),
            body: {appendChild: form => forms.push(form)}
        }
    };
    vm.runInNewContext(script('function/data-post.phtml'), context);
    const element = action => ({getAttribute: () => JSON.stringify({action, data: {form_key: 'stale', product: 9}})});
    context.LokiDataPost(element('https://foreign.test/steal'));
    assert.equal(forms.length, 0);
    context.LokiDataPost(element('/wishlist/index/add'));
    assert.equal(forms.length, 1);
    assert.deepEqual(forms[0].children.filter(x => x.name === 'form_key').map(x => x.value), ['fresh']);
});
test('mobile menu preserves parent URL and supports closing', () => {
    const source = script('component/mobile-menu.phtml');
    assert.doesNotMatch(source, /listItemAnchor\.href\s*=\s*['"]#/);
    assert.match(source, /Escape/);
    assert.match(source, /aria-expanded/);
    assert.doesNotMatch(source, /\.innerHTML/);
});
test('cookie consent uses website-scoped server configuration', () => {
    const source = script('component/cookie-notice.phtml');
    assert.doesNotMatch(source, /\{1:1\}/);
    assert.match(source, /cookieValue/);
});
test('search interactions do not intercept clicks on the whole form', () => {
    assert.doesNotMatch(script('function/toggle.phtml'), /searchMiniForm\.addEventListener\('click'/);
});
test('native forms reject invalid input before refreshing CSRF and invalidating sections', () => {
    let c;
    try {c = component('component/customer/forms.phtml', 'LumaNativeForms');} catch {}
    assert.ok(c, 'native forms component exists');
    let invalidated = false;
    let prevented = false;
    const key = {value: 'old'};
    c.invalidate = () => {invalidated = true;};
    c.prepareForm({target: {method: 'post', checkValidity: () => false, reportValidity() {}}, preventDefault() {prevented = true;}});
    assert.equal(prevented, true);
    assert.equal(invalidated, false);
});
test('main menu does not leak loop variables and exposes keyboard controls', () => {
    const source = script('component/main-menu.phtml');
    assert.doesNotMatch(source, /for \(level =/);
    assert.match(source, /Escape/);
    assert.match(source, /createElement\('button'\)/);
});
test('wishlist delegates guest handling to the server instead of stale client login checks', () => {
    assert.doesNotMatch(script('component/category/add-to-wishlist.phtml'), /customerSection/);
});
test('minicart displays private section values as text with named CSP handlers', () => {
    let c;
    class DOMParser {
        parseFromString(value) {
            return {body: {textContent: value}};
        }
    }
    try {c = component('component/cart/minicart.phtml', 'LumaMiniCart', {DOMParser});} catch {}
    assert.ok(c, 'minicart component exists');
    c.cart = {summary_count: 2, items: [{item_id: 7, product_name: '<img>'}]};
    assert.equal(c.count, 2);
    assert.equal(c.items[0].product_name, '<img>');
    c.open = true;
    c.$refs = {toggle: {focus() {}}};
    c.close();
    assert.equal(c.open, false);
});
test('account edit disables unchecked credential fields', () => {
    const c = component('component/customer/forms.phtml', 'LumaNativeForms');
    assert.equal(typeof c.accountFields, 'function');
    const field = {};
    const container = {style: {}, querySelectorAll: () => [field]};
    const form = {querySelector: selector => selector === '[data-role="change-email"]' ? {checked: false, addEventListener() {}} :
        selector === '[data-role="change-password"]' ? {checked: false, addEventListener() {}} : container};
    c.accountFields(form);
    assert.equal(field.disabled, true);
});
test('logout invalidates every private section and uses store-aware redirect', () => {
    const source = script('component/customer/logout.phtml');
    assert.match(source, /\.reset\(\)/);
    assert.doesNotMatch(source, /preloadLink\.href = '\/'/);
});
test('country selection switches between a region select and free text', () => {
    let c;
    try {c = component('component/customer/regions.phtml', 'LumaRegions', {
        document: {addEventListener: (_, fn) => fn(), createElement: () => ({})}
    });} catch {}
    assert.ok(c, 'region component exists');
    const select = {dataset: {}, style: {}, value: '', options: [], replaceChildren() {this.options = [];}, appendChild(option) {this.options.push(option);}};
    const text = {style: {}};
    c.regions = {US: {12: {name: 'California'}}};
    c.update({value: 'US'}, select, text);
    assert.equal(select.disabled, false);
    assert.equal(text.disabled, true);
    assert.equal(select.options[1].value, '12');
    c.update({value: 'NL'}, select, text);
    assert.equal(select.disabled, true);
    assert.equal(text.disabled, false);
});
test('cart totals, coupon and shipping are server forms rather than knockout placeholders', () => {
    const fs = require('node:fs');
    const path = require('node:path');
    const base = path.join(__dirname, '../../view/frontend/templates/cart');
    assert.ok(fs.existsSync(path.join(base, 'totals.phtml')));
    assert.match(fs.readFileSync(path.join(base, 'totals.phtml'), 'utf8'), /renderTotals/);
    assert.match(fs.readFileSync(path.join(base, 'coupon.phtml'), 'utf8'), /type="submit"/);
    assert.match(fs.readFileSync(path.join(base, 'shipping.phtml'), 'utf8'), /estimatePost/);
});
test('private section response started before logout cannot restore cleared customer state', async () => {
    let resolveResponse;
    const listeners = {};
    const c = component('component/customer/forms.phtml', 'LumaNativeForms', {
        fetch: () => new Promise(resolve => {resolveResponse = resolve;}),
        window: {addEventListener: (name, callback) => {listeners[name] = callback;}},
        URL, location: {href: 'https://shop.test/'}
    });
    assert.equal(typeof c.installPrivacy, 'function');
    const store = {data: {customer: {fullname: 'Before'}}, save() {}, reset() {this.data = {};}};
    c.installPrivacy(store);
    const request = store.refresh();
    store.reset();
    resolveResponse({ok: true, json: async () => ({customer: {fullname: 'Stale'}})});
    await request;
    assert.equal(store.data.customer, undefined);
    store.data = {customer: {fullname: 'Other tab'}};
    listeners.storage({key: 'mage-cache-storage', newValue: null});
    assert.equal(store.data.customer, undefined);
});
test('data-post includes edited wishlist quantity rather than default server payload', () => {
    const forms = [];
    const context = {
        URL, location: {href: 'https://shop.test/', origin: 'https://shop.test'}, window: {LOKI_FORM_KEY: 'fresh'},
        document: {createElement: () => ({children: [], style: {}, appendChild(x) {this.children.push(x);}, submit() {}}),
            body: {appendChild: form => forms.push(form)}}
    };
    vm.runInNewContext(script('function/data-post.phtml'), context);
    context.LokiDataPost({
        getAttribute: () => JSON.stringify({action: '/wishlist/index/cart', data: {item: 42, qty: 1}}),
        closest: () => ({querySelector: () => ({value: '3', reportValidity: () => true})})
    });
    assert.equal(forms[0].children.find(field => field.name === 'qty').value, '3');
});
test('dropdown keyboard activation toggles and Escape restores focus', () => {
    const handlers = {}, parentHandlers = {};
    let focused = false;
    const toggle = {
        tagName: 'SPAN', attrs: {},
        setAttribute(name, value) {this.attrs[name] = value;},
        getAttribute(name) {return this.attrs[name];},
        addEventListener(name, callback) {handlers[name] = callback;},
        click() {handlers.click({preventDefault() {}});},
        focus() {focused = true;},
        querySelector() {return null;},
        parentNode: {addEventListener(name, callback) {parentHandlers[name] = callback;}, contains() {return true;}}
    };
    const content = {style: {}};
    const context = {document: {getElementById: () => null, addEventListener() {}}};
    vm.runInNewContext(script('function/toggle.phtml') + '\nglobalThis.toggle = LokiToggle;', context);
    context.toggle.toggle(toggle, content);
    assert.equal(typeof handlers.keydown, 'function');
    handlers.keydown({key: 'Enter', preventDefault() {}});
    assert.equal(content.style.display, 'block');
    parentHandlers.keydown({key: 'Escape'});
    assert.equal(content.style.display, 'none');
    assert.equal(focused, true);
});
test('closed mobile navigation is inert and Escape returns focus', () => {
    const handlers = {}, events = {};
    let focused = false;
    const toggler = {
        attrs: {}, setAttribute(k, v) {this.attrs[k] = v;}, getAttribute(k) {return this.attrs[k];},
        addEventListener(k, v) {handlers[k] = v;}, contains() {return false;}, focus() {focused = true;}
    };
    const navigation = {prepend() {}, contains() {return false;}};
    const context = {
        matchMedia: () => ({matches: true, addEventListener() {}}),
        LokiTabs() {},
        document: {
            querySelector: s => s.includes('toggle-nav') ? toggler : navigation,
            documentElement: {classList: {toggle() {}}},
            addEventListener: (k, v) => {events[k] = v;},
            createElement: () => ({addEventListener() {}})
        }
    };
    vm.runInNewContext(script('component/mobile-menu.phtml'), context);
    assert.equal(navigation.inert, true);
    handlers.click({preventDefault() {}});
    assert.equal(navigation.inert, false);
    events.keydown({key: 'Escape'});
    assert.equal(navigation.inert, true);
    assert.equal(focused, true);
});
test('wishlist all-cart submits the existing validated form to its native endpoint', () => {
    const c = component('component/customer/forms.phtml', 'LumaNativeForms');
    assert.equal(typeof c.wishlistActions, 'function');
    let click;
    let submitted = false;
    const form = {requestSubmit() {submitted = true;}};
    const button = {addEventListener: (_, fn) => {click = fn;}, form};
    c.wishlistActions({querySelectorAll: () => [button]});
    click({currentTarget: button});
    assert.equal(submitted, true);
    assert.equal(form.method, 'post');
});
test('private refresh deduplicates requests and does not persist personal sections across stores', async () => {
    let calls = 0, saves = 0;
    const c = component('component/customer/forms.phtml', 'LumaNativeForms', {
        fetch: async () => {calls++; return {ok: true, json: async () => ({customer: {fullname: 'Fresh'}})};},
        window: {addEventListener() {}}, URL, location: {href: 'https://shop.test/'}
    });
    const store = {data: {}, save() {saves++;}, reset() {this.data = {};}};
    c.installPrivacy(store);
    await Promise.all([store.refresh('customer'), store.refresh('customer')]);
    assert.equal(calls, 1);
    assert.equal(store.data.customer.fullname, 'Fresh');
    assert.equal(saves, 0);
});
test('session-scoped sections reuse fresh data but reject a changed store context', () => {
    let cookieStore = 'en';
    const values = new Map();
    const extra = {
        window: {addEventListener() {}}, URL, location: {href: 'https://shop.test/'},
        MageCookies: {get: name => name === 'store' ? cookieStore : ''},
        sessionStorage: {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)}
    };
    const c = component('component/customer/forms.phtml', 'LumaNativeForms', extra);
    const createStore = () => ({data: {}, sectionLifetime: 3600, reset() {this.data = {};}});
    const first = createStore();
    c.installPrivacy(first);
    first.data.customer = {fullname: 'Fresh', data_id: Math.floor(Date.now() / 1000)};
    first.save();
    const next = createStore();
    c.installPrivacy(next);
    assert.equal(next.data.customer.fullname, 'Fresh');
    cookieStore = 'nl';
    assert.equal(typeof next.revalidate, 'function');
    next.revalidate();
    assert.equal(next.data.customer, undefined);
});
test('a cookie context change discards an already pending section response', async () => {
    let version = 'before', respond;
    const c = component('component/customer/forms.phtml', 'LumaNativeForms', {
        window: {addEventListener() {}}, URL, location: {href: 'https://shop.test/'},
        MageCookies: {get: () => version},
        fetch: () => new Promise(resolve => {respond = resolve;})
    });
    const store = {data: {}, reset() {this.data = {};}};
    c.installPrivacy(store);
    const pending = store.refresh('customer');
    version = 'after';
    respond({ok: true, json: async () => ({customer: {fullname: 'Stale'}})});
    await pending;
    assert.equal(store.data.customer, undefined);
});
test('redirect initialization broadcasts changed context but fresh reuse does not', () => {
    let version = 'before', notifications = 0;
    const values = new Map();
    const c = component('component/customer/forms.phtml', 'LumaNativeForms', {
        window: {addEventListener() {}},
        MageCookies: {get: () => version},
        localStorage: {setItem() {notifications++;}},
        sessionStorage: {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)}
    });
    const createStore = () => ({data: {}, reset() {this.data = {};}});
    const first = createStore();
    c.installPrivacy(first);
    first.save();
    c.installPrivacy(createStore());
    assert.equal(notifications, 0);
    version = 'after';
    const redirected = createStore();
    c.installPrivacy(redirected);
    assert.equal(notifications, 1);
    redirected.revalidate();
    c.installPrivacy(createStore());
    assert.equal(notifications, 1);
});
