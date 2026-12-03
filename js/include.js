/* Shared HTML is inserted before the original jQuery ready callbacks run. */
(function () {
  'use strict';
  var projectRoot = new URL('../', document.currentScript.src);
  var fallbackReady;
  var held = !!(window.jQuery && jQuery.holdReady);
  if (held) jQuery.holdReady(true);

  function fragmentURL(value, base) {
    return /^\/(?!\/)/.test(value) ? new URL(value.slice(1), projectRoot) : new URL(value, base);
  }

  function savedFragments() {
    if (!fallbackReady) fallbackReady = new Promise(function (resolve, reject) {
      if (window.__siteFragments) { resolve(window.__siteFragments); return; }
      var script = document.createElement('script');
      script.src = new URL('includes/cache.js', projectRoot).href;
      script.onload = function () {
        if (window.__siteFragments) resolve(window.__siteFragments);
        else reject(new Error('Saved shared HTML is unavailable.'));
      };
      script.onerror = function () { reject(new Error('Could not load ' + script.src)); };
      document.head.appendChild(script);
    });
    return fallbackReady;
  }

  async function readFragment(url) {
    if (url.protocol !== 'file:') {
      try {
        var response = await fetch(url);
        if (!response.ok) throw new Error(url + ': HTTP ' + response.status);
        return await response.text();
      } catch (error) { console.warn('Using saved shared HTML:', error.message); }
    }
    var fragments = await savedFragments();
    var key = decodeURIComponent(url.pathname.slice(projectRoot.pathname.length));
    if (!url.href.startsWith(projectRoot.href) || !Object.prototype.hasOwnProperty.call(fragments, key)) {
      throw new Error('Shared HTML is not saved: ' + url.href);
    }
    return fragments[key];
  }

  function rebaseFragment(fragment, base) {
    fragment.querySelectorAll('*').forEach(function (element) {
      ['href', 'src', 'poster', 'background', 'data-src', 'data-original', 'data-bg', 'data-image', 'data-background'].forEach(function (attribute) {
        var value = element.getAttribute(attribute);
        if (!value || /^(?:#|data:|blob:|javascript:|mailto:|tel:)/i.test(value)) return;
        element.setAttribute(attribute, fragmentURL(value, base).href);
      });
      if (element.hasAttribute('style')) {
        element.setAttribute('style', element.getAttribute('style').replace(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi, function (all, q, value) {
          return /^(?:#|data:|blob:)/i.test(value) ? all : 'url("' + fragmentURL(value, base).href + '")';
        }));
      }
    });
  }

  function bindBreadcrumb(fragment, element) {
    var section = fragment.querySelector('[data-breadcrumb-section]');
    if (!section) return;
    var separator = section.querySelector('img');
    section.textContent = element.getAttribute('data-section') + '\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0 ';
    if (separator) section.appendChild(separator);
    fragment.querySelector('[data-breadcrumb-page]').textContent = element.getAttribute('data-page');
    fragment.querySelector('.snb2').classList.toggle('long', element.hasAttribute('data-wide'));
    fragment.querySelector('.snb1').classList.toggle('esg', element.hasAttribute('data-compact'));
    var home = fragment.querySelector('.home a');
    home.href = new URL(element.getAttribute('data-home'), document.baseURI).href;
    var english = document.documentElement.lang === 'en';
    home.setAttribute('aria-label', english ? 'Home' : '메인으로');
    fragment.querySelector('nav').setAttribute('aria-label', english ? 'Breadcrumb' : '현재 위치');
  }

  async function include(element, depth, base) {
    if (depth > 4) throw new Error('HTML include nesting is too deep.');
    var url = fragmentURL(element.getAttribute('data-include'), base);
    var template = document.createElement('template');
    template.innerHTML = await readFragment(url);
    // Fragments contain markup only; behavior belongs in JavaScript files.
    template.content.querySelectorAll('script').forEach(function (script) { script.remove(); });
    rebaseFragment(template.content, url);
    bindBreadcrumb(template.content, element);
    await Promise.all(Array.from(template.content.querySelectorAll('[data-include]')).map(function (child) { return include(child, depth + 1, url); }));
    element.replaceWith(template.content);
  }

  function initialize() {
    var heading = document.getElementById('hd_h1');
    if (heading) heading.textContent = document.title.split(' | ')[0];
    // A static presentation has no inquiry, comment, upload or search endpoint.
    document.addEventListener('submit', function (event) {
      if (!event.target.matches('[data-static-form]')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      alert(document.documentElement.lang === 'en' ? 'This form is currently unavailable.' : '현재 이 양식의 전송 기능은 지원하지 않습니다.');
    }, true);
  }

  window.siteIncludesReady = new Promise(function (resolve) {
    async function start() {
      try {
        var elements = Array.from(document.querySelectorAll('[data-include]')).filter(function (element) { return !element.parentElement.closest('[data-include]'); });
        await Promise.all(elements.map(async function (element) {
          try { await include(element, 0, document.baseURI); }
          catch (error) {
            element.textContent = '공통 영역을 불러오지 못했습니다. 로컬 서버와 파일 경로를 확인해주세요.';
            element.setAttribute('role', 'alert');
            console.error(error);
          }
        }));
        initialize();
      } finally {
        if (held) jQuery.holdReady(false);
        window.dispatchEvent(new Event('resize'));
        document.dispatchEvent(new Event('site:ready'));
        resolve();
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  });
}());
