from pathlib import Path
import json
ROOT = Path(__file__).parent
sources = {
 'nist': {'title':'NIST Cybersecurity Framework', 'url':'https://www.nist.gov/cyberframework'},
 'cia': {'title':'NIST security terminology', 'url':'https://csrc.nist.gov/glossary/term/confidentiality'},
 'auth': {'title':'OWASP: Authentication', 'url':'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html'},
 'password_guidance': {'title':'NIST: How do I create a good password?', 'url':'https://www.nist.gov/cybersecurity-and-privacy/how-do-i-create-good-password'},
 'mfa_factors': {'title':'NIST: Authentication factors and phishing resistance', 'url':'https://pages.nist.gov/800-63-4/sp800-63b.html'},
 'phishing': {'title':'FTC: Recognize and avoid phishing', 'url':'https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams'},
 'dns': {'title':'Cloudflare: How DNS works', 'url':'https://www.cloudflare.com/learning/dns/what-is-dns/'},
 'network': {'title':'CISA: Layering network security through segmentation', 'url':'https://www.cisa.gov/sites/default/files/publications/layering-network-security-segmentation_infographic_508_0.pdf'},
 'tls': {'title':'MDN: Transport Layer Security', 'url':'https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security'},
 'cloud': {'title':'AWS: Shared responsibility model', 'url':'https://aws.amazon.com/compliance/shared-responsibility-model/'},
 'access': {'title':'OWASP: Authorization', 'url':'https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html'},
 'secrets': {'title':'OWASP: Secrets management', 'url':'https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html'},
 'logs': {'title':'OWASP: Logging', 'url':'https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html'},
 'mitre': {'title':'MITRE ATT&CK: Brute force', 'url':'https://attack.mitre.org/techniques/T1110/'},
 'ir': {'title':'NIST SP 800-61 Rev. 3: Incident response', 'url':'https://csrc.nist.gov/pubs/sp/800/61/r3/final'},
 'updates': {'title':'CISA: Software updates tip sheet', 'url':'https://www.cisa.gov/sites/default/files/2024-09/Secure-Our-World-Software-Updates-Tip-Sheet.pdf'},
 'backups': {'title':'CISA: StopRansomware guide', 'url':'https://www.cisa.gov/stopransomware/ransomware-guide'},
 'firewall': {'title':'Cloudflare: How firewalls work', 'url':'https://www.cloudflare.com/learning/security/what-is-a-firewall/'},
 'vpn': {'title':'NCSC: Virtual private networks', 'url':'https://www.ncsc.gov.uk/collection/device-security-guidance/infrastructure/virtual-private-networks'},
 'storage': {'title':'AWS: Blocking public access to S3 storage', 'url':'https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html'},
 'workloads': {'title':'AWS: Identity and access best practices', 'url':'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html'},
 'kev': {'title':'CISA: Known Exploited Vulnerabilities catalog', 'url':'https://www.cisa.gov/known-exploited-vulnerabilities-catalog'},
 'cvss': {'title':'FIRST: CVSS v4.0 user guide', 'url':'https://www.first.org/cvss/user-guide'},
}
paths = [
 {'id':'essentials','name':'Cybersecurity essentials','level':'Beginner','icon':'shield','color':'mint','label':'START WITH THE WHY','description':'Understand the threats, protect your accounts, and think like a defender.','outcome':'Explain the basics and make more informed everyday security decisions.','topics':['Security fundamentals','Identity','Phishing']},
 {'id':'networks','name':'Network foundations','level':'Beginner','icon':'network','color':'lilac','label':'CONNECT THE DOTS','description':'Make sense of DNS, network boundaries, and the connections behind the screen.','outcome':'Trace a connection and explain how boundaries and encryption protect it.','topics':['DNS','Segmentation','TLS']},
 {'id':'cloud','name':'Cloud security basics','level':'Intermediate','icon':'cloud','color':'peach','label':'BUILD ON YOUR BASICS','description':'Get clear on shared responsibility, access, and protecting cloud secrets.','outcome':'Identify who owns a security task and choose more appropriate cloud permissions.','topics':['Shared responsibility','Access','Secrets']},
 {'id':'soc','name':'SOC & incident response','level':'Intermediate','icon':'activity','color':'blue','label':'PUT YOUR DEFENDER HAT ON','description':'Read the signals, investigate an alert, and plan a thoughtful response.','outcome':'Separate observations from assumptions and outline an evidence-led response.','topics':['Logs','Alert triage','Response']},
]
lessons=[]
def lesson(id, path, title, intro, points, example, takeaway, question, options, answer, explanation, refs):
 lessons.append(dict(id=id,path=path,title=title,minutes=4,intro=intro,points=points,example=example,takeaway=takeaway,quiz=dict(question=question,options=options,answer=answer,explanation=explanation),sources=refs))
lesson('essentials-1','essentials','What are we actually protecting?',
 'Cybersecurity starts with what matters to people, not with a tool. A useful starting point is the CIA triad: confidentiality, integrity, and availability.',
 [['Confidentiality','Only authorized people and systems should see sensitive information.'],['Integrity','Information should not be changed or destroyed without authorization.'],['Availability','Authorized users should be able to access information and services when needed.']],
 'Imagine a school portal. Exposing student records affects confidentiality. Quietly changing grades affects integrity. An outage before assignment deadlines affects availability. One incident can affect more than one goal.',
 'Before choosing a control, ask what you need to protect and what failure would mean.',
 'A student’s grades are changed without permission. Which security goal is most directly affected?',
 ['Availability','Integrity','Confidentiality','Network speed'],1,
 'Integrity is about trustworthy information and protection from unauthorized changes. The portal can still be online while its records are wrong.',['cia','nist'])
lesson('essentials-2','essentials','Your identity is more than a password',
 'Authentication checks a claimed identity. Authorization decides what that identity may do. Logging in successfully should not automatically grant access to everything.',
 [['Avoid password reuse','Use a password manager to generate and store long, unique passwords. A breach of one account should not expose all your accounts.'],['Add another factor','Multifactor authentication combines distinct factor types, such as a password and a security key. Two knowledge-based secrets are not two distinct factors.'],['Protect recovery too','Recovery methods can bypass your usual sign-in. Treat recovery codes as secrets and never approve an unexpected authentication request.']],
 'Think of a building: an ID check establishes who you are. Your access badge determines which doors you can open.',
 'A verified identity still needs carefully limited permissions.',
 'Which example combines two different authentication factors?',
 ['A password and a security question','Two different passwords','A password and a hardware security key','A username and a password'],2,
 'A password is something you know. A hardware security key is something you have. A username is an identifier, not an authentication factor.',['auth','access','password_guidance','mfa_factors'])
lesson('essentials-3','essentials','Pause before the click',
 'Phishing uses a message to push you toward an unsafe action. A familiar name or polished design is not proof that a request is trustworthy.',
 [['Look beyond the display name','Check the actual sender and destination, not just the logo or the words on a button.'],['Notice the pressure','Threats, urgency, and unexpected requests for sensitive information are reasons to slow down.'],['Verify independently','Open a known app or use a trusted contact method instead of a link or number supplied in the message.']],
 'A fictional message says your Acme account closes in 15 minutes. The destination shown is acme-reset.example, not your usual company portal. That is a reason to verify, not a reason to rush.',
 'Pause, verify through a trusted route, and report suspicious messages.',
 'An unexpected email asks you to confirm your password immediately. What is the best first action?',
 ['Reply with your password','Open its link to investigate','Forward it to every coworker','Use a known contact or portal to verify the request'],3,
 'Verification should use a route you already trust, not information supplied by the suspicious message.',['phishing'])
lesson('networks-1','networks','From a name to a destination',
 'The Domain Name System, or DNS, helps applications find information associated with a domain name. A common use is resolving a website name to an IP address.',
 [['Names and addresses are different','A domain is a human-friendly name. An IP address identifies an endpoint in the network addressing system.'],['Resolvers do the lookup','A recursive resolver can ask other DNS servers for an answer, then cache that answer for a limited period.'],['A result is not a trust decision','Finding an address does not establish that a website or its content is safe.']],
 'You enter training.example. Your browser needs an address before connecting. A cached answer may save another lookup, but it does not tell you whether the training is legitimate.',
 'DNS helps you find a destination. It does not decide whether you should trust it.',
 'What is DNS commonly used for?',
 ['Encrypting every network packet','Finding an IP address associated with a domain','Approving a user’s permissions','Removing malicious attachments'],1,
 'DNS provides records associated with names, including address records. Encryption and access decisions are separate functions.',['dns'])
lesson('networks-2','networks','Give your network some boundaries',
 'A network boundary limits which systems may communicate. Segmentation groups systems into zones so that one compromised device does not automatically get a clear path to everything else.',
 [['Map the necessary conversations','Identify which application components really need to communicate.'],['Allow specific flows','Enforce rules appropriate to those needs instead of allowing every zone to reach every other zone.'],['Check the boundary','A diagram is not enforcement. Review the actual rules and test approved connections safely.']],
 'A fictional storefront needs a public web tier, an application tier, and a database. Visitors need the storefront, not direct access to the database. The design should reflect those different needs.',
 'Separate systems by purpose, then explicitly control the traffic between them.',
 'Which design best limits unnecessary database exposure?',
 ['Allow every internet address to reach the database','Put every system in one unrestricted zone','Allow only required application traffic into the database zone','Disable all application logging'],2,
 'A restricted database zone narrows the permitted communication paths. It complements, rather than replaces, identity controls and monitoring.',['network'])
lesson('networks-3','networks','What HTTPS does, and does not, mean',
 'HTTPS uses Transport Layer Security, or TLS, to protect a connection. TLS helps provide confidentiality, integrity, and authentication between communicating applications.',
 [['Protect data in transit','Encryption makes intercepted application data harder to read. Integrity protection helps detect tampering.'],['Validate the endpoint','A browser checks the server’s certificate for the requested hostname and other validity conditions.'],['Keep judging the content','A valid HTTPS connection can still lead to a dishonest website. Transport protection is not an endorsement.']],
 'A fictional scam site can have a valid certificate for its own domain. Your connection to that site may be encrypted while the request it makes is still fraudulent.',
 'HTTPS protects the connection. You still have to evaluate the destination and the request.',
 'A website uses HTTPS. What can you safely conclude?',
 ['Every claim on the site is accurate','The company has been independently vetted','The site cannot be used for phishing','The connection uses TLS; the content still needs scrutiny'],3,
 'TLS protects transport. It does not certify a company’s intentions or guarantee that a page is harmless.',['tls'])
lesson('cloud-1','cloud','Who is responsible for security in the cloud?',
 'The cloud provider secures the infrastructure that runs the service, and you secure your data, accounts, and the settings you control. Who handles operating system updates and application security depends on which service you use.',
 [['Start with the service','Responsibilities vary between infrastructure, managed platforms, and software services.'],['Make ownership explicit','For each task, identify who implements the control and who verifies it.'],['Do not outsource assumptions','A provider’s security capabilities do not automatically make every customer configuration safe.']],
 'For an AWS virtual machine, the provider operates the underlying infrastructure. The customer typically manages the guest operating system, its updates, and application configuration. A managed service shifts some of those tasks, but not all customer duties.',
 'Ask which party owns each specific control for the service you are actually using.',
 'For an ordinary customer-managed AWS EC2 instance, who normally patches the guest operating system?',
 ['The customer','The domain registrar','The internet provider','Nobody, because it is in the cloud'],0,
 'In this infrastructure-as-a-service example, guest operating system patching is a customer responsibility. Other service models can differ.',['cloud'])
lesson('cloud-2','cloud','Small permissions, smaller blast radius',
 'Least privilege means granting only the access needed for a task. It applies to people, services, and automated processes.',
 [['Separate identity from access','A signed-in user or service still needs an explicit authorization decision.'],['Scope permissions','Restrict allowed actions and resources instead of granting broad administrative access for convenience.'],['Review and remove','Permissions should change when responsibilities change. Deny access when no rule authorizes it.']],
 'A fictional reporting service needs to read one dataset. It does not need to delete datasets, manage users, or administer the entire environment.',
 'Ask: which identity needs which action on which resource?',
 'A reporting service only reads one dataset. Which access best fits least privilege?',
 ['Full administrative access','Read access to every dataset','Read access only to the required dataset','Permission to change everyone’s roles'],2,
 'Match the permitted action and resource to the actual task. Extra permissions expand what could go wrong.',['access'])
lesson('cloud-3','cloud','Keep secrets out of your code',
 'API keys, passwords, and private keys are secrets. Putting them in source code, screenshots, or logs creates additional ways for them to escape.',
 [['Use a managed secret store','Retrieve sensitive values through an approved secret-management system with access controls.'],['Limit their power and lifetime','Use narrowly scoped credentials and short-lived access where supported.'],['Treat exposure as a response task','Revoke or rotate an exposed credential, check for misuse, and address every place it was copied.']],
 'A fictional API key is committed to a shared repository. Removing the latest line of code is not enough: the key may remain in history or in someone’s copy. Revoke it and investigate usage.',
 'Deleting a leaked secret does not make the old credential safe again.',
 'An API key was published in a repository. What is the best response?',
 ['Rename the source file','Revoke or rotate the key and investigate its use','Only delete the latest copy','Wait to see whether the account breaks'],1,
 'An exposed secret may already have been copied. Invalidate it, replace it safely, and assess whether it was used.',['secrets'])
lesson('soc-1','soc','Read a log like an investigator',
 'Logs are observations about activity. Useful security events help you reconstruct what happened, but they need context and protection.',
 [['Capture meaningful context','Look for when, where, who, and what: timestamps, the system, the identity, the action, and the outcome.'],['Protect the record','Restrict access and guard against unauthorized changes. Logs can contain sensitive information.'],['Do not create another leak','Avoid recording passwords, access tokens, and other secrets. More data is not always better data.']],
 'A fictional record says “login failed.” A record that also includes the account, time zone, source, application, and result gives an investigator more useful context.',
 'Good evidence is relevant, interpretable, and protected.',
 'Which item should generally be excluded from application logs?',
 ['Event timestamp','Outcome of a login attempt','Application identifier','The user’s plaintext password'],3,
 'Logs should support an investigation without exposing secrets. Recording passwords creates an additional credential risk.',['logs'])
lesson('soc-2','soc','An alert is a starting point',
 'An alert describes something that deserves attention. It is not, by itself, proof of an intrusion. Investigators test explanations against the available evidence.',
 [['Describe the observation','Repeated authentication failures can be consistent with password guessing, but do not establish the cause alone.'],['Check supporting context','Review successful sign-ins, expected activity, account importance, and related events.'],['Separate facts from hypotheses','Write down what is observed, what is suspected, and what evidence would support or disprove it.']],
 'A fictional account has 18 failures, then a success from the same source. You would investigate whether the activity was expected and what happened after the successful sign-in, rather than immediately declaring either a breach or a false alarm.',
 'Treat patterns as leads. Let additional evidence shape the conclusion.',
 'An alert shows many failed logins followed by a success. What is the best interpretation?',
 ['It is definitely harmless','It deserves investigation with account and activity context','The entire network is certainly compromised','Delete the logs to stop the alert'],1,
 'The pattern is worth investigating. It is not enough on its own to confirm a compromise or dismiss one.',['mitre','logs'])
lesson('soc-3','soc','Respond with a plan, not a panic',
 'Incident response belongs inside broader cybersecurity risk management. NIST CSF 2.0 organizes outcomes under Govern, Identify, Protect, Detect, Respond, and Recover.',
 [['Prepare before an incident','Clarify roles, communication paths, important systems, and available evidence.'],['Respond deliberately','Assess the situation and coordinate actions that reduce harm while considering evidence and operational impact.'],['Recover and improve','Restore affected operations safely, then use what you learned to strengthen future preparation.']],
 'In a fictional exercise, a suspicious account accesses a sensitive system. The team follows its playbook, preserves relevant records, assesses scope, and coordinates containment with the system owner. Unplanned deletion could destroy evidence or interrupt essential work.',
 'Use an approved response process, communicate clearly, and learn from the outcome.',
 'Which response best supports a coordinated investigation?',
 ['Follow the response plan, preserve evidence, and coordinate containment','Immediately erase every affected device without consultation','Wait for all alerts to disappear','Post internal evidence publicly for advice'],0,
 'A planned response balances evidence, containment, and operational needs. The right containment action depends on the incident and your authority.',['ir','nist'])
lesson('essentials-4','essentials','Updates are part of your defenses',
 'A security update repairs a weakness in software. It cannot prevent every attack, but postponing a fix can leave a known opening in place. Make updates a routine rather than an emergency.',
 [['Use the trusted update route','Open the device settings, official app store, or the application’s own updater. A scary advertisement claiming you need a security fix is not a trusted update channel.'],['Make the routine easier','Enable automatic updates where appropriate. Check whether installation needs a restart; downloading an update is not always the last step.'],['Include the less visible software','Remember browsers, applications, and connected devices. On a work device, follow your organization’s update process and contact IT if it is blocked.']],
 'Your fictional laptop has downloaded a browser update, but the browser still asks to restart. You save your work, restart through the browser’s own update controls, and check that the update finished. Later, a webpage offers a different “urgent updater.” You close it instead of installing it.',
 'Get updates from a trusted source, and confirm they actually finish.',
 'A webpage says your browser is unsafe and offers an updater download. What should you do?',
 ['Install it because the page sounds urgent','Disable updates to stop the messages','Close the page and check the browser’s official updater','Share the download with coworkers first'],2,
 'A webpage can imitate an update warning. Use the software’s trusted update route and complete any required restart.',['updates'])
lesson('essentials-5','essentials','A backup is only useful if it restores',
 'A backup gives you another way to recover important information. The useful question is not just “Was something copied?” It is “Could I get the information back when I need it?”',
 [['Choose what matters','Identify important files and how much recent work you could afford to lose. Back up often enough for that need.'],['Keep a protected copy','Keep a backup offline or otherwise isolated from everyday changes. Protect sensitive backups with encryption and carefully controlled access.'],['Practice a small restore','Restore a sample into a separate location and check its contents. Avoid overwriting your working files during a test.']],
 'In a fictional design studio, deleting a shared folder also removes it from every synchronized laptop. A separate, protected backup lets the team restore an earlier copy. A restore test had already shown the team how to recover the files and open them.',
 'A successful copy is encouraging. A successful restore is stronger evidence.',
 'Which check gives the best evidence that a backup can help you recover?',
 ['Restore a sample separately and verify its contents','See that the backup folder has a reassuring name','Store the only backup beside the working files with the same access','Assume synchronization keeps every deleted file forever'],0,
 'Restoring and checking a sample tests whether the recovery process works. A protected backup also reduces the chance that one incident affects every copy.',['backups'])
lesson('networks-4','networks','Read a firewall rule as a sentence',
 'A firewall controls traffic according to rules. Reading a rule is easier when you turn it into a sentence: allow this source to reach that destination using this protocol and port.',
 [['Identify both ends','The source starts the conversation; the destination receives it. Decide which systems actually need to communicate.'],['Name the service','A network port is a numbered communication endpoint, not a physical socket. A rule can distinguish traffic by protocol and port.'],['Keep the permission specific','A broad rule can permit unnecessary connections. Allow the required flow, document its purpose, and review it when the application changes.']],
 'A fictional app server at 192.0.2.10 needs to reach its database at 192.0.2.20 on TCP port 5432. A rule allowing that exact flow is narrower than allowing every source to every database port. These addresses are examples, not systems to connect to.',
 'Read the source, destination, protocol, port, and action together.',
 'Only the app server needs the database on TCP 5432. Which rule best matches that need?',
 ['Allow all sources to every database port','Allow the app server to the database on TCP 5432','Allow every internet address to the database','Allow the app server to all destinations on every port'],1,
 'The specific rule matches the required conversation. It still needs correct enforcement, database authentication, and other appropriate safeguards.',['firewall','network'])
lesson('networks-5','networks','Know where your VPN tunnel ends',
 'A virtual private network, or VPN, can protect traffic between your device and a VPN gateway. That tunnel has endpoints and a scope. It does not make every destination trustworthy.',
 [['Ask which traffic uses it','Some configurations route all traffic through the tunnel. Split tunneling sends only selected traffic through it. Follow the organization’s approved configuration.'],['Keep other protections','A VPN does not replace HTTPS, careful sign-in decisions, or device updates. A protected route can still carry a request to a deceptive page.'],['Use the approved service','The gateway is part of your trust decision. For work, use the supplied client and contact support if the expected connection fails.']],
 'At a conference, a fictional employee connects to the company VPN and opens a message claiming to be payroll. The tunnel protects the configured connection to the company gateway. It does not prove that the message or the page asking for a password came from payroll.',
 'A tunnel protects a route. You still need to verify the request.',
 'You are connected to a company VPN. What is still necessary?',
 ['Assume every email link is approved','Disable HTTPS because the tunnel replaces it everywhere','Approve unexpected sign-in prompts','Verify suspicious requests through a trusted channel'],3,
 'The VPN does not establish that a message or website is legitimate. Its protection applies to the traffic and endpoints covered by its configuration.',['vpn','tls'])
lesson('cloud-4','cloud','Keep cloud files private on purpose',
 'Uploading a file and deciding who can read it are separate tasks. Cloud storage needs deliberate access rules, especially when private records and public website assets live nearby.',
 [['Classify before sharing','Decide whether the content is public, internal, or restricted before choosing its audience. A hard-to-guess file name is not an access control.'],['Use available guardrails','For example, Amazon S3 Block Public Access can prevent public permissions at supported levels. A private bucket should not need a public-read policy just to serve an authorized application.'],['Verify the effective access','Review the policies and guardrails together. Test the intended access safely, including that an unauthorized identity is denied.']],
 'A fictional team stores public course thumbnails and private learner exports. Instead of making the export bucket public to fix a download error, the team checks the application’s permissions. Only the intended service receives the access it needs.',
 'Fix access for the intended audience without widening it to everyone.',
 'An authorized app cannot read a private export. What is the best next step?',
 ['Publish the entire bucket so the error disappears','Rename the file to an unpredictable name and make it public','Review the app’s permissions while keeping public access blocked','Remove the access logs to reduce noise'],2,
 'Investigate the intended identity and its effective permissions. Making unrelated private data public solves the wrong problem.',['storage','access'])
lesson('cloud-5','cloud','Give applications their own identity',
 'An application may need cloud access even when no person is signing in. A workload identity gives that application its own permissions instead of borrowing a developer’s credentials.',
 [['Separate the actors','Use an identity for the service so its permissions and activity can be managed independently of a person’s account.'],['Prefer temporary credentials','Where supported, use roles or workload identity mechanisms that issue short-lived credentials. Avoid embedding a personal access key in a deployment.'],['Limit both trust and permissions','Specify which workload may use the identity, and what that identity may do. Temporary credentials can still be too powerful if their permissions are broad.']],
 'A fictional nightly report job needs to read one storage location and write one output. The team assigns a narrowly scoped role to the job. When a developer leaves, the job does not depend on that developer’s personal key. Its access can be reviewed separately.',
 'Give the workload an identity, a limited job, and a limited permission set.',
 'Which design best fits a recurring cloud reporting job?',
 ['A workload role with temporary credentials and only the required permissions','A developer’s personal administrator key stored in the script','One permanent administrator key shared by every application','Temporary credentials with unrestricted administration for convenience'],0,
 'Temporary credentials reduce long-lived secret handling. A dedicated role with scoped permissions also limits what the job can access.',['workloads','secrets'])
lesson('soc-4','soc','Build a timeline you can explain',
 'A timeline connects observations from different systems. Before sorting events, check whether their timestamps mean the same thing. A precise-looking time can still be misleading.',
 [['Keep the original record','Preserve the source, original timestamp, time zone, and relevant event details. Work from copies under the organization’s evidence-handling process.'],['Compare like with like','Normalize times for comparison, such as to UTC, while retaining originals. Note clock differences, missing records, and uncertainty rather than hiding them.'],['Connect without overclaiming','Use account, session, and event context to investigate relationships. Two events close together in time do not automatically share a cause.']],
 'A fictional app records an export at 10:02 UTC. A sign-in record says 05:01 with an explicit UTC−05:00 offset. That sign-in corresponds to 10:01 UTC, one minute before the export. The order is consistent with a connection, but you still need account and session evidence to support it.',
 'A useful timeline shows what happened, where the record came from, and what remains uncertain.',
 'Two logs use different time zones. What should you do before comparing their sequence?',
 ['Sort the displayed clock times and ignore the zones','Normalize the times while retaining the originals and noting clock uncertainty','Change the original evidence to make the times match','Assume the event with the larger hour happened later'],1,
 'Comparable timestamps help establish sequence. Keeping originals and uncertainty makes that interpretation reviewable. Sequence alone does not prove causation.',['logs','ir'])
lesson('soc-5','soc','Decide what needs fixing first',
 'A vulnerability is a weakness; an exploit uses a weakness. When several findings compete for attention, a severity number is useful context, but it is not the whole priority decision.',
 [['Confirm the finding applies','Check the affected product, version, and configuration. A scanner result needs validation against the asset before planning a fix.'],['Add threat and business context','Consider exposure, evidence of exploitation, the system’s importance, and existing safeguards. CISA’s Known Exploited Vulnerabilities catalog is one input, not a list of every risk.'],['Assign and verify the work','Coordinate with the system owner, document the fix or mitigation, and check that it worked. Track unresolved risk rather than treating an assigned ticket as a completed repair.']],
 'In a fictional queue, a public gateway has an applicable vulnerability known to be exploited. A separate finding has a higher base severity score but affects an isolated training machine. The gateway may deserve earlier action after checking the surrounding facts and the response policy.',
 'Prioritize the risk to your environment, then verify the result.',
 'Which approach gives the strongest basis for prioritizing vulnerability work?',
 ['Always fix the highest number first, without checking context','Ignore every issue absent from the KEV catalog','Close each finding as soon as a ticket has an owner','Combine applicability, exploitation, exposure, impact, and safeguards'],3,
 'Severity helps describe a weakness. Environment and threat context help determine urgency; the final repair still needs verification.',['kev','cvss'])

# Keep the existing lesson IDs and order within each path stable as it grows.
lessons.sort(key=lambda item: (next(i for i,p in enumerate(paths) if p['id']==item['path']), int(item['id'].rsplit('-',1)[1])))
paths[0]['topics'] += ['Software updates','Backups']
paths[1]['topics'] += ['Firewalls','VPNs']
paths[2]['topics'] += ['Private storage','Workload identities']
paths[3]['topics'] += ['Timelines','Vulnerability priorities']

# Concise, original definitions. Append cards to preserve saved term IDs.
flashcards = [
 ('Confidentiality','Keeping information accessible only to authorized people or systems.','essentials-1'),
 ('Integrity','Protecting information against unauthorized change or destruction.','essentials-1'),
 ('Availability','Keeping information and services accessible to authorized users when needed.','essentials-1'),
 ('Authentication','Checking that a claimed identity is valid.','essentials-2'),
 ('Authorization','Deciding what an identity may access or do.','cloud-2'),
 ('Multifactor authentication','Using more than one distinct type of authentication factor.','essentials-2'),
 ('Phishing','A deceptive message that tries to get you to take an unsafe action or share sensitive information.','essentials-3'),
 ('Independent verification','Checking a request through a contact method or application you already trust.','essentials-3'),
 ('DNS','A distributed system for finding records associated with domain names, including IP addresses.','networks-1'),
 ('DNS caching','Temporarily keeping a DNS answer so it can be reused without repeating the full lookup.','networks-1'),
 ('Segmentation','Dividing a network into zones and controlling the traffic between them.','networks-2'),
 ('Defense in depth','Using complementary safeguards so one failed layer is not the only barrier.','networks-2'),
 ('TLS','A protocol that protects application communications in transit.','networks-3'),
 ('HTTPS','HTTP carried over a TLS-protected connection.','networks-3'),
 ('Shared responsibility','The division of security duties between a cloud provider and its customer.','cloud-1'),
 ('Least privilege','Giving an identity only the access required for its task.','cloud-2'),
 ('Deny by default','Rejecting an access request unless an applicable rule explicitly authorizes it.','cloud-2'),
 ('Secret','A sensitive credential or key that must not be exposed to unauthorized parties.','cloud-3'),
 ('Credential rotation','Replacing a credential with a new one and invalidating the previous credential as appropriate.','cloud-3'),
 ('Security event','An observable activity or change relevant to the security of a system.','soc-1'),
 ('Alert triage','Reviewing and prioritizing an alert using supporting context.','soc-2'),
 ('Password guessing','Trying candidate passwords to gain access to an account.','soc-2'),
 ('Containment','Coordinated action to limit an incident’s scope or impact.','soc-3'),
 ('Recovery','Restoring affected systems or services to acceptable operation after an incident.','soc-3'),
 ('Security update','A software change that fixes one or more security weaknesses.','essentials-4'),
 ('Trusted update channel','The official mechanism used to obtain an application or device update.','essentials-4'),
 ('Backup','A separate copy of information kept so it can be recovered.','essentials-5'),
 ('Restore test','A check that backed-up information can be recovered and used.','essentials-5'),
 ('Firewall','A control that permits or blocks network traffic according to rules.','networks-4'),
 ('Network port','A numbered endpoint used to distinguish communications for a transport protocol.','networks-4'),
 ('VPN','A virtual private network that protects communications across a configured tunnel.','networks-5'),
 ('Split tunneling','Routing selected traffic through a VPN while other traffic takes a different route.','networks-5'),
 ('Public access','Access available to an unrestricted audience rather than only specified identities.','cloud-4'),
 ('Effective permissions','The access that actually results when applicable policies and restrictions are evaluated.','cloud-4'),
 ('Workload identity','An identity used by an application or automated service to obtain access.','cloud-5'),
 ('Temporary credentials','Credentials that expire after a limited lifetime.','cloud-5'),
 ('Event timeline','An ordered account of observations that retains their sources and timing context.','soc-4'),
 ('Clock skew','A difference between clocks that can make event ordering uncertain.','soc-4'),
 ('Vulnerability','A weakness that may be exploited to affect a system’s security.','soc-5'),
 ('Remediation','Work that corrects a security issue, followed by verification that the correction worked.','soc-5'),
]
from build_pages import SLUGS, generate
from build_site_pages import finalize_pages
from practice_content import PRACTICE
from career_content import extend, FOUNDATION
from career_activities import EXERCISES, PROJECTS
extend(paths, lessons, sources, SLUGS)
from lesson_visuals import VISUALS, render
from expanded_content import extend as expand_lessons
from lesson_motion import render as render_motion, SCENES
from career_expansion import extend as expand_careers
from lesson_videos import render as render_videos
from lesson_clips import render as render_clips
from lesson_expansion_october import extend as expand_october
from foundation_expansion import extend as expand_foundations, render_lab, LAB_IDS
from day9_content import extend as expand_day9
from day12_content import extend as expand_day12
from day13_content import extend as expand_day13
from day15_content import extend as expand_day15
from day16_content import extend as expand_day16
from day19_content import extend as expand_day19
from everyday_safety_content import extend as expand_safety, render_lab as render_safety_lab, render_recap
from campaign_content import extend as expand_campaign
from visual_lessons_content import extend as expand_visual_lessons
from visual_lessons_ui import render_lab as render_visual_lab, teaser as visual_teaser, assets as visual_assets
from tech_warning_signs import extend as expand_signs, render_practice as render_sign_practice, render_recap as render_sign_recap
from solo_business_content import LESSONS as SOLO_LESSONS, extend as expand_solo_business, recap as solo_recap
from solo_business_exercises import render as render_solo_exercise
expand_lessons(lesson, paths, sources, SLUGS, PRACTICE, VISUALS)
expand_careers(lesson, paths, sources, SLUGS, PRACTICE, VISUALS, SCENES)
expand_october(lesson, paths, sources, SLUGS, PRACTICE, VISUALS)
expand_foundations(lesson, paths, sources, SLUGS, PRACTICE, VISUALS, SCENES)
expand_day9(lesson, paths, sources, SLUGS, PRACTICE, VISUALS, SCENES)
expand_day12(lesson, paths, sources, SLUGS, PRACTICE, VISUALS, SCENES)
expand_day13(lesson, paths, sources, SLUGS, PRACTICE, VISUALS, SCENES)
expand_day15(lesson, paths, sources, SLUGS, PRACTICE, VISUALS, SCENES)
expand_day16(lesson, paths, sources, SLUGS, PRACTICE, VISUALS, SCENES)
expand_safety(lesson, paths, sources, SLUGS, PRACTICE, VISUALS)
expand_day19(lesson, paths, sources, SLUGS, PRACTICE, VISUALS)
expand_campaign(lesson, lessons, paths, sources, SLUGS, PRACTICE, VISUALS)
expand_visual_lessons(lesson, paths, sources, SLUGS, PRACTICE, VISUALS)
expand_signs(lesson, sources, SLUGS, PRACTICE, VISUALS)
expand_solo_business(lesson, paths, sources, SLUGS, PRACTICE, VISUALS)
# Append only: existing term IDs remain compatible with saved progress.
flashcards += [
 ('Operating system','Software that manages a computer’s resources and provides services and access boundaries for applications.','systems-1'),
 ('Working directory','The current folder from which a command resolves relative paths.','systems-2'),
 ('Absolute path','A location written from the file-system root, such as /home/learner/cases.','systems-2'),
 ('File permissions','Rules governing actions such as reading, writing, and executing a file.','systems-3'),
 ('Process','A running instance of a program, with an identity and allocated resources.','systems-4'),
 ('Command argument','A value supplied to a command, such as the file name in cat brief.txt.','systems-5'),
 ('Log filtering','Selecting records that match a condition; related context may remain outside the result.','systems-6'),
 ('HTTP request','A message asking a server for a resource or operation.','web-1'),
 ('HTTP status code','A numeric code describing the outcome of an HTTP request.','web-2'),
 ('Session','State that lets a service associate later requests with an established interaction, such as a sign-in.','web-3'),
 ('API','An interface through which software requests data or operations from other software.','web-4'),
 ('Input validation','Checking received data against rules for the expected format and meaning.','web-6'),
]
lessons.sort(key=lambda item: (next(i for i,p in enumerate(paths) if p["id"]==item["path"]), int(item["id"].rsplit("-",1)[1])))
lessons_by_id = {item['id']: item for item in lessons}
for item in lessons:
 if item['id'] in LAB_IDS:
  item['labHtml'] = render_lab(item['id'])
  item['minutes'] = 6
 if item['id'] in PRACTICE: item['practice'] = PRACTICE[item['id']]
 if safety_lab := render_safety_lab(item['id']):
  item['labHtml'] = safety_lab
  item['recapHtml'] = render_recap(item['id'])
 if sign_practice := render_sign_practice(item['id']):
  item['labHtml'] = sign_practice
  item['recapHtml'] = render_sign_recap(item['id'], lessons_by_id, SLUGS)
 if item['id'] in SOLO_LESSONS:
  item['labHtml'] = render_solo_exercise(item['id'])
  item['recapHtml'] = solo_recap(item['id'])
 item['visualHtml'] = render(item['id'], VISUALS[item['id']])
 if visual_lab := render_visual_lab(item['id']):
  item['labHtml'] = visual_lab
  item['visualTeaserHtml'] = visual_teaser(item['id'])
  item['interactiveVisual'] = True
  item['visualAssetsHtml'] = visual_assets(item['id'])
 # The hands-on lab replaces the older playback-only sequence for these topics.
 item['motionHtml'] = '' if item.get('interactiveVisual') else render_motion(item['id'])
 item['videoHtml'] = render_videos(item['id'])
 item['lessonClipHtml'] = render_clips(item['id'])
 item['url'] = '/lessons/' + SLUGS[item['id']] + '/'
data = dict(version=1,foundation=FOUNDATION,exercises=EXERCISES,projects=PROJECTS,paths=paths,lessons=lessons,sources=sources,flashcards=[dict(id=f'term-{i+1}',term=t,definition=d,lesson=l) for i,(t,d,l) in enumerate(flashcards)])
# Keep grading data in the Worker. The browser gets questions and choices only.
answer_keys = {}
for item in lessons:
 answer_keys[item['id']] = {}
 for kind in ('quiz', 'practice'):
  if kind in item:
   question = item[kind]
   answer_keys[item['id']][kind] = dict(
       answer=question.pop('answer'), explanation=question.pop('explanation'), count=len(question['options']))
(ROOT/'quiz-answer-data.mjs').write_text(
    '// Generated by build_content.py. Server only.\nexport default '
    + json.dumps(answer_keys, ensure_ascii=False, indent=2) + ';\n')
(ROOT/'dist/assets/content.js').write_text('/* Generated by build_content.py. Edit that source to expand the curriculum. */\nwindow.MYCT_DATA = '+json.dumps(data,ensure_ascii=False,indent=2)+';\n')
print(f'Created {len(paths)} paths, {len(lessons)} lessons, {len(flashcards)} flashcards.')
generate(data, ROOT)
finalize_pages(ROOT)
