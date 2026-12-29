/* =====================================================================
   IE11 / Legacy Browser DOM & Web API Shims
   (Standard ES built-ins are provided by core-js / @vitejs/plugin-legacy)
   ===================================================================== */

(function initIe11Shims() {
  if (typeof window === 'undefined') return;

  var g = window as unknown as Record<string, unknown>;

  if (typeof g.globalThis === 'undefined') {
    g.globalThis = window;
  }

  // Detect Internet Explorer (IE11 sets document.documentMode === 11)
  if (
    typeof document !== 'undefined' &&
    'documentMode' in document &&
    (document as Document & { documentMode?: number }).documentMode
  ) {
    var html = document.documentElement;
    if (html && html.className.indexOf('is-ie11') === -1) {
      html.className = (html.className ? html.className + ' ' : '') + 'is-ie11';
    }
  }

  // structuredClone fallback (not supported in IE11)
  if (typeof g.structuredClone !== 'function') {
    g.structuredClone = function structuredClonePolyfill(value: unknown) {
      if (value === undefined) return undefined;
      return JSON.parse(JSON.stringify(value));
    };
  }

  // queueMicrotask fallback
  if (typeof g.queueMicrotask !== 'function') {
    g.queueMicrotask = function queueMicrotaskPolyfill(cb: () => void) {
      if (typeof Promise === 'function') {
        Promise.resolve()
          .then(cb)
          .catch(function (err) {
            setTimeout(function () {
              throw err;
            }, 0);
          });
      } else {
        setTimeout(cb, 0);
      }
    };
  }

  // reportError fallback
  if (typeof g.reportError !== 'function') {
    g.reportError = function reportErrorPolyfill(err: unknown) {
      setTimeout(function () {
        throw err;
      }, 0);
    };
  }

  // Node.prototype.contains fallback for IE11
  // In IE11, HTMLElement.prototype.contains exists, but SVGElement, Document,
  // DocumentFragment, and Text nodes lack .contains() — React 19 calls node.contains()
  // directly during focus/unmount handling, which throws and freezes the React tree!
  if (
    typeof Node !== 'undefined' &&
    Node.prototype &&
    typeof Node.prototype.contains !== 'function'
  ) {
    Node.prototype.contains = function containsPolyfill(other: Node | null): boolean {
      if (!other) return false;
      if (this === other) return true;
      if (typeof this.compareDocumentPosition === 'function') {
        return Boolean(this.compareDocumentPosition(other) & 16);
      }
      var cur: Node | null = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    };
  }

  // Ensure Document.prototype.contains & SVGElement.prototype.contains exist on IE11
  var containsTargets: unknown[] = [
    typeof Document !== 'undefined' ? Document.prototype : null,
    typeof DocumentFragment !== 'undefined' ? DocumentFragment.prototype : null,
    typeof SVGElement !== 'undefined' ? SVGElement.prototype : null,
  ];
  for (var cIdx = 0; cIdx < containsTargets.length; cIdx++) {
    var cProto = containsTargets[cIdx] as { contains?: (n: Node | null) => boolean } | null;
    if (cProto && typeof cProto.contains !== 'function' && typeof Node !== 'undefined' && Node.prototype.contains) {
      try {
        cProto.contains = Node.prototype.contains;
      } catch {
        // Ignore read-only prototype
      }
    }
  }

  // Node.prototype.isConnected fallback (used by React 19 & libraries)
  if (
    typeof Node !== 'undefined' &&
    Node.prototype &&
    !('isConnected' in Node.prototype)
  ) {
    try {
      Object.defineProperty(Node.prototype, 'isConnected', {
        configurable: true,
        get: function isConnectedGetter(this: Node) {
          var doc = this.ownerDocument || (this.nodeType === 9 ? this : null);
          if (!doc) return false;
          if (typeof doc.contains === 'function') {
            return doc.contains(this);
          }
          var root: Node = this;
          while (root.parentNode) {
            root = root.parentNode;
          }
          return root === doc;
        },
      });
    } catch {
      // Ignore if defineProperty fails
    }
  }

  // SVGElement.prototype.blur / focus / parentElement fallbacks for IE11
  // In IE11, <svg> can become document.activeElement on click, and React 19 calls
  // activeElement.blur() during unmount — throwing if SVGElement lacks .blur().
  if (typeof SVGElement !== 'undefined' && SVGElement.prototype) {
    var svgProto = SVGElement.prototype as unknown as {
      blur?: () => void;
      focus?: () => void;
      parentElement?: Element | null;
    };
    if (typeof svgProto.blur !== 'function') {
      svgProto.blur = function svgBlurNoop() {
        // No-op on IE11 SVGElement
      };
    }
    if (typeof svgProto.focus !== 'function') {
      svgProto.focus = function svgFocusNoop() {
        // No-op on IE11 SVGElement
      };
    }
    if (!('parentElement' in SVGElement.prototype)) {
      try {
        Object.defineProperty(SVGElement.prototype, 'parentElement', {
          configurable: true,
          get: function svgParentElementGetter(this: Node) {
            var p = this.parentNode;
            return p && p.nodeType === 1 ? p : null;
          },
        });
      } catch {
        // Ignore
      }
    }
  }

  // Node.prototype.getRootNode fallback (used by React 19)
  if (
    typeof Node !== 'undefined' &&
    Node.prototype &&
    typeof Node.prototype.getRootNode !== 'function'
  ) {
    Node.prototype.getRootNode = function getRootNodePolyfill() {
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      var node: Node = this;
      while (node.parentNode) {
        node = node.parentNode;
      }
      return node;
    };
  }

  // Element.prototype.matches & closest fallbacks
  if (typeof Element !== 'undefined' && Element.prototype) {
    var ep = Element.prototype as Element & {
      msMatchesSelector?: (selectors: string) => boolean;
      webkitMatchesSelector?: (selectors: string) => boolean;
    };
    if (!ep.matches) {
      ep.matches =
        ep.msMatchesSelector ||
        ep.webkitMatchesSelector ||
        function matchesFallback(this: Element, s: string) {
          var matches = (this.ownerDocument || document).querySelectorAll(s);
          var i = matches.length;
          while (--i >= 0 && matches.item(i) !== this) {
            // loop
          }
          return i > -1;
        };
    }

    if (!ep.closest) {
      ep.closest = function closestPolyfill(this: Element, s: string) {
        var el: Element | null = this;
        do {
          if (el.matches(s)) return el;
          el = el.parentElement || (el.parentNode as Element | null);
        } while (el !== null && el.nodeType === 1);
        return null;
      };
    }
  }

  // Element.prototype.toggleAttribute fallback for IE11
  if (
    typeof Element !== 'undefined' &&
    Element.prototype &&
    typeof Element.prototype.toggleAttribute !== 'function'
  ) {
    Element.prototype.toggleAttribute = function toggleAttributePolyfill(
      this: Element,
      name: string,
      force?: boolean
    ) {
      var has = this.hasAttribute(name);
      if (force === undefined) {
        if (has) {
          this.removeAttribute(name);
          return false;
        }
        this.setAttribute(name, '');
        return true;
      }
      if (force) {
        if (!has) this.setAttribute(name, '');
        return true;
      }
      if (has) this.removeAttribute(name);
      return false;
    };
  }

  // ChildNode.remove() fallback for IE11
  var removeTargets = [
    typeof Element !== 'undefined' ? Element.prototype : null,
    typeof CharacterData !== 'undefined' ? CharacterData.prototype : null,
    typeof DocumentType !== 'undefined' ? DocumentType.prototype : null,
  ];
  for (var i = 0; i < removeTargets.length; i++) {
    var proto = removeTargets[i];
    if (proto && !Object.prototype.hasOwnProperty.call(proto, 'remove')) {
      Object.defineProperty(proto, 'remove', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: function removePolyfill(this: Node) {
          if (this.parentNode) {
            this.parentNode.removeChild(this);
          }
        },
      });
    }
  }

  // NodeList.prototype.forEach fallback
  if (
    typeof NodeList !== 'undefined' &&
    NodeList.prototype &&
    !NodeList.prototype.forEach
  ) {
    (NodeList.prototype as unknown as { forEach: typeof Array.prototype.forEach }).forEach =
      Array.prototype.forEach;
  }

  // CustomEvent constructor fallback for IE11
  if (typeof window.CustomEvent !== 'function') {
    var CustomEventPolyfill = function (
      event: string,
      params?: CustomEventInit
    ) {
      var opts = params || { bubbles: false, cancelable: false, detail: null };
      var evt = document.createEvent('CustomEvent');
      evt.initCustomEvent(
        event,
        Boolean(opts.bubbles),
        Boolean(opts.cancelable),
        opts.detail
      );
      return evt;
    };
    CustomEventPolyfill.prototype = window.Event.prototype;
    g.CustomEvent = CustomEventPolyfill;
  }
})();
