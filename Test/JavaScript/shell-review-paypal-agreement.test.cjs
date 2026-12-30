const {test} = require('node:test');
const assert = require('node:assert/strict');
const {page, click, tick, read} = require('./support/dom.cjs');

const start = 'https://shop.test/paypal/express/start/button/1/';
const body = `<a class="loki-paypal-start" id="link" href="${start}"><span>PayPal</span></a>`
    + '<a class="loki-paypal-start" id="payflow" href="https://shop.test/paypal/payflowexpress/start/button/1/">P</a>'
    + '<form><input name="qty" required value="1">'
    + `<button type="submit" class="loki-paypal-start" name="return_url" value="${start}">PayPal</button></form>`;

function setup({ask = true, answer = true, fails = false} = {}) {
    const calls = {fetched: [], asked: [], opened: [], submitted: []};
    const loaded = page(body, 'script/component/paypal-agreement.phtml', window => {
        window.fetch = async url => {
            calls.fetched.push(String(url));
            if (fails) {
                throw new Error('offline');
            }

            const section = ask ? {askToCreate: true, confirmMessage: 'Sign a &quot;billing&quot; agreement?'} : {};
            return {ok: true, json: async () => ({'paypal-billing-agreement': section})};
        };
        window.confirm = message => {
            calls.asked.push(message);
            return answer;
        };
        window.open = url => calls.opened.push(url);
        window.HTMLFormElement.prototype.requestSubmit = function (button) {
            calls.submitted.push(button.value);
        };
    });

    return {...loaded, calls};
}

async function press({window, document}, selector) {
    const proceeds = click(window, document.querySelector(selector));
    await tick();
    return proceeds;
}

test('an accepted question starts PayPal with a billing agreement request', async () => {
    const shop = setup();
    assert.equal(await press(shop, '#link span'), false);
    assert.match(shop.calls.fetched[0], /sections=paypal-billing-agreement/);
    assert.deepEqual(shop.calls.asked, ['Sign a "billing" agreement?']);
    assert.deepEqual(shop.calls.opened, [start + '?paypal_ec_create_ba=1']);
});

test('a declined question starts PayPal without one', async () => {
    const shop = setup({answer: false});
    await press(shop, '#link');
    assert.deepEqual(shop.calls.opened, [start]);
});

test('nothing is asked when no agreement is needed or the section cannot be loaded', async () => {
    for (const options of [{ask: false}, {fails: true}]) {
        const shop = setup(options);
        await press(shop, '#link');
        assert.deepEqual(shop.calls.asked, []);
        assert.deepEqual(shop.calls.opened, [start]);
    }
});

test('the product page button submits the form with the agreement request', async () => {
    const shop = setup();
    await press(shop, 'button');
    assert.deepEqual(shop.calls.submitted, [start + '?paypal_ec_create_ba=1']);
});

test('a later refusal removes the agreement request accepted before', async () => {
    const answers = [true, false];
    const shop = setup();
    shop.window.confirm = () => answers.shift();
    await press(shop, 'button');
    shop.document.querySelector('button').value = shop.calls.submitted[0];
    await press(shop, 'button');
    assert.deepEqual(shop.calls.submitted, [start + '?paypal_ec_create_ba=1', start]);
});

test('an invalid product form and Payflow Express are left to the browser', async () => {
    const shop = setup();
    shop.document.querySelector('input').value = '';
    await press(shop, 'button');
    shop.document.querySelector('#payflow').addEventListener('click', event => {
        assert.equal(event.defaultPrevented, false);
    });
    await press(shop, '#payflow');
    assert.deepEqual(shop.calls.fetched, []);
});

test('the script is part of the default layout', () => {
    assert.match(read('layout/loki_theme_default.xml'), /script\/component\/paypal-agreement\.phtml/);
});
