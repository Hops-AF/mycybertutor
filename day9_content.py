"""Day 9: independent verification when a caller claims authority."""


def extend(lesson, paths, sources, slugs, practice, visuals, scenes):
    sources.update({
        'phone_scams': {
            'title': 'FTC: Phone scams',
            'url': 'https://consumer.ftc.gov/articles/phone-scams',
        },
        'fbi_spoofing': {
            'title': 'FBI: Government impersonation and spoofed caller ID',
            'url': 'https://www.fbi.gov/contact-us/field-offices/columbia/news/fbi-columbia-warns-of-government-impersonation-scams-using-spoofed-fbi-phone-number',
        },
    })
    lesson_id = 'essentials-10'
    takeaway = 'Caller ID is a claim. Hang up, find an official contact yourself, and verify before acting.'
    lesson(
        lesson_id, 'essentials', 'Caller ID can lie',
        'Your phone says “FBI.” The caller says your money is in danger. A familiar name or number on the screen does not establish who is speaking.',
        [
            ('Separate the display from the identity',
             'Scammers can spoof caller ID, including a real agency’s number. A badge number or official-looking document sent by the caller is not independent verification either.'),
            ('Notice the demand behind the story',
             'Pressure to move money, share a login code, or keep the call secret is a reason to stop. A caller demanding a transfer to a “safe account” is a major warning sign.'),
            ('Start a separate conversation',
             'Hang up. Find the agency’s contact on its official .gov website yourself. For a bank, use its known app or the number on your card. Avoid the caller’s callback number, links, or instructions.'),
        ],
        'In the fictional Day 9 Short, Leo hears that his bank account is tied to a crime. The caller claims to be an FBI agent and tells him to move his money and tell no one. Leo ends the call and looks up the agency’s real contact himself. He does not need to win an argument with the caller first.',
        takeaway,
        'A caller claiming to be the FBI demands that you move money and keep it secret. Caller ID matches an FBI office. What should you do?',
        ['Follow the instructions because the displayed number matches',
         'Ask the caller to text a badge photo, then pay',
         'Hang up and independently find the office’s official contact to verify',
         'Share a login code instead of sending money'],
        2,
        'The displayed number can be spoofed. End the call and verify through a contact you find independently; more evidence supplied by that same caller does not establish their identity.',
        ['phone_scams', 'fbi_spoofing'],
    )
    slugs[lesson_id] = 'caller-id-and-phone-scams'
    practice[lesson_id] = dict(
        question='After you hang up, the supposed bank agent texts a callback link. Which route gives you an independent check?',
        options=['Open the link because it arrived after the call',
                 'Open your bank’s known app or use the number on your bank card',
                 'Ask the same caller to confirm their own identity',
                 'Stay on the original call while opening the link'],
        answer=1,
        explanation='Use a contact route obtained separately from the suspicious caller. Their follow-up text is still part of the same unverified conversation.',
    )
    visuals[lesson_id] = dict(
        kind='flow', title='Break the caller’s chain of trust',
        context='A safer route begins after the original call ends.',
        items=[('Claim', '“FBI” on the screen. Identity still unverified.'),
               ('Pause', 'End the call. No transfer, code, or remote access.'),
               ('Verify', 'Find an official contact yourself. Start a new conversation.')],
        caption=takeaway,
        question='Would a badge photo sent by this caller make the request trustworthy?',
        answer='No. It comes from the same unverified source. A separate official contact gives you a way to check the claim.',
        headers=None,
    )
    scenes[lesson_id] = (
        'Watch Leo take back the decision', ['Caller', 'Leo', 'Official contact'],
        [
            ('An official-looking call', 0, '“FBI”', 'The display makes a claim about the caller. It has not verified that claim.'),
            ('Pressure arrives', 1, 'Move money?', 'The caller adds urgency and secrecy. Leo pauses before acting.'),
            ('Leo ends the call', 1, 'Hang up', 'The caller no longer directs the conversation. Leo has not shared a code or moved money.'),
            ('A separate route', 2, 'Look it up', 'Leo finds the agency’s official contact himself and starts a new call to verify.'),
        ],
    )
    for path in paths:
        if path['id'] == 'essentials':
            path['topics'].append('Phone scams')
