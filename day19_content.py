"""Day 19: recognize a wrong-number conversation that becomes an investment pitch."""


def extend(lesson, paths, sources, slugs, practice, visuals):
    sources.update({
        'wrong_number_cftc': {
            'title': 'CFTC: Crypto investment scams and wrong-number messages',
            'url': 'https://www.cftc.gov/LearnAndProtect/pubs/node/252531',
        },
        'investment_ic3': {
            'title': 'FBI IC3: Investment fraud and misleading early withdrawals',
            'url': 'https://www.ic3.gov/CrimeInfo/Investment',
        },
        'text_scams_ftc': {
            'title': 'FTC: Recognize and report spam text messages',
            'url': 'https://consumer.ftc.gov/articles/how-recognize-and-report-spam-text-messages',
        },
        'investment_scams_ftc': {
            'title': 'FTC: Investment scams, fake platforms, and guaranteed-return claims',
            'url': 'https://consumer.ftc.gov/articles/investment-scams',
        },
        'scam_recovery_ftc': {
            'title': 'FTC: What to do if you were scammed',
            'url': 'https://consumer.ftc.gov/articles/what-do-if-you-were-scammed',
        },
    })
    lesson_id = 'essentials-20'
    lesson(
        lesson_id, 'essentials', 'Wrong-number texts and investment scams',
        'Wrong number? Don’t reply. An unexpected text can be a real mistake, but it can also start a conversation designed to gain your trust and steer you into a fake investment.',
        [
            ('A friendly opening can be the first step',
             'A stranger sends a message apparently meant for someone else. If you reply, they apologize and keep chatting. Over days or weeks, they may build a friendship before mentioning money. You do not need to correct an unexpected sender. A polite reply alone does not mean your phone is hacked; you can stop the conversation at any point.'),
            ('Notice when the conversation changes',
             'Watch for a new contact who introduces a wealthy relative, a secret trading method, or a crypto platform. A promise of unusually high, risk-free profits is a warning sign. Investment involves risk. Screenshots of earnings, a professional-looking app, and friendly messages do not independently verify the person or the investment.'),
            ('Keep your decision outside their conversation',
             'Do not send money, install an app, or share passwords or sign-in codes to try the offer. Stop using links and instructions from the contact. If you want to explore an investment, research it independently and speak with a trusted person or qualified professional. A small successful withdrawal does not prove a platform is legitimate; scammers can use early payouts to encourage larger deposits.'),
            ('Disengage and report without blame',
             'Use your messaging app’s block and report-junk tools for suspicious messages. In the U.S., you can also forward unwanted texts to 7726 (SPAM) and report scams at ReportFraud.ftc.gov. If you sent money, promptly contact the bank, payment service, or exchange you used and ask what help is available. Preserve relevant messages and transaction records. Crypto payments are usually irreversible; be wary of anyone who charges a fee and guarantees recovery.'),
        ],
        'In the October 19 Cybersecurity Awareness Month Short, Leo replies to a wrong-number text. Friendly conversation leads to a story about an uncle’s crypto success. Sam helps him spot the pitch, then Leo blocks and reports it. In Try, read a fictional conversation and choose where to stop, what to question, and how to report it.',
        'Ignore unexpected wrong-number texts, keep your money and sign-in details out of a stranger’s pitch, and block and report suspicious messages.',
        'A new online friend offers guaranteed crypto profits and sends an investment link. You already replied to their messages. What should you do now?',
        ['Send a small deposit to test whether withdrawals work',
         'Trust the offer because you have chatted for several weeks',
         'Stop engaging, avoid the link and payment, and block and report the suspicious contact',
         'Ask the same contact to send a screenshot proving their profits'],
        2,
        'A friendly history and profit screenshots do not independently verify an investment. You can disengage even after replying. Do not send money or credentials; use your app’s reporting tools and seek help promptly if you already paid.',
        ['wrong_number_cftc', 'text_scams_ftc', 'investment_scams_ftc', 'investment_ic3', 'scam_recovery_ftc'],
    )
    slugs[lesson_id] = 'wrong-number-and-investment-scams'
    practice[lesson_id] = dict(
        question='You withdrew a small amount from a new contact’s recommended platform. Does that establish the platform is trustworthy?',
        options=['Yes; a successful withdrawal proves all displayed profits are real',
                 'No; early payouts can be used to encourage bigger deposits',
                 'Yes; only the first payment needs checking',
                 'No; every cryptocurrency service is necessarily a scam'],
        answer=1,
        explanation='A small payout is not independent verification. Scammers may allow an early withdrawal to build confidence. Research the platform and the people independently instead of relying on the contact’s demonstrations.',
    )
    visuals[lesson_id] = dict(
        kind='flow', title='Watch the request change.',
        context='One possible pattern, not proof that every mistaken text is a scam.',
        items=[('An unexpected message', '“Is this Maya? Are we still meeting?”'),
               ('A friendship builds', 'Regular conversation makes the sender feel familiar.'),
               ('An investment appears', 'A crypto pitch replaces the original reason for contact.')],
        caption='Familiarity is not independent verification. You can stop before sending money or sharing information.',
        question='Does replying once mean you must continue the conversation?',
        answer='No. Stop engaging, avoid links and payments, and use the app’s block and report tools if the messages are suspicious.',
        headers=None,
    )
    for path in paths:
        if path['id'] == 'essentials':
            path['topics'].append('Wrong-number texts and investment scams')
