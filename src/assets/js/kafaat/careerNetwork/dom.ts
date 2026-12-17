/**
 * Construct the sheet-driven portions of the page. Every untrusted cell, product and
 * translation is appended as a text node, including the text of the source's quotes.
 */
type Child = string | number | Node | boolean | undefined | null | Child[];
type Attributes = Record<string, string | number | undefined | boolean | null>;

export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K, attrs: Attributes | string | null, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (typeof attrs === 'string') node.className = attrs;
  else if (attrs) {
    for (const [name, value] of Object.entries(attrs)) {
      if (value == null) continue;
      if (name === 'href' && !safeUrl(String(value))) continue;
      if (typeof value === 'boolean' && !name.startsWith('aria-')) {
        node.toggleAttribute(name, value);
      } else node.setAttribute(name, String(value));
    }
  }
  const add = (child: Child) => {
    if (Array.isArray(child)) child.forEach(add);
    else if (typeof child === 'number') node.append(String(child));
    else if (child && child !== true) node.append(child);
  };
  children.forEach(add);
  return node;
}

export function safeUrl(value?: string): boolean {
  if (!value?.trim()) return false;
  try {
    return ['https:', 'http:'].includes(new URL(value, document.baseURI).protocol);
  } catch {
    return false;
  }
}

export function button(label: string, onClick: () => void, attrs: Attributes = {class: 'btn light'}) {
  const result = element('button', { type: 'button', ...attrs }, label);
  result.addEventListener('click', onClick);
  return result;
}

/** The preview's horizontally scrollable tables. */
export function table(headers: Child[], rows: HTMLTableRowElement[], name = '') {
  const heading = element('tr', null, headers.map(text => element('th', null, text)));
  return element('div', 'uo-np-table-wrap',
    element('table', ('uo-np-table ' + name).trim(),
      element('thead', null, heading),
      element('tbody', null, rows)));
}
