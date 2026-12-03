"""Step-driven process diagrams. Every scene has a complete static transcript."""
from html import escape as e

# Each step: heading, active node (0–2), moving label, explanation.
SCENES = {
 'essentials-6': ('A challenge, not a shared password', ['Service','Authenticator','Service'], [
  ('A fresh challenge',0,'Challenge','The known service starts a sign-in challenge. This is a simplified flow after registration.'),
  ('Approve and sign locally',1,'Signed proof','The browser checks the service context. You unlock the credential on your device, and the authenticator signs the challenge without sending its private key to the website.'),
  ('Verify the response',2,'Verified proof','The service checks the response with the registered public key and other required checks. Recovery and device protections still matter.')]),
 'essentials-7': ('One tool. A smaller permission boundary.', ['Training site','Extension','Other sites'], [
  ('Start with the task',0,'Vocabulary help','The fictional tool needs to help on training.example. That purpose defines the proposed scope.'),
  ('Choose limited access',1,'One site','Where supported, grant only the training-site access the extension needs.'),
  ('Keep other sites outside',2,'Not granted','Email and payroll are outside this example’s granted site scope. This diagram describes intended permissions, not a real browser setting.'),
  ('Reassess a change',1,'Review request','If the tool later requests broader reach, compare the new request with the task before deciding.')]),
 'networks-6': ('Watch the TCP handshake', ['Client','Network','Server'], [
  ('Client asks to connect',0,'SYN →','The client starts the usual TCP handshake. This is not an identity or encryption check.'),
  ('Server responds',2,'← SYN-ACK','The server acknowledges the request and sends its own synchronization information.'),
  ('Client acknowledges',0,'ACK →','The client acknowledges the server response. The exchange coordinates connection state and sequence numbers.'),
  ('Then application traffic',2,'Bytes →','The connection can carry application data. Acknowledged bytes do not prove that an application completed its job.')]),
 'networks-7': ('Two jobs for the same data', ['Readable data','Transform','Result'], [
  ('Start with an invoice',0,'Invoice','Fictional input: invoice total 42. These labels illustrate concepts; no cryptographic operation is performed.'),
  ('Encrypt for recovery',1,'Data + key','An encryption scheme produces ciphertext. Authorized decryption can recover the invoice using the appropriate key.'),
  ('Or hash for comparison',2,'Digest','A hash produces a digest to compare. It is not designed to turn back into the invoice.'),
  ('Choose the right purpose',0,'Recover or compare?','Keep recoverable invoices with appropriate encryption. Use a trusted reference for integrity checks and a dedicated scheme for passwords.')]),
 'cloud-6': ('Trace the authorized read', ['Application role','Cloud service','Encrypted store'], [
  ('A role requests data',0,'Read request','The reporting application asks for an export using its identity.'),
  ('Evaluate access',1,'Policy checks','The service checks effective permissions. Key-use authorization may be mediated by the service, depending on its design.'),
  ('Decrypt if authorized',2,'Key use','With the required access, the service can decrypt stored data. The storage is still encrypted at rest.'),
  ('Readable data returns',0,'Decrypted result','A compromised authorized role may use this same path. Protect role access as well as stored data and keys.')]),
 'soc-6': ('A match becomes a question', ['Intelligence','Local record','Assessment'], [
  ('An indicator matches',0,'Address match','A fictional intelligence report contains an address seen in your local DNS evidence.'),
  ('Read the event type',1,'DNS answer','A DNS answer is not by itself a successful connection, downloaded file, or executed program.'),
  ('Seek corroboration',1,'Related evidence','Check time, hostname, device, process, and collection coverage. Retain conflicting evidence too.'),
  ('State the supported result',2,'Lead, not verdict','Document what is known and unknown. Escalate through the playbook when the evidence and impact warrant it.')]),
 'networks-1': ('Follow the lookup, then the connection', ['Your device','DNS resolver','Web server'], [
  ('Ask about a name',0,'training.example','The device needs an address associated with a name.'),
  ('Resolve the name',1,'DNS lookup','The resolver uses a valid cached result or asks DNS servers. Those additional servers are omitted here.'),
  ('Return the record',0,'192.0.2.40','The resolver returns an example address to the device. This documentation address is not a target.'),
  ('Connect separately',2,'Web request','The device can now attempt a separate connection to the server. Web traffic does not pass through the DNS resolver.')]),
 'networks-2': ('Follow an allowed path', ['Public web tier','Application','Database'], [
  ('A visitor reaches the web tier',0,'Visitor request','The web tier receives the public request. That does not grant the visitor database access.'),
  ('Application handles the task',1,'Approved operation','The web tier communicates with the application using required, permitted flows.'),
  ('A limited database connection',2,'Required query','Only the intended application connection reaches the database under this fictional policy.'),
  ('A direct route stays blocked',0,'Direct database: blocked','A separate public request to the database must be blocked by the actual enforced rules. Drawing zones alone cannot enforce them.')]),
 'networks-3': ('Before the encrypted request', ['Browser','TLS checks','Website'], [
  ('Choose the destination',0,'Requested hostname','The browser attempts a connection to a chosen hostname.'),
  ('Validate and agree',1,'Certificate + keys','In a simplified TLS exchange, the browser validates the server certificate and the endpoints establish traffic keys.'),
  ('Protect application traffic',2,'Encrypted request','TLS protects data in transit between its endpoints. The endpoints can process the readable data.'),
  ('Judge the request too',0,'Trust still matters','A deceptive website can have a valid certificate. A protected connection does not make every request legitimate.')]),
 'networks-5': ('Where the VPN tunnel ends', ['Your device','VPN gateway','Destination'], [
  ('Select routed traffic',0,'In-scope traffic','Only traffic configured for this VPN route enters the tunnel. Split-tunnel traffic may take another route.'),
  ('Protect the tunnel segment',1,'VPN-protected segment','The tunnel protects this segment from the device to the VPN gateway.'),
  ('Leave the gateway',2,'Beyond the tunnel','The VPN tunnel ends at the gateway. Traffic continues to the destination; HTTPS can still protect its own endpoint-to-endpoint exchange.'),
  ('Keep destination safeguards',2,'Verify the destination','A VPN does not decide whether a site or downloaded attachment is safe. Keep independent destination and content checks.')]),
}

# Explicit message direction for the handshake, rather than moving a marker
# toward whichever endpoint happens to be speaking.
TRAVEL = {'networks-6': [(0,2),(2,0),(0,2),(0,2)]}

def render(id):
 if id not in SCENES: return ''
 title,nodes,steps=SCENES[id]
 diagram=''
 for i,n in enumerate(nodes):
  diagram+=f'<div class="motion-node{" is-active" if i==0 else ""}"><strong>{e(n)}</strong></div>'
 transcript=''
 buttons=[]
 for i,(head,node,token,body) in enumerate(steps):
  buttons.append(f'<button type="button" data-motion-step="{i}" aria-pressed="{str(i == 0).lower()}">{e(head)}</button>')
  travel = TRAVEL.get(id, [None]*len(steps))[i]
  attrs = f' data-from="{travel[0]}" data-to="{travel[1]}"' if travel else ''
  transcript += f'<li data-node="{node}" data-token="{e(token)}"{attrs}><strong>{e(head)}</strong><p>{e(body)}</p></li>'
 step_picker='<div class="motion-step-picker" role="group" aria-label="Choose a diagram step" hidden>'+''.join(buttons)+'</div>'
 controls='<div class="motion-controls" hidden><button type="button" data-motion="play">Play sequence</button><button type="button" data-motion="back">Back</button><button type="button" data-motion="next">Next step</button><button type="button" data-motion="reset">Restart</button><span class="motion-count"></span></div>'
 return f'''<section class="lesson-motion" aria-labelledby="motion-title-{id}">
 <div class="motion-heading"><span class="motion-kicker">SEE IT UNFOLD</span><h3 id="motion-title-{id}">{e(title)}</h3><p>Follow the sequence, or move one step at a time.</p></div>
 {step_picker}
 <div class="motion-stage" aria-hidden="true"><div class="motion-nodes">{diagram}</div><div class="motion-track"><span class="motion-token">{e(steps[0][2])}</span></div></div>
 <div class="motion-caption" hidden><p class="motion-step-title"></p><p class="motion-step-copy"></p></div>
 {controls}<p class="motion-preference" hidden>Reduced motion is on. Use Next step to explore without animation.</p><span class="sr-only motion-announcement" role="status" aria-live="polite"></span>
 <details class="motion-transcript" open><summary>Read all {len(steps)} steps</summary><ol>{transcript}</ol></details>
 </section>'''
