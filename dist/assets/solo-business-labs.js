(() => {
  'use strict';

  const emailResetBlocked = 'Can’t reset by email';
  const canRequestReset = 'You can still use your inbox to request a reset.';

  const mapCases = {
    ready: {
      summary: 'All three accounts are available.',
      detail: 'Both the storefront and the invoicing app send reset emails to Leo’s business inbox.',
      states: {},
    },
    inbox: {
      summary: 'Leo can’t read orders from email or open reset links.',
      detail: 'The shop can still take orders, and Leo could use any sessions that are still open. If he needs to reset the storefront or invoicing sign-in, the link goes to the inbox he can’t reach.',
      states: {
        inbox: { label: 'Locked out' },
        store: { label: emailResetBlocked, detail: 'If you’re already signed in, you may still be able to manage orders.' },
        invoice: { label: emailResetBlocked, detail: 'If you’re already signed in, you may still be able to send invoices.' },
      },
    },
    store: {
      summary: 'Leo can’t open the order dashboard.',
      detail: 'In this example, customers can still check out. Leo can read order emails and send bills, and his inbox can receive a storefront recovery link.',
      states: { store: { label: 'Locked out of the dashboard', detail: canRequestReset } },
    },
    invoice: {
      summary: 'Leo can’t send bills or check payments in the app.',
      detail: 'His email and storefront still work. His inbox can receive a recovery link for invoicing.',
      states: { invoice: { label: 'Locked out of invoicing', detail: canRequestReset } },
    },
  };

  const invoiceOutcomes = {
    pay: ['Payment at risk', 'The supplier name and amount match, but the destination changed. Put the payment on hold until you confirm the new account through a trusted contact.'],
    reply: ['The sender could answer the reply', 'Replies stay on the same channel as the request. Verify separately using a number you already trust.'],
    call: ['Vendor confirmed no change', 'The accounts desk says, “We haven’t changed our bank account.” Holding payment and calling the saved number kept the money from going to an unverified account.'],
  };

  function showReading(reading, summary, detail, positive) {
    reading.hidden = false;
    reading.dataset.result = positive ? 'positive' : 'attention';
    reading.querySelector('[data-solo-summary]').textContent = summary;
    reading.querySelector('[data-solo-detail]').textContent = detail;
  }

  function selectButton(buttons, selected) {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button === selected));
  }

  function mountMap(lab) {
    const diagram = lab.querySelector('[data-solo-map]');
    const reading = lab.querySelector('[data-solo-map-reading]');
    const outlets = [...lab.querySelectorAll('[data-solo-outage]')];
    const reset = lab.querySelector('[data-solo-map-reset]');
    const defaultDetails = new Map(outlets.map(button => [button, button.querySelector('small').textContent]));

    function update(outage, focusBack = false) {
      const snapshot = mapCases[outage];
      diagram.dataset.outage = outage;
      const selected = outlets.find(button => button.dataset.soloOutage === outage);
      selectButton(outlets, selected);
      for (const button of outlets) {
        const state = button.querySelector('[data-solo-state]');
        const impact = snapshot.states[button.dataset.soloOutage];
        state.textContent = impact?.label ?? 'Available';
        state.dataset.impact = impact ? 'yes' : 'no';
        button.querySelector('small').textContent = impact?.detail ?? defaultDetails.get(button);
      }
      reading.querySelector('[data-solo-summary]').textContent = snapshot.summary;
      reading.querySelector('[data-solo-detail]').textContent = snapshot.detail;
      reset.disabled = outage === 'ready';
      if (focusBack) outlets[0].focus({ preventScroll: true });
    }

    for (const button of outlets) {
      button.addEventListener('click', () => {
        const key = button.dataset.soloOutage;
        update(diagram.dataset.outage === key ? 'ready' : key);
      });
    }
    reset.addEventListener('click', () => update('ready', true));
  }

  function mountInvoice(lab) {
    const choices = [...lab.querySelectorAll('[data-solo-invoice]')];
    const reading = lab.querySelector('[data-solo-invoice-reading]');
    for (const choice of choices) {
      choice.addEventListener('click', () => {
        const action = choice.dataset.soloInvoice;
        const [summary, detail] = invoiceOutcomes[action];
        selectButton(choices, choice);
        showReading(reading, summary, detail, action === 'call');
      });
    }
  }

  function mountRecovery(lab) {
    const panels = [...lab.querySelectorAll('[data-solo-step]')];
    const options = [...lab.querySelectorAll('[data-solo-action]')];
    const reset = lab.querySelector('[data-solo-recovery-reset]');
    const cleanup = [...lab.querySelectorAll('[data-solo-cleanup]')];
    const cleanupActions = {
      session: 'Unfamiliar device signed out',
      forwarding: 'Unauthorized forwarding removed',
    };
    const completedSettings = new Set();
    let currentStep = 0;

    function changeStep(index) {
      currentStep = index;
      for (const [position, panel] of panels.entries()) panel.hidden = position !== index;
      const heading = panels[index].querySelector('h4');
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'nearest' });
    }

    function showStepReading(summary, detail, positive) {
      const reading = panels[currentStep].querySelector('[data-solo-recovery-reading]');
      showReading(reading, summary, detail, positive);
    }

    function choose(button) {
      const choices = panels[currentStep].querySelectorAll('[data-solo-action]');
      selectButton(choices, button);
      switch (button.dataset.soloAction) {
        case 'official':
          showStepReading('Recovery confirmed', 'Leo follows the provider’s steps and secures his sign-in. He can now check whether anyone still has access.', true);
          panels[0].querySelector('[data-solo-next]').hidden = false;
          break;
        case 'send-code':
          showStepReading('Keep the code private', 'Someone who gets a recovery code could use it to sign in. Enter the code only in the provider’s official recovery flow.', false);
          panels[0].querySelector('[data-solo-next]').hidden = true;
          break;
        case 'offline':
          showStepReading('Plan ready for a lockout', 'Leo can still reach those contacts and follow the plan when the inbox is locked.', true);
          reset.hidden = false;
          break;
        case 'inbox-copy':
          showStepReading('That copy would be locked away too', 'Choose a place Leo can access when the inbox is unavailable.', false);
          reset.hidden = false;
          break;
      }
    }

    function cleanSetting(button) {
      const setting = button.dataset.soloCleanup;
      if (completedSettings.has(setting)) return;
      completedSettings.add(setting);
      button.setAttribute('aria-disabled', 'true');
      button.textContent = cleanupActions[setting];
      const complete = completedSettings.size === cleanup.length;
      if (complete) {
        showStepReading('Both changes reviewed', 'Leo has removed the unfamiliar session and the unauthorized forwarding rule. His known phone remains signed in.', true);
      } else {
        showStepReading(cleanupActions[setting], 'Check the other account setting before returning to work.', true);
      }
      panels[1].querySelector('[data-solo-next]').hidden = !complete;
    }

    const originalLabels = cleanup.map(button => button.textContent);
    reset.addEventListener('click', () => {
      for (const panel of panels) {
        panel.querySelector('[data-solo-recovery-reading]').hidden = true;
        selectButton(panel.querySelectorAll('[data-solo-action]'), null);
        const next = panel.querySelector('[data-solo-next]');
        if (next) next.hidden = true;
      }
      cleanup.forEach((button, index) => {
        button.removeAttribute('aria-disabled');
        button.textContent = originalLabels[index];
      });
      completedSettings.clear();
      reset.hidden = true;
      changeStep(0);
    });

    for (const button of options) button.addEventListener('click', () => choose(button));
    for (const button of cleanup) button.addEventListener('click', () => cleanSetting(button));
    for (const button of lab.querySelectorAll('[data-solo-next]')) {
      button.addEventListener('click', () => changeStep(currentStep + 1));
    }
  }

  const mount = { map: mountMap, invoice: mountInvoice, recovery: mountRecovery };
  for (const lab of document.querySelectorAll('[data-solo-lab]')) {
    mount[lab.dataset.soloLab]?.(lab);
    lab.querySelector('[data-solo-controls]').hidden = false;
  }
})();
