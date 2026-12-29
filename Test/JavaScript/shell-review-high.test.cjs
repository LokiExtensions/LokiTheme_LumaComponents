const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, fire, click, read} = require('./support/dom.cjs');

const lookup = '<form><div class="field required"><select id="quick-search-type-id"><option value="email">Email</option>'
    + '<option value="zip">ZIP</option></select></div>'
    + '<div id="oar-email" class="field required"><input name="oar_email" type="email"></div>'
    + '<div id="oar-zip" class="field required"><input name="oar_zip"></div></form>';

test('guest order lookup only requires the field of the chosen lookup type', () => {
    const {window, document, factories} = page(lookup, 'script/component/customer/forms.phtml');
    factories.LumaNativeForms().enhance(document.querySelector('form'));
    const email = document.querySelector('[name="oar_email"]');
    const zip = document.querySelector('[name="oar_zip"]');
    assert.deepEqual([email.required, zip.required], [true, false]);
    const posted = () => [...new window.FormData(document.querySelector('form')).keys()];
    assert.deepEqual(posted(), ['oar_email', 'oar_zip'], 'core reads both fields whatever the lookup type');
    assert.equal(document.getElementById('oar-zip').style.display, 'none');
    const select = document.getElementById('quick-search-type-id');
    select.value = 'zip';
    fire(window, select, 'change');
    assert.deepEqual([email.required, zip.required], [false, true]);
    assert.deepEqual(posted(), ['oar_email', 'oar_zip']);
    assert.equal(document.getElementById('oar-zip').style.display, 'block');
    assert.equal(document.getElementById('oar-email').style.display, 'none');
});

test('links, buttons and controls get a visible keyboard focus indicator', () => {
    const css = read('web/css/catalog.css');
    for (const selector of ['a', 'button', 'input', 'select', 'textarea', 'summary', '[tabindex]']) {
        assert.ok(css.includes(selector + ':focus-visible'), selector);
    }
    assert.match(css, /:focus-visible \{\s+box-shadow: 0 0 0 4px #fff;\s+outline: 2px solid #006bb4;/);
});

const toggle = 'script/function/toggle.phtml';
const search = '<form id="search_mini_form"><label class="label" for="search">Search</label>'
    + '<input id="search" type="text"><button>Go</button></form><a href="#">next</a>';

test('the off-screen search field is revealed as soon as it receives focus', () => {
    const {document} = page(search, toggle);
    const form = document.getElementById('search_mini_form');
    const input = document.getElementById('search');
    input.focus();
    assert.ok(form.classList.contains('active'));
    assert.ok(form.querySelector('label').classList.contains('active'));
    form.querySelector('button').focus();
    assert.ok(form.classList.contains('active'));
    document.querySelector('a').focus();
    assert.ok(!form.classList.contains('active'));
});

test('a trigger wrapping a button does not nest two interactive controls', () => {
    const {window, document} = page(
        '<li><span id="t" role="link" tabindex="0"><button type="button" tabindex="-1">Change</button></span>'
        + '<div id="c">menu</div></li>',
        []
    );
    window.eval(read('templates/' + toggle).match(/<script>([\s\S]*?)<\/script>/)[1]
        + ';LokiToggle.toggle("#t", "#c");');
    const trigger = document.getElementById('t');
    const button = trigger.querySelector('button');
    assert.equal(trigger.hasAttribute('role'), false);
    assert.equal(trigger.hasAttribute('tabindex'), false);
    assert.equal(button.tabIndex, 0);
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    click(window, button);
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    assert.equal(document.getElementById('c').style.display, 'block');
});
