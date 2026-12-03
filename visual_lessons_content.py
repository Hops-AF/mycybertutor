"""Short visual lessons with fictional examples and primary-source references."""


def extend(lesson, paths, sources, slugs, practice, visuals):
    for path in paths:
        path['topics'] += {'networks': ['Email authentication', 'SPF', 'DKIM', 'DMARC'],
                           'systems': ['Digital signatures', 'Publisher trust', 'Public keys'],
                           'web': ['Connected apps', 'OAuth', 'Access tokens', 'Permission scopes']}.get(path['id'], [])
    sources.update({
        'email_spf_standard': {
            'title': 'IETF: Sender Policy Framework (SPF)',
            'url': 'https://www.rfc-editor.org/rfc/rfc7208.html',
        },
        'email_dkim_standard': {
            'title': 'IETF: DomainKeys Identified Mail (DKIM)',
            'url': 'https://www.rfc-editor.org/rfc/rfc6376.html',
        },
        'email_dmarc_alignment': {
            'title': 'IETF: DMARC and domain alignment (RFC 9989)',
            'url': 'https://www.rfc-editor.org/rfc/rfc9989.html',
        },
        'signature_standard': {
            'title': 'NIST: Digital Signature Standard',
            'url': 'https://csrc.nist.gov/pubs/fips/186-5/final',
        },
        'signature_keys': {
            'title': 'Microsoft: How digital signatures are verified',
            'url': 'https://learn.microsoft.com/en-us/windows/win32/seccrypto/digital-signatures',
        },
        'signature_publisher': {
            'title': 'Microsoft: Verify the publisher, even when a file is signed',
            'url': 'https://learn.microsoft.com/en-us/windows-server/remote/remote-desktop-services/remotepc/understanding-security-warnings',
        },
        'oauth_framework': {
            'title': 'IETF: OAuth 2.0 authorization framework',
            'url': 'https://www.rfc-editor.org/rfc/rfc6749.html',
        },
        'oauth_revocation': {
            'title': 'IETF: OAuth 2.0 token revocation',
            'url': 'https://www.rfc-editor.org/rfc/rfc7009.html',
        },
        'connected_apps_review': {
            'title': 'Google Account Help: Review and remove connected-app access',
            'url': 'https://support.google.com/accounts/answer/13533235',
        },
        'connected_apps_data': {
            'title': 'Google Account Help: What happens to shared account data',
            'url': 'https://support.google.com/accounts/answer/14013600',
        },
    })

    def add(id, title, slug, intro, points, example, takeaway, question, options,
            answer, explanation, refs, review, diagram):
        lesson(id, id.rsplit('-', 1)[0], title, intro, points, example,
               takeaway, question, options, answer, explanation, refs)
        slugs[id] = slug
        practice[id] = dict(question=review[0], options=review[1],
                            answer=review[2], explanation=review[3])
        kind, heading, context, items, headers = diagram
        visuals[id] = dict(kind=kind, title=heading, context=context, items=items,
                           headers=headers, caption=takeaway, question=question,
                           answer=explanation)

    add(
        'networks-8', 'Follow an email through its trust checks',
        'email-authentication-spf-dkim-dmarc',
        'An inbox can show a familiar sender name even when the message came from somewhere else. Email authentication checks domains and signatures behind the scenes. Seeing what each check actually measures helps you avoid treating a passing result as a safety certificate.',
        [
            ('SPF checks the sending route',
             'Sender Policy Framework (SPF) asks whether the sending server is allowed to use the envelope-sender domain. The envelope sender is the return address used by mail systems, often shown as Return-Path. It can differ from the From address you see in your inbox.'),
            ('DKIM checks a domain signature',
             'DomainKeys Identified Mail (DKIM) verifies a signature using a public key published by the signing domain. The signature covers selected message headers and body content. A valid result ties the signed content to that domain; it does not establish that the request is honest.'),
            ('DMARC connects a passing check to From',
             'Domain-based Message Authentication, Reporting, and Conformance (DMARC) passes when either SPF or DKIM passes and its domain aligns with the visible From domain. Alignment means a permitted domain match, not a similar-looking name. Domain owners also publish a policy for failures. Receivers still make delivery decisions.'),
        ],
        'Harbor Books uses harbor.example. A message from harbor-help.example passes authentication for harbor-help.example. Those results do not turn it into Harbor Books. A different case has a valid DKIM signature for harbor.example but a failed SPF check after forwarding; aligned DKIM can still let DMARC pass. Our practice uses exact domain matches so you can see the relationship clearly.',
        'Read the domain and the request. A passing mail check is useful evidence, not a verdict that a message is safe.',
        'SPF fails, but DKIM passes with a signing domain aligned to the visible From domain. What is the DMARC result?',
        ['Fail, because both checks must pass',
         'Pass, because one passing and aligned method is enough',
         'Pass only if the display name is familiar',
         'The message is guaranteed safe to act on'],
        1,
        'DMARC needs a passing, aligned SPF result or a passing, aligned DKIM result. This result concerns domain authentication; it does not approve the message content.',
        ['email_spf_standard', 'email_dkim_standard', 'email_dmarc_alignment'],
        ('An urgent invoice from harbor-help.example passes DMARC. You normally use harbor.example. What should you do?',
         ['Pay it because DMARC passed', 'Treat the similar spelling as a domain match',
          'Verify the invoice through a known Harbor Books contact', 'Disable mail authentication'],
         2,
         'A different domain can authenticate its own mail. Verify the unexpected request independently; a pass does not establish the claimed relationship to Harbor Books.'),
        ('flow', 'Three checks. Three different questions.',
         'A simplified receiving mail server checks an incoming message.',
         [('SPF: sending route', 'Is this server authorized for the envelope-sender domain?'),
          ('DKIM: signed content', 'Does the signature verify under the signing domain’s public key?'),
          ('DMARC: domain relationship', 'Does at least one passing method align with the visible From domain?')],
         None),
    )

    add(
        'systems-7', 'Check the signature. Check the signer.',
        'digital-signatures-and-trust',
        'A digital signature links specific data to a signing key. It can help reveal changes and verify a publisher, but it is not a malware scan or an endorsement. Think of two questions: does this signature verify, and do I trust the identity behind that key?',
        [
            ('Follow the two keys',
             'The signer creates a signature with a private key and keeps that key secret. A verifier checks the signature with the corresponding public key. This is different from drawing a signature image onto a document.'),
            ('Keep the signed content intact',
             'Changing the data covered by a signature makes the old signature fail verification. A failure tells you the check did not succeed; investigate the cause instead of assuming every failure proves an attack. Signing alone does not hide the contents.'),
            ('Verify the publisher as well',
             'A public key must be reliably associated with the publisher you expect, for example through a properly validated certificate. Someone else can sign their own file successfully. Even a valid signature from the expected publisher does not guarantee harmless software or truthful content.'),
        ],
        'A fictional Harbor Books payment note says “Pay Harbor Books $40” and is signed with Harbor’s key. Keeping the signature but changing the amount to $4000 breaks that match. A stranger could instead sign a new note with their own key. That signature might verify with their key, but it would not become Harbor’s signature.',
        'Check the signed data, the verification result, and the expected publisher. A valid signature is one piece of the trust decision.',
        'A file has a valid digital signature, but the signer is an unfamiliar publisher. What can you conclude?',
        ['The file is harmless because it is signed',
         'It must be from the publisher you expected',
         'Its contents are encrypted and unreadable',
         'The signature can verify while publisher trust and file safety remain unresolved'],
        3,
        'Signature verification checks the signed data against a key. You still need a trustworthy link from that key to the expected publisher, and you still need to assess the file and its source.',
        ['signature_standard', 'signature_keys', 'signature_publisher'],
        ('You change a signed document’s payment amount but keep its original signature. What should happen when the changed content is verified?',
         ['The old signature should fail for the changed content',
          'The signature automatically updates to approve the change',
          'The public key becomes private',
          'The changed payment is automatically safe'],
         0,
         'The old signature was made for different content. Editing the covered data does not give you a new valid signature from the original signer.'),
        ('flow', 'A signature takes two checks',
         'Illustration only. No real document or signing key is uploaded.',
         [('Sign', 'The publisher uses a private key to sign specific content.'),
          ('Verify', 'Use the matching public key to check that content and signature.'),
          ('Assess trust', 'Confirm the expected publisher and evaluate the file’s purpose and source.')],
         None),
    )

    add(
        'web-7', 'See what a connected app can reach',
        'connected-apps-and-oauth-access',
        'Connecting an app can give it ongoing access to part of another account. OAuth 2.0 is an authorization framework that makes this possible using access tokens. You can grant an app a useful ability without handing it your account password, so the permission screen deserves your attention.',
        [
            ('Read the action and the data',
             'A permission scope describes requested access, such as reading a calendar or sending email. Compare both the action and the resource with the job you want done. If unnecessary access cannot be removed, cancel and choose another approach. Broad access is a reason to review, not proof that an app is malicious.'),
            ('Separate access from the open tab',
             'An access token lets an app make authorized requests. Some services also issue a refresh token that can obtain new access tokens. Closing a tab or signing out is not a reliable way to revoke a separate app grant; behavior depends on the service.'),
            ('Review and remove deliberately',
             'Use the account provider’s connected-app settings to inspect permissions and remove access you no longer need. Check the connection type: sign-in and access to account data are different capabilities. Revoking access does not erase copies the app already kept; follow its data-deletion process separately. At work, follow your organization’s process.'),
        ],
        'The fictional Study Planner app only needs to display your calendar. You compare calendar-read access with extra requests to read contacts and change events, then remove the unnecessary permissions. Later, you stop using the app. Closing its tab leaves the separate grant in place in this example; removing the app’s access in account settings ends future authorized reads once the revocation takes effect.',
        'Match the permission to the task, review connected apps, and remove unused grants. Revoking access and deleting copied data are separate steps.',
        'You no longer use a connected calendar app. Which action directly addresses its ongoing access to your account?',
        ['Only close the browser tab',
         'Review the grant in your account’s connected-app settings and remove its access',
         'Change your desktop wallpaper',
         'Assume deleting the shortcut revokes its permissions'],
        1,
        'Use the account provider’s access controls to revoke the grant. Some changes take time to propagate. Removing access may stop app features, and it does not erase previously copied data.',
        ['oauth_framework', 'oauth_revocation', 'connected_apps_review', 'connected_apps_data'],
        ('After you revoke an app’s access, what happens to data it previously copied to its own service?',
         ['Every copy is guaranteed to disappear immediately',
          'It is automatically returned to your browser',
          'It may remain; check the app’s deletion process and policy',
          'It becomes public automatically'],
         2,
         'Revocation controls future authorized access. Data already held by the app is a separate issue, so review its retention and deletion options.'),
        ('flow', 'Follow the permission, not the window',
         'Example: a calendar app has a grant to read calendar events.',
         [('Permission granted', 'The provider allows the app a defined action on account data.'),
          ('Token used', 'The app presents an access token; the provider checks the request.'),
          ('Grant removed', 'Revocation ends the authorized connection; existing copies need separate handling.')],
         None),
    )
    visuals['web-7']['caption'] = 'The provider checks the grant when the app requests calendar events.'
