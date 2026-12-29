const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, click, fire} = require('./support/dom.cjs');

const shell = '<a class="skip">s</a><div class="page-wrapper"><header><div class="panel header"><ul class="header links" id="header-links">'
    + '<li class="greet welcome"><span class="logged-in"></span></li>'
    + '<li class="customer-welcome"><span class="customer-name"><button>Change</button></span><div class="customer-menu"><ul>'
    + '<li><a href="/customer/account/" id="abc">My Account</a></li><li class="authorization-link"><a href="/logout">Sign Out</a></li></ul></div></li>'
    + '<li class="authorization-link"><a href="/logout">Sign Out</a></li></ul></div>'
    + '<span data-action="toggle-nav">Toggle</span></header>'
    + '<div class="nav-sections"><div id="store.menu"></div><div id="store.links"></div></div>'
    + '<main></main><footer></footer></div>';

function drawer(matches = true) {
    return page(shell, 'script/component/mobile-menu.phtml', window => {
        window.matchMedia = () => ({matches, addEventListener: () => {}});
        window.LokiTabs = () => {};
    });
}

test('the mobile drawer offers the header account links with unique ids', () => {
    const {document} = drawer();
    const links = document.getElementById('store.links');
    assert.deepEqual([...links.querySelectorAll('a')].map(link => link.textContent), ['My Account', 'Sign Out']);
    assert.equal(links.querySelector('.customer-welcome'), null);
    assert.equal(document.querySelectorAll('#header-links').length, 1);
    assert.equal(document.querySelectorAll('#abc').length, 1);
});

test('opening the drawer focuses Close and makes only the background inert until it closes', () => {
    const {window, document} = drawer();
    const toggler = document.querySelector('[data-action="toggle-nav"]');
    const state = () => ['.skip', 'header', 'main', 'footer'].map(selector => Boolean(document.querySelector(selector).inert));
    document.querySelector('main').inert = true;
    click(window, toggler);
    assert.equal(document.activeElement, document.querySelector('.nav-sections > button'));
    assert.deepEqual(state(), [true, true, true, true]);
    assert.equal(document.querySelector('.nav-sections').inert, false);
    fire(window, document, 'keydown');
    const escape = new window.KeyboardEvent('keydown', {key: 'Escape'});
    document.dispatchEvent(escape);
    assert.deepEqual([state()[0], state()[1], state()[3]], [false, false, false]);
    assert.equal(document.querySelector('main').inert, true, 'elements that were inert before stay inert');
});

test('the desktop navigation never makes the page inert', () => {
    const {window, document} = drawer(false);
    click(window, document.querySelector('[data-action="toggle-nav"]'));
    assert.ok(!document.querySelector('header').inert);
});

test('the top menu drops application menu roles that it does not implement', () => {
    const {window, document, factories} = page(
        '<nav><ul><li role="presentation"><a href="/a" role="menuitem">A</a></li></ul></nav>',
        'script/component/main-menu.phtml'
    );
    const menu = factories.LumaMainMenu();
    menu.$el = document.querySelector('nav');
    menu.init();
    assert.equal(document.querySelectorAll('[role="menuitem"], [role="presentation"]').length, 0);
});
