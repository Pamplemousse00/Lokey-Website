(() => {
  'use strict';

  const main = document.querySelector('#alpha-main');
  const detailsForm = document.querySelector('#alpha-details');
  const feedbackForm = document.querySelector('#alpha-feedback');
  const panels = [...main.querySelectorAll('[data-stage]')];
  const detailsNotice = document.querySelector('#details-notice');
  const progressBar = document.querySelector('.alpha-progress');
  const progress = progressBar.querySelectorAll('li');
  const securityWidgets = new WeakMap();
  const phases = { welcome: -1, details: 0, install: 1, feedback: 2, done: 3 };
  const instructions = [
    {
      title: 'Open your key fob.',
      steps: [
        'Follow the battery replacement instructions in your vehicle manual. Some fobs have a backup key you’ll need to slide out first.',
        'Check the code on the old battery. It should say CR2032. Note which way the "+" (positive) side faces before you take it out.'
      ],
      tip: 'See something other than CR2032? Leave the old battery in place and tap “I’m stuck.”',
      diagram: 'open',
      caption: 'Key fobs open in different ways. Check your manual.',
      next: 'My battery says CR2032'
    },
    {
      title: 'Swap in Lo-Key.',
      steps: [
        'Remove the old battery as shown in your manual. Put Lo-Key in with the "+" (positive) side facing the same way.',
        'Close the fob and put the backup key back if you removed it.'
      ],
      tip: 'If the battery or cover won’t fit, stop and put the old battery back.',
      diagram: 'swap',
      caption: 'Match the "+" (positive) side to your old battery.',
      next: 'Battery installed'
    },
    {
      title: 'Test sleep and wake.',
      steps: [],
      tip: '',
      diagram: 'test',
      caption: 'Set it down to sleep. Pick it up to wake.',
      next: 'Continue to backup'
    },
    {
      title: 'Store your backup battery.',
      steps: [
        'Put the original CR2032 into the backup keychain holder we included.',
        'Attach the keychain holder to your key ring so the backup battery stays with you.',
        'If there are any issues later, swap the original battery back into your fob.'
      ],
      tip: 'Keep the backup battery in its holder. Do not carry a loose coin cell against keys or other metal objects.',
      diagram: 'backup',
      caption: 'Keep the backup battery insulated in the keychain holder.',
      next: 'Backup secured'
    }
  ];

  const testModes = {
    handle: {
      steps: [
        'With the vehicle parked, confirm that keyless entry works normally. Lock the car and set the fob down within normal handle-unlock range. Keep any other keys out of range.',
        'Leave the fob completely still for at least 3 minutes. Without moving it, try the door handle. The door should stay locked.',
        'Pick up the fob and try the handle again. The door should unlock as usual.'
      ],
      tip: 'No handle-based unlock? Choose Push-button start above. Keep a backup key available so you cannot lock yourself out.'
    },
    start: {
      steps: [
        'Park outdoors, apply the parking brake and select Park (Neutral for a manual transmission). Keep other keys out of range.',
        'Start the car normally, then turn the engine and ignition completely off. Place the fob on the driver’s seat or another stable spot in the cabin, away from the emergency key reader.',
        'Wait at least 3 minutes without moving the fob. Try to start the car without disturbing the key. The car should not start or should report that the key is not detected.',
        'Pick up the fob and try again. The car should start normally. Turn it off when finished.'
      ],
      tip: 'Choose a fob location before waiting that lets you safely operate the controls without touching it. Never run the engine in an enclosed space or unattended.'
    },
    buttons: {
      steps: [
        'With the vehicle parked, confirm the remote buttons work normally.',
        'Leave the fob still for at least 3 minutes. Pick it up and check that the lock and unlock buttons work again.'
      ],
      tip: 'Picking up or pressing the fob can wake Lo-Key, so this checks normal operation after sleep, not whether passive entry or push-start was disabled.'
    }
  };
  const testOptions = main.querySelector('[data-test-options]');
  let testMode = 'handle';
  const installSegments = instructions.map(() => document.createElement('span'));
  progressBar.querySelector('.alpha-install-meter').replaceChildren(...installSegments);

  let stage = 'welcome';
  let installIndex = 0;
  let feedbackOnly = false;
  let skippedInstall = false;
  let tester;
  let savedDetails;
  let securityScript;
  let securityLoadAttempt = 0;

  function loadSecurity() {
    if (typeof window.turnstile?.render === 'function') return Promise.resolve(window.turnstile);
    if (!securityScript) {
      securityScript = new Promise((resolve, reject) => {
        const callbackName = `loKeyTurnstileLoaded${++securityLoadAttempt}`;
        const script = document.createElement('script');
        script.src = `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=${callbackName}`;
        script.async = true;
        const cleanup = () => {
          window.clearTimeout(timeout);
          delete window[callbackName];
        };
        const fail = () => {
          cleanup();
          script.remove();
          reject(new Error('The security check couldn’t load. Try again in a moment.'));
        };
        const timeout = window.setTimeout(fail, 10000);
        script.onerror = fail;
        window[callbackName] = () => {
          if (typeof window.turnstile?.render !== 'function') return fail();
          cleanup();
          resolve(window.turnstile);
        };
        document.head.append(script);
      }).catch((error) => {
        securityScript = undefined;
        throw error;
      });
    }
    return securityScript;
  }

  function prepareSecurity(form) {
    if (securityWidgets.has(form)) return securityWidgets.get(form);

    const widget = loadSecurity().then((turnstile) => {
      const container = form.querySelector('.alpha-security');
      const state = { turnstile, id: null, complete: null };
      state.id = turnstile.render(container, {
        sitekey: window.LO_KEY_TURNSTILE_SITE_KEY,
        action: 'contact_submit',
        theme: 'dark',
        size: 'compact',
        appearance: 'interaction-only',
        callback: (token) => state.complete?.(token),
        'timeout-callback': () => state.complete?.(),
        'error-callback': () => {
          state.complete?.();
          return true;
        }
      });
      if (!state.id) throw new Error('The security check couldn’t start. Please try again.');
      return state;
    }).catch((error) => {
      securityWidgets.delete(form);
      throw error;
    });
    securityWidgets.set(form, widget);
    return widget;
  }

  function securityToken(widget) {
    const token = widget.turnstile.getResponse(widget.id);
    if (token) return Promise.resolve(token);

    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => widget.complete(), 20000);
      widget.complete = (responseToken) => {
        window.clearTimeout(timeout);
        widget.complete = null;
        if (responseToken) resolve(responseToken);
        else reject(new Error('The security check didn’t finish. Please try again.'));
      };
    });
  }

  function setStatus(form, message) {
    form.querySelector('.alpha-status').textContent = message;
  }

  function showStage(next, focus = true) {
    stage = next;
    const phase = phases[stage];
    progress.forEach((item, index) => {
      const skipped = index < phase && index === phases.install && skippedInstall;
      const complete = index < phase && !skipped;
      item.classList.toggle('is-complete', complete);
      item.querySelector('.alpha-progress-number').textContent = complete ? '✓' : String(index + 1);
      item.querySelector('.alpha-progress-state').textContent = complete ? ', complete' : skipped ? ', incomplete' : '';
      if (index === phase) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    if (stage === 'details') {
      detailsForm.querySelector('[data-details-next]').textContent = feedbackOnly ? 'Continue to feedback' : 'Continue';
    }
    if (stage === 'install') {
      const step = instructions[installIndex];
      progress[phases.install].querySelector('.alpha-progress-state').textContent = `, step ${installIndex + 1} of ${instructions.length}`;
      installSegments.forEach((segment, index) => {
        segment.classList.toggle('is-lit', index <= installIndex);
      });
      const testing = step.diagram === 'test';
      testOptions.hidden = !testing;
      const content = testing ? testModes[testMode] : step;
      const list = content.steps.map((instruction) => {
        const item = document.createElement('li');
        item.textContent = instruction;
        return item;
      });
      main.querySelector('[data-install-kicker]').textContent = `Installation / ${installIndex + 1} of ${instructions.length}`;
      main.querySelector('#install-title').textContent = step.title;
      main.querySelector('[data-instructions]').replaceChildren(...list);
      main.querySelector('[data-install-tip]').textContent = testing ? `${content.tip} If your fob does not wake, reinstall the original battery and tell us what happened.` : content.tip;
      main.querySelector('[data-diagram]').dataset.diagram = step.diagram;
      main.querySelector('[data-diagram-caption]').textContent = step.caption;
      main.querySelector('[data-install-next]').textContent = step.next;
    }

    panels.forEach((panel) => { panel.hidden = panel.dataset.stage !== stage; });
    detailsNotice.hidden = stage !== 'details';
    const panel = panels.find((item) => !item.hidden);
    if (focus) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      panel.querySelector('h1').focus({ preventScroll: true });
    }
    const form = panel.querySelector('form');
    if (form && !(stage === 'details' && feedbackOnly)) {
      prepareSecurity(form).catch((error) => setStatus(form, error.message));
    }
  }

  testOptions.addEventListener('change', (event) => {
    if (event.target.name !== 'alpha-test-mode' || !testModes[event.target.value]) return;
    testMode = event.target.value;
    showStage('install', false);
  });

  async function send(form, payload) {
    const buttons = [...form.querySelectorAll('button')];
    buttons.forEach((button) => { button.disabled = true; });
    form.setAttribute('aria-busy', 'true');
    setStatus(form, '');
    let widget;

    try {
      widget = await prepareSecurity(form);
      const token = await securityToken(widget);
      // Keep the original button label; the spinner indicates progress.
      const response = await fetch(window.LO_KEY_CONTACT_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...payload, turnstileToken: token }),
        signal: AbortSignal.timeout(25000)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.error || 'We couldn’t save your submission. Please try again.');
      setStatus(form, '');
      return result;
    } catch (error) {
      const message = error.name === 'TypeError' || error.name === 'TimeoutError'
        ? 'We couldn’t reach Lo-Key. Check your connection and try again.'
        : error.message;
      setStatus(form, message);
      return null;
    } finally {
      if (widget) {
        try {
          widget.turnstile.reset(widget.id);
        } catch {
          securityWidgets.delete(form);
          form.querySelector('.alpha-security').replaceChildren();
        }
      }
      form.removeAttribute('aria-busy');
      buttons.forEach((button) => { button.disabled = false; });
    }
  }

  detailsForm.addEventListener('input', (event) => event.target.setCustomValidity(''));
  detailsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const year = detailsForm.elements.year;
    year.setCustomValidity(Number(year.value) < 1886 || Number(year.value) > new Date().getFullYear() + 2
      ? 'Enter a valid four-digit vehicle year.' : '');
    const detailFields = ['name', 'email', 'year', 'make', 'model'];
    const details = Object.fromEntries(detailFields.map((key) => [key, detailsForm.elements[key].value.trim()]));
    for (const key of ['name', 'make', 'model']) {
      detailsForm.elements[key].setCustomValidity(details[key] ? '' : 'Please fill out this field.');
    }
    if (!detailsForm.reportValidity()) return;

    if (!feedbackOnly && JSON.stringify(details) !== savedDetails) {
      const result = await send(detailsForm, { ...details, topic: 'Alpha tester setup' });
      if (!result) return;
      savedDetails = JSON.stringify(details);
    }
    tester = details;
    showStage(feedbackOnly ? 'feedback' : 'install');
  });

  feedbackForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(feedbackForm);
    const result = await send(feedbackForm, {
      ...tester,
      topic: 'Alpha tester feedback',
      outcome: data.get('outcome'),
      notes: data.get('notes')
    });
    if (!result) return;
    main.querySelector('[data-confirmation]').textContent = result.queued
      ? 'Thanks for testing Lo-Key. Enjoy the added protection and peace of mind. If any issues come up in the coming months, please let us know.'
      : 'Thanks for testing Lo-Key. Enjoy the added protection and peace of mind, and if any issues come up in the coming months, please let us know.';
    showStage('done');
  });

  main.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    switch (button.dataset.action) {
      case 'start':
        feedbackOnly = false;
        skippedInstall = false;
        installIndex = 0;
        testMode = 'handle';
        testOptions.querySelector('[value=handle]').checked = true;
        setStatus(detailsForm, '');
        showStage('details');
        break;
      case 'feedback-only':
        feedbackOnly = true;
        skippedInstall = true;
        installIndex = 0;
        tester = tester || {};
        setStatus(feedbackForm, '');
        feedbackForm.reset();
        showStage('feedback');
        break;
      case 'install-next':
        if (installIndex < instructions.length - 1) {
          installIndex += 1;
          showStage('install');
        } else {
          if (skippedInstall) feedbackForm.elements.outcome.value = '';
          skippedInstall = false;
          showStage('feedback');
        }
        break;
      case 'stuck':
        skippedInstall = true;
        feedbackForm.elements.outcome.value = 'Couldn’t finish setup';
        showStage('feedback');
        break;
      case 'another':
        feedbackOnly = true;
        feedbackForm.reset();
        setStatus(feedbackForm, '');
        showStage('feedback');
        break;
      case 'back':
        if (stage === 'details') showStage('welcome');
        else if (stage === 'feedback') showStage(feedbackOnly ? 'welcome' : 'install');
        else if (installIndex === 0) showStage('details');
        else {
          installIndex -= 1;
          showStage('install');
        }
        break;
    }
  });

  main.hidden = false;
  progressBar.hidden = false;
})();
