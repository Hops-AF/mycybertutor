"""Four-minute safety lessons, with fictional practice and explicit recap actions."""
from html import escape

LABS = {
    'essentials-20': ('messages', 'A wrong number. Then an investment.', 'Read a fictional conversation, choose not to engage with the unexpected sender, identify the crypto pitch, and use the simulated block and report action.'),
    'essentials-15': ('location', 'Four runs. One starting point.', 'Choose the two privacy settings. Which detail reveals a routine?'),
    'essentials-16': ('router', 'Give this router a fresh start.', 'In this fictional router, replace the default admin password, enable automatic updates, and choose WPA3. This model supports WPA3; WPA2-AES is a fallback for compatible older equipment.'),
    'essentials-17': ('charging', 'A little power before boarding.', 'Choose your own charger and a wall outlet, or your own power bank. Then practice declining an unexpected request to trust a public USB connection.'),
    'essentials-18': ('alerts', 'Spot the pressure. Close the page.', 'Find the phone-number request, countdown pressure, and instruction not to close the window. Simulate force-quitting the stuck browser, then use your own security app.'),
    'essentials-19': ('freeze', 'A breach notice. A practical plan.', 'Build a response plan: freeze at all three bureaus, replace reused passwords, and check credit reports. Then simulate freezing each report and see a lender pause a fraudulent application.'),
}

RECAPS = {
    'essentials-20': ['Ignore unexpected wrong-number texts.', 'Don’t send money or sign-in details to a new contact.', 'Block and report suspicious messages.'],
    'essentials-15': ['Hide your map’s start and end.', 'Share with friends, not everyone.', 'Post after you’re home.'],
    'essentials-16': ['Change the router admin password.', 'Turn on automatic updates.', 'Use WPA3 and a long Wi-Fi password; WPA2-AES is the fallback.'],
    'essentials-17': ['Your charger + a wall outlet.', 'Power bank or charge-only cable.', 'Never tap “Trust” on public ports.'],
    'essentials-18': ['Never call numbers in pop-ups.', 'Close it; force-quit if stuck.', 'No remote access. No gift cards.'],
    'essentials-19': ['Freeze at all three credit bureaus.', 'Change any reused passwords.', 'Check your free credit reports.'],
}

COMPANIONS = {
    'essentials-20': (19, 'Wrong number? Don’t reply.'),
    'essentials-15': (11, 'Run proud. Share smart.'),
    'essentials-16': (18, 'Still admin/admin? Change it today.'),
    'essentials-17': (20, 'Need a charge? Bring your own.'),
    'essentials-18': (21, 'Scary pop-up? Don’t call.'),
    'essentials-19': (23, 'Breach letter? Freeze your credit.'),
}


def render_lab(lesson_id):
    if lesson_id not in LABS:
        return ''
    key, title, fallback = LABS[lesson_id]
    anchor = ' id="router-exercise" tabindex="-1"' if key == 'router' else ''
    practice = ''
    if key == 'location':
        practice = (
            '<p>Every map begins at the same house, and the profile says “6:00 AM daily.”</p>'
            '<details class="answer-reveal"><summary>Show answer</summary>'
            '<p>Hide their start and end, limit the audience to followers, and identify the routine the profile reveals.</p>'
            '<p>Yes: “6:00 AM daily” reveals a repeated schedule. Posting afterward helps with live exposure, but review routine details too.</p>'
            '</details>'
        )
    return (f'<section class="safety-lab"{anchor} data-safety-lab="{key}" aria-labelledby="safety-title">'
            f'<p class="eyebrow">PRACTICE · FICTIONAL SCENARIO</p><h3 id="safety-title">{escape(title)}</h3>'
            f'<p>{escape(fallback)}</p>{practice}<p class="sl-note">Enable JavaScript to try the controls. '
            'This practice does not change real settings or submit personal information.</p></section>')


def render_recap(lesson_id):
    if lesson_id not in RECAPS:
        return ''
    actions = ''.join(f'<li>{escape(action)}</li>' for action in RECAPS[lesson_id])
    extra = {
        'essentials-20': 'Already replied? You can still stop. A reply alone does not prove your phone is compromised. If you paid, contact your payment provider promptly and keep relevant records.',
        'essentials-15': 'For the strongest protection against revealing a route, hide the entire map. Check older activities and who can follow you, too.',
        'essentials-16': 'Also disable remote administration and replace a router when its maker stops providing security updates.',
        'essentials-17': 'Decline “Allow access?” or choose “Charge only,” too. If the phone will not charge without data access, unplug and use your own power supply.',
        'essentials-18': 'Need help? Open your real security app or contact a provider you already trust. A browser page cannot diagnose your whole computer.',
        'essentials-19': 'A freeze restricts access to your credit report. Keep watching existing accounts; it does not stop every kind of identity theft.',
    }[lesson_id]
    links = ''
    if lesson_id == 'essentials-19':
        links = ('<p><a class="inline-link" href="https://www.identitytheft.gov/creditbureaucontacts" target="_blank" rel="noopener noreferrer">Official contacts for all three bureaus ↗</a> · '
                 '<a class="inline-link" href="https://www.annualcreditreport.com/" target="_blank" rel="noopener noreferrer">Get your free credit reports ↗</a> · '
                 '<a class="inline-link" href="https://www.identitytheft.gov/" target="_blank" rel="noopener noreferrer">Report identity theft and make a recovery plan ↗</a></p>')
    return f'<ol class="safety-recap">{actions}</ol><p class="safety-recap-note">{escape(extra)}</p>{links}'


def extend(lesson, paths, sources, slugs, practice, visuals):
    sources.update({
        'run_map_visibility': {'title': 'Strava: Map visibility, including hiding the entire map', 'url': 'https://support.strava.com/en-us/articles/15402012-how-do-i-edit-my-map-visibility-on-strava'},
        'run_audience': {'title': 'Strava: Activity privacy controls and followers', 'url': 'https://support.strava.com/en-us/articles/15401987-how-do-my-activity-privacy-controls-work-on-strava'},
        'run_research': {'title': 'KU Leuven DistriNet: Research on inference attacks against endpoint privacy zones (2022)', 'url': 'https://distrinet.cs.kuleuven.be/news/a-run-a-day-wont-keep-the-hacker-away'},
        'router_upskill': {'title': 'CISA Project Upskill, Module 5: Securing Your Home Wi-Fi', 'url': 'https://www.cisa.gov/audiences/high-risk-communities/projectupskill/module5'},
        'router_eol': {'title': 'FBI IC3: End-of-life routers, I-050725-PSA (May 7, 2025)', 'url': 'https://www.ic3.gov/PSA/2025/PSA250507'},
        'router_ftc': {'title': 'FTC: How to secure your home Wi-Fi network', 'url': 'https://consumer.ftc.gov/articles/how-secure-your-home-wi-fi-network'},
        'charging_fcc': {'title': 'FCC: Juice Jacking: Tips to Avoid It', 'url': 'https://www.fcc.gov/juice-jacking-tips-to-avoid-it'},
        'charging_fbi': {'title': 'FBI Denver: Public USB charging advisory (April 2023)', 'url': 'https://twitter.com/FBIDenver/status/1643947117650538498'},
        'charging_tsa': {'title': 'TSA: Airport charging advisory (May 2025; Facebook may require sign-in)', 'url': 'https://www.facebook.com/TSA/posts/1165260505263651/'},
        'charging_trust': {'title': 'Apple: What “Trust This Computer” allows', 'url': 'https://support.apple.com/en-us/109054'},
        'tech_support_ftc': {'title': 'FTC: How to spot, avoid, and report tech support scams', 'url': 'https://consumer.ftc.gov/articles/how-spot-avoid-and-report-tech-support-scams'},
        'tech_support_ic3': {'title': 'FBI IC3: 2025 Internet Crime Report (PDF)', 'url': 'https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf'},
        'tech_support_microsoft': {'title': 'Microsoft: Protect yourself from tech support scams', 'url': 'https://support.microsoft.com/en-us/windows/protect-yourself-from-tech-support-scams-2ebf91bd-f94c-2a8a-e541-f5c800d18435'},
        'freeze_ftc_2025': {'title': 'FTC: Get a credit freeze to stop identity thieves (September 2025)', 'url': 'https://consumer.ftc.gov/consumer-alerts/2025/09/get-credit-freeze-stop-identity-thieves'},
        'freeze_ftc_2018': {'title': 'FTC: Free credit freezes are here (2018 federal law)', 'url': 'https://consumer.ftc.gov/consumer-alerts/2018/09/free-credit-freezes-are-here'},
        'freeze_ftc_details': {'title': 'FTC: Credit freezes and fraud alerts', 'url': 'https://consumer.ftc.gov/articles/credit-freezes-and-fraud-alerts'},
        'freeze_recovery': {'title': 'FTC IdentityTheft.gov: Recovery steps after a data breach', 'url': 'https://www.identitytheft.gov/databreach'},
        'freeze_reports': {'title': 'AnnualCreditReport.com: Authorized source for free credit reports', 'url': 'https://www.annualcreditreport.com/'},
    })
    entries = [
        dict(id='essentials-15', slug='location-privacy-and-run-maps', title='Location privacy',
             intro='Run proud. Share smart. A race finish is worth celebrating. Before you post a workout, check whether its map also shares your home or when you are usually out.',
             points=[
                 ('Four routes can tell one story', 'A public workout map may show the place where you start and finish. If several runs begin at your front door, their shared endpoint can suggest where you live. Repeated times, such as “6:00 AM daily,” add clues about your routine. A single route is not proof of an address, but the pattern can reveal more than you intended.'),
                 ('Use both map and audience controls', 'In your running app’s privacy settings, look for map visibility or privacy zones to hide the start and end. Separately, limit activities to followers or approved friends instead of everyone. Review who follows you. These controls do different jobs: one hides part of the route; the other decides who can see the activity.'),
                 ('Treat a privacy zone as a helpful layer', 'Hidden endpoints are not a guarantee. Researchers have shown that visible route patterns can sometimes reveal a protected location. Hiding the entire map is the strongest map-sharing option. Choose “Only you” for an activity you do not want to share at all. Check older activities, since a new default may apply only to future uploads.'),
                 ('Share the celebration afterward', 'Post after you are home rather than sharing your live location. Check captions, screenshots, landmarks, and timestamps for clues you meant to keep private. Delaying a post reduces live exposure, but does not erase a repeated schedule. You can celebrate a Chicago Marathon finish without showing every run from your doorstep.'),
             ],
             example='A fictional runner shares four different routes. In Try, change two privacy settings and identify the routine leak. The preview explains what each setting changes and what it cannot promise.',
             takeaway='Hide map endpoints, choose a smaller audience, and share after you are home. Hide the whole map when location privacy matters most.',
             question='Which pair reduces both the map’s home-location clues and the audience for an activity?',
             options=['Hide the start/end and share with followers you approve', 'Make the map public but remove your profile picture', 'Post the route live with a shorter caption', 'Use a privacy zone and assume nobody can infer your location'], answer=0,
             explanation='Map visibility and activity audience are separate controls. Use both, review your followers and older posts, and remember that hiding the whole map gives stronger route privacy.',
             refs=['run_map_visibility', 'run_audience', 'run_research'],
             alternate=('Does hiding a map’s start and end guarantee nobody can infer the protected place?', ['Yes, even if every visible route meets nearby', 'No; patterns can still leak clues, so hiding the full map is stronger', 'Yes, if you post live', 'No, so privacy settings have no benefit'], 1, 'Privacy zones reduce exposure but can leave useful clues. They still help; hiding the entire map and limiting the audience reduce what others can infer.'),
             visual=('Two controls. Different jobs.', [('Map visibility', 'Hide start/end or the entire route.'), ('Activity audience', 'Limit who can view the activity.')], 'Check both settings; review previous uploads and follower access.', 'Does hiding endpoints also make an activity followers-only?', 'No. Configure map visibility and the activity audience separately.')),
        dict(id='essentials-16', slug='secure-home-wifi-and-routers', title='Secure home Wi-Fi',
             intro='Still admin/admin? Change it today. Your router connects your home to the internet. A few settings help keep its control panel, software, and wireless network better protected.',
             points=[
                 ('Two passwords protect different doors', 'The router admin password lets you change its settings. The Wi-Fi password lets devices join the wireless network. Some routers have shared default admin logins published in manuals or online; others have unique credentials on a sticker or require setup. Follow your maker’s instructions and replace any shared default admin password with a long, unique one. Do not reuse the Wi-Fi password.'),
                 ('Let security fixes reach the router', 'Firmware is the software inside your router. Turn on automatic updates where supported and complete any required restart. If your internet provider manages the router, ask how it receives updates. Check the manufacturer’s support status. A device that no longer receives security fixes should be replaced with a supported model; a new password cannot patch old software flaws.'),
                 ('Choose modern Wi-Fi protection', 'Use WPA3-Personal when the router and your devices support it. Otherwise, WPA2-Personal with AES encryption is a reasonable fallback. Avoid WEP, old WPA, and TKIP. Set a long, unique Wi-Fi password. This protects the wireless connection; it does not guarantee every website or connected device is trustworthy.'),
                 ('Keep the settings panel close to home', 'Turn off remote administration or remote management from the internet unless you have a specific, well-protected need. Use the manufacturer’s official instructions or your provider’s app, not a link in an unexpected message. The FBI’s end-of-life router advisory recommends updates, disabling remote administration, and replacing unsupported models.'),
             ],
             example='This fictional router supports WPA3, but its admin password is still “admin,” automatic firmware updates are off, and Wi-Fi is set to WPA2-AES. Its Wi-Fi password is already long and remote administration is already off, so you can focus on the three changes.',
             takeaway='Replace the default admin password, enable automatic updates, and use WPA3 with a long Wi-Fi password. Use WPA2-AES if WPA3 is not supported.',
             question='You changed the Wi-Fi password. The router admin password is still “admin.” What should you do?',
             options=['Leave it; both passwords control the same thing', 'Replace the admin password with a different, long, unique password', 'Turn on internet-based remote administration', 'Stop updating the router so its settings stay the same'], answer=1,
             explanation='The admin password controls router settings; the Wi-Fi password controls joining the wireless network. Secure both, keep firmware current, and use the strongest compatible Wi-Fi mode.',
             refs=['router_upskill', 'router_eol', 'router_ftc'],
             alternate=('Your router no longer receives security updates. What addresses that problem?', ['Only changing its network name', 'Using a shorter Wi-Fi password', 'Replacing it with a supported model', 'Turning remote administration on'], 2, 'A password change does not fix unpatched firmware vulnerabilities. Replace unsupported equipment and configure its settings securely.'),
             visual=('Two passwords. Two different doors.', [('Router admin password', 'Protects changing settings, including the Wi-Fi password.'), ('Wi-Fi password', 'Protects joining the wireless network.')], 'Use different, long, unique passwords. Keep the router’s firmware supported and current.', 'Does a new Wi-Fi password replace the admin password?', 'No. They are separate credentials with different purposes.')),
        dict(id='essentials-17', slug='public-charging-safety', title='Charge safely',
             intro='Need a charge? Bring your own. At an airport gate, you need power for your phone. You do not need to grant a public connection access to your photos, contacts, or files.',
             points=[
                 ('Power and data are different', 'USB can carry power and data. A charging connection does not need permission to read your files. If an unfamiliar public port asks “Trust This Computer?” or “Allow access?”, choose “Don’t Trust,” “Don’t Allow,” or “Charge only.” Wording varies by device. A trust prompt is a reason to decline data access, not proof an attack has happened.'),
                 ('Bring a power source you control', 'Use your own charging adapter in a wall outlet, or your own power bank. A charge-only cable that does not carry data is another option. Your own ordinary data cable alone does not turn an unfamiliar USB port into a power-only connection. Keep your device software updated as well.'),
                 ('Understand what declining does', 'On an iPhone, choosing not to trust blocks that computer’s access to the device’s content. Charging can usually continue without allowing data access, but device settings and accessories vary. If yours will not charge, unplug and use your own adapter or power bank rather than granting access just to get power.'),
                 ('Keep the risk in perspective', 'FCC, FBI, and TSA advisories recommend precautions around public USB charging. They are not evidence that a particular airport port is compromised. Choose the easy precaution without assuming that plugging in means your phone was hacked. If you already used a port, an unexpected prompt alone does not establish that data was taken.'),
             ],
             example='At a fictional airport gate, your battery is low. Choose an outlet with your own adapter or your power bank. Then handle a separate “Trust This Computer?” practice prompt from a public USB connection. The exercise never connects to a real device.',
             takeaway='Use your own charger and a wall outlet, a power bank, or a charge-only cable. Decline unexpected requests for data access.',
             question='A public USB connection asks “Trust This Computer?” You only need to charge. What is the best response?',
             options=['Trust it so charging can begin faster', 'Enter a passcode on the kiosk’s screen', 'Choose Don’t Trust; use your own power source if needed', 'Assume every file on your phone has already been stolen'], answer=2,
             explanation='Charging does not require trusting an unfamiliar computer with your content. Decline access; if charging does not work, disconnect and use your own adapter or power bank. A prompt alone does not prove compromise.',
             refs=['charging_fcc', 'charging_fbi', 'charging_tsa', 'charging_trust'],
             alternate=('Which setup gives you power without using the airport kiosk’s USB data connection?', ['A public USB port with your ordinary data cable', 'Your own adapter plugged into a wall outlet', 'Choosing Trust on the public port', 'Allowing file transfer before charging'], 1, 'Your own adapter in a wall outlet supplies power without a data connection to the kiosk. Your own power bank or a charge-only cable can also help.'),
             visual=('Need power? Keep data separate.', [('Own adapter + wall outlet', 'A power source without a kiosk data connection.'), ('Unexpected Trust / Allow prompt', 'Decline access. Switch power sources if needed.')], 'A possible USB data risk is a reason for a simple precaution, not a reason to panic.', 'Does a Trust prompt prove the connection has stolen something?', 'No. It asks for permission. Decline it on an unfamiliar public connection.')),
        dict(id='essentials-18', slug='fake-virus-alerts-and-tech-support-scams', title='Fake virus alerts',
             intro='Scary pop-up? Don’t call. A loud browser page can pretend to be a security warning. Its urgency is designed to push you into calling before you can think.',
             points=[
                 ('A phone number is a clue to stop', 'The FTC says real security pop-up warnings do not ask you to call a phone number. Scam pages imitate familiar brands, announce infections, display countdowns, and say not to close the window. A webpage claiming to have scanned your whole computer is not a trustworthy diagnosis. Do not click its buttons or use its number.'),
                 ('Close the browser, not a deal with the caller', 'Close the tab or browser using the browser’s own controls. If a fake page keeps you stuck, use Task Manager on Windows or Force Quit on a Mac to end the browser. This may lose unsaved browser work. Reopen without restoring the suspicious tabs, then open your real security app, update it, and run a scan.'),
                 ('Keep control of your computer and money', 'An unexpected support caller may ask you to install remote-access software and pay a “repair fee,” often by gift card. Do not give a stranger remote access or buy gift cards to fix an alleged infection. For help, independently contact a support provider you already trust. Do not use a number supplied by the alarming page.'),
                 ('Help without blame', 'Anyone can be targeted. The FBI’s 2025 IC3 report records especially high tech-support scam losses among adults 60 and older. A pause and a trusted second opinion can help. If you already gave access or paid, stop contact, seek trusted technical help, and contact your payment provider promptly. Report the scam to the FTC and IC3.'),
             ],
             example='In the Day 21 Short, a fake virus warning tells Leo to call a phone number, and Sam helps him recognize the scam. In Try, our clearly labeled training page says “VIRUS DETECTED,” asks you to call a fictional number, shows a fixed countdown, and tells you not to close it. Find three pressure tactics and simulate force-quitting the browser. Nothing in this exercise plays an alarm, makes a call, or closes your actual browser.',
             takeaway='Never call numbers in security pop-ups. Close the browser, force-quit if needed, and use your own security app. No remote access or gift-card payments to strangers.',
             question='A browser page says “VIRUS DETECTED,” gives a phone number, and will not let you close its tab. What should you do?',
             options=['Call the number before the countdown ends', 'Install the remote-access tool it recommends', 'Pay the repair fee with a gift card', 'Force-quit the stuck browser, then open your trusted security app'], answer=3,
             explanation='Use your operating system’s own tools to end a stuck browser. Avoid restoring the scam tab. Then update and scan with your real security software or seek help from a provider you choose independently.',
             refs=['tech_support_ftc', 'tech_support_ic3', 'tech_support_microsoft'],
             alternate=('An unexpected “support technician” wants remote access and gift cards. What is the right response?', ['Stop contact and seek help through a trusted, independent route', 'Let them connect, but hide the browser window', 'Send a small gift card first', 'Share your password so they can scan faster'], 0, 'Remote access and gift-card demands from an unexpected contact are warning signs. Do not let the alarming message supply the route you use to verify it.'),
             visual=('The page tries to choose your next move.', [('Pressure', 'An alarm or countdown pushes you to hurry.'), ('Control', 'A call can lead to remote access and payment demands.')], 'Close the page. Open your real security app or independently contact someone you trust.', 'Does the countdown mean you must call before time runs out?', 'No. It is pressure inside an untrusted webpage, not a deadline from your operating system.')),
        dict(id='essentials-19', slug='data-breach-and-credit-freeze', title='Freeze your credit',
             intro='Breach letter? Freeze your credit. If a data breach exposes your Social Security number, someone may try to apply for credit in your name. You can take practical steps without assuming fraud has already happened.',
             points=[
                 ('Put a freeze at all three bureaus', 'A credit freeze restricts access to your credit report, making it harder for a thief to open new credit. Request a security freeze separately at Equifax, Experian, and TransUnion through their official sites. One freeze does not automatically reach the other two. In the United States, federal law gives you the right to place or lift a credit freeze for free. A freeze does not lower your credit score. A paid “credit lock” is a different product.'),
                 ('Know its limits and how to thaw', 'A freeze helps when a lender needs your credit report for a new application. It does not stop misuse of existing accounts or every kind of identity theft. Before you apply for credit, ask which bureau the lender uses and temporarily lift that freeze. Follow the bureau’s process to restore the freeze after the agreed period.'),
                 ('Protect exposed accounts promptly', 'Change passwords that were exposed or reused, starting with important accounts such as email. Give each account its own password and enable multifactor authentication where available. A freeze cannot secure an account password. These steps can happen alongside freeze requests; do not delay securing an exposed account while waiting for a bureau.'),
                 ('Review and recover through official routes', 'Check your free reports at AnnualCreditReport.com for accounts you do not recognize. Review existing account statements, too. If you find identity theft, report it at IdentityTheft.gov for a recovery plan and dispute errors through the official process. Verify a breach notice with the organization independently before following links or handing over sensitive information.'),
             ],
             example='A fictional breach letter says Social Security numbers were exposed. Make a three-step plan, then simulate a freeze at each bureau. A fictional lender that needs the frozen report pauses a thief’s application. This shows one benefit of a freeze, not a promise that all fraud is impossible.',
             takeaway='Freeze at all three bureaus, change any reused or exposed passwords, and check your free credit reports. A freeze is free and does not lower your score.',
             question='After a breach exposes your SSN, what is a useful response?',
             options=['Pay for a credit lock because a free freeze hurts your score', 'Request free freezes at all three bureaus, secure exposed accounts, and review reports', 'Freeze one report and assume all three are covered', 'Freeze your reports and stop checking existing accounts'], answer=1,
             explanation='Contact each bureau separately for a free freeze. It restricts report access for new credit, does not affect your score, and can be temporarily lifted. Password changes and report checks address other parts of the risk.',
             refs=['freeze_ftc_2025', 'freeze_ftc_2018', 'freeze_ftc_details', 'freeze_recovery', 'freeze_reports'],
             alternate=('Your credit reports are frozen. Does that secure an existing account with an exposed password?', ['Yes, freezes change every password', 'Yes, existing card transactions are now blocked', 'No; change the password promptly and review the account', 'No, so there is no reason to freeze your reports'], 2, 'Freezes and account security address different risks. Secure exposed accounts and keep reviewing statements even while your credit reports are frozen.'),
             visual=('A freeze changes access to the report.', [('Without a freeze', 'A lender may obtain a report to assess a new application.'), ('With a freeze', 'Report access is restricted; a lender that needs it cannot proceed normally.')], 'Freeze all three reports. Existing accounts still need attention, and not every form of fraud uses a credit report.', 'Does a freeze lower your credit score?', 'No. Placing or lifting a freeze is free, and the freeze itself does not affect your score.')),
    ]
    for row in entries:
        lesson(row['id'], 'essentials', row['title'], row['intro'], row['points'], row['example'], row['takeaway'], row['question'], row['options'], row['answer'], row['explanation'], row['refs'])
        slugs[row['id']] = row['slug']
        q, opts, answer, explanation = row['alternate']
        practice[row['id']] = dict(question=q, options=opts, answer=answer, explanation=explanation)
        title, items, caption, question, answer = row['visual']
        visuals[row['id']] = dict(kind='compare', title=title, context=COMPANIONS[row['id']][1], items=items, caption=caption, question=question, answer=answer, headers=None)
    for path in paths:
        if path['id'] == 'essentials':
            path['topics'].extend(['Location privacy', 'Home Wi-Fi', 'Public charging', 'Tech-support scams', 'Credit freezes'])
