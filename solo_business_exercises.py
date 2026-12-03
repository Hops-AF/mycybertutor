"""Fictional practice panels for the Business of One lesson series."""

ACCOUNT_MAP = '''
<section class="solo-lab" id="account-map" tabindex="-1" data-solo-lab="map" aria-labelledby="account-map-title">
  <header class="solo-lab-heading">
    <p class="eyebrow">LEO’S PRINT SHOP · ACCOUNT MAP</p>
    <h3 id="account-map-title">What stops when an account goes down?</h3>
    <p>Choose one account to simulate losing access. Check what Leo can still use and where a password reset gets stuck.</p>
  </header>
  <div class="solo-interactive" data-solo-controls hidden>
    <div class="solo-map-diagram" data-solo-map>
      <button class="solo-node solo-node-inbox" type="button" aria-pressed="false" data-solo-outage="inbox">
        <span class="solo-node-symbol solo-symbol-inbox" aria-hidden="true"></span>
        <span class="solo-node-copy"><strong>Business inbox</strong>
          <span class="solo-state" data-solo-state="inbox">Available</span>
          <small>Receives orders and reset emails</small></span>
      </button>
      <div class="solo-map-rail" aria-hidden="true"><span>Reset emails</span></div>
      <div class="solo-map-branches">
        <button class="solo-node" type="button" aria-pressed="false" data-solo-outage="store">
          <span class="solo-node-symbol solo-symbol-store" aria-hidden="true"></span>
          <span class="solo-node-copy"><strong>Storefront</strong>
            <span class="solo-state" data-solo-state="store">Available</span>
            <small>Check and fulfill orders</small></span>
        </button>
        <button class="solo-node" type="button" aria-pressed="false" data-solo-outage="invoice">
          <span class="solo-node-symbol solo-symbol-invoice" aria-hidden="true"></span>
          <span class="solo-node-copy"><strong>Invoicing</strong>
            <span class="solo-state" data-solo-state="invoice">Available</span>
            <small>Send bills and check payments</small></span>
        </button>
      </div>
    </div>
    <div class="solo-map-footer">
      <div class="solo-reading" data-solo-map-reading role="status" aria-atomic="true">
        <strong data-solo-summary>All three accounts are available.</strong>
        <p data-solo-detail>Both the storefront and the invoicing app send reset emails to Leo’s business inbox.</p>
      </div>
      <button class="solo-reset" type="button" data-solo-map-reset disabled>Restore access</button>
    </div>
  </div>
  <noscript>
    <p>Leo’s business inbox receives order messages and reset emails for the storefront and invoicing app.</p>
    <details><summary>Explore an inbox lockout</summary><p>Order emails are out of reach. The shop can stay online and existing sessions can still work, but Leo can’t receive reset links for either account.</p></details>
    <details><summary>Explore a storefront lockout</summary><p>Customers can still check out in this example, but Leo can’t open the order dashboard. Leo can use his inbox to request a storefront reset. Invoicing still works.</p></details>
    <details><summary>Explore an invoicing lockout</summary><p>Leo can’t send invoices or check paid bills in the app. Leo can use his inbox to request an invoicing reset. The storefront still works.</p></details>
  </noscript>
</section>
'''

INVOICE_CHECK = '''
<section class="solo-lab" id="invoice-check" tabindex="-1" data-solo-lab="invoice" aria-labelledby="invoice-check-title">
  <header class="solo-lab-heading">
    <p class="eyebrow">LEO’S PRINT SHOP · ACCOUNTS PAYABLE</p>
    <h3 id="invoice-check-title">What would you do before paying?</h3>
    <p>Leo expects a paper delivery invoice. Compare the latest message with the vendor record he saved when he opened the account.</p>
  </header>
  <div class="solo-evidence-grid">
    <div class="solo-evidence solo-evidence-incoming">
      <p class="eyebrow">NEW EMAIL · INVOICE 1048</p>
      <h4>Oak &amp; Finch Paper</h4>
      <p>“Please use our updated bank details for this payment.”</p>
      <dl>
        <div><dt>Amount</dt><dd>$468.00</dd></div>
        <div><dt>Bank account ends in</dt><dd>0192</dd></div>
      </dl>
    </div>
    <div class="solo-evidence">
      <p class="eyebrow">SAVED VENDOR RECORD</p>
      <h4>Oak &amp; Finch Paper</h4>
      <dl>
        <div><dt>Accounts desk</dt><dd>(312) 555-0142</dd></div>
        <div><dt>Bank account ends in</dt><dd>4026</dd></div>
      </dl>
    </div>
  </div>
  <div class="solo-interactive" data-solo-controls hidden>
    <div class="solo-choices" role="group" aria-label="Choose the next action">
      <button class="solo-choice" type="button" aria-pressed="false" data-solo-invoice="pay">Pay using the new bank details</button>
      <button class="solo-choice" type="button" aria-pressed="false" data-solo-invoice="reply">Ask by replying to the email</button>
      <button class="solo-choice" type="button" aria-pressed="false" data-solo-invoice="call">Hold payment and call the saved number</button>
    </div>
    <div class="solo-reading" data-solo-invoice-reading role="status" aria-atomic="true" hidden>
      <strong data-solo-summary></strong>
      <p data-solo-detail></p>
    </div>
  </div>
  <noscript>
    <p>Consider whether to pay, reply, or hold the payment and call the number Leo already saved.</p>
    <details><summary>Reveal what the vendor said</summary><p>Leo paused the payment and called the saved accounts desk. The vendor confirmed they had not changed their bank account.</p></details>
  </noscript>
</section>
'''

RECOVERY_CHECK = '''
<section class="solo-lab" id="recovery-check" tabindex="-1" data-solo-lab="recovery" aria-labelledby="recovery-check-title">
  <header class="solo-lab-heading">
    <p class="eyebrow">LEO’S PRINT SHOP · INCIDENT DESK</p>
    <h3 id="recovery-check-title">Get the business inbox back.</h3>
    <p>An unexpected sign-in alert is followed by a lockout. Leo has access to his own trusted phone.</p>
  </header>
  <div class="solo-interactive" data-solo-controls hidden>
    <section class="solo-step" data-solo-step="0" aria-labelledby="solo-recovery-access">
      <h4 id="solo-recovery-access" tabindex="-1"><span>1 / 3</span> Get back into the account</h4>
      <p>Where should Leo start?</p>
      <div class="solo-choices" role="group" aria-label="Choose a recovery route">
        <button class="solo-choice" type="button" aria-pressed="false" data-solo-action="official">Open the provider’s official recovery page on his trusted phone</button>
        <button class="solo-choice" type="button" aria-pressed="false" data-solo-action="send-code">Send the recovery code to someone who texts offering help</button>
      </div>
      <div class="solo-reading" data-solo-recovery-reading role="status" aria-atomic="true" hidden>
        <strong data-solo-summary></strong>
        <p data-solo-detail></p>
      </div>
      <button class="solo-next" type="button" data-solo-next hidden>Review account settings</button>
    </section>
    <section class="solo-step" data-solo-step="1" aria-labelledby="solo-recovery-settings" hidden>
      <h4 id="solo-recovery-settings" tabindex="-1"><span>2 / 3</span> Check what changed</h4>
      <p>Leo recovered the account and secured his sign-in. Inspect the remaining access and email delivery before going back to work.</p>
      <div class="solo-recovery-record" data-solo-record="session">
        <div><strong>Signed-in devices</strong><p>Leo knows his own phone. Another device is signed in that he doesn’t recognize.</p></div>
        <button class="solo-choice" type="button" data-solo-cleanup="session">Sign out the unfamiliar device</button>
      </div>
      <div class="solo-recovery-record" data-solo-record="forwarding">
        <div><strong>Mail forwarding</strong><p>A new rule sends copies of incoming mail to an address Leo didn’t add.</p></div>
        <button class="solo-choice" type="button" data-solo-cleanup="forwarding">Remove the unknown forwarding rule</button>
      </div>
      <div class="solo-reading" data-solo-recovery-reading role="status" aria-atomic="true" hidden>
        <strong data-solo-summary></strong>
        <p data-solo-detail></p>
      </div>
      <button class="solo-next" type="button" data-solo-next hidden>Prepare for the next lockout</button>
    </section>
    <section class="solo-step" data-solo-step="2" aria-labelledby="solo-recovery-offline" hidden>
      <h4 id="solo-recovery-offline" tabindex="-1"><span>3 / 3</span> Keep a plan within reach</h4>
      <p>Leo needs trusted support contacts and a way to keep working if the inbox is unavailable. Where should he keep the plan?</p>
      <div class="solo-choices" role="group" aria-label="Choose where to keep the plan">
        <button class="solo-choice" type="button" aria-pressed="false" data-solo-action="offline">Keep a printed copy with the shop’s records</button>
        <button class="solo-choice" type="button" aria-pressed="false" data-solo-action="inbox-copy">Keep the only copy in a draft inside the business inbox</button>
      </div>
      <div class="solo-reading" data-solo-recovery-reading role="status" aria-atomic="true" hidden>
        <strong data-solo-summary></strong>
        <p data-solo-detail></p>
      </div>
      <button class="solo-reset" type="button" data-solo-recovery-reset hidden>Restart the simulation</button>
    </section>
  </div>
  <noscript>
    <p>Work through three decisions. How should Leo get back in, what account settings should he check, and where can he keep a plan he can still find during a lockout?</p>
    <details><summary>Review Leo’s recovery plan</summary><ol>
      <li>Use official account recovery from a trusted device and secure the sign-in.</li>
      <li>Review signed-in devices and forwarding. Sign out unfamiliar sessions and remove unauthorized rules.</li>
      <li>Keep a copy of the plan and verified support contacts outside the inbox.</li>
    </ol></details>
  </noscript>
</section>
'''


def render(lesson_id):
    return {
        'essentials-27': ACCOUNT_MAP,
        'essentials-28': INVOICE_CHECK,
        'essentials-29': RECOVERY_CHECK,
    }.get(lesson_id, '')
