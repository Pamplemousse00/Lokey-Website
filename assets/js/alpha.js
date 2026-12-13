(() => {
  'use strict';

  const main = document.querySelector('#alpha-main');
  const detailsForm = document.querySelector('#alpha-details');
  const feedbackForm = document.querySelector('#alpha-feedback');
  const panels = [...main.querySelectorAll('[data-stage]')];
  const detailsNotice = document.querySelector('#details-notice');
  const progressBar = document.querySelector('.alpha-progress');
  const progress = progressBar.querySelectorAll('li');
  let activeSubmission;
  const historyRun = crypto.randomUUID();
  let navigationVersion = 0;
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
      next: 'Continue'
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

  const testerFields = document.querySelector('#alpha-tester-fields');
  const feedbackDetails = document.querySelector('#alpha-feedback-details');
  const selects = testerFields.querySelector('[data-vehicle-selects]');
  const manual = testerFields.querySelector('[data-manual-vehicle]');
  const yearSelect = selects.querySelector('[name=year]');
  const makeSelect = selects.querySelector('[name=make]');
  const modelSelect = selects.querySelector('[name=model]');
  const catalogueStatus = testerFields.querySelector('.alpha-catalogue-status');
  const toggleVehicle = testerFields.querySelector('[data-action=toggle-vehicle]');
  let catalogue;
  let catalogueLoading;
  let manualMode = false;

  function fillSelect(select, values, placeholder) {
    select.replaceChildren(new Option(placeholder, ''), ...values.map(value => new Option(String(value), String(value))));
  }
  function refreshModels() {
    const year = Number(yearSelect.value);
    const make = catalogue?.makes.find(entry => entry.name === makeSelect.value);
    const models = [...new Set((make?.models || []).filter(model => year >= Number(model.from) && year <= Number(model.to)).map(model => model.name))].sort((a,b) => a.localeCompare(b));
    fillSelect(modelSelect, models, 'Select model');
    modelSelect.disabled = manualMode || !makeSelect.value;
  }
  function refreshMakes() {
    const year = Number(yearSelect.value);
    const makes = (catalogue?.makes || []).filter(make => make.models.some(model => year >= Number(model.from) && year <= Number(model.to))).map(make => make.name).sort((a,b) => a.localeCompare(b));
    fillSelect(makeSelect, makes, 'Select make');
    makeSelect.disabled = manualMode || !year;
    refreshModels();
  }
  yearSelect.addEventListener('change', refreshMakes);
  makeSelect.addEventListener('change', refreshModels);
  function setManualMode(enabled) {
    manualMode = enabled;
    selects.hidden = enabled;
    manual.hidden = !enabled;
    manual.querySelectorAll('input').forEach(input => { input.disabled = !enabled; input.setCustomValidity(''); });
    yearSelect.disabled = enabled || !catalogue;
    makeSelect.disabled = enabled || !catalogue || !yearSelect.value;
    modelSelect.disabled = enabled || !catalogue || !makeSelect.value;
    toggleVehicle.textContent = enabled ? 'Choose from the vehicle catalogue' : "Can't find your vehicle? Enter it manually";
  }
  async function loadCatalogue() {
    if (catalogue) return;
    if (catalogueLoading) return catalogueLoading;
    catalogueStatus.textContent = 'Loading vehicle catalogue…';
    catalogueLoading = (async () => {
      try {
        const response = await fetch(window.LO_KEY_COMPATIBILITY_API || '/api/compatibility', { headers: { Accept: 'application/json' } });
        const data = await response.json();
        if (!response.ok || !data.success || !Array.isArray(data.years) || !data.years.length || !Array.isArray(data.makes)) throw new Error('Catalogue unavailable');
        catalogue = data;
        fillSelect(yearSelect, data.years, 'Select year');
        refreshMakes();
        setManualMode(manualMode);
        catalogueStatus.textContent = '';
      } catch {
        catalogueStatus.textContent = 'The vehicle catalogue is temporarily unavailable. Enter your vehicle manually.';
        setManualMode(true);
      } finally { catalogueLoading = null; }
    })();
    return catalogueLoading;
  }
  function readTester(form) {
    const field = name => testerFields.querySelector(`[name="${name}"]`);
    const yearField = manualMode ? field('manualYear') : yearSelect;
    const makeField = manualMode ? field('manualMake') : makeSelect;
    const modelField = manualMode ? field('manualModel') : modelSelect;
    if (!manualMode && (!catalogue || !yearSelect.value || !makeSelect.value || !modelSelect.value)) {
      setStatus(form, 'Select your year, make and model, or enter your vehicle manually.');
      return null;
    }
    yearField.setCustomValidity(Number(yearField.value) < 1886 || Number(yearField.value) > new Date().getFullYear() + 2 ? 'Enter a valid four-digit vehicle year.' : '');
    for (const input of [field('name'), makeField, modelField]) input.setCustomValidity(input.value.trim() ? '' : 'Please fill out this field.');
    if (!form.reportValidity()) return null;
    return { name: field('name').value.trim(), email: field('email').value.trim(), year: yearField.value.trim(), make: makeField.value.trim(), model: modelField.value.trim() };
  }
  testerFields.addEventListener('input', event => event.target.setCustomValidity?.(''));
  testerFields.addEventListener('change', event => event.target.setCustomValidity?.(''));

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

  // Create a fresh widget only for the visible form being submitted. No hidden
  // iframe survives a step transition and no previously redeemed token is reused.
  async function prepareSecurity(form, submission) {
    const turnstile = await loadSecurity();
    if (submission.cancelled) throw new Error('Submission cancelled.');
    const container = form.querySelector('.alpha-security');
    const widget = { turnstile, id: null, complete: null };
    submission.widget = widget;
    widget.id = turnstile.render(container, {
      sitekey: window.LO_KEY_TURNSTILE_SITE_KEY,
      action: 'contact_submit', theme: 'dark', size: 'compact',
      appearance: 'interaction-only', execution: 'execute', retry: 'never',
      callback: token => widget.complete?.(token),
      'timeout-callback': () => widget.complete?.(),
      'expired-callback': () => widget.complete?.(),
      'error-callback': () => { widget.complete?.(); return true; }
    });
    if (!widget.id) throw new Error('The security check couldn’t start. Please try again.');
    return widget;
  }
  function securityToken(widget) {
    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => widget.complete?.(), 60000);
      widget.complete = token => {
        window.clearTimeout(timeout);
        widget.complete = null;
        if (token) resolve(token);
        else reject(new Error('The security check didn’t finish. Please try again.'));
      };
      try { widget.turnstile.execute(widget.id); }
      catch { widget.complete?.(); }
    });
  }
  function removeSecurity(submission) {
    const widget = submission.widget;
    if (!widget) return;
    widget.complete?.();
    try { if (widget.id) widget.turnstile.remove(widget.id); } catch {}
    submission.form.querySelector('.alpha-security').replaceChildren();
    submission.widget = null;
  }
  function cancelSubmission() {
    if (!activeSubmission) return;
    activeSubmission.cancelled = true;
    activeSubmission.controller.abort();
    removeSecurity(activeSubmission);
  }

  function setStatus(form, message) {
    form.querySelector('.alpha-status').textContent = message;
  }

  function showStage(next, focus = true, historyMode = 'push') {
    if (historyMode !== 'none') {
      const snapshot = { loKeySetup: historyRun, stage: next, installIndex, feedbackOnly, skippedInstall, testMode };
      history[historyMode === 'replace' ? 'replaceState' : 'pushState'](snapshot, '', location.href);
    }
    if (focus) { navigationVersion++; cancelSubmission(); }
    stage = next;
    if (stage === 'feedback' && feedbackOnly) feedbackDetails.append(testerFields);
    else detailsForm.prepend(testerFields);
    if (stage === 'details' || (stage === 'feedback' && feedbackOnly)) loadCatalogue();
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

  }

  testOptions.addEventListener('change', (event) => {
    if (event.target.name !== 'alpha-test-mode' || !testModes[event.target.value]) return;
    testMode = event.target.value;
    showStage('install', false, 'replace');
  });

  async function send(form, payload) {
    if (activeSubmission) return null;
    const submission = { form, controller: new AbortController(), cancelled: false, widget: null };
    activeSubmission = submission;
    const version = navigationVersion;
    const buttons = [...form.querySelectorAll('button')];
    buttons.forEach((button) => { button.disabled = true; });
    form.setAttribute('aria-busy', 'true');
    setStatus(form, '');
    try {
      const widget = await prepareSecurity(form, submission);
      const token = await securityToken(widget);
      if (submission.cancelled || version !== navigationVersion) return null;
      // Keep the original button label; the spinner indicates progress.
      const response = await fetch(window.LO_KEY_CONTACT_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...payload, turnstileToken: token }),
        signal: AbortSignal.any([submission.controller.signal, AbortSignal.timeout(25000)])
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) throw new Error(result.error || 'We couldn’t save your submission. Please try again.');
      if (submission.cancelled || version !== navigationVersion) return null;
      setStatus(form, '');
      return result;
    } catch (error) {
      const message = error.name === 'TypeError' || error.name === 'TimeoutError'
        ? 'We couldn’t reach Lo-Key. Check your connection and try again.'
        : error.message;
      if (!submission.cancelled) setStatus(form, message);
      return null;
    } finally {
      removeSecurity(submission);
      if (activeSubmission === submission) activeSubmission = null;
      form.removeAttribute('aria-busy');
      buttons.forEach((button) => { button.disabled = false; });
    }
  }

  detailsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const details = readTester(detailsForm);
    if (!details) return;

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
    if (feedbackOnly) {
      const details = readTester(feedbackForm);
      if (!details) return;
      tester = details;
    }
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
      case 'toggle-vehicle':
        if (manualMode && !catalogue) {
          loadCatalogue().then(() => { if (catalogue) setManualMode(false); });
        } else setManualMode(!manualMode);
        break;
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
        feedbackForm.elements.outcome.value = '';
        feedbackForm.elements.notes.value = '';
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
      case 'back':
        history.back();
        break;
    }
  });

  window.addEventListener('popstate', event => {
    const snapshot = event.state;
    if (snapshot?.loKeySetup !== historyRun) {
      // A previous page load has no reliable in-memory form state.
      feedbackOnly = false; skippedInstall = false; installIndex = 0; testMode = 'handle';
      showStage('welcome', true, 'replace');
      return;
    }
    if (!(snapshot.stage in phases)) return;
    installIndex = snapshot.installIndex;
    feedbackOnly = snapshot.feedbackOnly;
    skippedInstall = snapshot.skippedInstall;
    testMode = snapshot.testMode || 'handle';
    testOptions.querySelector(`[value="${testMode}"]`).checked = true;
    showStage(snapshot.stage, true, 'none');
  });
  main.hidden = false;
  progressBar.hidden = false;
  showStage('welcome', false, 'replace');
})();
