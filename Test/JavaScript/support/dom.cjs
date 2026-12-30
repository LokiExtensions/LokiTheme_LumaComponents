const {readFileSync, existsSync} = require('node:fs');
const {join} = require('node:path');
const {JSDOM} = require('jsdom');

const view = join(__dirname, '../../../view/frontend');
const read = file => readFileSync(join(view, file), 'utf8');
const exists = file => existsSync(join(view, file));

function page(body, files, setup = () => {}, php = () => null) {
    const dom = new JSDOM('<!doctype html><body>' + body + '</body>', {
        url: 'https://shop.test/page',
        runScripts: 'outside-only'
    });
    const {window} = dom;
    const factories = {};
    const posted = [];
    window.Alpine = {data: (name, value) => {factories[name] = value;}, effect: callback => callback()};
    window.LOKI_FORM_KEY = 'fresh';
    window.matchMedia = () => ({matches: false, addEventListener: () => {}});
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.HTMLFormElement.prototype.submit = function () {
        posted.push({action: this.getAttribute('action'), data: Object.fromEntries(new window.FormData(this))});
    };
    setup(window);
    [].concat(files).forEach(file => window.eval(read('templates/' + file)
        .match(/<script>([\s\S]*?)<\/script>/)[1]
        .replace(/<\?=[\s\S]*?\?>/g, expression => php(expression) ?? 'translation')));
    window.document.dispatchEvent(new window.Event('alpine:init'));

    return {window, document: window.document, factories, posted};
}

const fire = (window, element, type, init = {}) => element.dispatchEvent(
    new window.Event(type, {bubbles: true, cancelable: true, ...init})
);
const click = (window, element) => element.dispatchEvent(
    new window.MouseEvent('click', {bubbles: true, cancelable: true})
);
const tick = () => new Promise(resolve => setTimeout(resolve, 5));

module.exports = {page, fire, click, tick, read, exists};
