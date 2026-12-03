"""Day 16: protect a mobile number and respond to unexpected SIM changes."""


def extend(lesson, paths, sources, slugs, practice, visuals, scenes):
    sources.update({
        'sim_swap_ftc': {
            'title': 'FTC: SIM swap scams and how to protect yourself',
            'url': 'https://consumer.ftc.gov/consumer-alerts/2019/10/sim-swap-scams-how-protect-yourself',
        },
        'sim_protection_carrier': {
            'title': 'T-Mobile: SIM protection and port-out protection are separate controls',
            'url': 'https://www.t-mobile.com/support/plans-features/help-with-t-mobile-account-fraud',
        },
        'mfa_options_ftc': {
            'title': 'FTC: Compare two-factor authentication methods',
            'url': 'https://consumer.ftc.gov/articles/use-two-factor-authentication-protect-your-accounts',
        },
        'mfa_phishing_resistant': {
            'title': 'CISA: Implementing phishing-resistant MFA',
            'url': 'https://www.cisa.gov/sites/default/files/2023-01/fact-sheet-implementing-phishing-resistant-mfa-508c.pdf',
        },
    })
    lesson_id = 'essentials-14'
    takeaway = 'Protect your carrier account, ask about SIM-change and number-transfer locks, and check unexpected alerts through a trusted carrier route.'
    lesson(
        lesson_id, 'essentials', 'Lock your number against SIM swaps',
        'Your phone number can move to another SIM or eSIM without your phone being stolen. If a scammer gets the carrier to reroute it, calls and text-message codes may reach their device instead.',
        [
            ('Know which change you are protecting',
             'A SIM swap moves service to another SIM or eSIM. A fraudulent port-out moves your number to another carrier. Providers may offer separate protections for these changes, so ask about both. A phone screen lock does not secure the carrier account that controls the number.'),
            ('Set protection before an alert arrives',
             'Use your carrier’s official app, website, or trusted support contact to set a strong account PIN and review available SIM-change and number-transfer locks. Names, eligibility, and coverage vary. Confirm what each control protects; do not assume one “number lock” blocks every kind of change.'),
            ('Choose sign-in methods that do not rely on texts',
             'Where supported, an authenticator app avoids delivering sign-in codes through your mobile number. App codes can still be phished; never give them to an unexpected caller or message sender. Passkeys or FIDO security keys offer phishing resistance. Keep a secure recovery method, and do not turn MFA off if text codes are the only available option.'),
            ('Treat an unexpected change as urgent',
             'An unrequested SIM-change notice or sudden loss of service needs checking, although an outage alone is not proof of fraud. Contact the carrier independently, using another connected device if needed. Ask them to stop or reverse unauthorized changes. Once control is restored, secure affected accounts and review them for changes or unfamiliar activity.'),
        ],
        'In the fictional Day 16 Short, Leo receives a SIM-change alert he did not request and locks his number before the transfer finishes. In our practice, the next move is to open the carrier’s official app independently and report the request. The alert is a reason to act promptly, not a reason to trust a link inside the alert. A completed transfer may require the carrier’s help to reverse.',
        takeaway,
        'A message says your SIM is being changed, but you did not request it. What is the best next step?',
        ['Tap the message’s link and provide your account PIN',
         'Wait for the next text-message sign-in code',
         'Open your carrier’s official app or use a trusted support contact to report and stop the change',
         'Change only your phone’s screen-unlock code'],
        2,
        'Verify through a route you choose independently. Carrier account protection and help from the carrier address the number change; a screen-unlock code does not stop it.',
        ['sim_swap_ftc', 'sim_protection_carrier', 'mfa_options_ftc', 'mfa_phishing_resistant'],
    )
    slugs[lesson_id] = 'sim-swap-and-number-locks'
    practice[lesson_id] = dict(
        question='You enabled a port-out lock. Does that prove a SIM cannot be changed within your current carrier?',
        options=['No; check the carrier’s separate SIM-change protection and what each control covers',
                 'Yes; every carrier uses one lock for all changes',
                 'Yes; your phone’s screen lock also prevents SIM swaps',
                 'No extra checking is needed if SMS MFA is enabled'],
        answer=0,
        explanation='Port-out and SIM-change controls can cover different actions. Check your provider’s official guidance rather than assuming one setting protects both.',
    )
    visuals[lesson_id] = dict(
        kind='flow', title='The number moves. The texts follow.',
        context='Illustrative SIM-swap risk: an attacker persuades a carrier to move your mobile service to a SIM or eSIM they control.',
        items=[('Your account sends a code', 'A service sends a sign-in code to your mobile number.'),
               ('The carrier routes the number', 'An unauthorized SIM change redirects new calls and messages.'),
               ('The wrong device receives it', 'The attacker may receive the text while your own phone loses service.')],
        caption='This can expose SMS codes. It does not automatically reveal every password or bypass every other account protection.',
        question='Why does an authenticator app help with this particular risk?',
        answer='Its codes are not delivered to your phone number by SMS. You must still protect the app, its recovery methods, and the codes from phishing.',
        headers=None,
    )
    scenes[lesson_id] = (
        'An unexpected alert. A route you can trust.', ['Alert', 'Carrier', 'Accounts'],
        [
            ('A change Leo did not request', 0, 'SIM change?', 'Leo pauses when the notice arrives. He does not use the message’s link or share his account PIN.'),
            ('Open the carrier independently', 1, 'Check the request', 'He uses the official app or a trusted support contact and reports the unauthorized change promptly.'),
            ('Check what the protections cover', 1, 'SIM + port-out', 'He asks about both SIM-change and number-transfer protection. If the change completed, he needs recovery help.'),
            ('Reduce reliance on text codes', 2, 'Review sign-in', 'After resolving the number issue, he checks affected accounts and chooses stronger supported sign-in and recovery methods.'),
        ],
    )
    for path in paths:
        if path['id'] == 'essentials':
            path['topics'].append('SIM swaps and number protection')
