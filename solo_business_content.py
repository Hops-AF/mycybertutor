"""The Business of One lesson series, based on NIST CSWP 50."""

from html import escape

SERIES = 'Business of One'
SOURCE = 'nist_cswp_50'
PAPER = 'https://nvlpubs.nist.gov/nistpubs/CSWP/NIST.CSWP.50.pdf'

LESSONS = {
    'essentials-27': {
        'slug': 'account-map',
        'title': 'What would stop your business tomorrow?',
        'intro': (
            'Leo runs a print shop by himself. He uses a business inbox, an online storefront and an invoicing service. '
            'Follow the links between those accounts to see where one lost login can make the rest of the work harder.'
        ),
        'points': [
            ('Start with the work you need to do',
             'Make a short list of what you need to take orders, do the work and get paid. Record which accounts, devices and files support each task.'),
            ('Trace the way back in',
             'Write down where password resets go and which device or recovery method you would need. '
             'An account that helps unlock several others deserves extra attention.'),
            ('Protect the critical accounts first',
             'Set up a passkey or security key where the service supports it. Check that you have a protected way '
             'to recover the account if you lose your usual device, and keep provider support details somewhere reachable.'),
        ],
        'example': (
            'Leo’s storefront and invoicing service both send sign-in recovery emails to his business inbox. '
            'If he loses that inbox, the store may still take orders, while resetting either login becomes harder.'
        ),
        'takeaway': 'Map the accounts that keep your business running. Protect the recovery routes those accounts rely on.',
        'quiz': (
            'A payment dashboard sends its password reset only to the owner’s old work address. What should the owner do while still signed in?',
            ['Keep a copy of the current dashboard password in the old inbox',
             'Switch the recovery address to a protected inbox they control, then confirm the change',
             'Disable sign-in protection on the dashboard so recovery is easier',
             'Add the current dashboard password to the asset inventory'],
            1,
            'A reachable, protected recovery address gives the owner a way back if the old inbox goes away.',
        ),
        'practice': (
            'A solo shop changes its email provider next month. What should the owner check ahead of the switch?',
            ['Which store customers ordered this month', 'Which services use the old email address for account recovery',
             'Whether the new inbox has a different app icon', 'Which orders have already shipped'],
            1,
            'Update services that depend on the old address while you can still reach both inboxes.',
        ),
        'visual': {
            'title': 'Make a three-row account inventory',
            'context': 'Start with the services the print shop uses every week.',
            'items': [
                ('Account', 'List the service and who controls it.'),
                ('Business impact', 'Name the work that would be delayed if access went away.'),
                ('Recovery route', 'Note where to go for help and which account or device you would need. Keep secrets out of the inventory.'),
            ],
            'caption': 'Review your inventory when you change a phone, an email address or a service.',
            'question': 'Where would you record the fact that two accounts send their reset links to the same inbox?',
            'answer': 'Record the shared inbox in the recovery route for both accounts so you can see the dependency.',
        },
        'recap': [
            ('Write down three accounts', 'Include the work each account supports.'),
            ('Check where resets go', 'Look for a shared inbox or device you rely on.'),
            ('Set up a way back', 'Protect your most important accounts and make sure their recovery methods are reachable.'),
        ],
        'try_label': 'Open the interactive account map',
        'try_hint': 'Take one account offline and see which parts of the shop can still work.',
        'section': ('§1.3 and Table 1 · Asset inventory', 7),
    },
    'essentials-28': {
        'slug': 'verify-invoice-changes',
        'title': 'The invoice looks right. The bank details changed.',
        'intro': (
            'A supplier emails Leo a familiar invoice with new payment instructions. '
            'The amount and order number look right. He needs to check where the money would go before he pays.'
        ),
        'points': [
            ('Treat a payment change as its own decision',
             'Even a familiar email thread can carry fraudulent instructions. A correct invoice number tells you which order '
             'the message is about. Confirm the destination separately.'),
            ('Use a contact you already trust',
             'Pause the payment and use the phone number from your existing supplier record or contract. '
             'Ask the supplier whether the change is real before updating your payment system.'),
            ('Write down what was confirmed',
             'Record who confirmed the change and when. If you already sent money and think it went to the wrong place, '
             'contact your bank or payment provider right away using its official number.'),
        ],
        'example': (
            'Leo gets an invoice from the paper supplier he uses every month. The order is correct and the notice asks for a new '
            'bank account. Leo opens his saved supplier record before deciding what to do.'
        ),
        'takeaway': 'Put changed payment instructions on hold. Confirm them using a supplier contact you already trust.',
        'quiz': (
            'A message asks a freelance photographer to send the usual studio deposit to a different bank account. '
            'The invoice number matches. What is the best next step?',
            ['Pay now and ask the studio about the change afterward',
             'Reply to the message and accept a confirmation from the same thread',
             'Hold the payment and call the studio using the number in the signed booking agreement',
             'Call the replacement number provided in the message'],
            2,
            'A number from an existing agreement gives you an independent route to the studio before the money moves.',
        ),
        'practice': (
            'You call a supplier using the number on file, but their staff cannot confirm a proposed account change. What should you do?',
            ['Update the account because the purchase order looks genuine', 'Pay half to test the new account',
             'Use a number supplied in the unverified email', 'Keep the change on hold until an authorized contact confirms it'],
            3,
            'An incomplete verification is a reason to keep the payment change on hold.',
        ),
        'visual': {
            'title': 'Compare the order and the payment destination',
            'context': 'Check the requested change separately from the parts of the invoice you recognize.',
            'items': [
                ('Order details', 'The amount, invoice number and products describe what you bought.'),
                ('Payment destination', 'A new account or payment method changes where the money goes.'),
                ('Trusted contact', 'Your existing vendor record gives you a separate channel to confirm the change.'),
            ],
            'caption': 'Make one verification rule you can follow every time, even when you are busy.',
            'question': 'Which item can you use to verify a payment change independently of the incoming message?',
            'answer': 'Use the contact details you already had for the supplier, such as the number in your signed agreement.',
        },
        'recap': [
            ('Hold the payment', 'Give yourself time to check a new destination.'),
            ('Call a saved number', 'Use your existing supplier record or contract.'),
            ('Record the decision', 'Keep a brief note of who verified the change and when.'),
        ],
        'try_label': 'Open the invoice and supplier record',
        'try_hint': 'Inspect both pieces of evidence before deciding what to do.',
        'section': ('§3.3.1 · Recognizing and verifying phishing requests', 20),
    },
    'essentials-29': {
        'slug': 'recover-business-email',
        'title': 'Your business inbox is locked. Now what?',
        'intro': (
            'Leo gets an unexpected sign-in alert and loses access to the print shop’s inbox. He needs a way back in, '
            'a way to reach customers and a way to check what changed.'
        ),
        'points': [
            ('Keep a plan somewhere you can reach',
             'Keep an offline copy of important support contacts and an alternate way to reach customers. '
             'Store backups separately and practice restoring a file you actually need. Keep passwords and recovery codes private.'),
            ('Start from a trusted device',
             'Note when the problem started and save relevant alerts or screenshots. Open the email provider’s official recovery page '
             'from a trusted device, or contact its support through a number you verified before the incident.'),
            ('Check what changed before using the inbox',
             'After you regain access, follow the provider’s steps to secure the account. Review sign-in methods, revoke sessions you '
             'do not recognize and remove unfamiliar forwarding rules. Verify that important files and messages are available before resuming normal work.'),
        ],
        'example': (
            'Leo keeps his email provider’s support details with his printed shop contacts. '
            'When the inbox stops working, he can still reach support and tell a customer how to contact him while he recovers.'
        ),
        'takeaway': 'Keep an offline recovery plan. After you regain access, review what changed before putting the account back into use.',
        'quiz': (
            'The shop owner recovers the email password. New mail is still being forwarded to an unfamiliar address. What should they do?',
            ['Remove the unfamiliar rule and review sessions and sign-in settings before using the inbox normally',
             'Send the new password to the forwarding address to ask who owns it',
             'Leave the rule alone because the original password has already changed',
             'Hide the incoming mail alert and continue as usual'],
            0,
            'Recovering the password restores one way in. Reviewing settings and sessions helps close other ways the account may still be exposed.',
        ),
        'practice': (
            'Leo must tell a customer that an order is delayed while his inbox is locked. What can he use?',
            ['A prearranged business phone number from an offline copy of the order', 'The compromised inbox as soon as it opens',
             'A public post showing the customer’s order details', 'The link in the suspicious sign-in message'],
            0,
            'A known alternate channel lets Leo send the update while keeping the order details private.',
        ),
        'visual': {
            'title': 'Plan for the hours you are locked out',
            'context': 'The print shop needs a fallback while the normal tools are unavailable.',
            'items': [
                ('Before', 'Keep a protected offline contact list, separate backups and a backup way to reach customers.'),
                ('During', 'Save evidence, use the provider’s official recovery process and switch to your backup contact method.'),
                ('After', 'Check account settings, verify the data you need and note what to improve in your plan.'),
            ],
            'caption': 'An offline plan still helps when you cannot get into your usual account.',
            'question': 'Where should you keep the only copy of your provider’s support contact if you might lose access to the inbox?',
            'answer': 'Keep the contact outside the inbox, such as on a printed list in a secure place you can reach.',
        },
        'recap': [
            ('Keep contacts reachable', 'Save the provider, storefront and payment support details offline.'),
            ('Practice restoring a file', 'Check that a protected backup contains the material you need to keep working.'),
            ('Review the recovered inbox', 'Check sessions, sign-in settings and forwarding before returning to normal.'),
        ],
        'try_label': 'Walk through the inbox lockout',
        'try_hint': 'Use the shop’s recovery plan and check what changed in the inbox.',
        'section': ('§§3.5–3.6 · Respond and recover', 23),
    },
}

ASSETS = (
    '<link rel="stylesheet" href="/assets/solo-business-labs.css?v=1">\n'
    '<script src="/assets/solo-business-labs.js?v=1" defer></script>\n'
)


def extend(lesson, paths, sources, slugs, practice, visuals):
    sources[SOURCE] = {
        'title': 'NIST CSWP 50: Small Business Cybersecurity for Non-Employer Firms',
        'url': 'https://csrc.nist.gov/pubs/cswp/50/small-business-cybersecurity-non-employer-firms/final',
    }
    sources['fbi_business_email_compromise'] = {
        'title': 'FBI: Business Email Compromise',
        'url': 'https://www.fbi.gov/how-we-can-help-you/common-frauds-and-scams/business-email-compromise',
    }
    for lesson_id, entry in LESSONS.items():
        refs = [SOURCE]
        if entry['slug'] == 'verify-invoice-changes':
            refs.append('fbi_business_email_compromise')
        lesson(lesson_id, 'essentials', entry['title'], entry['intro'], entry['points'],
               entry['example'], entry['takeaway'], *entry['quiz'], refs)
        slugs[lesson_id] = entry['slug']
        q, choices, answer, explanation = entry['practice']
        practice[lesson_id] = dict(question=q, options=choices, answer=answer, explanation=explanation)
        visuals[lesson_id] = dict(kind='flow', headers=None, **entry['visual'])
    next(path for path in paths if path['id'] == 'essentials')['topics'].append('Cybersecurity for a business of one')


def recap(lesson_id):
    entry = LESSONS[lesson_id]
    title, page = entry['section']
    steps = ''.join(
        f'<li class="lesson-point"><span class="field-point-number" aria-hidden="true">{number:02}</span>'
        f'<div><h3>{escape(label)}</h3><p>{escape(detail)}</p></div></li>'
        for number, (label, detail) in enumerate(entry['recap'], 1)
    )
    return (f'<ol class="lesson-points field-recap-rules">{steps}</ol>'
            f'<p><a class="inline-link" href="{PAPER}#page={page}">NIST CSWP 50 {escape(title)}</a></p>')
