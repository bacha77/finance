(function () {
  var MEASUREMENT_ID = 'G-GMXXKKE38F';
  var CONSENT_KEY = 'storehouse_analytics_consent';
  var GA_SCRIPT_ID = 'storehouse-gtag';
  var initialized = false;
  var memoryConsent = null;

  function getConsent() {
    if (memoryConsent) return memoryConsent;
    try {
      return window.localStorage.getItem(CONSENT_KEY) || window.sessionStorage.getItem(CONSENT_KEY);
    } catch (_) {
      try { return window.sessionStorage.getItem(CONSENT_KEY); }
      catch (__) { return null; }
    }
  }

  function ensureGtag() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  }

  function loadAnalytics() {
    if (getConsent() !== 'granted') return false;
    ensureGtag();
    if (initialized) return true;
    window.gtag('js', new Date());
    window.gtag('config', MEASUREMENT_ID);
    var script = document.createElement('script');
    script.async = true;
    script.id = GA_SCRIPT_ID;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
    document.head.appendChild(script);
    initialized = true;
    return true;
  }

  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach(function (part) {
      var name = part.split('=')[0].trim();
      if (!/^_ga(?:_|$)/.test(name)) return;
      var expired = name + '=; Max-Age=0; path=/; SameSite=Lax';
      document.cookie = expired;
      document.cookie = expired + '; domain=' + window.location.hostname;
      document.cookie = expired + '; domain=.storehousefinance.net';
    });
  }

  function applyBannerState() {
    var banner = document.querySelector('[data-analytics-consent-banner]');
    if (banner) banner.hidden = getConsent() === 'granted' || getConsent() === 'denied';
  }

  function track(eventName, params) {
    if (getConsent() !== 'granted' || !loadAnalytics()) return false;
    window.gtag('event', eventName, params || {});
    return true;
  }

  function setConsent(choice) {
    if (choice !== 'granted' && choice !== 'denied') return;
    memoryConsent = choice;
    try { window.localStorage.setItem(CONSENT_KEY, choice); }
    catch (_) {
      try { window.sessionStorage.setItem(CONSENT_KEY, choice); }
      catch (__) { /* Keep this choice in memory for the current page. */ }
    }
    if (choice === 'granted') {
      var wasInitialized = initialized;
      loadAnalytics();
      if (wasInitialized) {
        window.gtag('consent', 'update', { analytics_storage: 'granted' });
        window.gtag('event', 'page_view');
      }
    } else {
      if (initialized && typeof window.gtag === 'function') {
        window.gtag('consent', 'update', { analytics_storage: 'denied' });
      }
      clearAnalyticsCookies();
    }
    applyBannerState();
    document.dispatchEvent(new CustomEvent('storehouse-analytics-consent-changed', { detail: { choice: choice } }));
  }

  function openSettings() {
    var banner = document.querySelector('[data-analytics-consent-banner]');
    if (banner) {
      banner.hidden = false;
      var firstChoice = banner.querySelector('[data-analytics-choice]');
      if (firstChoice) firstChoice.focus();
    }
  }

  document.addEventListener('click', function (event) {
    var element = event.target instanceof Element ? event.target : null;
    if (!element) return;
    var choice = element.closest('[data-analytics-choice]');
    if (choice) {
      event.preventDefault();
      setConsent(choice.getAttribute('data-analytics-choice'));
      return;
    }
    var settings = element.closest('[data-open-analytics-settings]');
    if (settings) {
      event.preventDefault();
      openSettings();
      return;
    }
    var link = element.closest('a[data-track-trial]');
    if (!link || getConsent() !== 'granted') return;
    var locationName = link.getAttribute('data-track-trial') || 'unknown';
    var modifiedClick = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank';
    if (modifiedClick) {
      track('trial_cta_click', { cta_location: locationName, transport_type: 'beacon' });
      return;
    }
    event.preventDefault();
    var navigated = false;
    var continueNavigation = function () {
      if (navigated) return;
      navigated = true;
      window.location.assign(link.href);
    };
    if (!track('trial_cta_click', {
      cta_location: locationName,
      transport_type: 'beacon',
      event_callback: continueNavigation,
      event_timeout: 1000
    })) {
      continueNavigation();
      return;
    }
    window.setTimeout(continueNavigation, 1200);
  });

  document.addEventListener('storehouse-analytics-consent-choice', function (event) {
    var choice = event.detail && event.detail.choice;
    setConsent(choice);
  });

  document.addEventListener('storehouse-signup-completed', function () {
    track('sign_up', { method: 'clerk' });
  });

  window.storehouseAnalytics = {
    hasConsent: function () { return getConsent() === 'granted'; },
    track: track,
    setConsent: setConsent,
    openSettings: openSettings
  };

  function initialize() {
    if (getConsent() === 'granted') loadAnalytics();
    if (getConsent() === 'denied') clearAnalyticsCookies();
    applyBannerState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialize, { once: true });
  } else {
    initialize();
  }
})();
