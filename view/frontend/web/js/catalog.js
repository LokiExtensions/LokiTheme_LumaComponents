(function () {
    'use strict';

    const initialized = new WeakSet();
    const once = (element, callback) => {
        if (!initialized.has(element)) {
            initialized.add(element);
            callback(element);
        }
    };
    const text = (element, name, fallback) => element.dataset[name] || fallback;
    const formKey = () => {
        const cookie = document.cookie.split('; ').find(value => value.startsWith('form_key='));
        return cookie ? decodeURIComponent(cookie.slice(9)) : window.LOKI_FORM_KEY || '';
    };
    const money = (amount, currency) => currency
        ? new Intl.NumberFormat(document.documentElement.lang || 'en', {style: 'currency', currency}).format(amount)
        : String(amount);
    const selected = field => !field.disabled && (
        ['checkbox', 'radio'].includes(field.type) ? field.checked : field.value !== ''
    );

    function validate(form) {
        const fields = Array.from(form.elements).filter(field => typeof field.setCustomValidity === 'function');
        fields.forEach(field => field.setCustomValidity(''));
        fields.filter(field => field.name && !field.disabled && !['hidden', 'submit', 'button'].includes(field.type)).forEach(field => {
            const rules = field.getAttribute('data-validate') || '';
            const required = field.required || field.classList.contains('required')
                || field.closest('.field.required') || /required[^:]*:\s*true/.test(rules);
            if (['checkbox', 'radio'].includes(field.type)) {
                if (required || rules.includes('validate-one-required-by-name')) {
                    const group = fields.filter(other => other.name === field.name && !other.disabled);
                    field.required = false;
                    if (!group.some(selected)) {
                        field.setCustomValidity(text(form, 'requiredMessage', 'Please select an option.'));
                    }
                }
            } else if (required) {
                field.required = true;
            }
            if (field.classList.contains('qty') || field.name === 'qty') {
                let constraints = {};
                try {
                    constraints = JSON.parse(rules)['validate-item-quantity'] || {};
                } catch {
                    constraints = {};
                }
                const value = Number(field.value);
                const min = Number(constraints.minAllowed ?? (field.name.startsWith('super_group[') ? 0 : 1));
                const max = Number(constraints.maxAllowed ?? Infinity);
                const increment = Number(constraints.qtyIncrements || 0);
                const ratio = increment ? value / increment : 0;
                const skipped = value === 0 && field.dataset.noValidationForZeroQty === 'true';
                if (!skipped && (!field.value.trim() || !Number.isFinite(value) || value < min || value > max
                    || (increment && Math.abs(ratio - Math.round(ratio)) > 0.000001))) {
                    field.setCustomValidity(text(form, 'quantityMessage', 'Please enter a valid quantity.'));
                }
            }
        });
        const grouped = fields.filter(field => field.name.startsWith('super_group[') && !field.disabled);
        if (grouped.length && !grouped.some(field => Number(field.value) > 0)) {
            grouped[0].setCustomValidity(text(form, 'groupedMessage', 'Please enter a quantity for at least one product.'));
        }
        form.querySelectorAll('[data-loki-date-option]').forEach(root => {
            const parts = Array.from(root.querySelectorAll('input:not([type="hidden"]), select'));
            if (parts.some(selected) && !parts.every(selected)) {
                parts.find(field => !selected(field)).setCustomValidity(
                    text(form, 'dateMessage', 'Please complete the date and time.')
                );
            }
        });
        return form.reportValidity();
    }

    function cart(form) {
        form.method = 'post';
        form.enctype = 'multipart/form-data';
        form.noValidate = false;
        form.querySelectorAll('button[type="submit"]').forEach(button => { button.disabled = false; });
        form.addEventListener('submit', event => {
            const key = formKey();
            if (key && form.elements.namedItem('form_key')) {
                form.elements.namedItem('form_key').value = key;
            }
            if (!validate(form)) {
                event.preventDefault();
            } else {
                window.dispatchEvent(new CustomEvent('luma:private-content:invalidate'));
            }
        });
        form.addEventListener('change', () => {
            Array.from(form.elements).forEach(field => {
                if (typeof field.setCustomValidity === 'function') {
                    field.setCustomValidity('');
                }
            });
        });
        form.querySelectorAll('input[type="file"]').forEach(input => {
            const action = form.elements.namedItem(input.name + '_action');
            const change = document.getElementById('change-' + input.id);
            const remove = document.getElementById('delete-' + input.id);
            const box = document.getElementById('input-box-' + input.id);
            let changing = false;
            const update = () => {
                if (!action) {
                    return;
                }
                action.value = remove?.checked ? '' : changing ? 'save_new' : 'save_old';
                input.disabled = action.value !== 'save_new';
                if (box) {
                    box.hidden = input.disabled;
                    box.style.display = input.disabled ? 'none' : '';
                }
                input.dispatchEvent(new Event('change', {bubbles: true}));
            };
            change?.addEventListener('click', event => {
                event.preventDefault();
                changing = !changing;
                update();
            });
            remove?.addEventListener('change', update);
        });
        form.querySelectorAll('[data-loki-date-option] select').forEach(select => {
            const part = select.name.match(/\[(hour|minute|day_part)\]$/)?.[1];
            const name = {hour: 'hourText', minute: 'minuteText', day_part: 'dayPartText'}[part];
            if (name) {
                select.setAttribute('aria-label',
                    text(select.closest('[data-loki-date-option]'), name, part));
            }
        });
        form.querySelectorAll('[data-loki-date-option] input[type="date"]').forEach(input => {
            const internal = form.elements.namedItem(input.name.replace('[date]', '[date_internal]'));
            const update = () => {
                if (internal) {
                    const hourField = form.elements.namedItem(input.name.replace('[date]', '[hour]'));
                    const minuteField = form.elements.namedItem(input.name.replace('[date]', '[minute]'));
                    const dayPart = form.elements.namedItem(input.name.replace('[date]', '[day_part]'));
                    let hour = Number(hourField?.value || 0);
                    if (dayPart?.value) {
                        hour = hour % 12 + (dayPart.value.toLowerCase() === 'pm' ? 12 : 0);
                    }
                    const minute = Number(minuteField?.value || 0);
                    internal.value = input.value ? input.value + ' ' + String(hour).padStart(2, '0')
                        + ':' + String(minute).padStart(2, '0') + ':00' : '';
                }
            };
            input.closest('[data-loki-date-option]').addEventListener('change', update);
            update();
        });
    }

    function tabs(anchors, panels) {
        anchors = Array.from(anchors).filter(anchor => {
            const id = anchor.hash && anchor.hash.slice(1);
            return id && panels.some(panel => panel.id === id);
        });
        if (!anchors.length) {
            return;
        }
        if (anchors[0].closest('.loki-catalog-tablist, [role="tablist"]')) {
            return;
        }
        const tablist = document.createElement('div');
        tablist.className = 'loki-catalog-tablist';
        anchors[0].parentElement.before(tablist);
        anchors.forEach(anchor => {
            anchor.id = anchor.id || 'loki-tab-' + anchor.hash.slice(1);
            tablist.append(anchor.parentElement);
        });
        const query = tablist.closest('.nav-sections') ? window.matchMedia?.('(max-width: 767px)') : null;
        let current;
        const semantics = (element, attributes) => Object.entries(attributes).forEach(([name, value]) => {
            if (!query || query.matches) {
                element.setAttribute(name, value);
            } else {
                element.removeAttribute(name);
            }
        });
        const activate = (anchor, focus) => {
            current = anchor;
            semantics(tablist, {role: 'tablist'});
            anchors.forEach(item => {
                const active = item === anchor;
                semantics(item, {
                    role: 'tab',
                    'aria-selected': String(active),
                    'aria-controls': item.hash.slice(1),
                    tabindex: active ? '0' : '-1'
                });
                item.parentElement.classList.toggle('active', active);
            });
            panels.forEach(panel => {
                panel.hidden = panel.id !== anchor.hash.slice(1);
                panel.style.display = panel.hidden ? 'none' : 'block';
                panel.classList.toggle('active', !panel.hidden);
                panel.removeAttribute('aria-hidden');
                const tab = anchors.find(item => item.hash === '#' + panel.id);
                if (tab) {
                    semantics(panel, {role: 'tabpanel', 'aria-labelledby': tab.id, tabindex: '0'});
                }
            });
            if (focus) {
                anchor.focus();
            }
        };
        query?.addEventListener('change', () => activate(query.matches ? current : anchors[0], false));
        anchors.forEach((anchor, index) => {
            anchor.addEventListener('click', event => {
                event.preventDefault();
                activate(anchor, false);
            });
            anchor.addEventListener('keydown', event => {
                if (query && !query.matches) {
                    return;
                }
                let next;
                if (['ArrowRight', 'ArrowDown'].includes(event.key)) {
                    next = (index + 1) % anchors.length;
                } else if (['ArrowLeft', 'ArrowUp'].includes(event.key)) {
                    next = (index + anchors.length - 1) % anchors.length;
                } else if (event.key === 'Home') {
                    next = 0;
                } else if (event.key === 'End') {
                    next = anchors.length - 1;
                }
                if (next !== undefined) {
                    event.preventDefault();
                    activate(anchors[next], true);
                }
            });
        });
        activate(anchors.find(anchor => anchor.hash === location.hash) || anchors[0], false);
    }

    function filters(root) {
        root.querySelectorAll('.filter-options-title').forEach((title, index) => {
            const content = title.parentElement.querySelector('.filter-options-content');
            if (!content) {
                return;
            }
            content.id = content.id || 'loki-filter-' + index;
            title.setAttribute('role', 'button');
            title.setAttribute('tabindex', '0');
            title.setAttribute('aria-controls', content.id);
            title.setAttribute('aria-expanded', 'true');
            content.hidden = false;
            const toggle = () => {
                content.hidden = !content.hidden;
                content.style.display = content.hidden ? 'none' : '';
                title.setAttribute('aria-expanded', String(!content.hidden));
            };
            title.addEventListener('click', toggle);
            title.addEventListener('keydown', event => {
                if (['Enter', ' '].includes(event.key)) {
                    event.preventDefault();
                    toggle();
                }
            });
        });
    }

    function appliedFilters(title) {
        const query = window.matchMedia?.('(max-width: 767px)');
        const current = title.parentElement;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'loki-filter-toggle';
        button.setAttribute('aria-expanded', 'false');
        button.addEventListener('click', () => {
            button.setAttribute('aria-expanded', String(current.classList.toggle('active')));
        });
        const apply = () => {
            if (query?.matches) {
                button.append(...title.childNodes);
                title.append(button);
            } else if (button.parentElement === title) {
                title.replaceChildren(...button.childNodes);
            }
        };
        query?.addEventListener('change', apply);
        apply();
    }

    function filterDialog(block) {
        const title = block.querySelector('.filter-title [data-role="title"], .filter-title strong');
        const content = block.querySelector('.filter-content');
        if (!title || !content) {
            return;
        }
        content.id = content.id || 'loki-filter-content';
        title.setAttribute('role', 'button');
        title.setAttribute('tabindex', '0');
        title.setAttribute('aria-controls', content.id);
        let hidden = [];
        const isolate = open => {
            hidden.forEach(element => element.removeAttribute('inert'));
            hidden = [];
            if (!open) {
                return;
            }
            const kept = Array.from(block.querySelectorAll('.filter-subtitle, .filter-options'));
            kept.push(title);
            kept.forEach(element => {
                for (let node = element; node !== document.body; node = node.parentElement) {
                    Array.from(node.parentElement.children).forEach(sibling => {
                        if (!sibling.hasAttribute('inert') && !kept.some(item => sibling.contains(item))) {
                            sibling.setAttribute('inert', '');
                            hidden.push(sibling);
                        }
                    });
                }
            });
        };
        const setOpen = open => {
            isolate(open);
            block.classList.toggle('active', open);
            document.body.classList.toggle('filter-active', open);
            title.setAttribute('aria-expanded', String(open));
        };
        title.addEventListener('click', () => setOpen(!block.classList.contains('active')));
        title.addEventListener('keydown', event => {
            if (['Enter', ' '].includes(event.key)) {
                event.preventDefault();
                title.click();
            }
        });
        block.addEventListener('keydown', event => {
            if (event.key === 'Escape' && block.classList.contains('active')) {
                setOpen(false);
                title.focus();
            }
        });
        window.matchMedia?.('(max-width: 767px)').addEventListener('change', () => setOpen(false));
        setOpen(false);
    }

    function toolbarUrl(current, name, value) {
        const url = new URL(current);
        url.searchParams.set(name, value);
        url.searchParams.delete('p');
        return url.href;
    }

    function toolbar(root) {
        const parameters = {sorter: 'product_list_order', limiter: 'product_list_limit'};
        root.querySelectorAll('select[data-role]').forEach(select => {
            if (parameters[select.dataset.role]) {
                select.addEventListener('change', () => {
                    location.assign(toolbarUrl(location.href, parameters[select.dataset.role], select.value));
                });
            }
        });
        root.querySelectorAll('[data-role="direction-switcher"], [data-role="mode-switcher"]').forEach(anchor => {
            anchor.addEventListener('click', event => {
                event.preventDefault();
                const name = anchor.dataset.role === 'mode-switcher' ? 'product_list_mode' : 'product_list_dir';
                location.assign(toolbarUrl(location.href, name, anchor.dataset.value));
            });
        });
    }

    function swatches(root, config, selects) {
        const definitions = JSON.parse(root.dataset.lokiSwatches || '{}');
        const groups = selects.map(select => {
            const id = select.name.match(/\[(\d+)\]/)[1];
            if (!definitions[id]) {
                return null;
            }
            select.classList.add('loki-swatch-select');
            const group = document.createElement('div');
            group.className = 'swatch-attribute-options';
            group.setAttribute('role', 'group');
            group.setAttribute('aria-label',
                select.closest('.field')?.querySelector('.label')?.textContent.trim() || select.name);
            select.before(group);
            const buttons = config.attributes[id].options.map(option => {
                const swatch = definitions[id][option.id] || {};
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'swatch-option';
                button.dataset.value = String(option.id);
                button.setAttribute('aria-label', option.label);
                button.title = option.label;
                if (String(swatch.type) === '1') {
                    button.classList.add('color');
                    button.style.backgroundColor = swatch.value;
                } else if (String(swatch.type) === '2') {
                    button.classList.add('image');
                    button.style.backgroundImage = 'url(' + JSON.stringify(String(swatch.thumb || swatch.value)) + ')';
                } else {
                    button.classList.add('text');
                    button.textContent = String(swatch.type) === '0' && swatch.value ? swatch.value : option.label;
                }
                button.addEventListener('click', () => {
                    select.value = button.dataset.value;
                    select.dispatchEvent(new Event('change', {bubbles: true}));
                });
                group.append(button);
                return button;
            });
            return {select, buttons};
        }).filter(Boolean);

        return () => groups.forEach(({select, buttons}) => {
            const available = Array.from(select.options, option => option.value);
            buttons.forEach(button => {
                const active = button.dataset.value === select.value;
                button.disabled = select.disabled || !available.includes(button.dataset.value);
                button.classList.toggle('selected', active);
                button.setAttribute('aria-pressed', String(active));
            });
        });
    }

    function tierPrices(root, prices) {
        const list = root.querySelector('[data-loki-tier-prices]');
        if (!list) {
            return;
        }
        list.replaceChildren(...(prices?.tierPrices || []).map(tier => {
            const item = document.createElement('li');
            item.textContent = text(root, 'tierText', 'Buy %1 for %2 each')
                .replace('%1', tier.qty)
                .replace('%2', money(tier.price, root.dataset.currency));
            return item;
        }));
    }

    const swatchMedia = new Map();
    function mediaFor(address) {
        if (!swatchMedia.has(address)) {
            const request = fetch(address, {headers: {'X-Requested-With': 'XMLHttpRequest'}})
                .then(response => response.ok ? response.json() : Promise.reject(new Error(response.statusText)));
            request.catch(() => swatchMedia.delete(address));
            swatchMedia.set(address, request);
        }
        return swatchMedia.get(address);
    }

    function listing(root) {
        const item = root.closest('.product-item-info, .product-item');
        const form = item?.querySelector('form[data-role="tocart-form"]');
        if (!form) {
            return;
        }
        const image = item.querySelector('.product-image-photo');
        const original = image?.getAttribute('src');
        const prices = Array.from(item.querySelectorAll('[data-price-type]')).map(element => ({
            element,
            amount: element.dataset.priceAmount,
            label: element.querySelector('.price')?.textContent
        }));
        let request = 0;
        root.querySelectorAll('select').forEach(select => { select.required = false; });
        root.addEventListener('loki:variant', async event => {
            root.querySelectorAll('select').forEach(select => {
                select.required = false;
                let field = form.querySelector('input[name="' + select.name + '"]');
                if (!field) {
                    field = document.createElement('input');
                    field.type = 'hidden';
                    field.name = select.name;
                    form.append(field);
                }
                field.value = select.value;
                field.disabled = !select.value;
            });
            prices.forEach(({element, amount, label}) => {
                const price = event.detail.prices?.[element.dataset.priceType];
                const target = element.querySelector('.price');
                element.dataset.priceAmount = price ? String(price.amount) : amount;
                if (target) {
                    target.textContent = price && root.dataset.currency
                        ? money(price.amount, root.dataset.currency) : label;
                }
            });
            const current = ++request;
            if (!image || !root.dataset.mediaUrl) {
                return;
            }
            if (!event.detail.product) {
                image.src = original;
                return;
            }
            const url = new URL(root.dataset.mediaUrl, location.href);
            url.searchParams.set('product_id', event.detail.product);
            try {
                const media = await mediaFor(url.href);
                if (current === request && media?.medium) {
                    image.src = media.medium;
                }
            } catch {
                image.src = original;
            }
        });
    }

    function related(block) {
        const limit = Number(block.dataset.limit) || Infinity;
        block.querySelectorAll('li.item').forEach((item, index) => {
            item.style.display = index < limit ? 'inline-block' : 'none';
        });
        const field = document.getElementById('related-products-field');
        const boxes = Array.from(block.querySelectorAll('input.related[type="checkbox"]'));
        if (!field || !boxes.length) {
            return;
        }
        const update = () => {
            field.value = boxes.filter(box => box.checked).map(box => box.value).join(',');
        };
        boxes.forEach(box => box.addEventListener('change', update));
        block.querySelector('[data-role="select-all"]')?.addEventListener('click', () => {
            const checked = !boxes.every(box => box.checked);
            boxes.forEach(box => { box.checked = checked; });
            update();
        });
    }

    function breadcrumbs(root) {
        const current = root.querySelector('li.product');
        if (!current || !document.referrer) {
            return;
        }
        const referrer = new URL(document.referrer);
        const match = Array.from(document.querySelectorAll('.navigation a[href]')).find(anchor => {
            const url = new URL(anchor.href, location.href);
            return url.origin === referrer.origin && url.pathname === referrer.pathname;
        });
        const trail = [];
        for (let node = match?.closest('li'); node; node = node.parentElement.closest('li')) {
            const anchor = node.querySelector(':scope > a');
            if (anchor) {
                trail.unshift(anchor);
            }
        }
        trail.forEach(anchor => {
            const item = document.createElement('li');
            const link = document.createElement('a');
            item.className = 'item category';
            link.href = anchor.href;
            link.textContent = anchor.textContent.trim();
            item.append(link);
            current.before(item);
        });
    }

    function searchLog(element) {
        const url = new URL(element.dataset.lokiSearchLog, location.href);
        url.searchParams.set('q', new URL(location.href).searchParams.get('q') || '');
        fetch(url.href, {headers: {'X-Requested-With': 'XMLHttpRequest'}})?.catch(() => {});
    }

    function reviewLinks(root) {
        root.querySelectorAll('.reviews-actions a[href*="#"]').forEach(element => once(element, link => {
            link.addEventListener('click', event => {
                const target = new URL(link.href, location.href);
                const tab = Array.from(document.querySelectorAll('.product.data.items [data-toggle="trigger"]'))
                    .find(anchor => anchor.hash === '#reviews');
                if (tab && target.pathname === location.pathname && target.hash.startsWith('#review')) {
                    event.preventDefault();
                    tab.click();
                    tab.scrollIntoView?.({block: 'start'});
                }
            });
        }));
    }

    function configurable(root) {
        const config = JSON.parse(root.dataset.lokiConfigurable);
        const selects = Array.from(root.querySelectorAll('select'));
        const hash = new URLSearchParams(location.hash.slice(1));
        const paint = swatches(root, config, selects);
        let initial = true;
        const update = () => {
            let allowed = null;
            let complete = true;
            selects.forEach(select => {
                const id = select.name.match(/\[(\d+)\]/)[1];
                const attribute = config.attributes[id];
                const value = initial
                    ? String(config.defaultValues?.[id] ?? hash.get(id) ?? select.value) : select.value;
                const possible = allowed && new Set(allowed);
                const options = attribute.options.filter(option => possible === null
                    || option.products.some(product => possible.has(String(product))));
                select.replaceChildren(new Option(config.chooseText || '', ''));
                options.forEach(option => select.add(new Option(option.label, option.id)));
                select.value = options.some(option => String(option.id) === value) ? value : '';
                select.required = true;
                select.disabled = !complete;
                const chosen = options.find(option => String(option.id) === select.value);
                if (!chosen || select.disabled) {
                    complete = false;
                    allowed = [];
                } else {
                    const products = new Set(chosen.products.map(String));
                    allowed = allowed === null ? [...products] : allowed.filter(product => products.has(product));
                }
            });
            const product = complete && allowed && allowed.length === 1 ? allowed[0] : null;
            paint();
            tierPrices(root, product ? config.optionPrices?.[product] : null);
            root.dispatchEvent(new CustomEvent('loki:variant', {bubbles: true, detail: {
                product,
                prices: product ? config.optionPrices?.[product] : config.prices,
                images: product ? config.images?.[product] : null
            }}));
            initial = false;
        };
        selects.forEach(select => select.addEventListener('change', update));
        listing(root);
        update();
    }

    function embedUrl(value) {
        let url;
        try {
            url = new URL(value, location.href);
        } catch {
            return '';
        }
        const host = url.hostname.replace(/^(www|m)\./, '');
        if (['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(host)) {
            const id = url.searchParams.get('v')
                || url.pathname.match(host === 'youtu.be' ? /^\/([\w-]+)/ : /^\/(?:embed|shorts)\/([\w-]+)/)?.[1];
            return /^[\w-]+$/.test(id || '') ? 'https://www.youtube.com/embed/' + id : '';
        }
        if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
            const id = url.pathname.match(/^\/(?:video\/)?(\d+)/)?.[1];
            return id ? 'https://player.vimeo.com/video/' + id : '';
        }
        return '';
    }

    const playable = item => Boolean(item) && (!item.videoUrl || embedUrl(item.videoUrl) !== '');

    const mediaName = (root, item, index) => item.videoUrl
        ? text(root, 'videoText', 'Video: %1').replace('%1', () => item.caption || String(index + 1))
        : item.caption || '';

    const thumbnailName = (root, items, index) => {
        const values = [mediaName(root, items[index], index) || text(root, 'imageText', 'Image'), index + 1, items.length];
        return text(root, 'positionText', '%1 (%2 of %3)').replace(/%([123])/g, (match, number) => values[number - 1]);
    };

    function fullscreen(root, state, select) {
        let dialog;
        let image;
        let zoom;
        let stage;
        const stopVideo = () => stage.querySelector('iframe')?.remove();
        const setZoom = zoomed => {
            dialog.classList.toggle('loki-zoomed', zoomed);
            zoom.setAttribute('aria-pressed', String(zoomed));
        };
        const paint = () => {
            const {items, current} = state();
            const item = items[current];
            const source = item.videoUrl ? embedUrl(item.videoUrl) : '';
            stopVideo();
            stage.setAttribute('aria-label', source
                ? mediaName(root, item, current) : text(root, 'stageText', 'Image, use the arrow keys to pan'));
            image.hidden = zoom.hidden = source !== '';
            if (source) {
                const frame = document.createElement('iframe');
                frame.src = source;
                frame.title = mediaName(root, item, current);
                frame.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
                frame.referrerPolicy = 'strict-origin-when-cross-origin';
                stage.append(frame);
            } else {
                image.src = item.full || item.img;
                image.alt = item.caption || '';
            }
            setZoom(false);
        };
        const step = direction => {
            const {items, current} = state();
            for (let offset = 1; offset < items.length; offset++) {
                const next = (current + direction * offset + items.length * offset) % items.length;
                if (playable(items[next])) {
                    select(next);
                    paint();
                    return;
                }
            }
        };
        const button = (name, symbol, action) => {
            const element = document.createElement('button');
            element.type = 'button';
            element.className = 'loki-viewer-' + name;
            element.setAttribute('aria-label', text(root, name + 'Text', name));
            element.textContent = symbol;
            element.addEventListener('click', action);
            return element;
        };
        const build = () => {
            dialog = document.createElement('dialog');
            dialog.className = 'loki-viewer';
            dialog.setAttribute('aria-label', text(root, 'viewerText', 'Product image viewer'));
            image = document.createElement('img');
            stage = document.createElement('div');
            zoom = button('zoom', '+', () => {
                const zoomed = !dialog.classList.contains('loki-zoomed');
                setZoom(zoomed);
                if (zoomed) {
                    stage.focus();
                }
            });
            stage.className = 'loki-viewer-stage';
            stage.tabIndex = 0;
            stage.setAttribute('role', 'group');
            stage.append(image);
            image.addEventListener('click', () => zoom.click());
            const toolbar = document.createElement('div');
            toolbar.className = 'loki-viewer-toolbar';
            toolbar.append(button('previous', '‹', () => step(-1)), button('next', '›', () => step(1)), zoom,
                button('close', '×', () => {
                    stopVideo();
                    closeDialog(dialog);
                }));
            dialog.addEventListener('close', stopVideo);
            dialog.append(toolbar, stage);
            dialog.addEventListener('keydown', event => {
                const direction = {ArrowRight: 1, ArrowLeft: -1}[event.key];
                if (direction && !dialog.classList.contains('loki-zoomed')) {
                    event.preventDefault();
                    step(direction);
                }
            });
            document.body.append(dialog);
        };

        return {
            open() {
                if (!dialog) {
                    build();
                }
                paint();
                openDialog(dialog);
            }
        };
    }

    function openDialog(dialog) {
        if (dialog.showModal) {
            dialog.showModal();
        } else {
            dialog.setAttribute('open', '');
        }
    }

    function closeDialog(dialog) {
        if (dialog.close) {
            dialog.close();
        } else {
            dialog.removeAttribute('open');
        }
    }

    function dialogTrigger(button) {
        const dialog = document.getElementById(button.dataset.lokiDialog);
        if (!dialog) {
            return;
        }
        button.addEventListener('click', () => openDialog(dialog));
        dialog.querySelectorAll('[data-loki-dialog-close]').forEach(close => {
            close.addEventListener('click', () => closeDialog(dialog));
        });
        dialog.querySelectorAll('[data-loki-dialog-submit]').forEach(submit => {
            submit.addEventListener('click', event => {
                event.preventDefault();
                closeDialog(dialog);
                submit.form?.requestSubmit();
            });
        });
    }

    function characterCounter(field) {
        let limit = 0;
        try {
            limit = Number(JSON.parse(field.dataset.validate).maxlength) || 0;
        } catch {
            return;
        }
        if (!limit) {
            return;
        }
        field.maxLength = limit;
        const counter = field.closest('.field')?.querySelector('.character-counter');
        const template = field.closest('[data-remaining-text]')?.dataset.remainingText;
        if (!counter || !template) {
            return;
        }
        const update = () => {
            counter.textContent = template.replace('%1', Math.max(0, limit - field.value.length));
            counter.classList.remove('no-display');
        };
        counter.setAttribute('aria-live', 'polite');
        field.addEventListener('input', update);
        update();
    }

    const history = key => {
        try {
            const ids = JSON.parse(localStorage.getItem(key));
            return Array.isArray(ids) ? ids.filter(id => /^\d+$/.test(id)) : [];
        } catch {
            return [];
        }
    };

    function remember(key, id) {
        if (/^\d+$/.test(id || '')) {
            try {
                localStorage.setItem(key, JSON.stringify([id, ...history(key).filter(other => other !== id)].slice(0, 20)));
            } catch {
                return;
            }
        }
    }

    const plainText = html => new DOMParser().parseFromString(html || '', 'text/html').body.textContent.trim();

    function productCard(product) {
        const item = document.createElement('li');
        const info = document.createElement('div');
        const link = document.createElement('a');
        const name = document.createElement('a');
        const price = document.createElement('span');
        const source = product.images?.[0]?.url;
        item.className = 'item product product-item';
        info.className = 'product-item-info';
        link.href = name.href = new URL(product.url, location.href).protocol === 'https:' ? product.url : '#';
        link.className = 'product photo product-item-photo';
        link.tabIndex = -1;
        if (source && new URL(source, location.href).protocol === 'https:') {
            const image = document.createElement('img');
            image.className = 'product-image-photo';
            image.src = source;
            image.alt = product.name;
            image.loading = 'lazy';
            image.width = 150;
            link.append(image);
        }
        name.className = 'product-item-link';
        name.textContent = product.name;
        price.className = 'price';
        price.textContent = plainText(product.price_info?.formatted_prices?.final_price);
        info.append(link, name, price);
        item.append(info);
        return item;
    }

    async function renderInfo(address) {
        const key = 'loki_render_info:' + address;
        try {
            const cached = JSON.parse(sessionStorage.getItem(key));
            if (cached && Date.now() - cached.time < 300000) {
                return cached.items;
            }
        } catch {
            sessionStorage.removeItem(key);
        }
        const response = await fetch(address, {headers: {'X-Requested-With': 'XMLHttpRequest'}});
        if (!response.ok) {
            return [];
        }
        const {items} = await response.json();
        try {
            sessionStorage.setItem(key, JSON.stringify({time: Date.now(), items}));
        } catch {
            return items;
        }
        return items;
    }

    async function recent(root) {
        const key = 'loki_recently_' + root.dataset.lokiRecent;
        const current = document.querySelector('#product_addtocart_form input[name="product"]')?.value;
        const ids = history(key).filter(id => id !== current).slice(0, Number(root.dataset.size) || 5);
        if (!ids.length) {
            return;
        }
        const url = new URL(root.dataset.url, location.href);
        const filter = 'searchCriteria[filterGroups][0][filters][0]';
        url.searchParams.set(filter + '[field]', 'entity_id');
        url.searchParams.set(filter + '[value]', ids.join(','));
        url.searchParams.set(filter + '[conditionType]', 'in');
        url.searchParams.set('storeId', root.dataset.storeId);
        url.searchParams.set('currencyCode', root.dataset.currency);
        try {
            const products = await renderInfo(url.href);
            const sorted = ids.map(id => products.find(product => String(product.id) === id)).filter(Boolean);
            root.querySelector('ol').replaceChildren(...sorted.map(productCard));
            root.hidden = !sorted.length;
        } catch {
            root.hidden = true;
        }
    }

    function productHistory(root) {
        const widgets = Array.from(root.querySelectorAll('[data-loki-recent]'));
        widgets.forEach(element => once(element, recent));
        const current = root.querySelector('#product_addtocart_form input[name="product"]')?.value;
        if (current) {
            remember('loki_recently_viewed', current);
        }
        once(document.documentElement, () => {
            document.addEventListener('click', event => {
                const trigger = event.target.closest?.('[data-post]');
                try {
                    const post = JSON.parse(trigger?.dataset.post);
                    if (post.action.includes('catalog/product_compare/add')) {
                        remember('loki_recently_compared', String(post.data.product));
                    }
                } catch {
                    return;
                }
            }, true);
        });
    }

    function gallery(root) {
        const original = JSON.parse(root.dataset.lokiGallery);
        const main = root.querySelector('[data-gallery-main]');
        const link = root.querySelector('[data-gallery-full]');
        const thumbnails = root.querySelector('[data-gallery-thumbnails]');
        const safeUrl = value => {
            try {
                const url = new URL(value, location.href);
                return ['http:', 'https:'].includes(url.protocol) ? value : '';
            } catch {
                return '';
            }
        };
        let items = [];
        let current = 0;
        let show = () => {};
        const viewer = fullscreen(root, () => ({items, current}), index => show(index));
        link.addEventListener('click', event => {
            if (playable(items[current])) {
                event.preventDefault();
                viewer.open();
            }
        });
        let source;
        const render = images => {
            const next = images?.length ? images : original;
            if (next === source) {
                return;
            }
            source = next;
            items = next.filter(image => safeUrl(image.img));
            const activate = index => {
                const item = items[index];
                current = index;
                main.src = safeUrl(item.img);
                main.alt = mediaName(root, item, index);
                link.href = safeUrl(item.videoUrl || item.full || item.img);
                Array.from(thumbnails.children).forEach((button, position) => {
                    button.setAttribute('aria-pressed', String(position === index));
                });
            };
            show = activate;
            thumbnails.replaceChildren();
            items.forEach((item, index) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.setAttribute('aria-label', thumbnailName(root, items, index));
                const image = document.createElement('img');
                image.src = safeUrl(item.thumb || item.img);
                image.alt = '';
                image.width = 88;
                image.height = 88;
                button.append(image);
                button.addEventListener('click', () => activate(index));
                button.addEventListener('keydown', event => {
                    const direction = {ArrowRight: 1, ArrowLeft: -1}[event.key];
                    if (direction) {
                        event.preventDefault();
                        const next = (index + direction + items.length) % items.length;
                        activate(next);
                        thumbnails.children[next].focus();
                    }
                });
                thumbnails.append(button);
            });
            if (items.length) {
                activate(Math.max(0, items.findIndex(item => item.isMain)));
            }
        };
        render(original);
        document.addEventListener('loki:variant', event => render(event.detail.images));
    }

    function pricing(form) {
        const optionRoot = form.querySelector('[data-loki-options]');
        const bundleRoot = form.querySelector('[data-loki-bundle]');
        const configurableRoot = form.querySelector('[data-loki-configurable]');
        const downloadableRoot = form.querySelector('[data-loki-downloadable]');
        const downloadable = downloadableRoot ? JSON.parse(downloadableRoot.dataset.lokiDownloadable) : null;
        const config = optionRoot ? JSON.parse(optionRoot.dataset.lokiOptions) : {};
        const bundle = bundleRoot ? JSON.parse(bundleRoot.dataset.lokiBundle) : null;
        const currency = (optionRoot || bundleRoot || configurableRoot || downloadableRoot)?.dataset.currency;
        const priceElements = Array.from(document.querySelectorAll(
            '.product-info-main [data-price-type], #product_addtocart_form [data-price-type]'
        )).filter(element => !element.closest('.field, .tier-prices, [data-loki-options], [data-loki-bundle]'));
        const base = {};
        priceElements.forEach(element => {
            base[element.dataset.priceType] = Number(element.dataset.priceAmount || 0);
        });
        let variant = null;
        const values = field => field.tagName === 'SELECT'
            ? Array.from(field.selectedOptions).filter(option => !option.disabled).map(option => option.value)
            : selected(field) ? [field.value] : [];
        const update = event => {
            const totals = {...base};
            const basePrices = variant || bundle?.prices;
            Object.entries(basePrices || {}).forEach(([type, price]) => { totals[type] = Number(price.amount); });
            if (bundle) {
                const summary = form.querySelector('[data-loki-bundle-summary]');
                summary?.replaceChildren();
                Object.entries(bundle.options).forEach(([id, option]) => {
                    const name = new RegExp('^bundle_option\\[' + Number(id) + '\\](\\[\\d*\\])?$');
                    const fields = Array.from(form.elements).filter(field => name.test(field.name));
                    const chosen = fields.flatMap(values).filter(Boolean);
                    const quantity = form.elements.namedItem('bundle_option_qty[' + id + ']');
                    if (quantity) {
                        const selection = option.selections[chosen[0]];
                        const changed = event && fields.includes(event.target);
                        if (!event || changed) {
                            quantity.value = selection?.qty || 0;
                        }
                        quantity.disabled = !selection || String(selection.customQty) !== '1';
                        quantity.min = '0';
                    }
                    chosen.forEach(id => {
                        const selection = option.selections[id];
                        if (!selection) {
                            return;
                        }
                        const qty = quantity && !quantity.disabled ? Number(quantity.value) : Number(selection.qty);
                        if (summary) {
                            const item = document.createElement('li');
                            item.textContent = qty + ' × ' + selection.name;
                            summary.append(item);
                        }
                        let prices = selection.prices;
                        (selection.tierPrice || []).forEach(tier => {
                            if (Number(tier.price_qty) <= qty
                                && tier.prices.finalPrice.amount < prices.finalPrice.amount) {
                                prices = tier.prices;
                            }
                        });
                        Object.entries(prices).forEach(([type, price]) => {
                            totals[type] = (totals[type] || 0) + Number(price.amount) * qty;
                        });
                    });
                });
            }
            const applied = new Set();
            if (downloadable) {
                form.querySelectorAll('[name="links[]"]:checked').forEach(field => {
                    if (!field.disabled) {
                        Object.entries(downloadable.links[field.value] || {}).forEach(([type, amount]) => {
                            totals[type] = (totals[type] || 0) + Number(amount);
                        });
                    }
                });
            }
            Array.from(form.elements).forEach(field => {
                const match = field.name.match(/^options\[(\d+)\]/)
                    || field.name.match(/^options_(\d+)_file$/);
                if (!match || field.disabled || !selected(field)) {
                    return;
                }
                const option = config[match[1]];
                values(field).forEach(value => {
                    const item = option?.prices ? option : option?.[value];
                    const key = match[1] + ':' + (option?.prices ? '' : value);
                    if (!item || applied.has(key)) {
                        return;
                    }
                    applied.add(key);
                    Object.entries(item.prices).forEach(([type, price]) => {
                        totals[type] = (totals[type] || 0) + Number(price.amount);
                    });
                });
            });
            priceElements.forEach(element => {
                const amount = totals[element.dataset.priceType];
                if (!Number.isFinite(amount)) {
                    return;
                }
                element.dataset.priceAmount = String(amount);
                const label = element.querySelector('.price');
                if (label && currency) {
                    label.textContent = money(amount, currency);
                }
            });
        };
        form.addEventListener('change', update);
        const allLinks = form.querySelector('#links_all');
        allLinks?.addEventListener('change', () => {
            form.querySelectorAll('[name="links[]"]').forEach(field => {
                if (!field.disabled) {
                    field.checked = allLinks.checked;
                }
            });
            update();
        });
        form.addEventListener('input', event => {
            if (event.target.type !== 'file') {
                update(event);
            }
        });
        form.addEventListener('loki:variant', event => {
            variant = event.detail.prices;
            update(event);
        });
        update();
        if (bundleRoot) {
            form.closest('.product-add-form')?.style.setProperty('display', 'block');
            document.getElementById('bundle-slide')?.addEventListener('click', () => {
                bundleRoot.scrollIntoView({block: 'start', behavior: 'smooth'});
                bundleRoot.querySelector('select, input:not([type="hidden"])')?.focus();
            });
        }
    }

    const searches = new WeakMap();
    async function suggest(form) {
        const input = form.querySelector('input[name="q"]');
        const list = form.querySelector('datalist');
        if (!input || !list) {
            return;
        }
        searches.get(form)?.abort();
        list.replaceChildren();
        const query = input.value.trim();
        if (query.length < Number(form.dataset.minLength || 3)) {
            return;
        }
        const controller = new AbortController();
        searches.set(form, controller);
        const url = new URL(form.dataset.suggestUrl, location.href);
        if (url.origin !== location.origin) {
            return;
        }
        url.searchParams.set(input.name, query);
        try {
            const response = await fetch(url.href, {signal: controller.signal, credentials: 'same-origin'});
            if (!response.ok) {
                return;
            }
            const suggestions = await response.json();
            if (controller.signal.aborted || input.value.trim() !== query || !Array.isArray(suggestions)) {
                return;
            }
            suggestions.slice(0, 10).forEach(item => {
                const option = document.createElement('option');
                option.value = String(item.title);
                list.append(option);
            });
        } catch {
            list.replaceChildren();
        }
    }

    function redirect(event) {
        const element = event.target.closest?.('[data-loki-redirect]');
        if (!element) {
            return;
        }
        try {
            const config = JSON.parse(element.dataset.lokiRedirect).redirectUrl;
            const url = config.url && new URL(config.url, location.href);
            if (url && ['http:', 'https:'].includes(url.protocol) && (config.event || 'click') === 'click') {
                event.preventDefault();
                location.assign(url.href);
            }
        } catch {
            return;
        }
    }

    function init(root) {
        root.querySelectorAll('[data-loki-search]').forEach(form => once(form, element => {
            let timer;
            element.addEventListener('input', () => {
                clearTimeout(timer);
                timer = setTimeout(() => suggest(element), 200);
            });
        }));
        root.querySelectorAll('[data-loki-gallery]').forEach(element => once(element, gallery));
        root.querySelectorAll('#product_addtocart_form, [data-role="tocart-form"]').forEach(form => once(form, element => {
            cart(element);
            if (element.id === 'product_addtocart_form') {
                pricing(element);
            }
        }));
        root.querySelectorAll('.product.data.items').forEach(element => once(element, container => {
            tabs(container.querySelectorAll('[data-toggle="trigger"]'),
                Array.from(container.querySelectorAll('.data.item.content')));
        }));
        root.querySelectorAll('.filter-options').forEach(element => once(element, filters));
        root.querySelectorAll('.block.filter').forEach(element => once(element, filterDialog));
        root.querySelectorAll('.filter-current-subtitle').forEach(element => once(element, appliedFilters));
        root.querySelectorAll('.toolbar-products').forEach(element => once(element, toolbar));
        root.querySelectorAll('[data-loki-configurable]').forEach(element => once(element, configurable));
        root.querySelectorAll('.block.related, .block.upsell').forEach(element => once(element, related));
        root.querySelectorAll('[data-loki-breadcrumbs]').forEach(element => once(element, breadcrumbs));
        root.querySelectorAll('[data-loki-search-log]').forEach(element => once(element, searchLog));
        reviewLinks(root);
        root.querySelectorAll('[data-loki-dialog]').forEach(element => once(element, dialogTrigger));
        root.querySelectorAll('[data-loki-options] [data-validate]').forEach(element => once(element, characterCounter));
        productHistory(root);
        once(document.body, body => body.addEventListener('click', redirect));
    }

    window.LokiCatalog = {init, tabs, toolbarUrl, validate, suggest};
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => init(document), {once: true});
    } else {
        init(document);
    }
}());
