"""Day 13: recognize a fake Social Security COLA activation request."""


def extend(lesson, paths, sources, slugs, practice, visuals, scenes):
    sources.update({
        'ssa_scams': {
            'title': 'SSA: Protect yourself from Social Security scams',
            'url': 'https://www.ssa.gov/scam/',
        },
        'ssa_cola_scams': {
            'title': 'SSA Inspector General: COLA does not require activation',
            'url': 'https://oig.ssa.gov/news-releases/2021-12-13-inspector-general-warns-of-newest-imposter-scam-tactic/',
        },
    })
    lesson_id = 'essentials-12'
    takeaway = 'A Social Security COLA does not need paid activation. Skip the message’s link and start at ssa.gov yourself.'
    lesson(
        lesson_id, 'essentials', 'The raise is automatic',
        'For someone already receiving Social Security benefits, a cost-of-living adjustment, or COLA, is automatic. A message asking for money to activate that adjustment is a scam warning.',
        [
            ('Know what does not need activation',
             'Existing beneficiaries do not need to pay a fee or supply extra information to activate a COLA. This is about the annual adjustment; applications and other benefit tasks have their own official processes.'),
            ('Notice the request behind the promise',
             'A promised increase can make a fee sound reasonable. Pressure to pay immediately or send personal or banking information for a COLA is a red flag. An official-looking logo, badge, or caller name does not establish who sent it.'),
            ('Choose your own route',
             'Do not use the suspicious message’s link or callback number. Type ssa.gov yourself, then follow the agency’s own account or contact links. A web address containing the letters “gov” is not necessarily a government address.'),
            ('Pass along the useful reminder',
             'Share the correct advice with someone you care about: no paid COLA activation. Report Social Security impersonation through the SSA Office of the Inspector General’s official reporting page.'),
        ],
        'In the fictional Day 13 Short, Grandma forwards Leo a text demanding a $100 activation fee for her Social Security raise. Leo notices the fee and an address that is not an official government site. Rather than testing the link, he explains that the COLA is automatic and starts at ssa.gov himself.',
        takeaway,
        'Grandma receives a text demanding $100 to activate her Social Security COLA. What is the best next step?',
        ['Pay before the offer expires',
         'Open the link to see whether the payment page has a padlock',
         'Do not pay or use the text’s link; check through ssa.gov directly',
         'Send her banking details instead of money'],
        2,
        'A COLA does not require paid activation. A padlock would not make that demand legitimate. Start at the agency’s official website independently.',
        ['ssa_scams', 'ssa_cola_scams'],
    )
    slugs[lesson_id] = 'social-security-cola-scams'
    practice[lesson_id] = dict(
        question='A caller claiming to be SSA asks for your banking information to activate a COLA. Caller ID says “Social Security.” What should you do?',
        options=['Provide it because the display name matches',
                 'End the call and find SSA’s official contact through ssa.gov',
                 'Ask that caller for another number to call back',
                 'Ask for a badge photo, then provide it'],
        answer=1,
        explanation='The caller’s name or badge does not verify the request. COLA activation does not require this information; use a contact route obtained independently.',
    )
    visuals[lesson_id] = dict(
        kind='evidence', title='Read Grandma’s text with Leo',
        context='Fictional message: “Pay $100 to activate your raise.” Example host: ssa-benefit-activate.example. Do not visit it.',
        items=[('01', 'The fee', 'A COLA does not need paid activation.'),
               ('02', 'The destination', 'This example host is not ssa.gov. A familiar name in an address is not verification.'),
               ('03', 'The better route', 'Leave the message. Open ssa.gov yourself and follow its official links.')],
        caption=takeaway,
        question='Would an official-looking logo make the $100 activation fee legitimate?',
        answer='No. The requested fee conflicts with the official COLA process. Verify through the agency’s own website.',
        headers=None,
    )
    scenes[lesson_id] = (
        'From a forwarded text to an independent check', ['Text message', 'Leo', 'SSA.gov'],
        [
            ('Grandma forwards the message', 0, 'A raise?', 'A message promises a benefit increase. Leo reads what it asks her to do.'),
            ('The activation fee appears', 1, '$100?', 'The fee is the warning sign: a Social Security COLA does not need paid activation.'),
            ('Leo pauses the request', 1, 'Do not pay', 'He avoids the message’s link and keeps personal and banking information private.'),
            ('Start at the real agency', 2, 'Type ssa.gov', 'Leo opens the official site himself and shares the correct reminder with Grandma.'),
        ],
    )
    for path in paths:
        if path['id'] == 'essentials':
            path['topics'].append('Social Security scams')
