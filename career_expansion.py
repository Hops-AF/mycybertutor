"""Six applied career lessons; stable IDs extend the original eight per track."""
def extend(lesson, paths, sources, slugs, practice, visuals, scenes):
 sources.update({
  'sysmon':dict(title='Microsoft: Sysmon process and network events',url='https://learn.microsoft.com/en-us/sysinternals/downloads/sysmon'),
  'c2':dict(title='MITRE ATT&CK: Application layer protocol',url='https://attack.mitre.org/techniques/T1071/'),
  'assess':dict(title='NIST SP 800-53A Rev. 5: Assessing controls',url='https://csrc.nist.gov/pubs/sp/800/53/a/r5/final'),
  'risk-response':dict(title='NIST: Risk response',url='https://csrc.nist.gov/glossary/term/risk_response'),
  'federation':dict(title='NIST SP 800-63C: Federation and assertions',url='https://pages.nist.gov/800-63-4/sp800-63c.html'),
  'mfa-fatigue':dict(title='MITRE ATT&CK: MFA request generation',url='https://attack.mitre.org/techniques/T1621/'),
  'mfa-guidance':dict(title='CISA: Phishing-resistant MFA and number matching',url='https://content.govdelivery.com/accounts/USDHSCISA/bulletins/3355d59'),
 })
 entries = [
 ('soc-career-9','soc-career','Follow a suspicious process','investigating-process-trees',
  'A process tree shows which program started another. Following that relationship helps you turn an unfamiliar alert into a focused investigation.',
  [('Start with the parent','Check the recorded parent, child, device, account, and start time. A familiar filename alone cannot tell you whether a program is safe.'),
   ('Read the surrounding evidence','Review the command line, file location, and related file or network events. Use process identifiers and timestamps to correlate records; a reused process ID can point to a different execution.'),
   ('Test the explanation','Compare the activity with the user’s expected task and approved automation. Preserve evidence and follow the response playbook before taking disruptive action.')],
  'Fictional case: a document viewer starts a command interpreter, which launches a downloaded executable. The user expected only to read an invoice. That mismatch warrants investigation; the tree alone does not establish what the executable did or who supplied it.',
  'Follow the relationship, then check the behavior. A process name is a clue, not a verdict.',
  'A document viewer starts a command interpreter. What is the best next step?',
  ['Declare every document on the laptop malicious','Review the command, user context, and correlated events','Close the alert because the interpreter is a standard tool','Delete the application before preserving evidence'],1,
  'The relationship merits investigation. Context and correlated records help establish what happened.', ['sysmon','ir'],
  ('Two events use the same numeric process ID hours apart. How should you link them?', ['Assume they describe one execution','Use the filename alone','Correlate the device, start time, and stable process identifier where available','Ignore both events'],2,'Operating systems can reuse numeric IDs. Confirm the same execution before joining its activity.')),
 ('soc-career-10','soc-career','Spot unusual outbound traffic','investigating-outbound-traffic',
  'An unfamiliar connection deserves a question, not an instant malware label. Compare its timing and destination with the program and task that produced it.',
  [('Establish a baseline','Compare similar devices, expected services, timing, and traffic volume. Updates and monitoring agents can make regular connections too.'),
   ('Connect traffic to a process','Use the available endpoint and network evidence to identify the source program, destination, and outcome. Check collection settings before interpreting missing events.'),
   ('Build a supported conclusion','Attackers can use common web protocols for command and control. HTTPS and port 443 do not prove legitimacy, but repetition alone does not prove an attack either.')],
  'Fictional case: a signed updater contacts its documented service every hour. A newly downloaded program contacts an unexplained destination every minute while the user is idle. Investigate the second pattern by reviewing its process history, destination context, and permitted business use. Keep both observations separate from your hypothesis.',
  'Combine timing, destination, process, and context. No single traffic pattern tells the whole story.',
  'A program contacts the same destination every minute. What does that establish?',
  ['Confirmed command and control','Guaranteed harmless monitoring','A completed theft of data','A repeated pattern that needs process and destination context'],3,
  'Regular callbacks can be benign or suspicious. Investigate the context before choosing a conclusion.', ['c2','sysmon'],
  ('Your tool has no network events for an alerted process. What should you verify?', ['Whether collection was enabled and covered the relevant period','Whether the program has a reassuring name','Whether the alert can be deleted','Whether all encrypted traffic is safe'],0,'Missing telemetry may reflect a collection gap. It does not automatically prove that no connection occurred.')),
 ('grc-career-9','grc-career','Test a security control','testing-security-controls',
  'A policy describes what should happen. A control test asks whether the process actually met that expectation in a defined scope.',
  [('Define the claim','Choose the requirement, system, period, population, and expected result before inspecting evidence. Make the test repeatable.'),
   ('Match evidence to the question','Examine records, interview the people responsible, or perform an authorized test as appropriate. A screenshot of a setting and a record of an actual outcome answer different questions.'),
   ('Report the limits','Record the sample, method, exceptions, and missing evidence. A passing sample supports a bounded conclusion; it does not prove every case passed.')],
  'Fictional policy: remove departed staff access within one business day. You sample five departures and compare trusted departure dates with access-removal records. Four met the deadline; one was late. Report four of five sampled cases on time, document the late case, and ask the owner to investigate. Do not mark the whole control effective just because a written policy exists.',
  'State the expected result, test it, and keep the conclusion within the evidence.',
  'A team provides its access-removal policy. Does that prove timely removal?',
  ['Yes, a policy proves every removal happened','Only if the policy has a logo','No, outcome evidence is needed for the period and cases tested','Yes, unless a breach is reported'],2,
  'A written requirement explains the expected behavior. You still need evidence of actual operation.', ['assess'],
  ('All five sampled removals met the deadline. What is a defensible report?', ['All accounts in the company are secure','The five sampled cases met the deadline; record scope and sampling limits','Testing is no longer needed','No other evidence should be retained'],1,'Report what the sample supports without extending the finding to untested cases.')),
 ('grc-career-10','grc-career','Handle a security exception','managing-security-exceptions',
  'Sometimes a team cannot meet a security requirement immediately. An exception makes the risk and decision visible; it does not make the risk disappear.',
  [('Describe the specific gap','Record the affected system, unmet requirement, business reason, and possible harm. Keep the requested scope narrow.'),
   ('Name the decision and safeguards','Send the request to the authorized risk owner under your organization’s process. Describe interim safeguards, remaining risk, and evidence that the safeguards operate. A requester cannot simply approve their own risk.'),
   ('Give it an ending','Set the agreed expiry, review trigger, responsible owner, and remediation plan. Review changes early. Expiry requires action or a fresh authorized decision, not silent renewal.')],
  'Fictional case: a legacy reporting tool needs 30 days before a supported upgrade. The proposal limits it to a restricted network segment with reviewed access and monitoring. The risk owner must assess the remaining exposure and decide whether to approve. GRC tracks the decision, upgrade evidence, and expiry; it does not call the gap fixed merely because a ticket exists.',
  'An exception is a bounded, accountable decision with follow-up. Approval is not remediation.',
  'An approved exception expires tomorrow and the fix is unfinished. What should happen?',
  ['Renew it automatically forever','Delete the record','Treat the gap as fixed','Escalate for action or a fresh authorized decision under policy'],3,
  'The unresolved gap needs an explicit next decision. Expiry is not permission to ignore it.', ['risk-response','nist'],
  ('Who should accept the remaining risk for a proposed exception?', ['The authorized risk owner under the organization’s process','Whoever filed the ticket first','Any employee who has read the policy','The software vendor alone'],0,'GRC can document and coordinate the request; risk acceptance follows the organization’s assigned authority.')),
 ('iam-career-9','iam-career','Understand single sign-on','understanding-single-sign-on',
  'Single sign-on lets a trusted identity provider support sign-in to multiple applications. The application still decides what the signed-in person may do.',
  [('Know the two roles','The identity provider verifies the user. The application, also called the relying party, validates the sign-in response from that provider.'),
   ('Separate sign-in from permission','In a simplified federated flow, the application checks a signed assertion or ID token, including the intended recipient and validity. SAML and OpenID Connect are common federation protocols. An access token serves a different purpose from an ID token.'),
   ('Check each session','The provider and application can maintain separate sessions. Ending the provider session does not necessarily end existing application sessions. Verify logout and revocation behavior for the actual integration.')],
  'Fictional case: Maya signs in through the company provider and reaches the expense application. Her employee role allows submitting a claim but not approving one. Successful SSO did not make her a finance administrator. During offboarding, the team checks both central identity access and outstanding application sessions.',
  'One sign-in experience still involves trust checks, application permissions, and session controls.',
  'A user signs in successfully through SSO. What determines whether they can approve an expense?',
  ['The application’s effective permissions for that user','The number of applications using the provider','The presence of an HTTPS padlock alone','SSO always grants every application action'],0,
  'Authentication establishes identity; application authorization governs actions.', ['federation','access'],
  ('A provider session has ended. Can the team assume every application session ended too?', ['Yes, that is guaranteed by SSO','Only if the username is the same','Yes, if the provider has a logout button','No, check each integration’s session and revocation behavior'],3,'Provider and application sessions can be independent. Verify the actual behavior.')),
 ('iam-career-10','iam-career','Stop an MFA fatigue attack','responding-to-mfa-fatigue',
  'Repeated sign-in approval prompts can pressure someone into accepting a request they did not start. Treat unexpected prompts as a signal to stop and verify.',
  [('Do not approve to make it stop','Deny an unexpected request and use the organization’s trusted reporting route. Do not share a code or follow instructions from a caller claiming the prompts are a test.'),
   ('Investigate the sequence','Responders review the account, prompts, approvals, and related sign-in and session activity. If a request was approved accidentally, report it immediately so authorized responders can assess and contain access.'),
   ('Improve the sign-in method','Phishing-resistant MFA is the stronger target. Number matching can reduce push fatigue risk where that is not yet available, but it is not itself phishing-resistant. Recovery routes need protection too.')],
  'Fictional case: Sam gets six prompts while watching television. A caller claiming to be support asks Sam to approve the next one. Sam denies it and contacts the known help desk independently. The responder checks for any successful session; denied prompts alone do not establish whether other access succeeded.',
  'Approve only a sign-in you initiated and recognize. Unexpected prompts deserve a report.',
  'Unexpected prompts keep arriving and a caller asks you to approve one. What should you do?',
  ['Approve once to silence the prompts','Deny and contact support through a known trusted route','Read the caller the displayed code','Turn off MFA permanently'],1,
  'The caller and prompts do not verify each other. Deny and report through an independent trusted route.', ['mfa-fatigue','mfa-guidance'],
  ('A colleague accidentally approved an unexpected prompt. What is the next step?', ['Wait to see whether files disappear','Assume changing a password ended every session','Report immediately so responders can investigate and contain access','Send the next approval to the same caller'],2,'Prompt reporting allows authorized responders to review sign-ins, sessions, and account recovery before deciding containment.')),
 ]
 diagrams={
  'soc-career-9':('evidence','Trace one execution, not just a filename',[
   ('09:41 UTC','Document viewer · P101','User opens an invoice.'),('09:42 UTC','Command interpreter · P102','Recorded parent: P101.'),('09:42 UTC','Downloaded program · P103','Recorded parent: P102. Follow related events.')],None),
  'soc-career-10':('matrix','Similar repetition. Different context.',[
   ['Updater','Hourly','Documented service','Matches approved maintenance'],['Downloaded program','Every minute','Unexplained destination','Needs investigation']],['Process','Timing','Destination','Assessment']),
  'grc-career-9':('compare','Requirement, evidence, conclusion',[
   ('Requirement','Remove access within one business day.'),('Evidence','Five sampled departures: four on time, one late.'),('Conclusion','One exception in the sample. Investigate and document scope.')],None),
  'grc-career-10':('flow','From request to closure',[
   ('Propose','Gap, business need, safeguards, and remaining risk.'),('Decide','Authorized owner records approval or rejection and conditions.'),('Follow up','Review changes, verify remediation, and act before expiry.')],None),
  'iam-career-9':('compare','Three checks, three responsibilities',[
   ('Identity provider','Authenticate the user and issue a sign-in response.'),('Application','Validate the response and apply permissions.'),('Session controls','Manage provider and application sessions explicitly.')],None),
  'iam-career-10':('timeline','Break the pressure cycle',[
   ('Prompt','You did not start a sign-in','Deny the unexpected request.'),('Pressure','A caller asks you to approve','End the call; use a known support route.'),('Response','The help desk investigates','Report any approval and follow the response plan.')],None),
 }
 reflections={
  'soc-career-9': ('Which record links the interpreter to the document viewer?', 'The interpreter’s event identifies P101, the document viewer, as its parent.'),
  'soc-career-10': ('Which process matches approved maintenance?', 'The signed updater matches the documented service and schedule in this example.'),
  'grc-career-9': ('Which case needs follow-up?', 'Document the one late removal and ask the control owner to investigate it.'),
  'grc-career-10': ('Who reviews whether to approve the exception?', 'The authorized risk owner reviews the request and records the decision and any conditions.'),
  'iam-career-9': ('Which component validates the sign-in response?', 'The application validates the response from the identity provider before creating its session.'),
  'iam-career-10': ('Which part of this scenario adds pressure?', 'A caller asks Sam to approve another unexpected sign-in prompt.'),
 }
 for id,path,title,slug,intro,points,example,takeaway,q,opts,a,why,refs,p in entries:
  lesson(id,path,title,intro,points,example,takeaway,q,opts,a,why,refs)
  slugs[id]=slug
  practice[id]=dict(question=p[0],options=p[1],answer=p[2],explanation=p[3])
  kind,heading,items,headers=diagrams[id]
  reflect_question,reflect_answer=reflections[id]
  visuals[id]=dict(kind=kind,title=heading,context='A fictional training example. Compare the observation with the conclusion.',items=items,headers=headers,caption=takeaway,question=reflect_question,answer=reflect_answer)
 visuals['grc-career-9']['reflectionLabel']='Interpret the sample'
 scenes.update({
  'soc-career-9':('Follow the parent-child chain',['Document viewer','Interpreter','Downloaded program'],[
   ('Start with the opened document',0,'P101','The viewer opens the invoice at 09:41 UTC. This is the first observed process in our simplified chain.'),
   ('A child starts',1,'P101 → P102','At 09:42, the viewer starts an interpreter. The recorded relationship is the lead to examine.'),
   ('Follow the next child',2,'P102 → P103','The interpreter starts a downloaded program. Review command details and related events.'),
   ('Separate observation from verdict',2,'Investigate','The user expected only to read an invoice. Escalate according to the playbook; this diagram does not prove a completed theft.')]),
  'soc-career-10':('Investigate a repeated callback',['Endpoint','Connection records','Assessment'],[
   ('Identify the source',0,'Downloaded program','Start with the program and device associated with the alert.'),
   ('Compare the timing',1,'Every minute','The fictional records repeat every minute. A pattern is an observation, not yet an explanation.'),
   ('Check destination and baseline',1,'Compare context','Contrast this with approved updater traffic. Check destination, process history, and business use.'),
   ('Choose a supported next step',2,'Investigate','The destination remains unexplained. Preserve the evidence and follow the escalation playbook.')]),
  'grc-career-9':('Turn a requirement into a test',['Requirement','Sample evidence','Finding'],[
   ('Define the expected result',0,'One business day','Our fictional policy sets the removal deadline.'),
   ('Choose a documented sample',1,'Five departures','Record the system, period, selection method, and evidence sources.'),
   ('Compare actual outcomes',1,'Four on time','The fifth removal was late. Keep the supporting records and calculate against the policy.'),
   ('Report a bounded finding',2,'One exception','Report one late case among the five sampled, assign follow-up, and state sampling limits.')]),
  'grc-career-10':('Keep an exception accountable',['Request','Risk decision','Review / closure'],[
   ('Define the gap',0,'30-day request','The fictional team requests time to upgrade a legacy reporting tool.'),
   ('Evaluate remaining risk',1,'Safeguards','The authorized owner reviews scope, interim safeguards, and possible consequences.'),
   ('Record the decision',1,'Conditions + expiry','If approved, document the owner, conditions, review triggers, and expiry. Approval does not mean the gap is fixed.'),
   ('Verify the ending',2,'Evidence of fix','Verify remediation before closure. If unfinished, escalate for action or another authorized decision.')]),
  'iam-career-9':('Follow a simplified SSO sign-in',['Browser','Identity provider','Application'],[
   ('Open the application',0,'Sign-in request','The application directs the browser into the configured federation flow.'),
   ('Check identity',1,'Authenticate','The provider authenticates the user or evaluates an eligible existing session.'),
   ('Validate the response',2,'Assertion / ID token','The application validates the provider response under the protocol, including issuer, intended recipient, and validity checks. Exchange details are simplified.'),
   ('Apply access and session rules',2,'Employee role','The application creates its session and applies permissions. Successful sign-in does not grant approval authority.')]),
  'iam-career-10':('Interrupt the fatigue attempt',['Unexpected prompt','Trusted support','Response'],[
   ('Recognize the mismatch',0,'Not my sign-in','Sam did not initiate a sign-in. Repeated prompts are not a reason to approve.'),
   ('Deny and report',1,'Known help desk','Sam denies the prompt and independently contacts the known support route.'),
   ('Investigate and respond',2,'Session review','Authorized responders examine prompts, approvals, and related sessions, including any accidental approval. They follow their containment playbook and review stronger MFA and recovery protections.')]),
 })
 for path in paths:
  path['topics'] += {'soc-career':['Process trees','Outbound traffic'],'grc-career':['Control testing','Security exceptions'],'iam-career':['Single sign-on','MFA fatigue']}.get(path['id'],[])
