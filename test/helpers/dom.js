// Just enough of a page for overlay.js in Node: elements with attributes, classes, children, text
// and listeners, the two overlay roots, ResizeObserver, and window's listeners. installDom() puts
// it on globalThis; the returned function takes it off again. fake(e) is an element as the fake it
// is, for what the DOM's types don't have (findAll, fire).

/**
 * An event as its listeners get it here: its type (a click, or an input's change), the element it
 * was fired at, and a default that nothing here has.
 * @typedef {{ type: string, target: Element, preventDefault(): void }} FakeEvent
 */

class Element {
  /** @param {string} tag */
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    /** @type {Map<string, string>} */
    this.attributes = new Map();
    /** @type {Element[]} */
    this.children = [];
    /** @type {Element | null} */
    this.parentNode = null;
    /** @type {Record<string, ((e: FakeEvent) => void)[] | undefined>} */
    this.listeners = {};
    this._text = '';
    /** @type {Set<string>} */
    this._classes = new Set();
    /**
     * What overlay.js sets on its style: the text, a custom property, and the rest by name.
     * @type {{ cssText: string, setProperty(k: string, v: string): void, [k: string]: unknown }}
     */
    this.style = { cssText: '', setProperty: (k, v) => { this.style[k] = v; } };
    /** @type {{ add(c: string): void, remove(c: string): void, contains(c: string): boolean, toggle(c: string, on?: boolean): boolean }} */
    this.classList = {
      add: (c) => this._classes.add(c),
      remove: (c) => this._classes.delete(c),
      contains: (c) => this._classes.has(c),
      toggle: (c, on = !this._classes.has(c)) => (on ? this._classes.add(c) : this._classes.delete(c), on),
    };
    this.checked = false;
    this.offsetHeight = 42;
  }

  set className(v) {
    this._classes = new Set(String(v).split(/\s+/).filter(Boolean));
  }

  get className() {
    return [...this._classes].join(' ');
  }

  /**
   * @param {string} name
   * @param {string} value
   */
  setAttribute(name, value) {
    if (name === 'hidden') this.hidden = true;
    else this.attributes.set(name, String(value));
  }

  /** @param {string} name */
  removeAttribute(name) {
    if (name === 'hidden') this.hidden = false;
    else this.attributes.delete(name);
  }

  /** @param {string} name */
  getAttribute(name) {
    return name === 'hidden' ? (this.hidden ? '' : null) : this.attributes.get(name) ?? null;
  }

  /** @param {...(Element | string)} nodes */
  append(...nodes) {
    for (const n of nodes) {
      if (typeof n === 'string') this._text += n;
      else {
        n.parentNode = this;
        this.children.push(n);
      }
    }
  }

  /** @param {...(Element | string)} nodes */
  replaceChildren(...nodes) {
    this._text = '';
    this.children = [];
    this.append(...nodes);
  }

  remove() {
    if (!this.parentNode) return;
    this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    this.parentNode = null;
  }

  /** @returns {string} */
  get textContent() {
    return this._text + this.children.map((c) => c.textContent).join('');
  }

  set textContent(v) {
    this._text = String(v);
    this.children = [];
  }

  /**
   * @param {string} type
   * @param {(e: FakeEvent) => void} fn
   */
  addEventListener(type, fn) {
    (this.listeners[type] ??= []).push(fn);
  }

  /**
   * Fires `type` at it: a click, or a change (an input's).
   * @param {string} type
   */
  fire(type) {
    for (const fn of this.listeners[type] ?? []) fn({ type, target: this, preventDefault() {} });
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }

  /**
   * Every element below it (depth first) that `pred` accepts.
   * @param {(e: Element) => unknown} pred
   */
  findAll(pred) {
    /** @type {Element[]} */
    const out = [];
    /** @param {Element} n */
    const walk = (n) => {
      for (const c of n.children) {
        if (pred(c)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
}

/**
 * An element of the page (one overlay.js made, typed as the DOM's) as the fake it is here, for what
 * only the fake has: findAll, fire.
 * @param {unknown} e
 * @returns {Element} this module's, not the DOM's
 */
export function fake(e) {
  return /** @type {Element} */ (e); // every element of the page here is one
}

/** Puts the page on globalThis: document (with #overlay and #view-overlay), ResizeObserver, window's listeners. */
export function installDom() {
  /** @type {Record<string, Element | undefined>} */
  const roots = { overlay: new Element('div'), 'view-overlay': new Element('div') };
  /** @type {Record<string, PropertyDescriptor | undefined>} */
  const saved = {};
  /** @type {(k: string, v: unknown) => void} */
  const set = (k, v) => {
    saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  };
  set('document', {
    createElement: (/** @type {string} */ tag) => new Element(tag),
    getElementById: (/** @type {string} */ id) => roots[id] ?? null,
    documentElement: new Element('html'),
  });
  set('ResizeObserver', class { constructor(/** @type {ResizeObserverCallback} */ fn) { this.fn = fn; } observe() {} });
  set('addEventListener', () => {});
  set('innerHeight', 800);
  return Object.assign(() => {
    for (const [k, d] of Object.entries(saved)) {
      if (d) Object.defineProperty(globalThis, k, d);
      else delete /** @type {Record<string, unknown>} */ (globalThis)[k]; // a global set() made
    }
  }, { roots });
}
