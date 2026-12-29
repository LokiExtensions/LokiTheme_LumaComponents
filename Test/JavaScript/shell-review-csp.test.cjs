const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {JSDOM} = require('jsdom');

const read = file => readFileSync(join(__dirname, '../..', file), 'utf8');

test('the only added CSP source lets reCAPTCHA reach its own endpoint', () => {
    const document = new JSDOM(read('etc/csp_whitelist.xml'), {contentType: 'text/xml'}).window.document;
    assert.deepEqual([...document.querySelectorAll('policy')].map(policy => policy.getAttribute('id')), ['connect-src']);
    assert.deepEqual(
        [...document.querySelectorAll('value')].map(value => [value.getAttribute('type'), value.textContent]),
        [['host', 'https://www.google.com/recaptcha/']]
    );
});
