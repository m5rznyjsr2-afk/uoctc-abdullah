/** Keep Salla's fields mounted, including while the summary is collapsed. */
export default function initOptionsPanels() {
    document.querySelectorAll('.options-panel').forEach(panel => {
        const header = panel.querySelector('.options-panel__header');
        const fields = panel.querySelector('.options-panel__fields');
        const options = fields.querySelector('salla-product-options');
        const form = fields.closest('form');
        const toggle = header.querySelector('.options-panel__toggle');
        const title = header.querySelector('.options-panel__title');
        const chips = header.querySelector('.options-panel__chips');
        const strings = key => window.kafaat.t('blocks.product_options.' + key);
        let data;
        try { data = JSON.parse(options.getAttribute('options')); } catch { return; }
        if (!form || !Array.isArray(data)) return;

        const make = (parent, tag, cls, text) => {
            const element = document.createElement(tag);
            if (cls) element.className = 'options-panel__' + cls;
            if (text != null) element.textContent = text;
            if (tag === 'button') element.type = 'button';
            parent.append(element);
            return element;
        };
        function positionMore() {
            if (chips.hidden) return;
            const items = Array.from(chips.querySelectorAll('[data-chip]'));
            const more = chips.querySelector('.options-panel__more-item');
            chips.classList.remove('has-more');
            const first = items[0]?.offsetTop;
            const overflow = items.some(el => el.offsetTop > first);
            more.hidden = !overflow;
            chips.classList.toggle('has-more', overflow);
            const shown = items.filter(el => el.offsetTop <= first);
            items.forEach(el => el.firstElementChild.tabIndex = shown.includes(el) ? 0 : -1);
            if (!shown.length || !overflow) return;
            const last = shown[shown.length - 1].getBoundingClientRect();
            const box = chips.getBoundingClientRect();
            more.style.insetInlineStart = Math.round(getComputedStyle(chips).direction === 'rtl' ? box.right - last.left : last.right - box.left) + 'px';
        }
        function expand(open) {
            panel.dataset.expanded = String(open);
            toggle.setAttribute('aria-expanded', String(open));
            title.hidden = !open;
            chips.hidden = open;
            fields.hidden = !open;
            if (!open) positionMore();
        }
        function openOption(id) {
            expand(true);
            const container = fields.querySelector('[data-option-id="' + CSS.escape(String(id)) + '"]');
            if (!container) return;
            container.scrollIntoView({block:'center'});
            const color = container.querySelector('salla-color-picker');
            const map = container.querySelector('salla-map');
            if (color?.openPicker) return color.openPicker();
            if (map?.open) return map.open();
            const field = container.querySelector('input:not([type=hidden],[disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])');
            field?.focus({preventScroll:true});
            if (field?.type === 'file' || field?.closest('salla-datetime-picker')) field.click();
            else if (field instanceof HTMLSelectElement) {
                try { field.showPicker?.(); } catch { /* focused */ }
            }
        }
        function update() {
            const answers = new FormData(form);
            chips.replaceChildren();
            for (const option of data) {
                if (option.type === 'splitter') continue;
                const name = 'options[' + option.id + ']';
                const live = form.elements.namedItem(name) || form.elements.namedItem(name + '[]');
                const values = [...answers.getAll(name),...answers.getAll(name+'[]')];
                const selected = option.details?.filter(d => live
                    ? values.includes(String(d.id)) : d.is_selected ?? Number(d.is_default) === 1) || [];
                const value = live ? values.find(v => typeof v === 'string' && v.trim()) : option.value;
                const answered = selected.length || (value != null && String(value).trim());
                if (!answered && option.visibility_condition) continue;
                const item = make(chips,'li');
                item.dataset.chip = '';
                const button = make(item,'button','chip');
                button.addEventListener('click', () => openOption(option.id));
                make(button, 'span', 'name', option.name);
                if (option.required && !answered) {
                    button.classList.add('is-missing');
                    make(button,'span','answer', strings('required'));
                }
                const addAnswer = (label, color) => {
                    if (!color) return make(button,'span','answer', label);
                    const swatch = make(button,'span','swatch');
                    swatch.style.backgroundColor = color;
                    swatch.title = label || color;
                    swatch.setAttribute('role', 'img');
                    swatch.setAttribute('aria-label', swatch.title);
                };
                if (selected.length) selected.forEach(d => addAnswer(d.name,d.color));
                else if (answered) {
                    const added = ['file', 'image', 'map'].includes(option.type);
                    addAnswer(added ? strings('added') : value, option.type === 'color_picker' && value);
                }
            }
            const more = make(make(chips,'li','more-item'),'button','more','…');
            more.setAttribute('aria-label', strings('more'));
            more.title = strings('more');
            more.addEventListener('click', () => expand(true));
            positionMore();
        }
        header.hidden = false;
        toggle.addEventListener('click', () => expand(fields.hidden));
        fields.addEventListener('invalid', () => {
            if (fields.hidden) expand(true);
        }, true);
        ['change','changed','input'].forEach(event => fields.addEventListener(event, update));
        update();
        expand(false);
        if (window.ResizeObserver) new ResizeObserver(positionMore).observe(chips);
    });
}
