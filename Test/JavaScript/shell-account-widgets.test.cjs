const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {JSDOM} = require('jsdom');

const root = join(__dirname, '../../view/frontend/templates');

function source(file) {
    return readFileSync(join(root, file), 'utf8')
        .match(/<script>([\s\S]*?)<\/script>/)[1]
        .replace(/<\?=[\s\S]*?\?>/g, 'translation');
}

function page(body, file, setup = () => {}) {
    const dom = new JSDOM('<!doctype html><body>' + body + '</body>', {
        url: 'https://shop.test/page',
        runScripts: 'outside-only'
    });
    const {window} = dom;
    setup(window);
    window.eval(source(file));
    return {window, document: window.document};
}

const fire = (window, element, type) => element.dispatchEvent(new window.Event(type, {bubbles: true, cancelable: true}));

function submit(window, form) {
    const event = new window.Event('submit', {bubbles: true, cancelable: true});
    form.dispatchEvent(event);
    return event;
}

function grecaptcha() {
    const api = {widgets: [], executed: [], resets: [], responses: {}};
    api.render = (element, parameters) => {
        api.widgets.push({element, parameters});
        return api.widgets.length - 1;
    };
    api.getResponse = id => api.responses[id] || '';
    api.execute = id => api.executed.push(id);
    api.reset = id => {
        api.resets.push(id);
        delete api.responses[id];
    };
    api.solve = (id, token) => {
        api.responses[id] = token;
        api.widgets[id].parameters.callback(token);
    };
    return api;
}

const captcha = (invisible, extra = '') => '<div data-loki-recaptcha=\'{"invisible":' + invisible
    + ',"rendering":{"sitekey":"test-key"' + (invisible ? ',"size":"invisible"' : '') + '}}\'' + extra + '></div>';
const recaptcha = 'script/component/recaptcha.phtml';

function captchaPage(body) {
    const api = grecaptcha();
    const result = page(body, recaptcha);
    result.load = () => {
        result.window.grecaptcha = api;
        result.window.lokiRecaptchaReady();
    };
    result.api = api;
    return result;
}

test('recaptcha loads the explicit api once and renders every protected form', () => {
    const {document, api, load} = captchaPage(
        '<form id="a">' + captcha(false) + '</form><form id="b">' + captcha(true) + '</form>'
    );
    const scripts = document.querySelectorAll('script[src^="https://www.google.com/recaptcha/api.js"]');
    assert.equal(scripts.length, 1);
    assert.match(scripts[0].src, /render=explicit/);
    load();
    load();
    assert.equal(api.widgets.length, 2);
    assert.equal(api.widgets[0].parameters.sitekey, 'test-key');
});

test('pages without protected forms never load google', () => {
    const {document} = captchaPage('<form></form>');
    assert.equal(document.querySelectorAll('script[src]').length, 0);
});

test('an unsolved checkbox challenge blocks the submit and explains why', () => {
    const {window, document, api, load} = captchaPage('<form>' + captcha(false) + '</form>');
    let reached = 0;
    document.addEventListener('submit', () => reached++, true);
    load();
    const form = document.querySelector('form');
    assert.equal(submit(window, form).defaultPrevented, true);
    assert.equal(reached, 0);
    assert.notEqual(document.querySelector('[role="alert"]').textContent, '');
    api.solve(0, 'token');
    assert.equal(document.querySelector('[role="alert"]').textContent, '');
    assert.equal(submit(window, form).defaultPrevented, false);
    assert.equal(reached, 1);
});

test('an invisible challenge executes on submit and resubmits with the same button', async () => {
    const {window, document, api, load} = captchaPage(
        '<form>' + captcha(true) + '<button name="send">Send</button></form>'
    );
    const resubmitted = [];
    const form = document.querySelector('form');
    form.requestSubmit = submitter => resubmitted.push(submitter);
    load();
    assert.equal(submit(window, form).defaultPrevented, true);
    assert.deepEqual(api.executed, [0]);
    api.solve(0, 'token');
    assert.equal(resubmitted.length, 0, 'browsers ignore a resubmit while the submit event is dispatching');
    await new Promise(resolve => window.setTimeout(resolve, 5));
    assert.equal(resubmitted.length, 1);
    assert.equal(submit(window, form).defaultPrevented, false);
});

test('a form is never submitted while the api is unavailable', () => {
    const {window, document} = captchaPage('<form>' + captcha(true) + '</form>');
    assert.equal(submit(window, document.querySelector('form')).defaultPrevented, true);
    assert.notEqual(document.querySelector('[role="alert"]').textContent, '');
});

test('expired tokens reset the widget', () => {
    const {api, load} = captchaPage('<form>' + captcha(false) + '</form>');
    load();
    api.widgets[0].parameters['expired-callback']();
    assert.deepEqual(api.resets, [0]);
});

test('the footer newsletter widget is moved into its form', () => {
    const {document} = captchaPage(
        '<form id="newsletter-validate-detail"></form>'
        + captcha(true, ' data-loki-recaptcha-form="newsletter-validate-detail"')
    );
    const host = document.querySelector('#newsletter-validate-detail [data-loki-recaptcha]');
    assert.equal(host.style.display, 'table-caption', 'must not become an extra cell of the newsletter table');
    assert.equal(host.style.captionSide, 'bottom');
});

const dob = 'script/component/date-of-birth.phtml';
const dobField = (value, format = 'MM/dd/y') => '<form><div data-loki-dob="' + format
    + '" data-min="1906-01-01" data-max="2026-12-28"><input type="text" name="dob" id="dob" value="'
    + value + '" required></div></form>';

test('date of birth uses a labelled native date input and submits the locale format', () => {
    const {window, document} = page(dobField('02/29/2000'), dob);
    const picker = document.getElementById('dob');
    assert.equal(picker.type, 'date');
    assert.equal(picker.value, '2000-02-29');
    assert.equal(picker.required, true);
    assert.equal(picker.min, '1906-01-01');
    assert.equal(picker.max, '2026-12-28');
    picker.value = '1990-07-04';
    fire(window, picker, 'input');
    assert.equal(new window.FormData(document.querySelector('form')).get('dob'), '07/04/1990');
    picker.value = '';
    fire(window, picker, 'change');
    assert.equal(new window.FormData(document.querySelector('form')).get('dob'), '');
});

test('date of birth follows day first locale formats', () => {
    const {window, document} = page(dobField('31.01.1985', 'dd.MM.y'), dob);
    const picker = document.getElementById('dob');
    assert.equal(picker.value, '1985-01-31');
    picker.value = '1985-12-05';
    fire(window, picker, 'input');
    assert.equal(new window.FormData(document.querySelector('form')).get('dob'), '05.12.1985');
});

test('an unreadable stored date of birth keeps the text input', () => {
    const {document} = page(dobField('sometime'), dob);
    assert.equal(document.getElementById('dob').type, 'text');
    assert.equal(document.getElementById('dob').value, 'sometime');
});

const password = 'script/component/password.phtml';
const passwordForm = '<form class="form-create-account">'
    + '<input type="email" name="email" value="jo@shop.test">'
    + '<div class="field"><div class="control">'
    + '<input type="password" name="password" id="password" data-password-min-length="8" '
    + 'data-password-min-character-sets="3">'
    + '<div data-role="password-strength-meter"><span data-role="password-strength-meter-label">None</span></div>'
    + '</div></div></form>';

function passwordPage(score = 3) {
    const result = page(passwordForm, password, window => {window.zxcvbn = () => ({score});});
    result.input = result.document.getElementById('password');
    result.meter = result.document.querySelector('[data-role="password-strength-meter"]');
    result.type = value => {
        result.input.value = value;
        fire(result.window, result.input, 'input');
    };
    return result;
}

test('password rules are enforced natively with the core minimum length and classes', () => {
    const {document, input, type, meter} = passwordPage();
    type('Ab1');
    assert.equal(input.checkValidity(), false);
    assert.equal(meter.className, 'password-weak');
    type('abcdefghij');
    assert.equal(input.checkValidity(), false);
    type('   Ab1    ');
    assert.equal(input.checkValidity(), false);
    type('jo@shop.test');
    assert.equal(input.checkValidity(), false);
    assert.equal(meter.className, 'password-weak');
    const note = document.getElementById(input.getAttribute('aria-describedby'));
    assert.notEqual(note.textContent, '');
    type('Abcdefg1');
    assert.equal(input.checkValidity(), true);
    assert.equal(note.textContent, '');
});

test('the strength meter follows the zxcvbn score', () => {
    for (const [score, name] of [[0, 'weak'], [2, 'medium'], [3, 'strong'], [4, 'very-strong']]) {
        const {type, meter} = passwordPage(score);
        type('Abcdefg1');
        assert.equal(meter.className, 'password-' + name);
        type('');
        assert.equal(meter.className, 'password-none');
    }
});

test('show password reveals every password field of an account form', () => {
    const {window, document} = page(
        '<form class="form-login"><input type="password" name="login[password]"></form>'
        + '<form class="other"><input type="password"></form>',
        password
    );
    const toggles = document.querySelectorAll('input[type="checkbox"]');
    assert.equal(toggles.length, 1);
    toggles[0].checked = true;
    fire(window, toggles[0], 'change');
    assert.equal(document.querySelector('.form-login input[name]').type, 'text');
    toggles[0].checked = false;
    fire(window, toggles[0], 'change');
    assert.equal(document.querySelector('.form-login input[name]').type, 'password');
});

test('submit buttons that core renders disabled are enabled once the widget is ready', () => {
    const {document, load} = captchaPage(
        '<form>' + captcha(false) + '<button type="submit" disabled>Send</button></form>'
        + '<form><button type="submit" disabled>Other</button></form>'
    );
    const [protectedButton, other] = document.querySelectorAll('button');
    assert.equal(protectedButton.disabled, true);
    load();
    assert.equal(protectedButton.disabled, false);
    assert.equal(other.disabled, true);
});
