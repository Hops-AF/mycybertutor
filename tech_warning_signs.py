"""Beginner companions for the three If You See This Sign Shorts."""

from html import escape


SIGN_SOURCES = {
    'certificate_warning': {
        'title': 'Google Chrome Help: Certificate and connection errors',
        'url': 'https://support.google.com/chrome/answer/95669',
    },
    'verification_code_ftc': {
        'title': 'FTC: Why someone would ask for your verification code',
        'url': 'https://consumer.ftc.gov/consumer-alerts/2024/03/whats-verification-code-why-would-someone-ask-me-it',
    },
    'app_consent_microsoft': {
        'title': 'Microsoft: Investigating suspicious app permissions',
        'url': 'https://learn.microsoft.com/en-us/security/operations/incident-response-playbook-app-consent',
    },
    'extension_access_chrome': {
        'title': 'Google Chrome Help: Review, limit, or remove extensions',
        'url': 'https://support.google.com/chrome/answer/2664769',
    },
    'parking_qr_ftc': {
        'title': 'FTC: QR codes on parking meters',
        'url': 'https://consumer.ftc.gov/consumer-alerts/2026/09/see-qr-code-parked-somewhere-dont-scan-ityet',
    },
    'scam_payment_ftc': {
        'title': 'FTC: What to do if you were scammed',
        'url': 'https://consumer.ftc.gov/articles/what-do-if-you-were-scammed',
    },
    'password_checkup_chrome': {
        'title': 'Google Chrome Help: Change compromised passwords',
        'url': 'https://support.google.com/chrome/answer/9457609',
    },
    'ransomware_response_cisa': {
        'title': 'CISA: StopRansomware guide and response checklist',
        'url': 'https://www.cisa.gov/sites/default/files/2025-03/StopRansomware-Guide%20508.pdf',
    },
    'office_macros_microsoft': {
        'title': 'Microsoft Support: Protect yourself from macro viruses',
        'url': 'https://support.microsoft.com/en-us/office/add-ins/protect-yourself-from-macro-viruses',
    },
    'mfa_prompt_microsoft': {
        'title': 'Microsoft: Report unexpected sign-in prompts',
        'url': 'https://learn.microsoft.com/en-us/entra/identity/authentication/howto-mfa-mfasettings#report-suspicious-activity',
    },
    'unfamiliar_activity_google': {
        'title': 'Google Account Help: Secure an account after unfamiliar activity',
        'url': 'https://support.google.com/accounts/answer/140921',
    },
}


EPISODES = {
    'essentials-24': {
        'slug': 'tech-warning-signs',
        'title': 'Tech warning signs: logins and app permissions',
        'intro': 'A browser warning, an unexpected code, and an app permission prompt each call for a different response.',
        'points': [
            ('The browser says the connection isn’t private',
             'Close the tab before entering anything. The browser couldn’t verify the connection, even if the page looks familiar. Open the official app or a bookmark you already trust. If the warning persists, contact support through a known channel.'),
            ('A sign-in code arrives out of nowhere',
             'Keep the code to yourself and hang up on anyone asking for it. Someone may be trying to sign in. Open the service independently, change your password, and review recent account activity.'),
            ('A new app wants full access to your inbox',
             'A “Sign in with…” screen can also ask for permission to read, send, or delete email. Decline access that the app doesn’t need. If you already approved it, remove the app’s access in your account settings or ask your work IT team for help.'),
        ],
        'example': 'A tool that converts PDFs asks to read and delete your email. Before you select Allow, ask what inbox access has to do with the task.',
        'takeaway': 'Close the warning tab, keep the code private, and decline inbox access the app doesn’t need.',
        'practice': [
            ('The school portal shows a certificate warning before sign-in. What do you do first?',
             'Close the tab. Try the school’s trusted bookmark or app and contact the school directly if the warning stays.'),
            ('A caller says they need your unexpected login code to stop fraud. What do you do?',
             'Hang up and keep the code private. Go directly to the service, change your password, and review security activity.'),
        ],
        'quick_check': (
            'You gave a PDF tool permission to send email. You no longer need the tool. What should you check?',
            ['Only whether the tool’s tab is open', 'The app’s access in your account settings',
             'The default language of your mailbox', 'Whether the tool still appears in search results'],
            1, 'App permissions can outlast the browser tab. Revoke the unused app’s mailbox access in your account settings.',
        ),
        'quiz': (
            'A PDF converter asks to read, send, and delete email. What’s the safest choice?',
            ['Approve it because the sign-in page looks familiar', 'Decline and find a tool without inbox access',
             'Approve it and close the tab afterward', 'Approve it after changing your password'],
            1, 'The permission can let the app interact with your mailbox after you close the tab. A converter doesn’t need that access.',
        ),
        'visual': [
            ('Certificate warning', 'The browser couldn’t verify the connection.'),
            ('Unexpected code', 'Someone may have started a sign-in.'),
            ('Inbox permission', 'The app is asking to act on your mailbox.'),
        ],
        'sources': ['certificate_warning', 'verification_code_ftc', 'unfamiliar_activity_google', 'app_consent_microsoft'],
        'related': ['networks-3', 'essentials-11', 'web-7'],
    },
    'essentials-25': {
        'slug': 'tech-warning-signs-2',
        'title': 'Tech warning signs: extensions, QR codes, and passwords',
        'intro': 'Check how much access a browser extension asks for, where your parking payment goes, and which accounts share an exposed password.',
        'points': [
            ('An extension can read and change data on every site',
             'Open your browser’s extension manager. Remove unfamiliar or unnecessary extensions with broad access. For a trusted tool you still need, restrict access to the sites or moments when you use it, if your browser supports that.'),
            ('A parking QR code has a sticker over it',
             'Skip the sticker. Use the parking operator’s official app or find its website independently. If you entered card details or paid on a suspicious page, contact your card issuer or bank immediately through its app or the number on your card.'),
            ('Your password manager flags an exposed password',
             'Open the password manager directly to check the alert. Change that password on every account where you used it. Start with email and banking, and give each account its own new password.'),
        ],
        'example': 'Leo sees a second QR code stuck over the one printed on a parking meter. He can find the operator’s official payment app on his own.',
        'takeaway': 'Review broad extension access, pay through the official parking app, and replace a breached password everywhere it was reused.',
        'practice': [
            ('An old coupon extension can read and change all your site data. You haven’t used it in months. What now?',
             'Remove it from your browser’s extension manager.'),
            ('You already entered your card details on a suspicious parking page. Who do you contact?',
             'Contact your bank or card issuer right away using its official app or the number on your card. Then use the parking operator’s official payment route if you still need to pay.'),
        ],
        'quick_check': (
            'The QR code on a meter looks altered. What is a safer way to pay?',
            ['Use the sticker if the page loads', 'Ask another driver to scan it first',
             'Find the parking operator’s official payment app independently', 'Use a private tab to open the sticker’s link'],
            2, 'Opening the operator’s official app yourself avoids the link printed on the suspicious sticker.',
        ),
        'quiz': (
            'Your password manager flags a password you used on a shop and two other sites. What do you change?',
            ['Just the shop password', 'Only the password manager’s master password',
             'All three passwords, using the same replacement', 'All three passwords, using a different replacement for each'],
            3, 'Anyone who learns the old password could try it on the other sites. Give each account a unique replacement.',
        ),
        'visual': [
            ('Extension access', 'An add-on can interact with pages you visit.'),
            ('Layered QR sticker', 'A payment link may go to the wrong site.'),
            ('Breach alert', 'One exposed password can put several accounts at risk.'),
        ],
        'sources': ['extension_access_chrome', 'parking_qr_ftc', 'scam_payment_ftc', 'password_checkup_chrome'],
        'related': ['essentials-7', 'essentials-3', 'essentials-2'],
    },
    'essentials-26': {
        'slug': 'tech-warning-signs-3',
        'title': 'Tech warning signs: ransomware, macros, and sign-in requests',
        'intro': 'Three unexpected requests show why your first action matters. You can disconnect an affected device, close a document, or deny a sign-in.',
        'points': [
            ('A ransom note says your files are locked',
             'Immediately disconnect the affected device from Wi-Fi and unplug any Ethernet cable. On a work device, call IT from another device and follow their response plan. Avoid paying the ransom. Get help cleaning the device before restoring from a known-good backup.'),
            ('An unexpected invoice asks you to enable macros',
             'Macros are commands that can run when allowed. Close the file and leave macros disabled. If you expected an invoice, contact the sender using details you already trust and ask for a PDF. Verify any work process that legitimately needs macros with your IT team.'),
            ('A sign-in approval appears that you didn’t start',
             'Tap Deny or use the app’s suspicious-activity option. Go directly to the service, change your password, and check recent sign-ins. Report it to IT if it’s a work account. Repeated prompts still call for a denial.'),
        ],
        'example': 'An unexpected invoice says “Enable Content to view.” Leo closes it and asks the vendor for a PDF using their usual contact details.',
        'takeaway': 'Disconnect the affected device, close unexpected documents that ask to run macros, and deny sign-ins you didn’t start.',
        'practice': [
            ('Your laptop displays a ransom note and your files won’t open. What can you do immediately?',
             'Disconnect Wi-Fi and unplug the network cable. Use a different device to contact IT or get trusted help.'),
            ('An emailed invoice opens to a blank page with instructions to enable macros. What next?',
             'Close it with macros still disabled. Verify the invoice through a known contact and ask for a regular PDF.'),
        ],
        'quick_check': (
            'A vendor confirms you were due an invoice. The copy you received still asks to run macros. What should you request?',
            ['A fresh copy from an unknown link', 'Another copy with macros already enabled',
             'A login code to unlock the same attachment', 'A regular PDF through your established contact'],
            3, 'Confirming that a document was expected does not make its commands safe. Ask for a format that lets you read it with macros disabled.',
        ),
        'quiz': (
            'You receive several sign-in approvals without trying to log in. What do you do?',
            ['Deny the request, open the service independently, and change your password',
             'Approve once to stop the notifications', 'Send a code to the person asking for approval',
             'Turn off multifactor authentication'],
            0, 'Approval can give someone else access. Denying the requests and securing the account from the official app or website are safer.',
        ),
        'visual': [
            ('Files locked', 'The device may have ransomware.'),
            ('Macro prompt', 'The attachment is asking to run commands.'),
            ('Unrequested approval', 'Someone may be trying to get into your account.'),
        ],
        'sources': ['ransomware_response_cisa', 'office_macros_microsoft', 'mfa_prompt_microsoft', 'unfamiliar_activity_google'],
        'related': ['essentials-5', 'essentials-3', 'iam-career-10'],
    },
}


def extend(lesson, sources, slugs, practice, visuals):
    sources.update(SIGN_SOURCES)
    for lesson_id, details in EPISODES.items():
        quiz = details['quiz']
        lesson(lesson_id, 'essentials', details['title'], details['intro'], details['points'],
               details['example'], details['takeaway'], *quiz, details['sources'])
        slugs[lesson_id] = details['slug']
        prompt, options, answer, explanation = details['quick_check']
        practice[lesson_id] = dict(question=prompt, options=options, answer=answer, explanation=explanation)
        visuals[lesson_id] = dict(
            kind='matrix',
            title='What each warning tells you',
            context='Recognize what the sign is asking you to check.',
            headers=['What you see', 'What it can mean'],
            items=details['visual'],
            caption='Each warning gives you a reason to pause and choose your next step.',
            question='What can you check before continuing?',
            answer='Open the service or settings directly, or contact someone you already trust.',
        )


def render_practice(lesson_id):
    details = EPISODES.get(lesson_id)
    if details is None:
        return ''
    scenarios = ''.join(
        f'<details class="lesson-page-sources"><summary>{escape(prompt)}</summary><p>{escape(response)}</p></details>'
        for prompt, response in details['practice']
    )
    return (f'<section class="safety-lab" data-sign-practice aria-labelledby="sign-practice-title">'
            f'<h3 id="sign-practice-title">What would you do?</h3>'
            f'<p>Think through each situation, then open it to check your answer.</p>{scenarios}</section>')


def render_recap(lesson_id, lessons_by_id, slugs):
    details = EPISODES.get(lesson_id)
    if details is None:
        return ''
    links = ''.join(
        f'<li><a href="/lessons/{slugs[related]}/">{escape(lessons_by_id[related]["title"])}</a></li>'
        for related in details['related']
    )
    return f'<details class="lesson-page-sources"><summary>Keep practicing</summary><ul>{links}</ul></details>'
