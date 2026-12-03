(function (root, factory) {
  'use strict';
  var base = typeof module === 'object' && module.exports ? require('./soc-shift-data.js') : root.SOCShiftData;
  var data = factory(base);
  if (typeof module === 'object' && module.exports) module.exports = data;
  if (root) root.SOCDeskData = data;
})(typeof window !== 'undefined' ? window : null, function (base) {
  'use strict';

  function event(id, time, source, name, values) {
    return Object.assign({ id: id, time: time, source: source, event: name, user: '', host: '', ip: '', file: '', message: '', ticket: '', outcome: '', detail: '' }, values || {});
  }
  function records(levelId, changes) {
    return base.levels.find(function (level) { return level.id === levelId; }).evidence.map(function (record) {
      return Object.assign({}, record, changes[record.id] || {});
    });
  }
  var noteFields = ['summary', 'unknowns', 'nextSteps'];
  var configs = {
    'first-in-the-queue': {
      caseId: 'IR-104', targetAlert: 'AL-210', focusEntity: 'n.patel',
      mission: 'Work the alert queue, investigate the finance session, verify the account owner through the directory, and send Morgan a supported escalation.',
      summary: 'Investigate a new finance session among routine shift traffic.',
      objective: 'Build a timeline, confirm the owner statement, and send a case with clear unknowns and an assigned owner.',
      queryHints: [
        { label: 'Finance account', query: 'user:n.patel' },
        { label: 'Accepted sign-ins', query: 'source:identity outcome:success' },
        { label: 'Separate blocked traffic', query: 'source:network outcome:denied' }
      ],
      gatedRecords: { 'L1-owner': 'verify-owner' },
      tools: [
        { id: 'verify-owner', label: 'Call owner through directory', description: 'Use Nora’s verified company contact after reviewing the sign-in and account context. This produces a simulated call note.', requiresRecords: ['L1-signin', 'L1-account'], at: '13:02 UTC', reveals: ['L1-owner'], message: 'Directory callback completed. Nora does not recognize the 12:58 Finance Portal session. CALL-91 is available; the extent of session activity is still unknown.' }
      ],
      events: [
        event('D1-001', '12:54:08', 'identity', 'Managed sign-in', { user: 'a.chen', host: 'HB-MKT-03', ip: '10.24.12.23', outcome: 'success', detail: 'Known managed device; Marketing Workspace; session S-432.' }),
        event('D1-002', '12:55:10', 'network', 'Inbound connection', { host: 'HB-WEB-01', ip: '192.0.2.81', outcome: 'denied', detail: 'Edge rule blocked an inbound attempt. This is one example within the FW-609 aggregate.', evidenceId: 'L1-firewall' }),
        event('D1-003', '12:56:03', 'identity', 'Password retry', { user: 'e.diaz', host: 'HB-WH-08', ip: '10.24.32.18', outcome: 'failed', detail: 'Single invalid password attempt from the registered warehouse workstation.' }),
        event('D1-004', '12:56:21', 'identity', 'Managed sign-in', { user: 'e.diaz', host: 'HB-WH-08', ip: '10.24.32.18', outcome: 'success', detail: 'Authentication succeeded on the next attempt; known managed device.' }),
        event('D1-005', '12:57:14', 'network', 'Internal scan alert', { host: 'Unresolved source', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'detected', detail: 'NET-771: repeated connections to 10.24.32.0/24; scanner identity and authorization have not yet been verified.', evidenceId: 'L1-scan' }),
        event('D1-006', '12:58:03', 'identity', 'New session issued', { user: 'n.patel', host: 'Unmanaged device', ip: '203.0.113.42', ticket: 'AL-210', outcome: 'success', detail: 'ID-8831: Finance Portal accepted authentication and issued S-441; no registered device ID. Application activity is not shown.', evidenceId: 'L1-signin' }),
        event('D1-007', '12:58:18', 'endpoint', 'Agent heartbeat', { user: 'n.patel', host: 'HB-FIN-07', ip: '10.24.16.7', outcome: 'healthy', detail: 'Nora’s registered device is online. A heartbeat does not establish who used the new session.' }),
        event('D1-008', '12:58:44', 'network', 'Storefront health check', { host: 'HB-WEB-01', ip: '10.24.20.10', outcome: 'healthy', detail: 'Internal monitor received a normal checkout-service response.' }),
        event('D1-009', '12:59:00', 'directory', 'Account context', { user: 'n.patel', host: 'HB-FIN-07', ticket: 'AC-36', outcome: 'current', detail: 'Finance role can view vendor payment details and draft changes. Final payment approval requires a second employee.', evidenceId: 'L1-account' }),
        event('D1-010', '12:59:22', 'mail', 'Routine delivery', { user: 'a.chen', message: 'MSG-880', outcome: 'delivered', detail: 'Routine meeting invitation from the company calendar service; unrelated account and message.' }),
        event('D1-011', '13:00:00', 'network', 'Firewall aggregate', { host: 'HB-WEB-01', ip: '192.0.2.81', ticket: 'AL-212', outcome: 'denied', detail: 'FW-609 aggregate for 12:55–13:00: 48 denied inbound attempts, zero accepted sessions from this source in the view. The separate example row is included in this total.', evidenceId: 'L1-firewall' }),
        event('D1-012', '13:00:01', 'directory', 'Response roster', { user: 'Morgan', ticket: 'SOC-R1', outcome: 'on-call', detail: 'Morgan is the escalation owner; Riley is the authorized identity responder.', evidenceId: 'L1-routing' }),
        event('D1-013', '13:02:00', 'response', 'Verified callback', { user: 'n.patel', host: 'HB-FIN-07', ticket: 'CALL-91', outcome: 'not-recognized', detail: 'Reached Nora using the directory contact. She denies opening Finance Portal or approving a new sign-in at 12:58. Subsequent access remains unknown.', evidenceId: 'L1-owner' })
      ],
      requiredTimeline: ['D1-006', 'D1-009', 'D1-013'],
      completion: { records: ['L1-signin', 'L1-account', 'L1-owner'], timeline: ['D1-006', 'D1-009', 'D1-013'], tools: ['verify-owner'], priority: 'high', disposition: 'escalated', owner: 'Morgan', noteFields: noteFields },
      primaryLabel: 'Send escalation',
      successReceipt: '13:04 UTC · Morgan acknowledged IR-104 and assigned Riley for approved identity response. The application activity review remains open. AL-211 stays assigned to you.'
    },
    'the-noisy-neighbor': {
      caseId: 'AL-211', targetAlert: 'AL-211', focusEntity: '10.24.8.12',
      mission: 'Identify the scanning asset, compare its actual targets and time window with the approved change, then document this alert’s disposition.',
      summary: 'Match a noisy detection to the exact approved asset, scope, and window.',
      queryHints: [
        { label: 'Source address', query: 'ip:10.24.8.12' },
        { label: 'Approved change', query: 'ticket:CHG-4821' },
        { label: 'Network events', query: 'source:network' }
      ],
      gatedRecords: { 'L2-inventory': 'lookup-asset' },
      tools: [
        { id: 'lookup-asset', label: 'Resolve source in asset inventory', description: 'Look up the scan source using the observed network record. Compare the returned asset with the change ticket.', requiresRecords: ['L2-flows'], at: '13:21 UTC', reveals: ['L2-inventory'], message: 'Inventory lookup complete. Current mapping and the 13:18 heartbeat associate 10.24.8.12 with HB-SCAN-01, asset AS-218. Compare the ticket, scope, and times before closing the alert.' }
      ],
      events: [
        event('D2-001', '11:00:00', 'directory', 'Unrelated change approved', { host: 'HB-IT-02', ticket: 'CHG-4815', outcome: 'approved', detail: 'Software inventory update on HB-IT-02 only; does not authorize a warehouse scan.', evidenceId: 'L2-unrelated' }),
        event('D2-002', '12:30:00', 'directory', 'Scan change approved', { host: 'HB-SCAN-01', ticket: 'CHG-4821', outcome: 'approved', detail: 'HB-SCAN-01; 10.24.32.0/24 only; 12:45–13:45 UTC. Payment systems excluded.', evidenceId: 'L2-change' }),
        event('D2-003', '12:50:20', 'network', 'Backup transfer', { host: 'HB-BACKUP-01', ip: '10.24.4.16', ticket: 'AL-213', outcome: 'allowed', detail: 'Separate scheduled backup destination backup.harborbooks.example; operations owns this job.' }),
        event('D2-004', '12:57:14', 'network', 'Scan connection', { host: '10.24.32.16', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 1 of 24: 10.24.32.16.', evidenceId: 'L2-flows' }),
        event('D2-005', '12:58:05', 'network', 'Scan connection', { host: '10.24.32.17', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 2 of 24: 10.24.32.17.', evidenceId: 'L2-flows' }),
        event('D2-006', '12:58:47', 'network', 'Scan connection', { host: '10.24.32.18', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 3 of 24: 10.24.32.18.', evidenceId: 'L2-flows' }),
        event('D2-007', '12:59:30', 'network', 'Scan connection', { host: '10.24.32.19', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 4 of 24: 10.24.32.19.', evidenceId: 'L2-flows' }),
        event('D2-008', '13:00:10', 'network', 'Scan connection', { host: '10.24.32.20', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 5 of 24: 10.24.32.20.', evidenceId: 'L2-flows' }),
        event('D2-009', '13:01:02', 'network', 'Scan connection', { host: '10.24.32.21', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 6 of 24: 10.24.32.21.', evidenceId: 'L2-flows' }),
        event('D2-010', '13:02:12', 'network', 'Scan connection', { host: '10.24.32.23', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 7 of 24: 10.24.32.23.', evidenceId: 'L2-flows' }),
        event('D2-011', '13:03:01', 'network', 'Scan connection', { host: '10.24.32.24', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 8 of 24: 10.24.32.24.', evidenceId: 'L2-flows' }),
        event('D2-012', '13:04:08', 'network', 'Scan connection', { host: '10.24.32.25', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 9 of 24: 10.24.32.25.', evidenceId: 'L2-flows' }),
        event('D2-013', '13:05:09', 'network', 'Scan connection', { host: '10.24.32.22', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 10 of 24: 10.24.32.22.', evidenceId: 'L2-flows' }),
        event('D2-014', '13:05:32', 'endpoint', 'Inventory update', { host: 'HB-IT-02', ticket: 'CHG-4815', outcome: 'completed', detail: 'Separate approved software inventory task; no scanner address or shared warehouse target scope.' }),
        event('D2-015', '13:06:11', 'network', 'Scan connection', { host: '10.24.32.26', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 11 of 24: 10.24.32.26.', evidenceId: 'L2-flows' }),
        event('D2-016', '13:07:05', 'network', 'Scan connection', { host: '10.24.32.27', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 12 of 24: 10.24.32.27.', evidenceId: 'L2-flows' }),
        event('D2-017', '13:08:00', 'network', 'Scan connection', { host: '10.24.32.28', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 13 of 24: 10.24.32.28.', evidenceId: 'L2-flows' }),
        event('D2-018', '13:09:07', 'network', 'Scan connection', { host: '10.24.32.29', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 14 of 24: 10.24.32.29.', evidenceId: 'L2-flows' }),
        event('D2-019', '13:10:01', 'network', 'Scan connection', { host: '10.24.32.30', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 15 of 24: 10.24.32.30.', evidenceId: 'L2-flows' }),
        event('D2-020', '13:11:06', 'network', 'Scan connection', { host: '10.24.32.32', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 16 of 24: 10.24.32.32.', evidenceId: 'L2-flows' }),
        event('D2-021', '13:12:10', 'network', 'Scan connection', { host: '10.24.32.33', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 17 of 24: 10.24.32.33.', evidenceId: 'L2-flows' }),
        event('D2-022', '13:13:04', 'network', 'Scan connection', { host: '10.24.32.34', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 18 of 24: 10.24.32.34.', evidenceId: 'L2-flows' }),
        event('D2-023', '13:14:02', 'network', 'Scan connection', { host: '10.24.32.35', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 19 of 24: 10.24.32.35.', evidenceId: 'L2-flows' }),
        event('D2-024', '13:15:08', 'network', 'Scan connection', { host: '10.24.32.36', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 20 of 24: 10.24.32.36.', evidenceId: 'L2-flows' }),
        event('D2-025', '13:16:00', 'network', 'Scan connection', { host: '10.24.32.37', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 21 of 24: 10.24.32.37.', evidenceId: 'L2-flows' }),
        event('D2-026', '13:16:45', 'network', 'Scan connection', { host: '10.24.32.38', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 22 of 24: 10.24.32.38.', evidenceId: 'L2-flows' }),
        event('D2-027', '13:17:23', 'network', 'Scan connection', { host: '10.24.32.39', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 23 of 24: 10.24.32.39.', evidenceId: 'L2-flows' }),
        event('D2-028', '13:18:00', 'directory', 'Asset heartbeat mapping', { host: 'HB-SCAN-01', ip: '10.24.8.12', ticket: 'AS-218', outcome: 'verified', detail: 'Current inventory plus managed-agent heartbeat bind this address to asset AS-218; security engineering owns the scanner.', evidenceId: 'L2-inventory' }),
        event('D2-029', '13:18:02', 'network', 'Scan connection', { host: '10.24.32.31', ip: '10.24.8.12', ticket: 'AL-211', outcome: 'observed', detail: 'NET-771 target 24 of 24: 10.24.32.31. All observed targets are inside the approved subnet.', evidenceId: 'L2-flows' }),
        event('D2-030', '13:19:00', 'response', 'Operator confirmation', { user: 'Amir', host: 'HB-SCAN-01', ticket: 'CHG-4821', outcome: 'confirmed', detail: 'Assigned operator confirms WAREHOUSE-WEEKLY-18; expected finish 13:40; no scope expansion authorized.', evidenceId: 'L2-operator' })
      ],
      requiredTimeline: ['D2-002', 'D2-028', 'D2-029'],
      completion: { records: ['L2-change', 'L2-inventory', 'L2-flows'], timeline: ['D2-002', 'D2-028', 'D2-029'], tools: ['lookup-asset'], priority: 'medium', disposition: 'expected', owner: 'Morgan', noteFields: noteFields },
      primaryLabel: 'Resolve alert',
      successReceipt: '13:25 UTC · AL-211 resolved as expected activity for CHG-4821’s specific asset, target range, and window. Morgan is the shift lead of record. The detection rule remains active.'
    },
    'the-reported-invoice': {
      caseId: 'IR-105', targetAlert: 'AL-227', focusEntity: 'm.cole',
      mission: 'Investigate the saved message, search its campaign fingerprint, separate delivery from interaction, and request a device investigation through Morgan.',
      summary: 'Trace a reported invoice from mail delivery to a recorded download.',
      queryHints: [
        { label: 'Campaign copies', query: 'message:MSG-904 source:mail' },
        { label: 'Maya’s activity', query: 'user:m.cole' },
        { label: 'Downloaded file', query: 'file:invoice-viewer.exe' }
      ],
      gatedRecords: { 'L3-delivery': 'search-campaign', 'L3-user': 'follow-up-user' },
      tools: [
        { id: 'search-campaign', label: 'Search matching message copies', description: 'Run a simulated mail search using the saved report’s campaign fingerprint, covering 16:00–16:10 UTC.', requiresRecords: ['L3-email'], at: '16:10 UTC', reveals: ['L3-delivery'], message: 'Campaign search returned six recipient copies: five delivered to inboxes and one quarantined before delivery. All six rows and MAIL-Q12 are now available.' },
        { id: 'follow-up-user', label: 'Follow up through directory', description: 'Ask Maya about the recorded download using her verified company contact. Preserve uncertainty and thank her for reporting.', requiresRecords: ['L3-email', 'L3-click'], at: '16:11 UTC', reveals: ['L3-user'], message: 'CALL-108 added. Maya remembers the download, is unsure whether she opened it, and says she did not enter a password. Her statement does not replace endpoint evidence.' }
      ],
      events: [
        event('D3-001', '16:00:11', 'mail', 'Newsletter delivered', { user: 'a.chen', message: 'MSG-891', outcome: 'delivered', detail: 'books-weekly.example newsletter; unrelated sender and campaign fingerprint.' }),
        event('D3-002', '16:01:24', 'identity', 'Managed sign-in', { user: 'm.cole', host: 'HB-OPS-14', ip: '10.24.18.14', outcome: 'success', detail: 'Known registered laptop; routine operations application session.' }),
        event('D3-003', '16:02:01', 'mail', 'Campaign delivery', { user: 'm.cole', message: 'MSG-904', outcome: 'delivered', detail: 'Recipient copy 1 of 6; shared campaign fingerprint; inbox delivery.', evidenceId: 'L3-delivery' }),
        event('D3-004', '16:02:13', 'mail', 'Campaign delivery', { user: 'l.brooks', message: 'MSG-904', outcome: 'delivered', detail: 'Recipient copy 2 of 6; shared campaign fingerprint; inbox delivery.', evidenceId: 'L3-delivery' }),
        event('D3-005', '16:02:25', 'mail', 'Campaign delivery', { user: 'r.ortiz', message: 'MSG-904', outcome: 'delivered', detail: 'Recipient copy 3 of 6; shared campaign fingerprint; inbox delivery.', evidenceId: 'L3-delivery' }),
        event('D3-006', '16:02:41', 'mail', 'Campaign delivery', { user: 's.kim', message: 'MSG-904', outcome: 'delivered', detail: 'Recipient copy 4 of 6; shared campaign fingerprint; inbox delivery.', evidenceId: 'L3-delivery' }),
        event('D3-007', '16:02:58', 'mail', 'Campaign delivery', { user: 't.reed', message: 'MSG-904', outcome: 'delivered', detail: 'Recipient copy 5 of 6; shared campaign fingerprint; inbox delivery.', evidenceId: 'L3-delivery' }),
        event('D3-008', '16:03:10', 'mail', 'Campaign quarantine', { user: 'd.park', message: 'MSG-904', outcome: 'quarantined', detail: 'Recipient copy 6 of 6; quarantined before reaching the inbox.', evidenceId: 'L3-delivery' }),
        event('D3-009', '16:03:20', 'endpoint', 'Approved software inventory', { user: 'v.chen', host: 'HB-OPS-21', file: 'inventory-agent.exe', outcome: 'observed', detail: 'Routine signed inventory agent on a different host; unrelated to invoice-viewer.exe.' }),
        event('D3-010', '16:04:12', 'network', 'Recorded link click', { user: 'm.cole', host: 'HB-OPS-14', message: 'MSG-904', outcome: 'allowed', detail: 'URL-208: campaign destination invoice-review.example/7q was opened. Destination content is not included; do not visit it.', evidenceId: 'L3-click' }),
        event('D3-011', '16:04:29', 'endpoint', 'Browser download', { user: 'm.cole', host: 'HB-OPS-14', file: 'invoice-viewer.exe', message: 'MSG-904', outcome: 'downloaded', detail: 'Browser saved file fingerprint F-904. This source does not establish execution.', evidenceId: 'L3-click' }),
        event('D3-012', '16:08:03', 'mail', 'User report received', { user: 'm.cole', message: 'MSG-904', ticket: 'AL-227', outcome: 'reported', detail: 'Maya reported the unexpected invoice. Original message, headers, and campaign identifiers were preserved.', evidenceId: 'L3-email' }),
        event('D3-013', '16:09:00', 'directory', 'Training campaign lookup', { message: 'TRAIN-042', ticket: 'TRAIN-042', outcome: 'different-campaign', detail: 'Lookup of yesterday’s exercise: a different sender and message fingerprint; does not explain MSG-904.', evidenceId: 'L3-exercise' }),
        event('D3-014', '16:09:41', 'network', 'Internal application health check', { host: 'HB-WEB-01', ip: '10.24.20.10', outcome: 'healthy', detail: 'Routine checkout health check; no shared message, file, user, or host.' }),
        event('D3-015', '16:11:00', 'response', 'Verified user follow-up', { user: 'm.cole', host: 'HB-OPS-14', file: 'invoice-viewer.exe', message: 'MSG-904', ticket: 'CALL-108', outcome: 'uncertain-execution', detail: 'Maya recalls downloading, is unsure whether she opened the file, and says she did not enter a password. Device execution still needs verification.', evidenceId: 'L3-user' })
      ],
      requiredTimeline: ['D3-003', 'D3-011', 'D3-015'],
      completion: { records: ['L3-email', 'L3-delivery', 'L3-click', 'L3-user'], timeline: ['D3-003', 'D3-011', 'D3-015'], tools: ['search-campaign', 'follow-up-user'], priority: 'high', disposition: 'escalated', owner: 'Morgan', noteFields: noteFields },
      primaryLabel: 'Escalate investigation',
      successReceipt: '16:13 UTC · Morgan accepted IR-105, assigned Amir to verify HB-OPS-14’s endpoint timeline, and assigned Riley to coordinate the scoped mail response. A download is established; execution and impact remain open at this point.',
      handoffModel: '16:13 UTC · IR-105. MSG-904 reached five inboxes; a sixth copy was quarantined before delivery (MAIL-Q12). m.cole clicked and downloaded invoice-viewer.exe on HB-OPS-14 at 16:04 (URL-208). Maya reports no password entry and is unsure about execution (CALL-108). Morgan accepted ownership. Amir will review the endpoint timeline; Riley will coordinate the scoped mail response. Execution, data impact, and completed mail removal are not yet established.'
    },
    'contain-then-verify': {
      caseId: 'ACT-552', targetAlert: 'AL-230', focusEntity: 'HB-OPS-14', time: '16:18 UTC',
      mission: 'Correlate the downloaded file with the process and network events. Review Morgan’s approval, send Amir the exact target, then check the response status.',
      summary: 'Correlate an execution chain and verify an approved response.',
      briefing: 'Morgan · Shift lead: Amir found that the viewer ran and made repeated external connections. I approved isolation of HB-OPS-14 only. Review the device and approval, then send Amir the scoped request. A submitted request is not a completed action.',
      objective: 'Link the activity to one device, route the approved action to Amir, and verify a fresh completion receipt without declaring recovery.',
      queue: [
        { id: 'AL-230', title: 'Unexpected viewer execution', severity: 'high', source: 'Endpoint monitor', entity: 'HB-OPS-14', summary: 'Downloaded file F-904 ran and initiated repeated external connections.' },
        { id: 'ACT-552', title: 'Approved device response', severity: 'high', source: 'Response work item', entity: 'HB-OPS-14', summary: 'Morgan approved the scope. Send the request to Amir and track its response receipts.' },
        { id: 'AL-231', title: 'Signed inventory agent check', severity: 'low', source: 'Endpoint monitor', entity: 'HB-OPS-21', summary: 'Another laptop; no matching file or campaign evidence in the supplied view.' }
      ],
      evidence: records('contain-then-verify', {
        'L4-pending': { body: 'Amir submitted the approved request to the response service after receiving your scoped work item. ACT-552 is accepted and pending at 16:20. Refresh its status to check whether the approved device confirms isolation; do not report completion from this receipt.' }
      }),
      queryHints: [
        { label: 'Affected device', query: 'host:HB-OPS-14' },
        { label: 'Downloaded executable', query: 'file:invoice-viewer.exe' },
        { label: 'Response receipts', query: 'source:response ticket:ACT-552' }
      ],
      gatedRecords: { 'L4-pending': 'request-isolation', 'L4-confirmed': 'refresh-isolation' },
      tools: [
        { id: 'request-isolation', label: 'Send approved isolation request', description: 'Route Morgan’s approved one-device action to Amir. Enter the exact approved hostname; this does not give a junior analyst wider response authority.', requiresRecords: ['L4-device', 'L4-process', 'L4-approval'], target: 'HB-OPS-14', at: '16:20 UTC', reveals: ['L4-pending'], message: 'Amir submitted ACT-552 for HB-OPS-14 / AS-514. The response service accepted the request with status Pending. Inspect the receipt, then refresh the status.' },
        { id: 'refresh-isolation', label: 'Refresh action and device status', description: 'Check ACT-552 and a fresh heartbeat from its exact target. The simulated clock advances to 16:24 for this update.', requiresRecords: ['L4-pending'], requiresTools: ['request-isolation'], at: '16:24 UTC', reveals: ['L4-confirmed'], message: 'ACT-552 succeeded at 16:23. The 16:24 heartbeat confirms HB-OPS-14 isolated, and EVID-105-1 was collected. Investigation and recovery are still open.' }
      ],
      events: [
        event('D4-001', '16:03:20', 'endpoint', 'Inventory agent started', { user: 'v.chen', host: 'HB-OPS-21', file: 'inventory-agent.exe', ticket: 'AL-231', outcome: 'observed', detail: 'Approved inventory task; trusted publisher signature. Different file, device, and process from F-904.' }),
        event('D4-002', '16:04:29', 'endpoint', 'File downloaded', { user: 'm.cole', host: 'HB-OPS-14', file: 'invoice-viewer.exe', message: 'MSG-904', outcome: 'downloaded', detail: 'EDR-332: browser saved F-904 in Downloads; same file fingerprint later appears in P-611.', evidenceId: 'L4-process' }),
        event('D4-003', '16:05:10', 'endpoint', 'Process started', { user: 'm.cole', host: 'HB-OPS-14', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'executed', detail: 'EDR-332: P-611, fingerprint F-904, parent explorer.exe, Downloads path. No trusted publisher signature recorded.', evidenceId: 'L4-process' }),
        event('D4-004', '16:06:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: P-611 connected to 198.51.100.77:443. Encrypted traffic content is not available.', evidenceId: 'L4-network' }),
        event('D4-005', '16:07:11', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333 endpoint telemetry: same P-611 destination. Proxy collection is a separate source.', evidenceId: 'L4-network' }),
        event('D4-006', '16:08:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333 endpoint telemetry: recurring P-611 connection; content not visible.', evidenceId: 'L4-network' }),
        event('D4-007', '16:09:01', 'network', 'Approved update check', { host: 'HB-OPS-21', ip: '192.0.2.20', file: 'inventory-agent.exe', outcome: 'connected', detail: 'Different process and host contacting its configured update endpoint; not evidence about HB-OPS-14.' }),
        event('D4-008', '16:09:12', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333 endpoint telemetry: P-611 connection repeated.', evidenceId: 'L4-network' }),
        event('D4-009', '16:10:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-010', '16:11:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-011', '16:12:11', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-012', '16:13:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-013', '16:14:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-014', '16:15:09', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-015', '16:16:00', 'directory', 'Device context verified', { user: 'm.cole', host: 'HB-OPS-14', ticket: 'AS-514', outcome: 'verified', detail: 'Managed operations laptop assigned to Maya; no checkout service dependency; spare device arranged.', evidenceId: 'L4-device' }),
        event('D4-016', '16:16:11', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-017', '16:17:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: recurring connection from the same process.', evidenceId: 'L4-network' }),
        event('D4-018', '16:18:00', 'response', 'Scoped response approved', { user: 'Morgan', host: 'HB-OPS-14', ticket: 'IR-105', outcome: 'approved', detail: 'Amir may isolate HB-OPS-14 / AS-514 and collect the approved package. No wipe, release, or wider containment authorized.', evidenceId: 'L4-approval' }),
        event('D4-019', '16:18:10', 'network', 'Process outbound connection', { user: 'm.cole', host: 'HB-OPS-14', ip: '198.51.100.77', file: 'invoice-viewer.exe', ticket: 'IR-105', outcome: 'connected', detail: 'EDR-333: latest connection in this supplied pre-response window.', evidenceId: 'L4-network' }),
        event('D4-020', '16:20:00', 'response', 'Isolation request accepted', { user: 'Amir', host: 'HB-OPS-14', ticket: 'ACT-552', outcome: 'pending', detail: 'Response service accepted the scoped request. Pending is not confirmation of isolation.', evidenceId: 'L4-pending' }),
        event('D4-021', '16:23:00', 'response', 'Isolation action completed', { user: 'Amir', host: 'HB-OPS-14', ticket: 'ACT-552', outcome: 'succeeded', detail: 'Action receipt reports isolation succeeded for AS-514. Match a fresh device state before recording the result.', evidenceId: 'L4-confirmed' }),
        event('D4-022', '16:24:00', 'response', 'Device status verified', { host: 'HB-OPS-14', ticket: 'ACT-552', outcome: 'isolated', detail: 'Fresh device heartbeat confirms isolation with management channel available. EVID-105-1 collected by Amir. Recovery not authorized.', evidenceId: 'L4-confirmed' })
      ],
      requiredTimeline: ['D4-003', 'D4-004', 'D4-022'],
      completion: { records: ['L4-device', 'L4-process', 'L4-network', 'L4-approval', 'L4-pending', 'L4-confirmed'], timeline: ['D4-003', 'D4-004', 'D4-022'], tools: ['request-isolation', 'refresh-isolation'], priority: 'high', disposition: 'contained', owner: 'Morgan', noteFields: noteFields },
      primaryLabel: 'Record verified containment',
      successReceipt: '16:25 UTC · ACT-552’s verified result attached to IR-105. Morgan remains incident lead; Amir retains endpoint investigation. HB-OPS-14 is contained, not recovered or approved for reconnection.'
    },
    'leave-a-good-handoff': {
      caseId: 'HAND-36', targetAlert: 'IR-105', focusEntity: 'HB-OPS-14',
      mission: 'Claim IR-105 to prepare its handoff. Include the linked finance investigation IR-104, attach both cases’ latest verified state, document what remains unknown, and get Jordan’s acknowledgment for the next shift.',
      briefing: 'Morgan · Shift lead: Take ownership of IR-105’s handoff and include the linked finance case IR-104. Jordan takes the next shift at 21:00. Review both open investigations and record what is known, what changed, and who does what next. Do not replace unknowns with reassurance.',
      summary: 'Transfer usable case records and ownership, not a reassuring guess.',
      queryHints: [
        { label: 'Open endpoint case', query: 'ticket:IR-105' },
        { label: 'Finance follow-up', query: 'ticket:IR-104' },
        { label: 'Handoff acknowledgment', query: 'ticket:HAND-36' }
      ],
      evidence: records('leave-a-good-handoff', {
        'L5-owner': { time: '20:52 UTC', body: 'Jordan replies to your acknowledgment request: “I accept IR-104 and IR-105 for next-shift coordination at 21:00. I will check with Harper on the finance review and Amir on endpoint scope, then update Morgan by 21:15. Riley remains the mail and identity action owner.” This acknowledgment transfers coordination, not permission for unapproved recovery.' }
      }),
      gatedRecords: { 'L5-owner': 'request-handoff' },
      tools: [
        { id: 'request-handoff', label: 'Request next-shift acknowledgment', description: 'Send Jordan the current case records and ask them to accept coordination and the next check-in. Named responders keep their action responsibilities.', requiresRecords: ['L5-finance', 'L5-endpoint', 'L5-mail', 'L5-limits'], at: '20:52 UTC', reveals: ['L5-owner'], message: 'Jordan acknowledged HAND-36: coordination starts at 21:00; next status check with Morgan is 21:15. Harper, Amir, and Riley retain their assigned follow-up work.' }
      ],
      events: [
        event('D5-001', '13:07:00', 'response', 'Session revoked', { user: 'n.patel', host: 'Unmanaged device', ticket: 'IR-104', outcome: 'completed', detail: 'Riley’s verified identity receipt: session S-441 revoked. This does not establish prior application activity.', evidenceId: 'L5-finance' }),
        event('D5-002', '13:09:00', 'response', 'Account recovery completed', { user: 'n.patel', host: 'HB-FIN-07', ticket: 'IR-104', outcome: 'completed', detail: 'Riley completed the approved account recovery. Finance activity and payment-change review remain separate.', evidenceId: 'L5-finance' }),
        event('D5-003', '13:25:00', 'response', 'Scan alert resolved', { host: 'HB-SCAN-01', ticket: 'AL-211', outcome: 'expected', detail: 'Matched AS-218, CHG-4821, observed target scope and time window; detector unchanged.', evidenceId: 'L5-closure' }),
        event('D5-004', '16:07:00', 'network', 'Proxy collection gap begins', { ticket: 'IR-105', outcome: 'visibility-gap', detail: 'Proxy records unavailable from 16:07 to 16:10. Endpoint network telemetry is a different source; do not infer no activity from the gap.', evidenceId: 'L5-limits' }),
        event('D5-005', '16:10:00', 'network', 'Proxy collection resumes', { ticket: 'IR-105', outcome: 'collecting', detail: 'Three-minute proxy gap ended. Encrypted content is not available in the supplied network metadata.', evidenceId: 'L5-limits' }),
        event('D5-006', '16:23:00', 'response', 'Isolation completed', { host: 'HB-OPS-14', ticket: 'IR-105', outcome: 'isolated', detail: 'ACT-552 succeeded for AS-514. Initial isolation was verified again at 16:24.', evidenceId: 'L5-endpoint' }),
        event('D5-007', '16:24:00', 'response', 'Evidence package retained', { user: 'Amir', host: 'HB-OPS-14', ticket: 'IR-105', outcome: 'collected', detail: 'EVID-105-1 collected by Amir and retained in the restricted incident evidence area.', evidenceId: 'L5-endpoint' }),
        event('D5-008', '16:27:00', 'response', 'Campaign quarantine verified', { user: 'Riley', message: 'MSG-904', ticket: 'IR-105', outcome: 'quarantined', detail: 'MAIL-A88: all five delivered copies moved to quarantine; one was already quarantined before delivery. Total six copies, not six newly moved.', evidenceId: 'L5-mail' }),
        event('D5-009', '20:28:10', 'network', 'Backup job complete', { host: 'HB-BACKUP-01', ticket: 'AL-213', outcome: 'completed', detail: 'Separate operations job finished; no matching invoice message, file fingerprint, or affected account.' }),
        event('D5-010', '20:30:00', 'response', 'Finance activity review pending', { user: 'Harper', ticket: 'IR-104', outcome: 'in-progress', detail: 'Business owner is reviewing application activity and payment changes. Do not record no impact while this remains open.', evidenceId: 'L5-finance' }),
        event('D5-011', '20:35:20', 'endpoint', 'Routine agent heartbeat', { host: 'HB-OPS-21', file: 'inventory-agent.exe', outcome: 'healthy', detail: 'Different managed laptop; routine agent heartbeat, not evidence of HB-OPS-14 recovery.' }),
        event('D5-012', '20:40:00', 'endpoint', 'Latest isolated device heartbeat', { host: 'HB-OPS-14', ticket: 'IR-105', outcome: 'isolated', detail: 'Fresh AS-514 heartbeat still confirms isolation. Amir owns persistence and behavior review. No wipe or release approved.', evidenceId: 'L5-endpoint' }),
        event('D5-013', '20:40:05', 'endpoint', 'Bounded scope review', { host: 'HB-OPS-14', file: 'invoice-viewer.exe', message: 'MSG-904', ticket: 'IR-105', outcome: 'one-observed-execution', detail: 'SCOPE-105: six recipients, one recorded click, one matching F-904 execution in reviewed mail and managed-endpoint sources, 16:00–20:40. Data impact and visibility gaps remain open.', evidenceId: 'L5-limits' }),
        event('D5-014', '20:45:03', 'identity', 'Managed sign-in', { user: 'e.diaz', host: 'HB-WH-08', ip: '10.24.32.18', outcome: 'success', detail: 'Warehouse user on a known device; separate account, source, and case.' }),
        event('D5-015', '20:52:00', 'response', 'Next-shift acknowledgment', { user: 'Jordan', ticket: 'HAND-36', outcome: 'acknowledged', detail: 'Jordan accepts IR-104 and IR-105 coordination at 21:00, with a 21:15 update to Morgan. Harper, Amir, and Riley retain their action responsibilities.', evidenceId: 'L5-owner' })
      ],
      requiredTimeline: ['D5-010', 'D5-012', 'D5-015'],
      completion: { records: ['L5-finance', 'L5-endpoint', 'L5-mail', 'L5-limits', 'L5-owner'], timeline: ['D5-010', 'D5-012', 'D5-015'], tools: ['request-handoff'], priority: 'high', disposition: 'handoff', owner: 'Jordan', noteFields: noteFields },
      primaryLabel: 'Transfer shift ownership',
      successReceipt: '20:55 UTC · HAND-36 recorded with Jordan’s acknowledgment for 21:00 and the 21:15 check-in. Two investigations remain tracked; containment is preserved and unfinished work has named owners.',
      handoffModel: '20:55 UTC · HAND-36. Jordan acknowledged next-shift coordination at 20:52, effective 21:00; update Morgan at 21:15. IR-104: n.patel / S-441; Riley verified revocation at 13:07 and approved account recovery at 13:09. Harper’s finance activity review remains open. IR-105: six MSG-904 recipient copies; reviewed sources show one click and F-904 execution on HB-OPS-14. ACT-552 isolation succeeded at 16:23, confirmed at 16:24 and still active at 20:40. EVID-105-1 retained. MAIL-A88 confirms all six copies quarantined by 16:27. Data impact, persistence review, and any activity outside the available visibility remain unresolved. Amir owns endpoint investigation; Riley owns mail and identity actions. No wipe or release authorized. AL-211 remains resolved as expected activity under CHG-4821; detector unchanged.'
    }
  };

  return Object.assign({}, base, {
    version: 2,
    intro: 'Take the analyst desk at Harbor Books, a fictional online bookseller. Claim alerts, search telemetry, pivot between connected records, build case timelines, coordinate approved responses, and hand off the shift. Five assignments, about 30–45 minutes, with saved progress and no speed bonus.',
    role: 'You are a junior security operations center (SOC) analyst. Investigate the supplied records, maintain a case timeline, and coordinate with named responders. Morgan approves disruptive actions; Amir or Riley performs them. Tools are simulated and affect this exercise only.',
    playbook: [
      { title: 'Start with the queue and entity', body: 'Find the account or device, the time window, and the actual outcome. Select the alert you are investigating. Severity is a starting point; evidence and possible harm guide urgency.' },
      { title: 'Search, then preserve the useful events', body: 'Use field:value searches to narrow telemetry, open the original evidence, and add relevant events to the case timeline. Multiple terms narrow the same search. Raw event counts may include unrelated activity or rollup records; read each source’s scope.' },
      { title: 'Ask the tool for the missing evidence', body: 'Directory callbacks, asset resolution, campaign searches, and response status checks produce new records. Read the prerequisites and review the result. A verified user statement adds context; it does not replace device or service evidence.' },
      { title: 'Respect the response boundary', body: 'Morgan approves scoped actions. The response workbench routes an approved request to the named responder; it does not grant broad administrator access. Check the exact asset, then verify a fresh result. Pending is not completed, and contained is not recovered.' },
      { title: 'Leave a useful case record', body: 'Every case needs a summary, honest unknowns, and next steps, plus its priority, disposition, and owner. Completion checks that the required evidence and workflow are present. Written notes are yours to review; this exercise does not automatically judge their accuracy or quality.' },
      { title: 'A safe practice environment', body: 'All people, records, domains, addresses, and incidents are invented. Searches use the supplied simulated telemetry only. Do not contact a real person, visit a suspicious destination, run a real response command, or enter actual company data.' }
    ],
    levels: base.levels.map(function (level) { return Object.assign({}, level, configs[level.id], { steps: undefined }); })
  });
});
