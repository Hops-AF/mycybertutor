"""Accessible teaching diagrams. Authored examples, not screenshots of real systems."""
from html import escape as e
VISUALS={}
# These tables can use the adjacent heading as their accessible name.
TABLE_HEADING_LABELS = {
 'iam-career-2', 'iam-career-3', 'cloud-2', 'systems-4', 'networks-4',
 'web-2', 'soc-career-4', 'essentials-26',
}
def add(id,kind,title,context,items,caption,question,answer,headers=None):
 VISUALS[id]=dict(kind=kind,title=title,context=context,items=items,caption=caption,question=question,answer=answer,headers=headers)

add('essentials-1','pillars','One portal. Three things to protect.','Imagine a school portal with grades and assignments.',[
 ('C','Confidentiality','Student records stay visible only to authorized people.'),('I','Integrity','Grades stay accurate and changes require authorization.'),('A','Availability','Students can reach assignments when they need them.')],
 'The same incident can affect more than one security goal.','The portal is online, but someone changed a grade without permission. Which goal is affected?','Integrity. Being online does not establish that the information is trustworthy.')
add('essentials-2','flow','Two different questions at the door','A building makes the distinction easier to see.',[
 ('Authentication','Check the person’s identity: “Who are you?”'),('Authorization','Check the badge permissions: “Which doors may you open?”'),('Allowed access','Open only the doors approved for that role.')],
 'A successful identity check does not grant access to every room.','Someone passes the identity check. Can they now open every door?','No. Authentication establishes the claimed identity; authorization still limits which doors that identity may open.')
add('essentials-3','evidence','Read past the familiar name','Fictional email to a learner at acme.example.',[
 ('Display name','IT Support','A name or logo can be copied.'),('Actual sender','help@acme-reset.example','A different domain deserves scrutiny.'),('Pressure','Your account closes in 15 minutes','Urgency pushes you to skip verification.'),('Displayed destination','acme-reset.example/verify','Use the known portal instead. This example is not a link.')],
 'These clues justify a pause and independent verification. They do not require opening the destination.','Where should you verify the request?','Use a known app, bookmark, or trusted IT contact. The suspicious message should not supply its own proof.')
add('essentials-4','flow','An update is a process, not a download','Example: your browser says a restart is required.',[
 ('Get it safely','Use settings, the official store, or the built-in updater.'),('Install / restart','Save your work and complete the required installation steps.'),('Verify','Check the update status or installed version.')],
 'On a managed work device, follow the organization’s update process.','A webpage offers an “urgent updater.” Where does that fit?','It is not the trusted starting point. Close it and check the official update route.')
add('essentials-5','compare','Synchronization and recovery solve different problems','Example: a shared project folder is accidentally deleted.',[
 ('Synchronized copies','The deletion may spread to every connected device. Copies that mirror changes may mirror mistakes too.'),('Protected backup','A separate, protected recovery copy can restore an earlier state. Test a sample in a separate location.')],
 'Some sync services offer version history, but verify recovery and retention rather than assuming they replace a backup.','What is stronger evidence than a “backup succeeded” notification?','Restore a sample separately, open it, and check the contents without overwriting the working files.')
add('networks-1','flow','A name becomes a destination','Simplified lookup for the fictional name training.example.',[
 ('Your device','Asks for an address associated with training.example.'),('Recursive resolver','Uses a valid cached answer or asks DNS servers.'),('Address returned','Example answer: 192.0.2.40. Your device can then attempt a connection.')],
 'An uncached lookup can involve root, top-level-domain, and authoritative servers. The resolver returns the answer to the device; website traffic is a separate connection.','Does getting an address mean the website is trustworthy?','No. DNS resolution finds records associated with a name. It does not endorse the site or its requests.')
add('networks-2','flow','Keep the database behind a boundary','Example: a three-tier storefront. Arrows show only required application traffic.',[
 ('Public web tier','Receives visitor requests.'),('Application tier','Handles approved business logic.'),('Database zone','Accepts only the required application connections.')],
 'Direct internet access to the database is blocked in this design. Actual rules must enforce the boundaries.','Should guest Wi-Fi also have a direct route to the database?','Not without a justified need. Restrict unnecessary paths and verify the enforced rules.')
add('networks-3','compare','A secure connection is not a trustworthy request','A browser connects to a fictional site using HTTPS.',[
 ('What TLS protects','Data in transit between the TLS endpoints. Certificate checks help verify the requested hostname.'),('What you still judge','Whether the organization, content, and request are legitimate. A deceptive site can have a valid certificate.')],
 'Transport protection and trust in the destination are separate decisions.','The site uses HTTPS and asks for your work password. Is that enough reason to comply?','No. Independently verify the destination and request. Encryption does not make the request legitimate.')
add('networks-4','matrix','Read the rule across the row','Fictional application and database addresses; not targets to connect to.',[
 ['Source','192.0.2.10','The app server'],['Destination','192.0.2.20','The database'],['Protocol / port','TCP / 5432','The required database service'],['Action','Allow','Permit this specific flow']],
 'Sentence: allow the app server to reach the database using TCP port 5432. Other traffic still follows the rest of the policy.','Why not allow every source on every port?','That grants more network access than the stated task requires. Keep both endpoints and the service specific.',headers=['Rule field','Example value','Meaning'])
add('networks-5','flow','Notice where the tunnel ends','A simplified VPN route for traffic configured to use the tunnel.',[
 ('Your device','Starts the protected VPN connection.'),('VPN gateway','The VPN tunnel ends here.'),('Destination','Traffic continues beyond the gateway; keep HTTPS and other protections.')],
 'Split tunneling sends some traffic outside the VPN route. The gateway and the destination are separate trust decisions.','Does the VPN make an attachment from an unknown sender safe?','No. A protected route does not establish that a downloaded file or destination is harmless.')
add('cloud-1','matrix','Divide the work explicitly','Example: an ordinary customer-managed AWS EC2 virtual machine.',[
 ['Physical data center','Provider','Physical facilities and underlying infrastructure'],['Guest operating system','Customer','Configure and patch the guest OS'],['Application and data','Customer','Application configuration and data handling'],['Workload permissions','Customer','Choose who can do what']],
 'This is an infrastructure-service example. Ownership changes with the actual service; managed services can shift some tasks.','Who patches the guest OS in this example?','The customer. Check the responsibilities for the exact service instead of generalizing this table to all cloud products.',headers=['Security task','Owner here','Example scope'])
add('cloud-2','matrix','Match the permission to the task','A reporting service only needs to read the sales dataset.',[
 ['Read sales dataset','Allow','Required for this report'],['Delete sales dataset','Deny','Not part of the job'],['Read payroll dataset','Deny','Wrong resource'],['Manage user accounts','Deny','Unrelated administrative access']],
 'Least privilege limits both the action and the resource. The table describes a fictional intended policy.','Would temporary administrator access be narrower than this policy?','No. A short lifetime does not make broad permissions narrow. Scope the access as well as its duration.',headers=['Requested action','Decision','Reason'])
add('cloud-3','timeline','Deleting the line does not undo exposure','Fictional API key accidentally committed to a shared repository.',[
 ('Exposure','A key appears in source','History, clones, or logs may retain it.'),('Credential response','Revoke or rotate','Follow the approved process so the exposed credential stops working.'),('Investigation','Check use and copies','Look for misuse, address other copies, and prevent recurrence.')],
 'Removing the latest text is cleanup. Invalidating exposed access is a separate response action.','Can rewriting the latest file make an already copied key secret again?','No. Treat the credential as exposed and respond through the approved process.')
add('cloud-4','branches','Two kinds of files. Two intended audiences.','Fictional training service',[
 ('Public thumbnails','Visitors','Read access is intentional for public website assets.'),('Private learner exports','Authorized application','Keep public access blocked and grant only required application access.')],
 'A hard-to-guess storage name does not decide the audience. Permissions and public-access guardrails do.','The app cannot read an export. Should you make the export storage public?','No. Check the app’s effective permissions while preserving the intended private audience.')
add('cloud-5','flow','Give the job its own access','Fictional nightly reporting workload.',[
 ('Approved workload','Trust policy or equivalent identifies which job may use the role.'),('Workload role','Issues scoped, temporary credentials where supported.'),('Required resources','Read one input location and write one output.')],
 'The developer’s personal key is not part of this design. Identity trust and resource permissions both matter.','What if the credentials expire quickly but can administer everything?','The permissions are still too broad. Limit the workload’s allowed actions and resources.')
add('soc-1','evidence','A log you can investigate','One synthetic sign-in event, shown as labeled fields.',[
 ('When','09:45:02 UTC','Retain the time zone.'),('Who / where','analyst01 · 203.0.113.24','Link the identity and source to the event.'),('What / result','Sign-in · failed','Describe the action and outcome.'),('Keep out','Passwords and access tokens','Do not create a new credential leak in the log.')],
 'Logs need enough context to support investigation, with appropriate protection for sensitive records.','What is missing from a record that only says “login failed”?','The time context, account, source, and system or application needed to investigate the event.')
add('soc-2','compare','Observation is not the same as conclusion','Fictional account: 18 failed sign-ins followed by one success.',[
 ('Observed','A sequence of failures and a successful sign-in from the same source.'),('Still unknown','Whether the activity was expected, who controlled the session, and what happened next.')],
 'Investigate with trusted owner verification and related events. Neither a breach nor harmless activity is established yet.','Is “the entire network is compromised” supported by these observations?','No. State the observed pattern, then gather evidence that tests your explanations.')
add('soc-3','flow','Coordinate action with evidence','Illustrative response decisions, not a replacement for an organization’s playbook.',[
 ('Assess & preserve','Identify affected entities and retain relevant records.'),('Coordinate containment','Use the response plan and the required authority.'),('Recover & learn','Verify recovery and improve safeguards and response procedures.')],
 'These activities can overlap and repeat. Do not wait for perfect certainty when the approved process calls for timely action.','Why can unplanned deletion make a response harder?','It can destroy evidence and interrupt essential work. Coordinate actions under the response plan.')
add('soc-4','timeline','Normalize the times before sorting','Two fictional sources use different time zones.',[
 ('Original 05:01 UTC−05:00','Sign-in → 10:01 UTC','Retain the original timestamp and source.'),('Original 10:02 UTC','Export → 10:02 UTC','The export is one minute later in normalized time.'),('Interpretation','Order is not causation','Account and session evidence are still needed to connect events.')],
 'Clock differences may make ordering uncertain even after time-zone conversion.','Which comes first here: the 05:01 sign-in or the 10:02 export?','The sign-in is 10:01 UTC, one minute earlier. That order alone does not prove it caused the export.')
add('soc-5','compare','Severity is only one input','Illustrative queue, after confirming each finding applies.',[
 ('Public gateway','Known exploitation, internet exposure, and an important service may justify earlier action.'),('Isolated training machine','A higher base severity score may have lower urgency in this particular environment.')],
 'Compare exposure, exploitation, impact, applicability, and safeguards using your response policy.','Does absence from the KEV catalog mean a finding is safe to ignore?','No. The catalog is one input and does not include every risk.')

def render(id, v):
 kind=v['kind'];items=v['items'];heading='visual-title-'+id
 if kind=='matrix':
  head=''.join('<th scope="col">'+e(c)+'</th>' for c in v['headers'])
  rows=[]
  for row in items:
   cells=[]
   for i,c in enumerate(row):
    tag='th scope="row"' if i==0 else 'td'
    end='th' if i==0 else 'td'
    tone=' lv-allow' if c=='Allow' else ' lv-deny' if c=='Deny' else ''
    cells.append(f'<{tag}><span class="lv-value{tone}">{e(c)}</span></{end}>')
   rows.append('<tr>'+''.join(cells)+'</tr>')
  table_label = f' aria-labelledby="{heading}"' if id in TABLE_HEADING_LABELS else ''
  caption = '' if table_label else f'<caption class="sr-only">{e(v.get("tableCaption", v["title"]))}</caption>'
  body=f'<div class="lv-table-wrap"><table class="lv-table"{table_label}>{caption}<thead><tr>{head}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>'
 elif kind in ['timeline','evidence','pillars']:
  rows = [f'<li><span class="lv-marker">{e(a)}</span><div><strong>{e(b)}</strong><p>{e(c)}</p></div></li>' for a,b,c in items]
  if id == 'cloud-3':
   # Keep the exposed-key evidence in view while the response stays folded.
   body = f'<ol class="lv-timeline">{rows[0]}</ol><details class="answer-reveal lv-diagram-answer"><summary>Show answer</summary><ol class="lv-timeline" start="2">{"".join(rows[1:])}</ol></details>'
  else:
   body = f'<ol class="lv-{kind}">{"".join(rows)}</ol>'
 elif kind=='branches':
  branches = []
  for index, (name, audience, copy) in enumerate(items):
   explanation = f'<p>{e(copy)}</p>'
   if id == 'cloud-4' and index == 1:
    explanation = f'<details class="answer-reveal"><summary>Show answer</summary>{explanation}</details>'
   branches.append(f'<li><span class="lv-branch-name">{e(name)}</span><strong>{e(audience)}</strong>{explanation}</li>')
  body = f'<div class="lv-branch-origin">{e(v["context"])}</div><ul class="lv-branches">{"".join(branches)}</ul>'
 else:
  cards=''.join(f'<li><strong>{e(name)}</strong><p>{e(copy)}</p></li>' for name,copy in items)
  tag='ol' if kind == 'flow' else 'ul'
  body=f'<{tag} class="lv-{kind}" data-lv-count="{len(items)}">{cards}</{tag}>'
 context = f'<p>{e(v["context"])}</p>' if v["context"] and kind != 'branches' else ''
 label = e(v.get('reflectionLabel', 'Read the visual'))
 question_id = f'visual-question-{id}'
 reflection = (
  f'<div class="lv-reflect"><span class="lv-reflect-label">{label}</span>'
  f'<p class="lv-reflect-question" id="{question_id}">{e(v["question"])}</p>'
  f'<details class="answer-reveal"><summary aria-describedby="{question_id}">Show answer</summary>'
  f'<p>{e(v["answer"])}</p></details></div>'
 )
 caption = e(v['caption'])
 if id == 'soc-career-10':
  caption = f'<details class="answer-reveal"><summary>Show answer</summary><p>{caption}</p></details>'
 return f'<figure class="lesson-visual lv-kind-{kind}" aria-labelledby="{heading}"><div class="lv-heading"><span class="lv-kicker">SEE THE IDEA</span><h3 id="{heading}">{e(v["title"])}</h3>{context}</div>{body}<figcaption>{caption}</figcaption>{reflection}</figure>'

add('soc-career-1','compare','Same queue. Different context.','Two fictional alerts arrive together.',[
 ('Payroll account','Unexpected activity involving a sensitive service. Verify related events and assess impact promptly.'),('Training account','Activity matches a documented test. Confirm its scope before closing this alert.')],
 'Priority follows evidence, business impact, and the response policy, not arrival order alone.','What would make the training explanation insufficient?','A mismatch in account, time, or activity. An approved test does not explain unrelated events.')
add('soc-career-2','evidence','Make a search repeatable','An example search plan, not syntax for a particular SIEM.',[
 ('Question','What happened around this sign-in?','Keep the investigation purpose explicit.'),('Account','jlee','Use the account field from the chosen source.'),('Window','09:00–09:20 UTC','Record both bounds and the time zone.'),('Source','Sign-in events','Compare failures and successes; check collection coverage.')],
 'Expand the scope deliberately and record each change.','No events were returned. What should you check first?','Check the source, filters, time interpretation, and collection coverage before concluding that nothing happened.')
add('soc-career-3','timeline','Follow the session, then test explanations','Fictional activity for jlee.',[
 ('First','18 failed sign-ins','A pattern worth examining.'),('Next','One successful sign-in','The system accepted the sign-in.'),('Then','Reporting app access','Related session activity adds context.')],
 'This sequence does not identify the person controlling the session or prove theft.','What would help distinguish expected work from misuse?','Trusted owner verification, device and authentication context, and related session events.')
add('soc-career-4','matrix','Separate the kinds of interaction','A fictional user reports a suspicious reset message.',[
 ['Received the message','Confirmed by report','Preserve the message and approved metadata'],['Clicked the link','User reports yes','Record the statement and investigate exposure'],['Entered credentials','User reports no','Do not relabel a click as credential submission'],['Downloaded a file','Not yet established','Ask a focused follow-up question']],
 'These are separate facts to establish, not an inevitable sequence. Follow the approved response process.','Can you write “credentials stolen” from this report?','No. Record the reported interaction and uncertainty, then seek supporting evidence.',headers=['Interaction','What is known','Next consideration'])
add('soc-career-5','flow','Look at the relationship','Fictional endpoint observation on a finance laptop.',[
 ('Document viewer','Parent process opens a document.'),('Command interpreter','A child process starts with command details to review.'),('Related activity','Check associated file and network events, user context, and timing.')],
 'The parent-child relationship is observed. The final box is investigation scope, not a claim that a network connection occurred.','Is a familiar process name enough to close the alert?','No. Check its parent, command, owner, and expected task before judging the activity.')
add('soc-career-6','timeline','Keep the outcome in the timeline','Fictional records associated with session S17.',[
 ('09:02 UTC','Sign-in accepted','Account jlee; retain the authentication event reference.'),('09:07 UTC','Export requested','The request references session S17.'),('09:08 UTC','Export failed','The recorded outcome does not show a completed export.')],
 'Matching session identifiers strengthen the connection. A request is different from a successful transfer.','Does the failed export prove no other data was accessed?','No. It limits the claim about this attempt. Review other relevant session activity and collection coverage.')
add('soc-career-7','evidence','A handoff the next analyst can use','Illustrative incident ticket, with observations separated from unknowns.',[
 ('Scope','jlee · session S17','Record the relevant source and UTC time window.'),('Observed','Suspicious sign-in; export attempt failed','Attach approved event references.'),('Unknown','Legitimacy and wider session activity','Do not claim confirmed data theft.'),('Next owner','Authorized responder','Request review and a containment decision under the playbook.')],
 'Keep unnecessary personal data and secrets out of the ticket.','Why include unknowns instead of writing a confident conclusion?','They prevent unsupported claims and tell the next responder which questions still need evidence.')
add('soc-career-8','branches','Choose the next step from the evidence','Review this alert against the approved playbook',[
 ('Expected activity verified','Document and close','Record the matching test, entity, time window, and reason.'),('Unexplained or concerning activity','Investigate or escalate','Preserve evidence and name the next owner.')],
 'Closing one explained alert does not resolve unrelated alerts or remove every risk.','An approved test explains another account. Can it close this alert?','No. The explanation must match the activity being reviewed.')
add('grc-career-1','matrix','Make ownership visible','Illustrative responsibilities for an access-removal control.',[
 ['Control owner','Operates the process','Provides records and addresses gaps'],['GRC support','Organizes and assesses evidence','Traces records to the requirement and flags missing support'],['Authorized decision-maker','Decides risk treatment or acceptance','Acts within the organization’s authority model']],
 'Actual titles and assignments vary. Collecting evidence does not automatically confer approval authority.','Can the evidence collector accept a risk just to close the tracker?','Only if that person has the required authority. Route the decision to the designated owner.',headers=['Role','Responsibility','Boundary'])
add('grc-career-2','flow','Turn a weakness into a risk statement','Fictional evidence: a sample of unclosed offboarding tickets.',[
 ('Weakness','Departed staff may retain active accounts.'),('Possible event','Someone uses the remaining access without authorization.'),('Business consequence','Customer-order information could be exposed.')],
 'The scenario describes a possibility supported by a control gap, not proof that an incident occurred.','Which part explains why the business should care?','The potential consequence to customer information and the business. A weakness alone does not explain the impact.')
add('grc-career-3','timeline','A treatment plan is not a completed fix','Fictional shared-administrator-account risk.',[
 ('Open','Assess using the agreed scale','Record assumptions, impact, and likelihood.'),('Planned','Assign named-account rollout','Name the owner and target date.'),('Implemented','Collect change evidence','A reported change still needs validation.'),('Verified','Update the risk decision','Record remaining risk and the authorized disposition.')],
 'Status and risk rating answer different questions. A future fix does not reduce today’s exposure by itself.','Should the item be marked resolved when a plan is approved?','No. Track implementation and verification, then record the appropriate risk decision.')
add('grc-career-4','flow','Trace the claim to proof','Illustrative access-review requirement.',[
 ('Requirement','Remove inappropriate access.'),('Control','Managers review permissions; owners implement approved removals.'),('Evidence','Review decisions plus removal records and verification.')],
 'Each link should address the same scope and period. A policy document alone does not prove the control operated.','What is missing if you only have a completed review spreadsheet?','Evidence that required access changes were implemented and verified.')
add('grc-career-5','matrix','Does the evidence support the whole claim?','Claim: all departures in the quarter were processed on time.',[
 ['One screenshot today','One account at one moment','Does not establish quarterly completeness or timeliness'],['Departure population','Who was in scope','Reconcile it with access-removal records'],['Dated removal records','When actions occurred','Compare to the deadline and verify relevant access paths']],
 'Protect evidence and limit access. Use the agreed testing approach instead of assuming every sample proves the whole population.','Why is the departure population necessary?','Without the in-scope list, you cannot tell whether records are missing.',headers=['Evidence','What it supports','What to check'])
add('grc-career-6','flow','Follow the data into the vendor','Fictional shipping vendor assessment.',[
 ('Your organization','Shares customer addresses needed for shipping.'),('Vendor boundary','Stores and processes those addresses; administrator access is not required.'),('Review the lifecycle','Ask about protection, retention, deletion, and incident communication.')],
 'The diagram maps intended scope. Verify actual access and relevant contractual requirements.','Would a polished security brochure settle the review?','No. Seek evidence that addresses the particular service, data, access, and requirements.')
add('grc-career-7','compare','A finding and an exception are different records','Fictional offboarding review.',[
 ('Finding','Two sampled leavers retained access past the required deadline. Record the criterion, evidence, impact, and correction owner.'),('Exception','An authorized, documented departure from a requirement. Record scope, justification, safeguards, approval, and expiry or review date.')],
 'Calling a gap an exception does not make it approved. Follow the organization’s exception process.','What if a team asks you to label the finding “accepted” without a decision record?','Keep the finding accurate and route any acceptance request to the authorized decision-maker.')
add('grc-career-8','compare','Show progress and remaining exposure','A fictional weekly update, not site-wide performance data.',[
 ('3 verified fixes','Changes have supporting verification. State the relevant scope and reporting period.'),('2 overdue high-impact gaps','Name the owners, blockers, and decision needed. These remain visible alongside the fixes.')],
 'Counts need definitions and context. A green status without evidence can hide unresolved risk.','Which follow-up makes the overdue count useful?','Identify the accountable owner, next action, and date or decision needed.')
add('iam-career-1','branches','One person can have several accounts','Verified employee identity from the approved HR source',[
 ('Central directory','Directory account','Connect the account to the verified person and lifecycle record.'),('Separate application','Support-tool account','Track its owner and provisioning path, even if it is not integrated.')],
 'Identity, account, and directory are related concepts, not interchangeable names.','Does disabling the directory always close the separate application account?','No. Check the integration and effective application access.')
add('iam-career-2','matrix','Three access decisions to protect','Illustrative account lifecycle checkpoints.',[
 ['Sign-in','Authenticate with approved factors','Two passwords are one factor type'],['Active session','Check session and token behavior','A password reset may not revoke every session'],['Recovery','Verify through the approved procedure','A title or urgent request is not proof of identity']],
 'Use platform-specific guidance and the approved response procedure.','What should happen before an urgent MFA reset?','Verify the requester through the approved recovery route and obtain required approval.',headers=['Checkpoint','Control question','Common mistake'])
add('iam-career-3','matrix','Start with the work, then grant access','Fictional support-agent role.',[
 ['View support tickets','Allow','Required for assigned support work'],['Update assigned cases','Allow','Within the approved role'],['Export all customer records','Deny','Not justified by the stated job'],['Approve payments','Deny','Outside this role']],
 'Actual permissions must reflect approved tasks and resource scope. Check sensitive combinations as well.','Why not copy every permission from an experienced colleague?','Their account may include old roles or exceptions that the new employee does not need.',headers=['Permission','Decision','Reason'])
add('iam-career-4','flow','Leave an approval trail','Fictional new support agent starting Monday.',[
 ('Verify & approve','Confirm the person, manager, start date, role, and authorized request.'),('Provision','Apply the approved support role at the correct time.'),('Verify & record','Check intended access and absent unnecessary access; retain approval and change records.')],
 'Payroll access is not part of this approved role. Avoid shared credentials.','Which record connects the access to a business need?','The approved request and role, linked to the identity, approver, change, and verification.')
add('iam-career-5','matrix','A transfer has three decisions','',[
 ['Payment approval','Remove','No longer justified unless a specific approved exception applies'],['Shared employee resources','Retain','Still needed in the new role'],['Support ticket access','Add','New approved job requirement']],
 'Confirm timing, direct grants, group membership, and any time-limited overlap. Verify effective access in the applications.','What goes wrong if you only add the support group?','Old permissions may remain and accumulate across transfers.',headers=['Existing or new access','Decision','Reason'])
VISUALS['iam-career-5']['tableCaption'] = 'Access changes when Maya moves to support'
add('iam-career-6','matrix','One disabled account is only one check','Fictional contractor departure. Follow authorized timing and policy.',[
 ['Directory account','Disable and verify','Check the central identity path'],['Separate analytics account','Remove access and verify','Do not assume directory integration'],['Sessions and tokens','Handle under platform guidance','Address remaining authenticated access'],['Business records and jobs','Preserve or transfer ownership','Keep required records and services available']],
 'Also include other relevant paths, such as remote and physical access. Do not indiscriminately delete shared resources.','Why check a separate analytics account after disabling the directory?','Independent access can remain unless it is explicitly removed and verified.',headers=['Access or asset','Required check','Why it matters'])
add('iam-career-7','timeline','Close the loop after the review','Fictional contractor export permission.',[
 ('Decision','Manager rejects access','Record the reason and authorized removal decision.'),('Action','IAM owner removes permission','Track the change in the relevant system.'),('Verification','Effective access checked','Record evidence that export access is no longer available.')],
 'A review decision and an implemented change are different events.','Is the first step enough to mark the removal complete?','No. The authorized change must be implemented and verified.')
add('iam-career-8','compare','Different identities. Clear accountability.','Illustrative administrative and automated work.',[
 ('Human administrator','Named administrative identity, controlled elevation where supported, and separation from ordinary work.'),('Reporting workload','Dedicated identity, documented owner and purpose, narrow dataset access, and managed or short-lived credentials where practical.')],
 'Neither category should depend on an undocumented shared password. Review both privileges and ownership.','What prevents a staff departure from orphaning the reporting job?','Documented workload ownership, a maintained dedicated identity, and an approved ownership-transfer process.')
