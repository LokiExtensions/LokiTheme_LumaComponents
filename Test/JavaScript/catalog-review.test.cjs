const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

const root = path.join(__dirname, '../../view/frontend');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function page(html, prepare = () => {}) {
    const dom = new JSDOM(html, {url: 'https://shop.example/fr/product.html', runScripts: 'outside-only'});
    prepare(dom.window);
    dom.window.eval(read('web/js/catalog.js'));
    dom.window.LokiCatalog.init(dom.window.document);
    return dom.window;
}

const press = (window, element, key) => {
    const event = new window.KeyboardEvent('keydown', {key, bubbles: true, cancelable: true});
    element.dispatchEvent(event);
    return event;
};

test('the mobile Shop By title opens and closes the layered navigation', () => {
    const window = page(`<div class="block filter"><div class="block-title filter-title"><strong data-role="title">Shop By</strong></div>
        <div class="block-content filter-content"><div class="filter-options"></div></div></div>`);
    const block = window.document.querySelector('.block.filter');
    const title = block.querySelector('strong');
    assert.equal(title.getAttribute('role'), 'button');
    assert.equal(title.tabIndex, 0);
    assert.equal(title.getAttribute('aria-expanded'), 'false');
    assert.equal(window.document.getElementById(title.getAttribute('aria-controls')).className, 'block-content filter-content');
    title.click();
    assert.equal(block.classList.contains('active'), true);
    assert.equal(window.document.body.classList.contains('filter-active'), true);
    assert.equal(title.getAttribute('aria-expanded'), 'true');
    press(window, block.querySelector('.filter-options'), 'Escape');
    assert.equal(block.classList.contains('active'), false);
    assert.equal(window.document.body.classList.contains('filter-active'), false);
    assert.equal(window.document.activeElement, title);
    press(window, title, 'Enter');
    assert.equal(title.getAttribute('aria-expanded'), 'true');
});

test('time option selects are named', () => {
    const window = page(`<form id="product_addtocart_form"><div data-loki-date-option data-hour-text="Heure" data-minute-text="Minute" data-day-part-text="AM ou PM">
        <select name="options[6][hour]"></select><select name="options[6][minute]"></select><select name="options[6][day_part]"></select></div></form>`);
    assert.deepEqual(Array.from(window.document.querySelectorAll('select'), select => select.getAttribute('aria-label')),
        ['Heure', 'Minute', 'AM ou PM']);
    const template = read('templates/catalog/date.phtml');
    for (const name of ['data-hour-text', 'data-minute-text', 'data-day-part-text']) {
        assert.match(template, new RegExp(name + '="<\\?= \\$escaper->escapeHtmlAttr\\(__\\('));
    }
});

const gallery = images => {
    const window = page(`<div data-loki-gallery data-close-text="Close" data-zoom-text="Zoom" data-next-text="Next" data-previous-text="Previous"
        data-viewer-text="Product image viewer" data-stage-text="Image, use the arrow keys to pan">
        <a data-gallery-full href="/one.jpg"><img data-gallery-main></a><div data-gallery-thumbnails></div></div>`, window => {
        window.document.querySelector('[data-loki-gallery]').dataset.lokiGallery = JSON.stringify(images);
    });
    const link = window.document.querySelector('[data-gallery-full]');
    const open = () => {
        const event = new window.MouseEvent('click', {bubbles: true, cancelable: true});
        link.dispatchEvent(event);
        return event.defaultPrevented;
    };
    return {window, open, dialog: () => window.document.querySelector('dialog.loki-viewer')};
};
const photos = [{img: '/one.jpg', full: '/one-full.jpg', caption: 'One'}, {img: '/two.jpg', full: '/two-full.jpg', caption: 'Two'}];

test('the image viewer dialog has a translated name', () => {
    const {open, dialog} = gallery(photos);
    open();
    assert.equal(dialog().getAttribute('aria-label'), 'Product image viewer');
    assert.match(read('templates/catalog/gallery.phtml'), /data-viewer-text="<\?= \$escaper->escapeHtmlAttr\(__\(/);
});

test('a focused thumbnail looks different from the selected one', () => {
    const css = read('web/css/catalog.css');
    const focus = css.match(/\[data-gallery-thumbnails\] button\[type="button"\]:focus-visible \{([^}]*)\}/)?.[1] || '';
    assert.match(focus, /box-shadow:/);
    assert.match(css.match(/\[data-gallery-thumbnails\] \{([^}]*)\}/)[1], /padding:/);
});

test('the zoomed image is named, focused and pannable with the arrow keys', () => {
    const {window, open, dialog} = gallery(photos);
    open();
    const viewer = dialog();
    const stage = viewer.querySelector('.loki-viewer-stage');
    const image = viewer.querySelector('img');
    assert.equal(stage.getAttribute('role'), 'group');
    assert.equal(stage.getAttribute('aria-label'), 'Image, use the arrow keys to pan');
    viewer.querySelector('.loki-viewer-zoom').click();
    assert.equal(window.document.activeElement, stage);
    assert.equal(press(window, stage, 'ArrowRight').defaultPrevented, false);
    assert.equal(image.getAttribute('src'), '/one-full.jpg');
    viewer.querySelector('.loki-viewer-zoom').click();
    assert.equal(press(window, stage, 'ArrowRight').defaultPrevented, true);
    assert.equal(image.getAttribute('src'), '/two-full.jpg');
    assert.match(read('templates/catalog/gallery.phtml'), /data-stage-text="<\?= \$escaper->escapeHtmlAttr\(__\(/);
});

test('adding to cart from the price popup closes it first so validation is visible', () => {
    const window = page(`<form id="product_addtocart_form"></form><button type="button" data-loki-dialog="map">Click for price</button>
        <dialog id="map"><button type="submit" form="product_addtocart_form" data-loki-dialog-submit>Add to Cart</button></dialog>`);
    const dialog = window.document.getElementById('map');
    const states = [];
    window.document.querySelector('form').requestSubmit = () => states.push(dialog.open);
    window.document.querySelector('[data-loki-dialog]').click();
    const event = new window.MouseEvent('click', {bubbles: true, cancelable: true});
    dialog.querySelector('[data-loki-dialog-submit]').dispatchEvent(event);
    assert.equal(event.defaultPrevented, true);
    assert.deepEqual(states, [false]);
    assert.match(read('templates/catalog/msrp.phtml'), /data-loki-dialog-submit/);
});

test('the gallery link keeps the image name and adds its action', () => {
    const template = read('templates/catalog/gallery.phtml');
    assert.doesNotMatch(template, /data-gallery-full[^>]*aria-label/);
    assert.match(template, /<span class="loki-sr-only">\s*<\?= \$escaper->escapeHtml\(__\('View full size image or video'\)\)/);
    assert.match(read('web/css/catalog.css'), /\.loki-sr-only \{[^}]*position: absolute/);
});

test('navigation sections only get tab semantics on small screens', () => {
    let listener;
    const query = {matches: false, addEventListener: (type, callback) => { listener = callback; }};
    const window = page(`<div class="nav-sections"><div>
        <div class="section-item-title"><a data-toggle="switch" href="#menu">Menu</a></div><div id="menu" class="panel"></div>
        <div class="section-item-title"><a data-toggle="switch" href="#links">Account</a></div><div id="links" class="panel"></div></div></div>`,
        window => { window.matchMedia = () => query; });
    const anchors = window.document.querySelectorAll('a');
    const [menu, links] = window.document.querySelectorAll('.panel');
    window.LokiCatalog.tabs(anchors, [menu, links]);
    for (const attribute of ['role', 'tabindex', 'aria-labelledby']) {
        assert.equal(menu.hasAttribute(attribute), false, attribute);
    }
    assert.equal(window.document.querySelector('[role="tab"], [role="tablist"]'), null);
    query.matches = true;
    listener();
    assert.equal(menu.getAttribute('role'), 'tabpanel');
    assert.equal(menu.tabIndex, 0);
    assert.equal(window.document.querySelectorAll('[role="tab"]').length, 2);
    anchors[1].click();
    assert.equal(links.hidden, false);
    query.matches = false;
    listener();
    assert.equal(menu.hidden, false);
    assert.equal(menu.hasAttribute('tabindex'), false);
});

test('widget buttons that redirected through core scripts still navigate on click', () => {
    const window = page(`<button type="button" data-loki-redirect='{"redirectUrl":{"url":"https://shop.example/a.html?options=cart"}}'><span>Add to Cart</span></button>
        <button type="button" id="unsafe" data-loki-redirect='{"redirectUrl":{"url":"javascript:alert(1)"}}'>Bad</button>
        <select data-loki-redirect='{"redirectUrl":{"event":"change"}}'></select>`);
    const click = selector => {
        const event = new window.MouseEvent('click', {bubbles: true, cancelable: true});
        window.document.querySelector(selector).dispatchEvent(event);
        return event.defaultPrevented;
    };
    assert.equal(click('span'), true);
    assert.equal(click('#unsafe'), false);
    assert.equal(click('select'), false);
});

test('supported product videos play in the viewer and stop when it closes', () => {
    const video = (videoUrl) => ({img: '/poster.jpg', full: '/poster.jpg', videoUrl, caption: 'Film'});
    const {window, open, dialog} = gallery([
        video('https://www.youtube.com/watch?v=abc123DEF_-'), video('https://vimeo.com/76979871'),
        video('https://video.example/v'), photos[0]
    ]);
    assert.equal(open(), true);
    const viewer = dialog();
    const source = () => viewer.querySelector('iframe')?.getAttribute('src');
    assert.equal(source(), 'https://www.youtube.com/embed/abc123DEF_-');
    assert.equal(viewer.querySelector('iframe').title, 'Video: Film');
    assert.equal(viewer.querySelector('img').hidden, true);
    assert.equal(viewer.querySelector('.loki-viewer-zoom').hidden, true);
    viewer.querySelector('.loki-viewer-next').click();
    assert.equal(source(), 'https://player.vimeo.com/video/76979871');
    viewer.querySelector('.loki-viewer-next').click();
    assert.equal(source(), undefined);
    assert.equal(viewer.querySelector('img').hidden, false);
    viewer.querySelector('.loki-viewer-next').click();
    assert.equal(source(), 'https://www.youtube.com/embed/abc123DEF_-');
    viewer.querySelector('.loki-viewer-close').click();
    assert.equal(source(), undefined);
    assert.match(read('web/css/catalog.css'), /\.loki-viewer \[hidden\] \{\s*display: none;/);
});

test('the viewer padding stays inside the screen', () => {
    assert.match(read('web/css/catalog.css').match(/\.loki-viewer \{([^}]*)\}/)[1], /box-sizing: border-box/);
});

const tick = window => new Promise(resolve => window.setTimeout(resolve, 0));

test('swatch media is requested once per product', async () => {
    const requests = [];
    const window = page(`<div class="product-item-info"><img class="product-image-photo" src="/base.jpg">
        <div data-loki-configurable data-media-url="/swatches/ajax/media"><select name="super_attribute[1]"></select></div>
        <form data-role="tocart-form"></form></div>`, window => {
        window.fetch = async url => {
            requests.push(url);
            return {ok: true, json: async () => ({medium: '/variant-' + new URL(url).searchParams.get('product_id') + '.jpg'})};
        };
        window.document.querySelector('[data-loki-configurable]').dataset.lokiConfigurable = JSON.stringify({
            attributes: {1: {options: [{id: '5', label: 'S', products: ['11']}, {id: '6', label: 'L', products: ['12']}]}},
            prices: {}, optionPrices: {}
        });
    });
    const select = window.document.querySelector('select');
    for (const value of ['5', '6', '5', '6']) {
        select.value = value;
        select.dispatchEvent(new window.Event('change', {bubbles: true}));
        await tick(window);
        await tick(window);
    }
    assert.equal(requests.length, 2);
    assert.equal(window.document.querySelector('img').getAttribute('src'), '/variant-12.jpg');
});

test('recently viewed products are cached briefly per request', async () => {
    let requests = 0;
    const html = `<div data-loki-recent="viewed" data-url="https://shop.example/rest/fr/V1/products-render-info"
        data-store-id="2" data-currency="EUR" data-size="2" hidden><ol></ol></div>`;
    const prepare = window => {
        window.localStorage.setItem('loki_recently_viewed', '["5"]');
        window.fetch = async () => {
            requests++;
            return {ok: true, json: async () => ({items: [{id: 5, name: 'Five', url: 'https://shop.example/5.html'}]})};
        };
    };
    const first = page(html, prepare);
    await tick(first);
    await tick(first);
    const cached = Object.fromEntries(Object.entries(first.sessionStorage));
    const restore = age => window => {
        prepare(window);
        Object.entries(cached).forEach(([key, value]) => {
            const entry = JSON.parse(value);
            window.sessionStorage.setItem(key, JSON.stringify({...entry, time: entry.time - age}));
        });
    };
    const second = page(html, restore(0));
    await tick(second);
    assert.equal(requests, 1);
    assert.equal(second.document.querySelector('.product-item-link').textContent, 'Five');
    const third = page(html, restore(600000));
    await tick(third);
    assert.equal(requests, 2);
});

test('a variant without own images does not rebuild the thumbnails', () => {
    const {window} = gallery(photos);
    const thumbnail = window.document.querySelector('[data-gallery-thumbnails] button');
    window.document.dispatchEvent(new window.CustomEvent('loki:variant', {detail: {images: null}}));
    assert.equal(window.document.querySelector('[data-gallery-thumbnails] button'), thumbnail);
});

test('applied filters expand from a button inside their heading on small screens', () => {
    let change;
    const query = {matches: true, addEventListener: (type, callback) => { change = callback; }};
    const window = page(`<div class="block filter"><div class="filter-title"><strong>Shop By</strong></div><div class="filter-content">
        <div class="filter-current"><strong class="filter-current-subtitle" role="heading" aria-level="2">Now Shopping by</strong><ol class="items"></ol></div></div></div>`,
        window => { window.matchMedia = () => query; });
    const current = window.document.querySelector('.filter-current');
    const heading = current.querySelector('strong');
    const button = heading.querySelector('button');
    assert.equal(heading.getAttribute('role'), 'heading');
    assert.equal(button.type, 'button');
    assert.equal(button.textContent, 'Now Shopping by');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    button.click();
    assert.equal(current.classList.contains('active'), true);
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    query.matches = false;
    change();
    assert.equal(heading.querySelector('button'), null);
    assert.equal(heading.textContent, 'Now Shopping by');
    assert.match(read('web/css/catalog.css'), /\.filter-current-subtitle button\.loki-filter-toggle \{/);
});

test('the applied filters heading stays a heading on large screens', () => {
    const window = page(`<div class="block filter"><div class="filter-title"><strong>Shop By</strong></div><div class="filter-content">
        <div class="filter-current"><strong class="filter-current-subtitle" role="heading">Now Shopping by</strong></div></div></div>`,
        window => { window.matchMedia = () => ({matches: false, addEventListener() {}}); });
    assert.equal(window.document.querySelector('.filter-current strong').getAttribute('role'), 'heading');
});

test('the page behind the open mobile filters is inert and restored afterwards', () => {
    let change;
    const query = {matches: true, addEventListener: (type, callback) => { change = callback; }};
    const window = page(`<header></header><aside inert></aside><main><div class="block filter"><div class="filter-title"><strong>Shop By</strong></div>
        <div class="filter-content"><div class="filter-current"></div><strong class="filter-subtitle">Options</strong><div class="filter-options"></div></div></div>
        <div class="products"></div></main>`, window => { window.matchMedia = () => query; });
    const inert = () => Array.from(window.document.querySelectorAll('[inert]'), element => element.className || element.localName).sort();
    const title = window.document.querySelector('.filter-title strong');
    title.click();
    assert.deepEqual(inert(), ['aside', 'filter-current', 'header', 'products']);
    title.click();
    assert.deepEqual(inert(), ['aside']);
    title.click();
    query.matches = false;
    change();
    assert.deepEqual(inert(), ['aside']);
    assert.equal(window.document.body.classList.contains('filter-active'), false);
});

test('videos are identified in the gallery and their frame is titled', () => {
    const window = page(`<div data-loki-gallery data-video-text="Video: %1"><a data-gallery-full href="/p.jpg"><img data-gallery-main></a>
        <div data-gallery-thumbnails></div></div>`, window => {
        window.document.querySelector('[data-loki-gallery]').dataset.lokiGallery = JSON.stringify([
            {img: '/p.jpg', full: '/p.jpg', videoUrl: 'https://youtu.be/abc123', caption: 'Demo'},
            {img: '/q.jpg', full: '/q.jpg', videoUrl: 'https://youtu.be/def456'}, photos[0]
        ]);
    });
    const thumbnails = window.document.querySelectorAll('[data-gallery-thumbnails] button');
    assert.deepEqual(Array.from(thumbnails, button => button.getAttribute('aria-label')),
        ['Video: Demo (1 of 3)', 'Video: 2 (2 of 3)', 'One (3 of 3)']);
    assert.equal(window.document.querySelector('[data-gallery-main]').alt, 'Video: Demo');
    window.document.querySelector('[data-gallery-full]').click();
    assert.equal(window.document.querySelector('dialog iframe').title, 'Video: Demo');
    assert.match(read('templates/catalog/gallery.phtml'), /data-video-text="<\?= \$escaper->escapeHtmlAttr\(__\('Video: %1', '%1'\)\)/);
});

test('the viewer stage is named after the item it shows', () => {
    const window = page(`<div data-loki-gallery data-video-text="Video: %1" data-stage-text="Picture stage">
        <a data-gallery-full href="/p.jpg"><img data-gallery-main></a><div data-gallery-thumbnails></div></div>`, window => {
        window.document.querySelector('[data-loki-gallery]').dataset.lokiGallery = JSON.stringify([
            photos[0], {img: '/q.jpg', full: '/q.jpg', videoUrl: 'https://youtu.be/def456', caption: 'Demo'}
        ]);
    });
    window.document.querySelector('[data-gallery-full]').click();
    const stage = () => window.document.querySelector('dialog .loki-viewer-stage').getAttribute('aria-label');
    assert.equal(stage(), 'Picture stage');
    window.document.querySelector('dialog .loki-viewer-next').click();
    assert.equal(stage(), 'Video: Demo');
    window.document.querySelector('dialog .loki-viewer-previous').click();
    assert.equal(stage(), 'Picture stage');
});

test('thumbnails with the same caption are told apart by their translated position', () => {
    const window = page(`<div data-loki-gallery data-position-text="%1, %2 van %3" data-image-text="Afbeelding">
        <a data-gallery-full href="/p.jpg"><img data-gallery-main></a><div data-gallery-thumbnails></div></div>`, window => {
        window.document.querySelector('[data-loki-gallery]').dataset.lokiGallery = JSON.stringify([
            {img: '/p.jpg', caption: 'Hammer %2'}, {img: '/q.jpg', caption: 'Hammer %2'}, {img: '/r.jpg'}
        ]);
    });
    assert.deepEqual(Array.from(window.document.querySelectorAll('[data-gallery-thumbnails] button'),
        button => button.getAttribute('aria-label')), ['Hammer %2, 1 van 3', 'Hammer %2, 2 van 3', 'Afbeelding, 3 van 3']);
    const template = read('templates/catalog/gallery.phtml');
    assert.match(template, /data-position-text="<\?= \$escaper->escapeHtmlAttr\(__\('%1 \(%2 of %3\)', '%1', '%2', '%3'\)\)/);
    assert.match(template, /data-image-text="<\?= \$escaper->escapeHtmlAttr\(__\('Image'\)\)/);
});
