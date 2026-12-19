(() => {
  'use strict';

  const updateProductStructuredData = (summary) => {
    const schemaElement = document.querySelector(
      'script[type="application/ld+json"][data-lokey-seo="true"]'
    );

    if (!schemaElement) return;

    try {
      const schema = JSON.parse(schemaElement.textContent);

      const product = schema?.["@graph"]?.find((item) => {
        const type = item?.["@type"];

        return (
          type === "Product" ||
          (Array.isArray(type) && type.includes("Product"))
        );
      });

      if (!product) return;

      const reviewCount = Number(summary?.reviewCount || 0);
      const ratingValue = Number(summary?.ratingValue || 0);

      if (
        reviewCount > 0 &&
        Number.isFinite(ratingValue) &&
        ratingValue >= 1 &&
        ratingValue <= 5
      ) {
        product.aggregateRating = {
          "@type": "AggregateRating",
          ratingValue: Number(ratingValue.toFixed(2)),
          reviewCount,
          bestRating: 5,
          worstRating: 1
        };
      } else {
        // Do not publish a fake 0-star aggregate.
        delete product.aggregateRating;
      }

      schemaElement.textContent = JSON.stringify(schema);
    } catch (error) {
      console.warn("Could not update product structured data:", error);
    }
  };

  const CART_KEY = 'lokey-cart-v1';

  const getCart = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_KEY));
      return parsed && typeof parsed.qty === 'number' ? parsed : { qty: 0 };
    } catch (_) {
      return { qty: 0 };
    }
  };

  const saveCart = (cart) => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCart();
  };

  const trackCartAdd = (quantity, source) => {
    const endpoint = String(window.LO_KEY_CART_EVENT_API || '').trim();
    const safeQuantity = Math.max(1, Math.min(20, Number(quantity) || 1));
    if (!endpoint) return;

    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        quantity: safeQuantity,
        source: String(source || 'unknown').slice(0, 40),
        pageUrl: window.location.href
      }),
      keepalive: true
    }).catch(() => {});
  };

  const showToast = (message) => {
    let toast = document.querySelector('.toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove('show'), 2600);
  };

  let confirmResolver = null;

  const closeConfirm = (result = false) => {
    const backdrop = document.querySelector('.confirm-backdrop');
    backdrop?.classList.remove('open');
    backdrop?.setAttribute('aria-hidden', 'true');
    const resolve = confirmResolver;
    confirmResolver = null;
    if (resolve) resolve(result);
  };

  const ensureConfirmUI = () => {
    if (document.querySelector('.confirm-backdrop')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="confirm-backdrop" aria-hidden="true">
        <section class="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="remove-title" aria-describedby="remove-description">
          <h2 id="remove-title">Remove Lo-Key from your cart?</h2>
          <p id="remove-description">Reducing the quantity to zero will remove this item.</p>
          <div class="confirm-actions">
            <button class="confirm-cancel" type="button">Keep it</button>
            <button class="confirm-remove" type="button">Remove</button>
          </div>
        </section>
      </div>
    `);
    const backdrop = document.querySelector('.confirm-backdrop');
    backdrop?.addEventListener('click', (event) => {
      if (event.target === backdrop) closeConfirm(false);
    });
    document.querySelector('.confirm-cancel')?.addEventListener('click', () => closeConfirm(false));
    document.querySelector('.confirm-remove')?.addEventListener('click', () => closeConfirm(true));
  };

  const confirmRemoval = () => {
    ensureConfirmUI();
    return new Promise((resolve) => {
      confirmResolver = resolve;
      const backdrop = document.querySelector('.confirm-backdrop');
      backdrop?.classList.add('open');
      backdrop?.setAttribute('aria-hidden', 'false');
      setTimeout(() => document.querySelector('.confirm-cancel')?.focus(), 60);
    });
  };

  const ensureCartUI = () => {
    if (document.querySelector('.cart-drawer')) return;
    document.body.insertAdjacentHTML('beforeend', `
      <div class="cart-backdrop" aria-hidden="true"></div>
      <aside class="cart-drawer" aria-label="Shopping cart" aria-hidden="true">
        <div class="cart-head">
          <h2>Your cart</h2>
          <button class="cart-close" type="button" aria-label="Close cart">×</button>
        </div>
        <div class="cart-body"></div>
        <div class="cart-foot"></div>
      </aside>
    `);

    document.querySelector('.cart-backdrop').addEventListener('click', closeCart);
    document.querySelector('.cart-close').addEventListener('click', closeCart);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        if (document.querySelector('.notify-modal-backdrop.open')) closeNotifyModal();
        else if (document.querySelector('.vehicle-request-modal-backdrop.open')) closeVehicleRequestModal();
        else if (document.querySelector('.review-modal-backdrop.open')) closeReviewModal();
        else if (document.querySelector('.all-reviews-modal-backdrop.open')) closeAllReviewsModal();
        else if (document.querySelector('.confirm-backdrop.open')) closeConfirm(false);
        else closeCart();
      }
    });
  };

  const openCart = () => {
    ensureCartUI();
    renderCart();
    document.querySelector('.cart-backdrop').classList.add('open');
    const drawer = document.querySelector('.cart-drawer');
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    setTimeout(() => document.querySelector('.cart-close')?.focus(), 100);
  };

  function closeCart() {
    document.querySelector('.cart-backdrop')?.classList.remove('open');
    const drawer = document.querySelector('.cart-drawer');
    drawer?.classList.remove('open');
    drawer?.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
  }

  const renderCart = () => {
    ensureCartUI();
    document.querySelectorAll('.cart-count').forEach((el) => {
      el.textContent = '0';
      el.hidden = true;
    });

    const body = document.querySelector('.cart-body');
    const foot = document.querySelector('.cart-foot');
    if (!body || !foot) return;

    body.innerHTML = `
      <div class="cart-empty">
        <div>
          <div style="font-size:2.6rem;margin-bottom:12px">◯</div>
          <strong style="display:block;color:#081321;margin-bottom:6px">Lo-Key is coming soon</strong>
          <span>Sign up for launch news, product updates and occasional offers.</span>
        </div>
      </div>`;
    foot.innerHTML = `<button class="btn btn-dark btn-block" type="button" data-notify-from-cart>Notify Me</button>`;
    foot.querySelector('[data-notify-from-cart]')?.addEventListener('click', () => {
      closeCart();
      openNotifyModal();
    });
    updateLaunchNotifyButtons();
  };

  const REVIEW_INITIAL_PAGE_SIZE = 3;


  const turnstileSiteKey = () => String(window.LO_KEY_TURNSTILE_SITE_KEY || '').trim();

  const isTurnstileConfigured = () => {
    const siteKey = turnstileSiteKey();
    return Boolean(siteKey && !siteKey.startsWith('REPLACE_'));
  };

  const renderTurnstileForForm = (form) => {
    const container = form?.querySelector('[data-turnstile]');
    if (!container) return;

    if (!isTurnstileConfigured()) {
      container.innerHTML = '<p class="turnstile-setup-note">Security check is not configured yet.</p>';
      return;
    }

    if (!window.turnstile) {
      window.setTimeout(() => renderTurnstileForForm(form), 120);
      return;
    }

    if (container.dataset.widgetId) return;

    container.innerHTML = '';
    const action = container.dataset.turnstileAction || 'form_submit';
    const widgetId = window.turnstile.render(container, {
      sitekey: turnstileSiteKey(),
      action,
      theme: 'auto',
      size: 'flexible',
      callback: (token) => {
        container.dataset.turnstileToken = token;
      },
      'expired-callback': () => {
        container.dataset.turnstileToken = '';
      },
      'error-callback': () => {
        container.dataset.turnstileToken = '';
      }
    });
    container.dataset.widgetId = String(widgetId);
  };

  const turnstileTokenFor = (form) => {
    const container = form?.querySelector('[data-turnstile]');
    if (!container) return '';
    if (container.dataset.turnstileToken) return container.dataset.turnstileToken;
    if (window.turnstile && container.dataset.widgetId) {
      return window.turnstile.getResponse(container.dataset.widgetId) || '';
    }
    return '';
  };

  const resetTurnstileFor = (form) => {
    const container = form?.querySelector('[data-turnstile]');
    if (!container) return;
    container.dataset.turnstileToken = '';
    if (window.turnstile && container.dataset.widgetId) {
      window.turnstile.reset(container.dataset.widgetId);
    }
  };

  let notifyModalLastFocus = null;
  const launchNotifyStorageKey = 'lokey-launch-notification-submitted';
  let launchNotificationSubmitted = (() => {
    try {
      return window.localStorage.getItem(launchNotifyStorageKey) === '1';
    } catch {
      return false;
    }
  })();

  const updateLaunchNotifyButtons = () => {
    document.querySelectorAll('[data-notify-launch], [data-notify-from-cart]').forEach((button) => {
      button.textContent = launchNotificationSubmitted ? 'Notify Me ✓' : 'Notify Me';
      button.setAttribute(
        'aria-label',
        launchNotificationSubmitted
          ? 'Notification request received'
          : 'Notify me when Lo-Key is available'
      );
    });
  };

  const markLaunchNotificationSubmitted = () => {
    launchNotificationSubmitted = true;
    try {
      window.localStorage.setItem(launchNotifyStorageKey, '1');
    } catch {
      // The visible confirmation still works when storage is unavailable.
    }
    updateLaunchNotifyButtons();
  };

  const ensureNotifyModal = () => {
    if (document.querySelector('.notify-modal-backdrop')) return;

    document.body.insertAdjacentHTML('beforeend', `
      <div class="notify-modal-backdrop" aria-hidden="true">
        <section class="notify-modal" role="dialog" aria-modal="true" aria-labelledby="notify-modal-title">
          <div class="modal-scroll-content">
          <div class="notify-modal-header">
            <div>
              <p class="eyebrow">Coming soon</p>
              <h2 id="notify-modal-title">Notify me when Lo-Key is available</h2>
            </div>
            <button class="notify-modal-close" type="button" aria-label="Close notification form">×</button>
          </div>
          <p class="notify-modal-intro">Get launch news, product updates and occasional offers from Lo-Key.</p>
          <form class="notify-form" data-notify-form>
            <label>Email address
              <input name="email" type="email" autocomplete="email" maxlength="160" placeholder="you@example.com" required>
            </label>
            <p class="notify-form-note">By clicking Notify Me, you agree to receive marketing emails from Lo-Key. You can unsubscribe at any time. <a href="/privacy" target="_blank" rel="noopener">Privacy policy</a></p>
            <div class="turnstile-field" data-turnstile data-turnstile-action="launch_notify"></div>
            <p class="notify-form-status" data-notify-status aria-live="polite"></p>
            <div class="notify-form-actions">
              <button class="notify-form-cancel" type="button">Cancel</button>
              <button class="btn btn-primary" type="submit">Notify Me</button>
            </div>
          </form>
                  </div>
        </section>
      </div>
    `);

    const backdrop = document.querySelector('.notify-modal-backdrop');
    const form = backdrop?.querySelector('[data-notify-form]');
    backdrop?.addEventListener('click', (event) => {
      if (event.target === backdrop) closeNotifyModal();
    });
    backdrop?.querySelector('.notify-modal-close')?.addEventListener('click', closeNotifyModal);
    backdrop?.querySelector('.notify-form-cancel')?.addEventListener('click', closeNotifyModal);
    form?.addEventListener('submit', submitNotifyForm);
  };

  function openNotifyModal() {
    ensureNotifyModal();
    const backdrop = document.querySelector('.notify-modal-backdrop');
    const form = backdrop?.querySelector('[data-notify-form]');
    if (!backdrop || !form) return;

    notifyModalLastFocus = document.activeElement;
    const status = form.querySelector('[data-notify-status]');
    if (status) status.textContent = '';
    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    window.requestAnimationFrame(() => renderTurnstileForForm(form));
    setTimeout(() => form.elements.email?.focus(), 60);
  }

  function closeNotifyModal() {
    const backdrop = document.querySelector('.notify-modal-backdrop');
    if (!backdrop) return;
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    notifyModalLastFocus?.focus?.();
  }

  async function submitNotifyForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = form.querySelector('[data-notify-status]');
    const submitButton = form.querySelector('button[type="submit"]');
    if (!form.reportValidity()) return;

    const turnstileToken = turnstileTokenFor(form);
    if (!turnstileToken) {
      if (status) status.textContent = 'Please complete the security check.';
      renderTurnstileForForm(form);
      return;
    }

    const email = String(new FormData(form).get('email') || '').trim();
    submitButton.disabled = true;
    if (status) status.textContent = 'Saving…';

    try {
      const response = await fetch('/api/launch-notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email,
          marketingForm: "updates-v1",
          pageUrl: window.location.href,
          turnstileToken
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Your email could not be saved. Please try again.');

      form.reset();
      resetTurnstileFor(form);
      markLaunchNotificationSubmitted();
      closeNotifyModal();
      showToast(result.message || 'You’re on the list. We’ll let you know when Lo-Key is available.');
    } catch (error) {
      if (status) status.textContent = error.message || 'Your email could not be saved. Please try again.';
      resetTurnstileFor(form);
    } finally {
      submitButton.disabled = false;
    }
  }

  const getReviews = () => {
    const reviews = Array.isArray(window.LO_KEY_REVIEWS) ? window.LO_KEY_REVIEWS : [];
    const unique = new Map();

    reviews.forEach((review) => {
      if (!review || !Number.isFinite(Number(review.rating))) return;
      const id = String(review.id || `${review.name}-${review.date}-${review.title}`);
      if (!unique.has(id)) unique.set(id, review);
    });

    return [...unique.values()];
  };

  const escapeHTML = (value) => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

  const reviewDateFormatter = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const formatReviewDate = (dateValue) => {
    const date = new Date(`${dateValue}T12:00:00`);
    return Number.isNaN(date.getTime()) ? String(dateValue || '') : reviewDateFormatter.format(date);
  };

  const starMarkup = (rating, className = 'review-stars') => {
    const safeRating = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    const full = '★'.repeat(safeRating);
    const empty = '☆'.repeat(5 - safeRating);
    return `<span class="${className}" aria-label="${safeRating} out of 5 stars">${full}${empty}</span>`;
  };

  const sortReviews = (reviews, mode) => [...reviews].sort((a, b) => {
    const ratingDifference = Number(b.rating) - Number(a.rating);
    const dateDifference = new Date(b.date).getTime() - new Date(a.date).getTime();

    if (mode === 'top') return ratingDifference || dateDifference;
    if (mode === 'lowest') return -ratingDifference || dateDifference;
    return dateDifference;
  });

  const reviewVerificationMarkup = (review) => {
    if (review.verified) return '<div class="review-verification">Verified Purchase</div>';
    if (review.verificationStatus === 'pending') {
      return '<div class="review-verification review-verification-pending">Verification pending</div>';
    }
    return '<div class="review-verification review-verification-unverified">Purchase not verified</div>';
  };

  // This index only helps with older reviews containing trims and abbreviations.
  const reviewModels = new Set([
    "acura-ilx",
    "acura-integra",
    "acura-mdx",
    "acura-nsx",
    "acura-rdx",
    "acura-rlx",
    "acura-tlx",
    "acura-zdx",
    "alfa-romeo-4c",
    "alfa-romeo-giulia",
    "alfa-romeo-stelvio",
    "alfa-romeo-tonale",
    "audi-a3",
    "audi-a4",
    "audi-a5",
    "audi-a6",
    "audi-a7",
    "audi-a8",
    "audi-allroad",
    "audi-e-tron",
    "audi-e-tron-gt",
    "audi-q3",
    "audi-q4-e-tron",
    "audi-q5",
    "audi-q7",
    "audi-q8",
    "audi-q8-e-tron",
    "audi-r8",
    "audi-s3",
    "audi-s4",
    "audi-s5",
    "audi-s6",
    "audi-s7",
    "audi-s8",
    "audi-sq5",
    "audi-sq7",
    "audi-sq8",
    "audi-tt",
    "bmw-5-series",
    "buick-cascada",
    "buick-century",
    "buick-enclave",
    "buick-encore",
    "buick-encore-gx",
    "buick-envision",
    "buick-envista",
    "buick-lacrosse",
    "buick-lesabre",
    "buick-lucerne",
    "buick-park-avenue",
    "buick-rainier",
    "buick-regal",
    "buick-rendezvous",
    "buick-terraza",
    "buick-verano",
    "cadillac-ats",
    "cadillac-ct4",
    "cadillac-ct5",
    "cadillac-ct6",
    "cadillac-cts",
    "cadillac-deville",
    "cadillac-dts",
    "cadillac-elr",
    "cadillac-escalade",
    "cadillac-lyriq",
    "cadillac-optiq",
    "cadillac-seville",
    "cadillac-srx",
    "cadillac-sts",
    "cadillac-xt4",
    "cadillac-xt5",
    "cadillac-xt6",
    "cadillac-xts",
    "chevrolet-astro",
    "chevrolet-avalanche",
    "chevrolet-aveo",
    "chevrolet-blazer",
    "chevrolet-blazer-ev",
    "chevrolet-bolt-euv",
    "chevrolet-bolt-ev",
    "chevrolet-camaro",
    "chevrolet-caprice",
    "chevrolet-cavalier",
    "chevrolet-city-express",
    "chevrolet-cobalt",
    "chevrolet-colorado",
    "chevrolet-corvette",
    "chevrolet-cruze",
    "chevrolet-equinox",
    "chevrolet-equinox-ev",
    "chevrolet-express",
    "chevrolet-hhr",
    "chevrolet-impala",
    "chevrolet-malibu",
    "chevrolet-monte-carlo",
    "chevrolet-silverado-1500",
    "chevrolet-silverado-2500hd",
    "chevrolet-silverado-3500hd",
    "chevrolet-sonic",
    "chevrolet-spark",
    "chevrolet-suburban",
    "chevrolet-tahoe",
    "chevrolet-trailblazer",
    "chevrolet-traverse",
    "chevrolet-trax",
    "chevrolet-uplander",
    "chevrolet-volt",
    "chrysler-200",
    "chrysler-300",
    "chrysler-300m",
    "chrysler-aspen",
    "chrysler-concorde",
    "chrysler-crossfire",
    "chrysler-pacifica",
    "chrysler-pt-cruiser",
    "chrysler-sebring",
    "chrysler-town-country",
    "chrysler-voyager",
    "dodge-avenger",
    "dodge-caliber",
    "dodge-caravan",
    "dodge-challenger",
    "dodge-charger",
    "dodge-dakota",
    "dodge-dart",
    "dodge-durango",
    "dodge-grand-caravan",
    "dodge-intrepid",
    "dodge-journey",
    "dodge-magnum",
    "dodge-neon",
    "dodge-nitro",
    "dodge-ram-2500",
    "dodge-ram-3500",
    "dodge-stratus",
    "dodge-viper",
    "fiat-124-spider",
    "fiat-500",
    "fiat-500e",
    "fiat-500l",
    "fiat-500x",
    "ford-edge",
    "ford-escape",
    "ford-explorer",
    "ford-f-150",
    "ford-f-250-super-duty",
    "ford-focus",
    "ford-fusion",
    "ford-mustang",
    "ford-taurus",
    "genesis-g70",
    "genesis-g80",
    "genesis-g90",
    "genesis-gv60",
    "genesis-gv70",
    "genesis-gv80",
    "gmc-acadia",
    "gmc-canyon",
    "gmc-envoy",
    "gmc-hummer-ev-pickup",
    "gmc-hummer-ev-suv",
    "gmc-jimmy",
    "gmc-safari",
    "gmc-savana",
    "gmc-sierra-1500",
    "gmc-sierra-2500hd",
    "gmc-sierra-3500hd",
    "gmc-terrain",
    "gmc-yukon",
    "gmc-yukon-xl",
    "honda-accord",
    "honda-civic",
    "honda-clarity",
    "honda-cr-v",
    "honda-fit",
    "honda-hr-v",
    "honda-insight",
    "honda-odyssey",
    "honda-passport",
    "honda-pilot",
    "honda-prologue",
    "honda-ridgeline",
    "hyundai-accent",
    "hyundai-azera",
    "hyundai-elantra",
    "hyundai-entourage",
    "hyundai-equus",
    "hyundai-genesis",
    "hyundai-ioniq",
    "hyundai-ioniq-5",
    "hyundai-ioniq-6",
    "hyundai-kona",
    "hyundai-nexo",
    "hyundai-palisade",
    "hyundai-santa-cruz",
    "hyundai-santa-fe",
    "hyundai-sonata",
    "hyundai-tiburon",
    "hyundai-tucson",
    "hyundai-veloster",
    "hyundai-venue",
    "hyundai-veracruz",
    "hyundai-xg300",
    "hyundai-xg350",
    "jaguar-e-pace",
    "jaguar-f-pace",
    "jaguar-f-type",
    "jaguar-i-pace",
    "jaguar-s-type",
    "jaguar-x-type",
    "jaguar-xe",
    "jaguar-xf",
    "jaguar-xj",
    "jaguar-xk",
    "jeep-cherokee",
    "jeep-commander",
    "jeep-compass",
    "jeep-grand-cherokee",
    "jeep-liberty",
    "jeep-patriot",
    "jeep-renegade",
    "jeep-wrangler",
    "kia-amanti",
    "kia-borrego",
    "kia-cadenza",
    "kia-carnival",
    "kia-ev6",
    "kia-ev9",
    "kia-forte",
    "kia-k4",
    "kia-k5",
    "kia-k900",
    "kia-niro",
    "kia-optima",
    "kia-rio",
    "kia-rondo",
    "kia-sedona",
    "kia-seltos",
    "kia-sephia",
    "kia-sorento",
    "kia-soul",
    "kia-soul-ev",
    "kia-spectra",
    "kia-sportage",
    "kia-stinger",
    "kia-telluride",
    "land-rover-defender",
    "land-rover-discovery",
    "land-rover-discovery-sport",
    "land-rover-freelander",
    "land-rover-lr2",
    "land-rover-lr3",
    "land-rover-lr4",
    "land-rover-range-rover",
    "land-rover-range-rover-evoque",
    "land-rover-range-rover-sport",
    "land-rover-range-rover-velar",
    "lexus-ct",
    "lexus-es",
    "lexus-gs",
    "lexus-gx",
    "lexus-hs",
    "lexus-is",
    "lexus-lc",
    "lexus-lfa",
    "lexus-ls",
    "lexus-lx",
    "lexus-nx",
    "lexus-rc",
    "lexus-rx",
    "lexus-rz",
    "lexus-tx",
    "lexus-ux",
    "mazda-cx-30",
    "mazda-cx-5",
    "mercedes-benz-a-class",
    "mercedes-benz-c-class",
    "mercedes-benz-eqb",
    "mercedes-benz-eqe",
    "mercedes-benz-eqs",
    "mercedes-benz-gla-class",
    "mercedes-benz-glb-class",
    "mercedes-benz-glc-class",
    "mercedes-benz-gle-class",
    "mercedes-benz-gls-class",
    "mercedes-benz-s-class",
    "mini-clubman",
    "mini-cooper",
    "mini-countryman",
    "mini-paceman",
    "mitsubishi-3000gt",
    "mitsubishi-diamante",
    "mitsubishi-eclipse",
    "mitsubishi-eclipse-cross",
    "mitsubishi-endeavor",
    "mitsubishi-galant",
    "mitsubishi-lancer",
    "mitsubishi-mirage",
    "mitsubishi-montero",
    "mitsubishi-montero-sport",
    "mitsubishi-outlander",
    "mitsubishi-outlander-sport",
    "mitsubishi-raider",
    "nissan-370z",
    "nissan-altima",
    "nissan-armada",
    "nissan-cube",
    "nissan-frontier",
    "nissan-gt-r",
    "nissan-juke",
    "nissan-leaf",
    "nissan-maxima",
    "nissan-murano",
    "nissan-nv200",
    "nissan-pathfinder",
    "nissan-quest",
    "nissan-rogue",
    "nissan-sentra",
    "nissan-titan",
    "nissan-versa",
    "nissan-xterra",
    "polestar-1",
    "polestar-2",
    "polestar-3",
    "polestar-4",
    "porsche-718-boxster",
    "porsche-718-cayman",
    "porsche-911",
    "porsche-boxster",
    "porsche-cayenne",
    "porsche-cayman",
    "porsche-macan",
    "porsche-panamera",
    "porsche-taycan",
    "ram-1500",
    "ram-2500",
    "ram-3500",
    "ram-promaster-city",
    "saab-9-2x",
    "saab-9-3",
    "saab-9-4x",
    "saab-9-5",
    "saab-9-7x",
    "saab-900",
    "saab-9000",
    "saturn-aura",
    "saturn-ion",
    "saturn-l-series",
    "saturn-outlook",
    "saturn-relay",
    "saturn-s-series",
    "saturn-sky",
    "saturn-vue",
    "subaru-ascent",
    "subaru-brz",
    "subaru-crosstrek",
    "subaru-forester",
    "subaru-impreza",
    "subaru-legacy",
    "subaru-outback",
    "subaru-solterra",
    "subaru-wrx",
    "tesla-cybertruck",
    "tesla-model-3",
    "tesla-model-s",
    "tesla-model-x",
    "tesla-model-y",
    "tesla-roadster",
    "toyota-4runner",
    "toyota-camry",
    "toyota-corolla",
    "toyota-highlander",
    "toyota-prius",
    "toyota-rav4",
    "toyota-sequoia",
    "toyota-sienna",
    "toyota-tacoma",
    "toyota-tundra",
    "volkswagen-arteon",
    "volkswagen-atlas",
    "volkswagen-atlas-cross-sport",
    "volkswagen-beetle",
    "volkswagen-cabrio",
    "volkswagen-cc",
    "volkswagen-eos",
    "volkswagen-eurovan",
    "volkswagen-golf",
    "volkswagen-golf-gti",
    "volkswagen-golf-r",
    "volkswagen-id-buzz",
    "volkswagen-id4",
    "volkswagen-jetta",
    "volkswagen-passat",
    "volkswagen-phaeton",
    "volkswagen-rabbit",
    "volkswagen-taos",
    "volkswagen-tiguan",
    "volkswagen-touareg",
    "volvo-240",
    "volvo-850",
    "volvo-c30",
    "volvo-c70",
    "volvo-s40",
    "volvo-s60",
    "volvo-s70",
    "volvo-s80",
    "volvo-s90",
    "volvo-v40",
    "volvo-v50",
    "volvo-v70",
    "volvo-v90",
    "volvo-xc60",
    "volvo-xc70",
    "volvo-xc90"
]);
  const reviewModelAliases = new Map();
  for (const key of reviewModels) {
    const model = key.replace(/^(?:alfa-romeo|land-rover|[a-z0-9]+)-/, '').replaceAll('-', '');
    if (/[a-z]/.test(model)) reviewModelAliases.set(model, reviewModelAliases.has(model) ? '' : key);
  }
  for (const key of reviewModels) reviewModelAliases.set(key.replaceAll('-', ''), key);
  for (const [alias, key] of Object.entries({
    toyotapriusprime: 'toyota-prius',
    silverado: 'chevrolet-silverado-1500', silveradold: 'chevrolet-silverado-1500',
    silverado2500: 'chevrolet-silverado-2500hd', sierra: 'gmc-sierra-1500',
    f250: 'ford-f-250-super-duty', superdutyf250: 'ford-f-250-super-duty',
    dodgegrandcaravan: 'dodge-grand-caravan', dodgeram1500: 'ram-1500',
    xvcrosstrek: 'subaru-crosstrek', tuscon: 'hyundai-tucson'
  })) {
    reviewModelAliases.set(alias, key);
    reviewModelAliases.set(key.split('-')[0] + alias, key);
  }
  const genericIcon = '/assets/vehicle-generic.webp';
  const iconURL = key => '/api/vehicle-icons/' + key + '?v=17';
  const reviewVehicleIcon = vehicle => {
    const slug = String(vehicle || '').normalize('NFKD').toLowerCase()
      .replace(/[\u0300-\u036f.']/g, '').replace(/^\s*(?:19|20)\d{2}\b|\b(?:19|20)\d{2}\s*$/g, '')
      .replace(/\bchevy\b/g, 'chevrolet').replace(/\bvw\b/g, 'volkswagen')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug || slug.length > 120) return { src: genericIcon };
    if (reviewModels.has(slug)) return { src: iconURL(slug) };
    return { src: iconURL(slug), backup: legacyVehicleKey(slug) };
  };
  const legacyVehicleKey = slug => {
    const words = slug.replace(/\b(rx)-?\d{3}[hl]*\b/g, 'rx').match(/[a-z]+|\d+/g) || [];
    const id = words.join('');
    if (reviewModelAliases.has(id)) return reviewModelAliases.get(id);
    // Match badged variants, including 528i xDrive, without confusing X5 and 5 Series.
    if (/^(?:bmw)?(?:m5(?!\d)|m?5(?:18|20|23|24|25|28|30|35|40|45|50)(?!\d))/.test(id)
        || /^bmw(?:e60|f10|g30|g60)(?!\d)/.test(id)) return 'bmw-5-series';
    if (/^(?:(?:toyota)?corollacross|(?:ford)?mustangmache|(?:gmc)?sierra(?:2500|3500|hd|ev)|(?:chevrolet)?silverado(?:3500|4500|5500|6500|hd|ev)|(?:chevrolet)?equinoxev|(?:nissan)?roguesport|(?:jeep)?wranglerjkpickup)/.test(id)) return '';
    for (let end = words.length; end > 0; end--) {
      const key = reviewModelAliases.get(words.slice(0, end).join(''));
      if (key) return key;
    }
    return '';
  };
  // Capture image failures without inline event handlers or retry loops.
  document.addEventListener('error', (event) => {
    const image = event.target;
    if (!(image instanceof HTMLImageElement) || !image.classList.contains('review-car-icon')) return;
    const backup = image.dataset.backup;
    delete image.dataset.backup;
    if (reviewModels.has(backup)) image.src = iconURL(backup);
    else if (image.getAttribute('src') !== genericIcon) image.src = genericIcon;
  }, true);

  const reviewCardMarkup = (review) => {
    const icon = reviewVehicleIcon(review.vehicle);
    return `
    <article class="review-card">
      <div class="review-content">
        <div class="review-card-top">
          ${starMarkup(review.rating)}
          <div class="review-card-meta">
            ${reviewVerificationMarkup(review)}
            <time datetime="${escapeHTML(review.date)}">${escapeHTML(formatReviewDate(review.date))}</time>
          </div>
        </div>
        <h3>${escapeHTML(review.title)}</h3>
        <p class="review-body">${escapeHTML(review.body)}</p>
      </div>
      <aside class="review-profile" aria-label="Reviewer information">
        <img class="review-car-icon" src="${icon.src}" data-backup="${icon.backup || ''}" alt="" width="120" height="64" loading="lazy" decoding="async">
        <strong class="review-profile-name">${escapeHTML(review.name)}</strong>
        ${review.country ? `<span class="review-profile-location">${escapeHTML(review.country)}</span>` : ''}
        ${review.vehicle ? `<span class="review-profile-vehicle">${escapeHTML(review.vehicle)}</span>` : ''}
      </aside>
    </article>`;
  };

  const updateReviewSummary = (reviews) => {
    const count = reviews.length;
    const average = count
      ? reviews.reduce((sum, review) => sum + Number(review.rating), 0) / count
      : 0;
    const averageText = count ? average.toFixed(1) : '—';
    const countText = `${count} ${count === 1 ? 'review' : 'reviews'}`;

    document.querySelectorAll('[data-review-average]').forEach((element) => {
      element.textContent = averageText;
    });
    document.querySelectorAll('[data-review-count], [data-review-count-label]').forEach((element) => {
      element.textContent = countText;
    });
    document.querySelectorAll('[data-product-rating]').forEach((element) => {
      element.textContent = averageText;
    });
    document.querySelectorAll('[data-product-stars]').forEach((element) => {
      const rounded = count ? Math.round(average) : 0;
      element.textContent = `${'★'.repeat(rounded)}${'☆'.repeat(5 - rounded)}`;
      element.setAttribute('aria-label', count ? `${averageText} out of 5 stars` : 'No reviews yet');
    });
    document.querySelectorAll('[data-product-review-count]').forEach((element) => {
      element.textContent = `(${countText})`;
    });
    document.querySelectorAll('[data-review-summary-stars]').forEach((element) => {
      element.textContent = count ? `${'★'.repeat(Math.round(average))}${'☆'.repeat(5 - Math.round(average))}` : '☆☆☆☆☆';
      element.setAttribute('aria-label', count ? `${averageText} out of 5 stars` : 'No reviews yet');
    });
  };

  const reviewComponents = new Set();
  let allReviewsLastFocus = null;

  const renderAllReviewsModal = () => {
    const backdrop = document.querySelector('.all-reviews-modal-backdrop');
    if (!backdrop) return;

    const list = backdrop.querySelector('[data-all-reviews-list]');
    const sort = backdrop.querySelector('[data-all-reviews-sort]');
    const count = backdrop.querySelector('[data-all-reviews-count]');
    const averageElement = backdrop.querySelector('[data-all-reviews-average]');
    const starsElement = backdrop.querySelector('[data-all-reviews-stars]');
    const reviews = getReviews();
    const sorted = sortReviews(reviews, sort?.value || 'recent');
    const summary = window.LO_KEY_REVIEW_SUMMARY;
    const serverDistribution = summary?.ratingDistribution;
    const fullCounts = [1, 2, 3, 4, 5].map(rating => Number(serverDistribution?.[rating]));
    const hasFullDistribution = fullCounts.every(n => Number.isInteger(n) && n >= 0)
      && fullCounts.reduce((sum, n) => sum + n, 0) === Number(summary?.reviewCount);
    const totalReviews = hasFullDistribution ? Number(summary.reviewCount) : reviews.length;
    const average = totalReviews ? (hasFullDistribution
      ? fullCounts.reduce((sum, n, i) => sum + n * (i + 1), 0) / totalReviews
      : reviews.reduce((sum, review) => sum + Number(review.rating), 0) / reviews.length) : 0;
    const averageText = totalReviews ? average.toFixed(1) : '—';
    const roundedAverage = totalReviews ? Math.round(average) : 0;

    if (count) count.textContent = `${totalReviews} ${totalReviews === 1 ? 'review' : 'reviews'}`;
    const notice = backdrop.querySelector('[data-all-reviews-limit]');
    if (notice) {
      notice.hidden = totalReviews <= sorted.length;
      notice.textContent = totalReviews > sorted.length ? `Showing the ${sorted.length} most recently published reviews. Rating distribution includes all ${totalReviews}.` : '';
    }
    if (averageElement) averageElement.textContent = averageText;
    if (starsElement) {
      starsElement.textContent = `${'★'.repeat(roundedAverage)}${'☆'.repeat(5 - roundedAverage)}`;
      starsElement.setAttribute('aria-label', totalReviews ? `${averageText} out of 5 stars` : 'No reviews yet');
    }
    const distribution = backdrop.querySelector('[data-all-reviews-distribution]');
    if (distribution) {
      const counts = hasFullDistribution ? [0, ...fullCounts] : [0, 0, 0, 0, 0, 0];
      if (!hasFullDistribution) reviews.forEach(review => {
        const rating = Number(review.rating);
        if (Number.isInteger(rating) && rating >= 1 && rating <= 5) counts[rating]++;
      });
      const total = counts.reduce((sum, count) => sum + count, 0);
      distribution.innerHTML = [5, 4, 3, 2, 1].map(rating => {
        const percentage = total ? counts[rating] / total * 100 : 0;
        return `<div class="review-distribution-row" role="listitem" aria-label="${rating} stars: ${counts[rating]} reviews (${Math.round(percentage)} percent)">
          <span aria-hidden="true">${rating} <span class="distribution-star">★</span></span>
          <span class="review-distribution-track" aria-hidden="true"><span style="width:${percentage}%"></span></span>
          <span class="review-distribution-count" aria-hidden="true">${counts[rating]}</span>
        </div>`;
      }).join('');
    }
    if (list) {
      list.innerHTML = sorted.length
        ? sorted.map(reviewCardMarkup).join('')
        : '<div class="reviews-empty">No reviews have been published yet.</div>';
    }
  };

  const ensureAllReviewsModal = () => {
    if (document.querySelector('.all-reviews-modal-backdrop')) return;

    document.body.insertAdjacentHTML('beforeend', `
      <div class="all-reviews-modal-backdrop" aria-hidden="true">
        <section class="all-reviews-modal" role="dialog" aria-modal="true" aria-labelledby="all-reviews-modal-title">
          <div class="all-reviews-modal-header">
            <div class="all-reviews-modal-summary">
              <p class="eyebrow">Customer feedback</p>
              <h2 id="all-reviews-modal-title">All reviews</h2>
              <div class="all-reviews-modal-rating" aria-label="Overall customer rating">
                <span class="review-stars-large" data-all-reviews-stars aria-hidden="true">☆☆☆☆☆</span>
                <strong data-all-reviews-average>—</strong>
                <span data-all-reviews-count>0 reviews</span>
              </div>
            </div>
            <div class="review-distribution" role="list" aria-label="Star rating distribution" data-all-reviews-distribution></div>
            <div class="all-reviews-modal-toolbar">
              <label class="review-sort-label"><span>Sort reviews</span>
                <select class="review-sort" data-all-reviews-sort>
                  <option value="recent">Most recent</option>
                  <option value="top">Top rated</option>
                  <option value="lowest">Lowest rated</option>
                </select>
              </label>
              <button class="review-write-button" type="button" data-open-review-from-all>Write a review</button>
            </div>
            <button class="all-reviews-modal-close" type="button" aria-label="Close all reviews">×</button>
          </div>
          <p class="all-reviews-limit" data-all-reviews-limit hidden></p>
          <div class="all-reviews-list" data-all-reviews-list aria-live="polite"></div>
        </section>
      </div>
    `);

    const backdrop = document.querySelector('.all-reviews-modal-backdrop');
    backdrop?.addEventListener('click', (event) => {
      if (event.target === backdrop) closeAllReviewsModal();
    });
    backdrop?.querySelector('.all-reviews-modal-close')?.addEventListener('click', closeAllReviewsModal);
    backdrop?.querySelector('[data-all-reviews-sort]')?.addEventListener('change', renderAllReviewsModal);
    backdrop?.querySelector('[data-open-review-from-all]')?.addEventListener('click', () => {
      openReviewModal({}, true);
    });
  };

  const openAllReviewsModal = (sortMode = 'recent') => {
    ensureAllReviewsModal();
    const backdrop = document.querySelector('.all-reviews-modal-backdrop');
    if (!backdrop) return;

    allReviewsLastFocus = document.activeElement;
    const sort = backdrop.querySelector('[data-all-reviews-sort]');
    if (sort) sort.value = sortMode;
    renderAllReviewsModal();

    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    backdrop.querySelector('.all-reviews-modal-close')?.focus({ preventScroll: true });
  };

  function closeAllReviewsModal(restoreFocus = true) {
    const backdrop = document.querySelector('.all-reviews-modal-backdrop');
    if (!backdrop) return;
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    if (restoreFocus) {
      document.body.classList.remove('no-scroll');
      allReviewsLastFocus?.focus?.({ preventScroll: true });
    }
  }

  const renderReviewComponent = (state) => {
    const reviews = getReviews();
    const sorted = sortReviews(reviews, state.sort?.value || 'recent');
    const visibleReviews = sorted.slice(0, desktopReviews.matches ? 4 : state.pageSize);

    state.list.innerHTML = visibleReviews.length
      ? visibleReviews.map(reviewCardMarkup).join('')
      : '<div class="reviews-empty">No reviews have been published yet.</div>';

    if (state.showing) {
      state.showing.textContent = `Showing ${visibleReviews.length} of ${sorted.length}`;
    }

    if (state.showAllWrap && state.showAllButton) {
      state.showAllWrap.hidden = sorted.length <= visibleReviews.length;
      state.showAllButton.textContent = 'Show all reviews';
    }

    if (state.demoNotice) {
      state.demoNotice.hidden = !reviews.some((review) => review.demo === true);
    }
  };

  const renderAllReviews = () => {
    const reviews = getReviews();
    updateReviewSummary(reviews);
    reviewComponents.forEach(renderReviewComponent);
    if (document.querySelector('.all-reviews-modal-backdrop.open')) renderAllReviewsModal();
  };


  const loadPublishedReviews = async () => {
    const endpoint = String(window.LO_KEY_REVIEW_API || '').trim();
    if (!endpoint) return;

    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !Array.isArray(result.reviews)) {
        throw new Error(result.error || 'Reviews could not be loaded.');
      }
      window.LO_KEY_REVIEWS = result.reviews;
      window.LO_KEY_REVIEW_SUMMARY = result.summary || {
        reviewCount: result.reviews.length,
        ratingValue: result.reviews.length
          ? result.reviews.reduce(
              (total, review) => total + Number(review.rating),
              0
            ) / result.reviews.length
          : null
      };

      updateProductStructuredData(window.LO_KEY_REVIEW_SUMMARY);
      renderAllReviews();
    } catch (error) {
      console.warn('Review API unavailable:', error);
    }
  };

  const desktopReviews = window.matchMedia('(min-width: 901px)');
  desktopReviews.addEventListener('change', () => renderAllReviews());
  const initializeReviews = () => {
    document.querySelectorAll('[data-reviews-component]').forEach((component) => {
      const list = component.querySelector('[data-review-list]');
      if (!list) return;

      const pageSize = Math.max(1, Number(component.dataset.reviewPageSize) || REVIEW_INITIAL_PAGE_SIZE);
      const state = {
        component,
        list,
        pageSize,
        sort: component.querySelector('[data-review-sort]'),
        showing: component.querySelector('[data-review-showing]'),
        showAllWrap: component.querySelector('[data-review-show-all-wrap]'),
        showAllButton: component.querySelector('[data-review-show-all]'),
        demoNotice: component.querySelector('[data-demo-review-notice]')
      };

      state.sort?.addEventListener('change', () => renderReviewComponent(state));
      state.showAllButton?.addEventListener('click', () => {
        openAllReviewsModal(state.sort?.value || 'recent');
      });

      const overview = component.querySelector('.reviews-overview');
      if (overview) {
        overview.setAttribute('role', 'button');
        overview.setAttribute('tabindex', '0');
        overview.setAttribute('aria-label', 'Show all customer reviews');
        const openFromOverview = (event) => {
          event?.preventDefault?.();
          openAllReviewsModal(state.sort?.value || 'recent');
        };
        overview.addEventListener('click', openFromOverview);
        overview.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openFromOverview(event);
          }
        });
      }

      reviewComponents.add(state);
    });

    ensureAllReviewsModal();
    renderAllReviews();
  };

  let reviewModalLastFocus = null;

  const ensureReviewModal = () => {
    if (document.querySelector('.review-modal-backdrop')) return;

    document.body.insertAdjacentHTML('beforeend', `
      <div class="review-modal-backdrop" aria-hidden="true">
        <section class="review-modal" role="dialog" aria-modal="true" aria-labelledby="review-modal-title">
          <div class="modal-scroll-content">
          <div class="review-modal-header">
            <div>
              <p class="eyebrow">Share your experience</p>
              <h2 id="review-modal-title">Write a review</h2>
            </div>
            <button class="review-modal-close" type="button" aria-label="Close review form">×</button>
          </div>
          <form class="review-form" data-review-form>
            <fieldset class="review-rating-fieldset">
              <legend>Your rating</legend>
              <div class="review-star-picker" aria-label="Choose a star rating">
                <input type="radio" id="review-star-5" name="rating" value="5" required><label for="review-star-5" title="5 stars">★</label>
                <input type="radio" id="review-star-4" name="rating" value="4"><label for="review-star-4" title="4 stars">★</label>
                <input type="radio" id="review-star-3" name="rating" value="3"><label for="review-star-3" title="3 stars">★</label>
                <input type="radio" id="review-star-2" name="rating" value="2"><label for="review-star-2" title="2 stars">★</label>
                <input type="radio" id="review-star-1" name="rating" value="1"><label for="review-star-1" title="1 star">★</label>
              </div>
            </fieldset>

            <div class="review-form-grid">
              <label>Display name
                <input name="name" autocomplete="name" maxlength="60" required>
              </label>
              <label>Country
                <input name="country" autocomplete="country-name" maxlength="60" placeholder="Canada" required>
              </label>
            </div>

            <fieldset class="review-vehicle">
              <legend>Vehicle</legend>
              <div class="review-vehicle-grid">
                <label>Year<select required data-review-year><option value="">Loading…</option></select></label>
                <label>Make<select required data-review-make disabled><option value="">Select make</option></select></label>
                <label>Model<select required data-review-model disabled><option value="">Select model</option></select></label>
              </div>
              <div data-catalogue-error hidden>Couldn’t load vehicles. <button type="button">Try again</button></div>
            </fieldset>

            <label>Review title
              <input name="title" maxlength="90" required>
            </label>

            <label>Your review
              <textarea name="body" rows="5" maxlength="1200" required></textarea>
            </label>

            <div class="review-form-grid">
              <label>Order number <span>(for verification)</span>
                <input name="orderNumber" autocomplete="off" maxlength="40" placeholder="#1001">
              </label>
              <label>Purchase email <span>(for verification)</span>
                <input name="email" type="email" autocomplete="email" maxlength="120">
              </label>
            </div>

            <p class="review-form-note">An order number alone does not create the Verified Purchase label.</p>
            <div class="turnstile-field" data-turnstile data-turnstile-action="review_submit"></div>
            <p class="review-form-status" data-review-form-status aria-live="polite"></p>

            <div class="review-form-actions">
              <button class="review-form-cancel" type="button">Cancel</button>
              <button class="btn btn-primary" type="submit">Submit review</button>
            </div>
          </form>
                  </div>
        </section>
      </div>
    `);

    const backdrop = document.querySelector('.review-modal-backdrop');
    const form = backdrop?.querySelector('[data-review-form]');

    backdrop?.addEventListener('click', (event) => {
      if (event.target === backdrop) closeReviewModal();
    });
    backdrop?.querySelector('.review-modal-close')?.addEventListener('click', closeReviewModal);
    backdrop?.querySelector('.review-form-cancel')?.addEventListener('click', closeReviewModal);
    form.querySelector('[data-catalogue-error] button').addEventListener('click', () => loadReviewVehicles(form));
    form.addEventListener('submit', submitReviewForm);
  };

  const openReviewModal = (prefill = {}, fromAll = false) => {
    ensureReviewModal();
    const backdrop = document.querySelector('.review-modal-backdrop');
    const form = backdrop?.querySelector('[data-review-form]');
    if (!backdrop || !form) return;

    reviewModalLastFocus = fromAll ? allReviewsLastFocus : document.activeElement;
    loadReviewVehicles(form);
    backdrop.classList.toggle('from-all', fromAll);
    backdrop.querySelector('.modal-scroll-content').scrollTop = 0;
    if (prefill.orderNumber) form.elements.orderNumber.value = prefill.orderNumber;
    if (prefill.email) form.elements.email.value = prefill.email;

    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    backdrop.querySelector('.review-modal-close').focus({ preventScroll: true });
    if (fromAll) closeAllReviewsModal(false);
    window.requestAnimationFrame(() => {
      if (backdrop.classList.contains('open')) renderTurnstileForForm(form);
    });
  };

  function closeReviewModal() {
    const backdrop = document.querySelector('.review-modal-backdrop');
    if (!backdrop) return;
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    reviewModalLastFocus?.focus?.({ preventScroll: true });
  }

  async function submitReviewForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = form.querySelector('[data-review-form-status]');
    const submitButton = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const parts = [...form.querySelectorAll('.review-vehicle select')].map(field => field.value);
    if (!parts.every(Boolean)) return;
    formData.set('vehicle', parts.join(' '));
    const endpoint = String(window.LO_KEY_REVIEW_API || '').trim();

    if (!form.reportValidity()) return;

    if (!endpoint) {
      if (status) status.textContent = 'Review submission is not connected yet.';
      return;
    }

    const turnstileToken = turnstileTokenFor(form);
    if (!turnstileToken) {
      if (status) status.textContent = 'Please complete the security check.';
      renderTurnstileForForm(form);
      return;
    }

    submitButton.disabled = true;
    if (status) status.textContent = 'Submitting…';

    try {
      const payload = {
        ...Object.fromEntries(formData.entries()),
        turnstileToken
      };
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Review submission failed.');

      form.reset();
      resetTurnstileFor(form);
      closeReviewModal();
      showToast(result.message || 'Thank you. Your review was submitted for approval.');
    } catch (error) {
      if (status) status.textContent = error.message || 'The review could not be submitted.';
      resetTurnstileFor(form);
    } finally {
      submitButton.disabled = false;
    }
  }

  const initializeReviewForm = () => {
    ensureReviewModal();
    document.querySelectorAll('[data-open-review]').forEach((button) => {
      button.addEventListener('click', () => openReviewModal());
    });

    const params = new URLSearchParams(window.location.search);
    const orderNumber = params.get('order') || params.get('order_number') || params.get('orderNumber') || '';
    const email = params.get('email') || '';
    const shouldOpen = ['1', 'true', 'yes'].includes(String(params.get('review') || params.get('write_review') || '').toLowerCase());

    if (shouldOpen) {
      openReviewModal({ orderNumber, email });
    }
  };


  const getProductImages = () => {
    const images = Array.isArray(window.LO_KEY_PRODUCT_IMAGES)
      ? window.LO_KEY_PRODUCT_IMAGES
      : [];

    return images.filter((image) => image && image.src);
  };

  const preloadProductImages = (images) => {
    images.forEach((image) => {
      const preload = new Image();
      preload.src = image.src;
    });
  };

  const initializeProductGallery = () => {
    const gallery = document.querySelector('[data-product-gallery]');
    if (!gallery) return;

    const images = getProductImages();
    if (!images.length) return;

    const mainImage = gallery.querySelector('[data-product-main-image]');
    const label = gallery.querySelector('[data-product-image-label]');
    const thumbnails = gallery.querySelector('[data-product-thumbnails]');
    const imageCard = gallery.querySelector('.product-image-card');
    const zoomPreview = gallery.querySelector('[data-product-zoom]');
    const zoomLens = gallery.querySelector('[data-product-zoom-lens]');
    if (!mainImage || !thumbnails) return;

    preloadProductImages(images);

    let selectedIndex = -1;

    const selectImage = (index) => {
      const image = images[index];
      if (!image || index === selectedIndex) return;
      selectedIndex = index;

      mainImage.classList.add('is-changing');
      window.setTimeout(() => {
        mainImage.src = image.src;
        if (imageCard) imageCard.dataset.imageFormat = image.format || 'exploded';
        mainImage.alt = image.alt || 'Lo-Key product image';
        if (zoomPreview) zoomPreview.style.backgroundImage = `url("${image.src}")`;
        if (label) label.textContent = image.label || 'Product image';
        thumbnails.querySelectorAll('[data-product-image-index]').forEach((button) => {
          const active = Number(button.dataset.productImageIndex) === index;
          button.classList.toggle('active', active);
          button.setAttribute('aria-current', active ? 'true' : 'false');
        });
        mainImage.classList.remove('is-changing');
      }, 70);
    };

    thumbnails.innerHTML = images.map((image, index) => `
      <button class="product-thumbnail${index === 0 ? ' active' : ''}" type="button"
        data-product-image-index="${index}"
        aria-label="Show ${escapeHTML(image.label || `product image ${index + 1}`)}"
        aria-current="${index === 0 ? 'true' : 'false'}">
        <img src="${escapeHTML(image.src)}" alt="">
      </button>
    `).join('');

    thumbnails.querySelectorAll('[data-product-image-index]').forEach((button) => {
      const index = Number(button.dataset.productImageIndex);
      button.addEventListener('mouseenter', () => selectImage(index));
      button.addEventListener('focus', () => selectImage(index));
      button.addEventListener('click', () => selectImage(index));
    });

    if (imageCard && zoomPreview) {
      const hideZoom = () => {
        zoomPreview.classList.remove('visible');
        zoomPreview.setAttribute('aria-hidden', 'true');
        zoomLens?.classList.remove('visible');
      };

      const updateZoom = (event) => {
        if (event.pointerType === 'touch') return;

        const cardRect = imageCard.getBoundingClientRect();
        const imageRect = mainImage.getBoundingClientRect();
        const lensWidth = zoomLens?.offsetWidth || 124;
        const lensHeight = zoomLens?.offsetHeight || 124;

        /*
         * Work from the rendered image bounds rather than the surrounding
         * card. The card contains empty space above and below some product
         * images, so using the card percentages made the preview drift near
         * the edges even though it looked correct in the centre.
         */
        const pointerX = event.clientX - imageRect.left;
        const pointerY = event.clientY - imageRect.top;
        const isOverRenderedImage = pointerX >= 0 && pointerX <= imageRect.width &&
          pointerY >= 0 && pointerY <= imageRect.height;

        if (!isOverRenderedImage) {
          hideZoom();
          return;
        }

        const lensLeftInImage = Math.max(
          0,
          Math.min(imageRect.width - lensWidth, pointerX - lensWidth / 2)
        );
        const lensTopInImage = Math.max(
          0,
          Math.min(imageRect.height - lensHeight, pointerY - lensHeight / 2)
        );

        if (zoomLens) {
          zoomLens.style.left = `${imageRect.left - cardRect.left + lensLeftInImage}px`;
          zoomLens.style.top = `${imageRect.top - cardRect.top + lensTopInImage}px`;
        }

        /*
         * The preview and lens use the same aspect ratio. Scale the complete
         * rendered image by the preview-to-lens ratio, then offset that image
         * by the exact lens position. This makes every pixel in the preview
         * correspond to the highlighted square, including at the top/bottom.
         */
        const scaleX = zoomPreview.clientWidth / lensWidth;
        const scaleY = zoomPreview.clientHeight / lensHeight;
        zoomPreview.style.backgroundSize =
          `${imageRect.width * scaleX}px ${imageRect.height * scaleY}px`;
        zoomPreview.style.backgroundPosition =
          `${-lensLeftInImage * scaleX}px ${-lensTopInImage * scaleY}px`;

        zoomPreview.classList.add('visible');
        zoomPreview.setAttribute('aria-hidden', 'false');
        zoomLens?.classList.add('visible');
      };

      imageCard.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'touch') return;
        updateZoom(event);
      });

      imageCard.addEventListener('pointermove', updateZoom);
      imageCard.addEventListener('pointerleave', hideZoom);
    }

    selectImage(0);
  };

  const initializeProductCarousel = () => {
    const carousel = document.querySelector('[data-product-carousel]');
    if (!carousel) return;

    const images = getProductImages();
    if (!images.length) return;

    const imageElement = carousel.querySelector('[data-carousel-image]');
    const label = carousel.querySelector('[data-carousel-label]');
    const dots = carousel.querySelector('[data-carousel-dots]');
    const previous = carousel.querySelector('[data-carousel-prev]');
    const next = carousel.querySelector('[data-carousel-next]');
    if (!imageElement || !dots) return;

    preloadProductImages(images);

    let currentIndex = 0;
    let timer = null;
    let manuallyPaused = false;

    const update = (index) => {
      currentIndex = (index + images.length) % images.length;
      const image = images[currentIndex];

      imageElement.classList.add('is-changing');
      window.setTimeout(() => {
        imageElement.src = image.src;
        imageElement.alt = image.alt || 'Lo-Key product image';
        if (label) label.textContent = image.label || 'Product image';
        dots.querySelectorAll('[data-carousel-index]').forEach((dot) => {
          const active = Number(dot.dataset.carouselIndex) === currentIndex;
          dot.classList.toggle('active', active);
          dot.setAttribute('aria-current', active ? 'true' : 'false');
        });
        imageElement.classList.remove('is-changing');
      }, 130);
    };

    const stopRotation = () => {
      manuallyPaused = true;
      if (timer) window.clearInterval(timer);
      timer = null;
      carousel.classList.add('is-paused');
    };

    const startRotation = () => {
      if (manuallyPaused || images.length < 2) return;
      if (timer) window.clearInterval(timer);
      timer = window.setInterval(() => update(currentIndex + 1), 4600);
    };

    dots.innerHTML = images.map((image, index) => `
      <button class="product-carousel-dot${index === 0 ? ' active' : ''}" type="button"
        data-carousel-index="${index}"
        aria-label="Show ${escapeHTML(image.label || `product image ${index + 1}`)}"
        aria-current="${index === 0 ? 'true' : 'false'}"></button>
    `).join('');

    previous?.addEventListener('click', () => {
      stopRotation();
      update(currentIndex - 1);
    });

    next?.addEventListener('click', () => {
      stopRotation();
      update(currentIndex + 1);
    });

    dots.querySelectorAll('[data-carousel-index]').forEach((dot) => {
      dot.addEventListener('click', () => {
        stopRotation();
        update(Number(dot.dataset.carouselIndex));
      });
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (timer) window.clearInterval(timer);
        timer = null;
      } else {
        startRotation();
      }
    });

    update(0);
    startRotation();
  };


  const normalizeVehicleValue = (value) => String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  const compatibilityFallback = () => ({ years: [], makes: [] });

  const checkTab = (() => {
    try {
      const key = 'lokey-check-tab';
      const id = sessionStorage.getItem(key) || crypto.randomUUID();
      sessionStorage.setItem(key, id);
      return id;
    } catch { return ''; }
  })();
  const requestCompatibilityData = async (query = {}) => {
    const endpoint = String(window.LO_KEY_COMPATIBILITY_API || '/api/compatibility').trim();
    const url = new URL(endpoint || '/api/compatibility', window.location.origin);
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== '') url.searchParams.set(key, value);
    });

    try {
      const response = await fetch(url.toString(), query.year
        ? { cache: 'no-store', headers: { Accept: 'application/json', 'X-LoKey-Check': '1', 'X-LoKey-Tab': checkTab } }
        : { headers: { Accept: 'application/json' } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `Compatibility request failed: ${response.status}`);
      return result;
    } catch (error) {
      return Object.keys(query).length ? { success: false, result: null, error: error.message } : compatibilityFallback();
    }
  };

  const compatibilityCopyFor = (status) => {
    const configured = window.LO_KEY_COMPATIBILITY_MESSAGES?.[status];
    if (configured?.lead && configured?.message) {
      return {
        lead: String(configured.lead),
        message: String(configured.message)
      };
    }

    return {
      lead: 'Not confirmed.',
      message: 'Compatibility information is not available for this selection.'
    };
  };

  const normalizedCompatibilityStatus = (status, battery = '') => {
    const value = String(status || '').toLowerCase();
    if (['verified', 'compatible', 'conditional', 'incompatible'].includes(value)) return value;

    const normalizedBattery = String(battery || '').trim().toUpperCase();
    if (value === 'untested' && normalizedBattery === 'CR2032') return 'compatible';
    if (value === 'untested' && normalizedBattery.includes('CR2032')) return 'conditional';
    return 'unknown';
  };

  let vehicleRequestLastFocus = null;

  const ensureVehicleRequestModal = () => {
    if (document.querySelector('.vehicle-request-modal-backdrop')) return;

    document.body.insertAdjacentHTML('beforeend', `
      <div class="vehicle-request-modal-backdrop" aria-hidden="true">
        <section class="vehicle-request-modal" role="dialog" aria-modal="true" aria-labelledby="vehicle-request-modal-title">
          <div class="modal-scroll-content">
          <div class="vehicle-request-modal-header">
            <div>
              <p class="eyebrow">Help expand compatibility</p>
              <h2 id="vehicle-request-modal-title">Request a vehicle</h2>
            </div>
            <button class="vehicle-request-modal-close" type="button" aria-label="Close vehicle request form">×</button>
          </div>

          <p class="vehicle-request-modal-intro">Tell us which vehicle you would like added to the compatibility list.</p>

          <form class="vehicle-request-form" data-vehicle-request-form>
            <div class="vehicle-request-form-grid">
              <label>Year
                <input name="year" type="number" inputmode="numeric" min="1980" max="2035" placeholder="2024" required>
              </label>
              <label>Make
                <input name="make" autocomplete="organization" maxlength="60" placeholder="Toyota" required>
              </label>
            </div>

            <label>Model
              <input name="model" maxlength="80" placeholder="RAV4" required>
            </label>

            <label>Key-fob battery size(s) <span>(if known)</span>
              <input name="batterySizes" maxlength="120" placeholder="CR2450 or CR2032 + CR2025" required>
            </label>

            <p class="vehicle-request-form-note">List every battery size if the vehicle can use more than one key-fob style. Enter “Unknown” if you have not opened the fob yet.</p>
            <div class="turnstile-field" data-turnstile data-turnstile-action="vehicle_request"></div>
            <p class="vehicle-request-form-status" data-vehicle-request-status aria-live="polite"></p>

            <div class="vehicle-request-form-actions">
              <button class="vehicle-request-form-cancel" type="button">Cancel</button>
              <button class="btn btn-primary" type="submit">Submit request</button>
            </div>
          </form>
                  </div>
        </section>
      </div>
    `);

    const backdrop = document.querySelector('.vehicle-request-modal-backdrop');
    const form = backdrop?.querySelector('[data-vehicle-request-form]');

    backdrop?.addEventListener('click', (event) => {
      if (event.target === backdrop) closeVehicleRequestModal();
    });
    backdrop?.querySelector('.vehicle-request-modal-close')?.addEventListener('click', closeVehicleRequestModal);
    backdrop?.querySelector('.vehicle-request-form-cancel')?.addEventListener('click', closeVehicleRequestModal);
    form?.addEventListener('submit', submitVehicleRequestForm);
  };

  const openVehicleRequestModal = (prefill = {}) => {
    ensureVehicleRequestModal();
    const backdrop = document.querySelector('.vehicle-request-modal-backdrop');
    const form = backdrop?.querySelector('[data-vehicle-request-form]');
    if (!backdrop || !form) return;

    vehicleRequestLastFocus = document.activeElement;

    const selectedYear = document.querySelector('[data-vehicle-year]')?.value || '';
    const selectedMake = document.querySelector('[data-vehicle-make]')?.value || '';
    const selectedModel = document.querySelector('[data-vehicle-model]')?.value || '';
    if (selectedYear) form.elements.year.value = selectedYear;
    if (selectedMake) form.elements.make.value = selectedMake;
    if (selectedModel) form.elements.model.value = selectedModel;
    form.elements.batterySizes.value = prefill.batterySizes || '';

    const status = form.querySelector('[data-vehicle-request-status]');
    if (status) status.textContent = '';

    backdrop.classList.add('open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');
    renderTurnstileForForm(form);

    const firstEmpty = [...form.querySelectorAll('input')].find((input) => !input.value);
    setTimeout(() => (firstEmpty || form.elements.year)?.focus(), 60);
  };

  function closeVehicleRequestModal() {
    const backdrop = document.querySelector('.vehicle-request-modal-backdrop');
    if (!backdrop) return;
    backdrop.classList.remove('open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    vehicleRequestLastFocus?.focus?.();
  }

  async function submitVehicleRequestForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const status = form.querySelector('[data-vehicle-request-status]');
    const submitButton = form.querySelector('button[type="submit"]');
    const endpoint = String(window.LO_KEY_VEHICLE_REQUEST_API || '').trim();

    if (!form.reportValidity()) return;

    if (!endpoint) {
      if (status) status.textContent = 'Vehicle requests are not connected yet.';
      return;
    }

    const turnstileToken = turnstileTokenFor(form);
    if (!turnstileToken) {
      if (status) status.textContent = 'Please complete the security check.';
      renderTurnstileForForm(form);
      return;
    }

    const formData = new FormData(form);
    const payload = {
      year: Number(formData.get('year')),
      make: String(formData.get('make') || '').trim(),
      model: String(formData.get('model') || '').trim(),
      batterySizes: String(formData.get('batterySizes') || '').trim(),
      source: 'compatibility-request',
      submittedAt: new Date().toISOString(),
      pageUrl: window.location.href,
      turnstileToken
    };

    submitButton.disabled = true;
    if (status) status.textContent = 'Submitting…';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'The vehicle request could not be submitted. Please try again.');

      form.reset();
      resetTurnstileFor(form);
      closeVehicleRequestModal();
      showToast(result.message || 'Thanks. Your vehicle request has been submitted.');
    } catch (error) {
      if (status) status.textContent = error.message || 'The vehicle request could not be submitted.';
      resetTurnstileFor(form);
    } finally {
      submitButton.disabled = false;
    }
  }

  const initializeVehicleRequestForm = () => {
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-open-vehicle-request]');
      if (!button) return;
      event.preventDefault();
      openVehicleRequestModal({ batterySizes: button.dataset.requestBattery || '' });
    });
  };

  // Share the catalogue request, but keep the selections in each form independent.
  let catalogueRequest;
  const vehicleCatalogue = () => {
    if (!catalogueRequest) {
      catalogueRequest = requestCompatibilityData().then(data => {
        if (Array.isArray(data?.makes) && data.makes.length) return data;
        catalogueRequest = null;
        return compatibilityFallback();
      });
    }
    return catalogueRequest;
  };

  const bindVehiclePicker = (data, yearSelect, makeSelect, modelSelect, onChange = () => {}) => {
    const fillSelect = (select, values, placeholder) => {
      select.innerHTML = `<option value="" selected disabled>${escapeHTML(placeholder)}</option>` +
        values.map((value) => `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`).join('');
    };

    const availableMakesForYear = (year) => data.makes
      .filter((make) => make.models.some((model) => year >= Number(model.from) && year <= Number(model.to)))
      .map((make) => make.name)
      .sort((a, b) => a.localeCompare(b));

    const availableModels = (year, makeName) => {
      const make = data.makes.find((entry) => entry.name === makeName);
      if (!make) return [];
      return [...new Set(make.models
        .filter((model) => year >= Number(model.from) && year <= Number(model.to))
        .map((model) => model.name))]
        .sort((a, b) => a.localeCompare(b));
    };

    const years = Array.isArray(data.years) && data.years.length
      ? data.years
      : Array.from({ length: 31 }, (_, index) => 2026 - index);
    fillSelect(yearSelect, years.map(String), 'Select year');
    fillSelect(makeSelect, [], 'Select make');
    fillSelect(modelSelect, [], 'Select model');
    makeSelect.disabled = true;
    modelSelect.disabled = true;

    yearSelect.addEventListener('change', () => {
      const year = Number(yearSelect.value);
      fillSelect(makeSelect, availableMakesForYear(year), 'Select make');
      fillSelect(modelSelect, [], 'Select model');
      makeSelect.disabled = false;
      modelSelect.disabled = true;
      onChange();
    });

    makeSelect.addEventListener('change', () => {
      const year = Number(yearSelect.value);
      fillSelect(modelSelect, availableModels(year, makeSelect.value), 'Select model');
      modelSelect.disabled = false;
      onChange();
    });

    yearSelect.form.addEventListener('reset', () => {
      fillSelect(makeSelect, [], 'Select make');
      fillSelect(modelSelect, [], 'Select model');
      makeSelect.disabled = modelSelect.disabled = true;
      onChange();
    });
  };

  const loadReviewVehicles = async (form) => {
    const group = form.querySelector('.review-vehicle');
    if (group.dataset.state) return;
    group.dataset.state = 'loading';
    const error = group.querySelector('[data-catalogue-error]');
    const year = group.querySelector('[data-review-year]');
    error.hidden = true;
    year.options[0].textContent = 'Loading…';
    const data = await vehicleCatalogue();
    if (!data.makes.length) {
      delete group.dataset.state;
      year.options[0].textContent = 'Unavailable';
      error.hidden = false;
      return;
    }
    bindVehiclePicker(data, year, group.querySelector('[data-review-make]'), group.querySelector('[data-review-model]'));
    group.dataset.state = 'ready';
  };

  const initializeCompatibilityChecker = async () => {
    const checker = document.querySelector('[data-vehicle-checker]');
    if (!checker) return;

    const form = checker.querySelector('[data-vehicle-form]');
    const result = checker.querySelector('[data-vehicle-result]');
    const yearSelect = checker.querySelector('[data-vehicle-year]');
    const makeSelect = checker.querySelector('[data-vehicle-make]');
    const modelSelect = checker.querySelector('[data-vehicle-model]');
    const checkButton = form?.querySelector('.vehicle-check-button');
    if (!form || !result || !yearSelect || !makeSelect || !modelSelect || !checkButton) return;

    const data = await vehicleCatalogue();

    bindVehiclePicker(data, yearSelect, makeSelect, modelSelect, () => { result.hidden = true; });

    const showResult = (status, lead, message, detail = '', requestBattery = '') => {
      result.removeAttribute('aria-busy');
      result.className = `vehicle-result vehicle-result-${status}`;
      result.hidden = false;
      const requestButton = status === 'incompatible'
        ? `<button class="vehicle-request-button vehicle-result-request" data-open-vehicle-request data-request-battery="${escapeHTML(requestBattery)}" type="button">Request a vehicle</button>`
        : '';
      result.innerHTML = `
        <div class="vehicle-result-heading"><strong>${escapeHTML(lead)}</strong><span>${escapeHTML(message)}</span></div>
        ${detail ? `<span class="vehicle-result-detail">${escapeHTML(detail)}</span>` : ''}
        ${requestButton}`;
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const year = Number(yearSelect.value);
      const make = makeSelect.value;
      const model = modelSelect.value;
      if (!year || !make || !model) return;

      result.className = 'vehicle-result vehicle-result-loading';
      result.hidden = false;
      result.setAttribute('aria-busy', 'true');
      result.innerHTML = `
        <div class="vehicle-loading-inner">
          <span class="vehicle-loading-spinner" aria-hidden="true"></span>
          <span>Checking compatibility…</span>
        </div>`;
      checkButton.disabled = true;

      // Keep the neutral loader visible long enough to feel intentional instead of
      // briefly flashing a result colour while the API response is resolved.
      const minimumLoaderTime = new Promise((resolve) => window.setTimeout(resolve, 420));
      const [response] = await Promise.all([
        requestCompatibilityData({ year, make, model }),
        minimumLoaderTime
      ]);

      checkButton.disabled = false;
      if (response?.result) {
        const item = response.result;
        const battery = item.keyFobBattery || item.battery || '';
        const status = normalizedCompatibilityStatus(item.status, battery);
        const copy = compatibilityCopyFor(status);
        const visualStatus = status === 'verified' || status === 'compatible'
          ? 'verified'
          : status === 'incompatible'
            ? 'incompatible'
            : 'untested';
        showResult(
          visualStatus,
          copy.lead,
          copy.message,
          status === 'compatible' ? '' : (battery ? `Key-fob battery: ${battery}` : ''),
          battery
        );
        return;
      }

      const copy = compatibilityCopyFor('unlisted');
      showResult('untested', copy.lead, response?.error || copy.message);
    });
  };


  const initializeContactForm = () => {
    const form = document.querySelector('[data-contact-form]');
    if (!form) return;

    window.requestAnimationFrame(() => renderTurnstileForForm(form));

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const status = form.querySelector('[data-contact-form-status]');
      const submitButton = form.querySelector('button[type="submit"]');
      const endpoint = String(window.LO_KEY_CONTACT_API || '').trim();

      status?.classList.remove('success');
      if (!form.reportValidity()) return;
      if (!endpoint) {
        if (status) status.textContent = 'The contact form is not connected yet.';
        return;
      }

      const turnstileToken = turnstileTokenFor(form);
      if (!turnstileToken) {
        if (status) status.textContent = 'Please complete the security check.';
        renderTurnstileForForm(form);
        return;
      }

      const formData = new FormData(form);
      const payload = {
        name: String(formData.get('name') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        topic: String(formData.get('topic') || '').trim(),
        orderNumber: String(formData.get('orderNumber') || '').trim(),
        vehicle: String(formData.get('vehicle') || '').trim(),
        message: String(formData.get('message') || '').trim(),
        pageUrl: window.location.href,
        turnstileToken
      };

      submitButton.disabled = true;
      if (status) status.textContent = 'Sending…';

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'The message could not be sent.');

        form.reset();
        resetTurnstileFor(form);
        if (status) {
          status.textContent = result.message || 'Thanks. Your message has been sent.';
          status.classList.add('success');
        }
      } catch (error) {
        if (status) status.textContent = error.message || 'The message could not be sent.';
        resetTurnstileFor(form);
      } finally {
        submitButton.disabled = false;
      }
    });
  };

  document.addEventListener('DOMContentLoaded', () => {
    initializeReviews();
    loadPublishedReviews();
    initializeReviewForm();
    initializeProductGallery();
    initializeProductCarousel();
    initializeCompatibilityChecker();
    initializeVehicleRequestForm();
    initializeContactForm();

    const header = document.querySelector('.site-header');
    const announcement = document.querySelector('.announcement');
    const updateHeader = () => {
      if (!header) return;
      const announcementHeight = announcement?.offsetHeight || 0;
      const remainingOffset = Math.max(0, announcementHeight - window.scrollY);
      header.style.setProperty('--header-top', `${remainingOffset}px`);
      header.classList.toggle('scrolled', window.scrollY > 8);
    };
    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });
    window.addEventListener('resize', updateHeader);

    const menuToggle = document.querySelector('.menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    menuToggle?.addEventListener('click', () => {
      const isOpen = navLinks?.classList.toggle('open');
      menuToggle.classList.toggle('active', isOpen);
      menuToggle.setAttribute('aria-expanded', String(Boolean(isOpen)));
    });
    navLinks?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      menuToggle?.classList.remove('active');
      menuToggle?.setAttribute('aria-expanded', 'false');
    }));

    const observer = 'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        }, { threshold: 0.14 })
      : null;
    document.querySelectorAll('.reveal').forEach((el) => observer ? observer.observe(el) : el.classList.add('visible'));

    document.querySelectorAll('.faq-question').forEach((button) => {
      button.addEventListener('click', () => {
        const item = button.closest('.faq-item');
        const answer = item?.querySelector('.faq-answer');
        const opening = !item?.classList.contains('open');
        item?.classList.toggle('open', opening);
        button.setAttribute('aria-expanded', String(opening));
        if (answer) answer.style.maxHeight = opening ? `${answer.scrollHeight}px` : '0px';
      });
    });

    updateLaunchNotifyButtons();
    document.querySelectorAll('[data-notify-launch]').forEach((button) => {
      button.addEventListener('click', openNotifyModal);
    });

    document.querySelectorAll('[data-open-cart]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        openCart();
      });
    });

    document.querySelectorAll('[data-compatibility]').forEach((button) => {
      button.addEventListener('click', () => {
        const compatibilitySection = document.getElementById('compatibility');
        compatibilitySection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.setTimeout(() => {
          document.querySelector('[data-vehicle-year]')?.focus({ preventScroll: true });
        }, 650);
      });
    });

    ensureCartUI();
    renderCart();
  });
})();
