"""Days 12 and 22: verify the request beneath an impostor's disguise."""


def extend(lesson, paths, sources, slugs, practice, visuals, scenes):
    sources.update({
        'verification_code_scams': {
            'title': 'FTC: Verification codes and impostor scams',
            'url': 'https://consumer.ftc.gov/consumer-alerts/2024/03/whats-verification-code-why-would-someone-ask-me-it',
        },
        'tech_support_scams': {
            'title': 'FTC: Spot, avoid, and report tech support scams',
            'url': 'https://consumer.ftc.gov/articles/how-spot-avoid-and-report-tech-support-scams',
        },
        'boss_giftcards_ftc': {
            'title': 'FTC: No, that’s not your boss asking you to buy gift cards',
            'url': 'https://consumer.ftc.gov/consumer-alerts/2026/01/no-thats-not-your-boss-asking-you-buy-gift-cards',
        },
        'voice_cloning_ftc': {
            'title': 'FTC: Fighting back against harmful voice cloning',
            'url': 'https://consumer.ftc.gov/consumer-alerts/2024/04/fighting-back-against-harmful-voice-cloning',
        },
        'ai_impersonation_fbi': {
            'title': 'FBI IC3: Generative artificial intelligence and financial fraud',
            'url': 'https://www.ic3.gov/psa/2024/psa241203',
        },
    })
    lesson_id = 'essentials-11'
    takeaway = 'Pause when a request is rushed or secret. Verify unexpected money requests through a contact you already trust. Keep passwords, account login codes, and gift-card numbers private from an unverified requester.'
    lesson(
        lesson_id, 'essentials', 'Impostor scams',
        'Urgent + secret? Verify first. A familiar face, voice, or job title can make an unexpected request feel convincing. Start with what the person wants you to do, then check through a separate route you trust.',
        [
            ('Look at the request',
             'A convincing introduction does not establish permission to use your account or spend your money. Notice requests for passwords, login codes, remote access, or gift-card numbers. A “boss” who wants an urgent, secret favor and photos of gift-card numbers is using a familiar scam pattern. The card number and personal identification number, or PIN, can let someone spend the balance without holding the card.'),
            ('A familiar voice is not an identity check',
             'Artificial intelligence, or AI, can imitate a voice or create a convincing video of someone. This is often called a deepfake. Ordinary impersonation can also work without AI. You do not need to prove how a suspicious call was made before pausing it. A smooth video or familiar voice does not independently confirm a money request.'),
            ('Read what the code is for',
             'Account login and recovery codes can help someone get into your account. Keep them private. A delivery handoff code serves a different purpose; read the message instead of assuming every code does the same job.'),
            ('Verify through a separate route',
             'End the exchange and contact the person yourself using a saved number, your organization’s directory, or a known support portal. Do not use a new number supplied by the requester. Asking “is this really you?” in the same chat lets the same unverified person answer. If your boss cannot be reached, hold the payment and follow your workplace’s approval process. A verified contact still does not need your password.'),
            ('Use agreed safeguards, not a new secret from the caller',
             'A family code word means a phrase agreed in advance, not a one-time account login code. It can add a check, but it can also be exposed; keep independent verification. For a fictional workplace like the one in our video, requiring two authorized people to approve a payment adds another check. Follow your employer’s actual process rather than accepting a caller’s request to skip it.'),
            ('Act if a secret was shared',
             'Open the real service yourself to secure a compromised account, change its password, and review signed-in devices. Report work requests through your usual support process. If you sent gift-card numbers, contact the card issuer promptly using its official contact information, keep the card and receipt, and ask whether the funds can be recovered. Recovery is not guaranteed. You can report scams at ReportFraud.ftc.gov.'),
        ],
        'In the Day 22 Short, a call that appears to be the boss asks Sam for gift cards and secrecy. Sam calls a number she already trusts and learns the boss never made the request. In the Day 12 Short, a pizza delivery disguise, an IT badge, and a fake Leo ask for account secrets instead. Both stories teach the same habit: pause the request, then verify it somewhere the requester does not control.',
        takeaway,
        'A call sounds like your boss asking for gift cards right now and telling you not to discuss it. What is the best next step?',
        ['Buy the cards because the voice is familiar',
         'Pause the purchase and call your boss using the company directory',
         'Ask the caller if they are really your boss, then buy the cards',
         'Send one card’s numbers first to test the request'],
        1,
        'A known, separate contact lets you verify the request independently. Urgency, secrecy, and gift-card numbers are warning signs; a familiar voice does not override the normal approval process.',
        ['boss_giftcards_ftc', 'voice_cloning_ftc', 'ai_impersonation_fbi', 'verification_code_scams', 'tech_support_scams', 'auth'],
    )
    slugs[lesson_id] = 'impostor-scams-and-login-codes'
    practice[lesson_id] = dict(
        question='An unexpected “IT helper” asks for an account login code to fix a problem. How do you use the same verification habit?',
        options=['Forward it because their profile has the company logo',
                 'Send it quickly before it expires',
                 'Keep the code private and check through your known support portal',
                 'Ask the same chat whether the helper is really IT, then send it'],
        answer=2,
        explanation='An account login code protects access to your account. Keep it private and open your usual support portal yourself. The requester’s profile and their own reassurance are not independent verification.',
    )
    visuals[lesson_id] = dict(
        kind='evidence', title='Look past the face. Check the request.',
        context='Three clues in the fictional Day 22 boss call.',
        items=[('01', '“Do it now”', 'Urgency pressures you to skip a check.'),
               ('02', '“Keep it secret”', 'Secrecy cuts out trusted colleagues and normal approvals.'),
               ('03', '“Send the card numbers”', 'The numbers can transfer the value, even if you keep the card.')],
        caption='Pause the purchase and call through a known contact. These clues do not require you to identify a deepfake by sight.',
        question='If the video looks flawless, is the money request verified?',
        answer='No. Confirm the request through a separate trusted contact and follow the usual approval process.',
        headers=None,
    )
    scenes[lesson_id] = (
        'From a convincing call to an independent check', ['Requester', 'You', 'Trusted contact'],
        [
            ('The “boss” calls', 0, 'Gift cards now', 'A familiar-sounding caller wants gift-card numbers and secrecy. That does not establish who is calling.'),
            ('Pause the request', 1, 'No purchase', 'End the call without buying cards or sending numbers. You do not need to prove how the call was made.'),
            ('Choose your own route', 1, 'Known directory', 'Find your boss’s contact in the company directory you already use, not a number supplied in the request.'),
            ('Verify and report', 2, 'Check separately', 'In our fictional scenario, the real boss confirms they never asked. Report the suspicious request and keep the normal approval process.'),
        ],
    )
    for path in paths:
        if path['id'] == 'essentials':
            path['topics'].append('Impostor scams')
