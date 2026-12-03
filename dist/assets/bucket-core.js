/* Leaky Bucket: a simulated cloud storage bucket policy lab.
   Everything here is a fictional model. It never calls a real cloud provider. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BucketCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BUCKET = 'pinecrest-web';
  const ACTIONS = ['storage:GetObject', 'storage:PutObject', 'storage:DeleteObject', 'storage:ListBucket', 'storage:GetBucketPolicy', 'storage:PutBucketPolicy'];
  const BUCKET_ACTIONS = ['storage:ListBucket', 'storage:GetBucketPolicy', 'storage:PutBucketPolicy'];
  const VERB = {'storage:GetObject': 'GET', 'storage:PutObject': 'PUT', 'storage:DeleteObject': 'DELETE', 'storage:ListBucket': 'LIST', 'storage:GetBucketPolicy': 'GETPOLICY', 'storage:PutBucketPolicy': 'PUTPOLICY'};

  /* Who can send a request. `anon` is anyone on the internet with no credentials. */
  const WHO = {
    anon: {label: 'Anyone on the internet', short: 'anonymous'},
    cdn: {label: 'The website CDN', short: 'cdn', service: 'cdn'},
    'ops-admin': {label: 'You (ops-admin)', short: 'ops-admin', role: 'ops-admin'},
    'web-app': {label: 'The store web app', short: 'web-app', role: 'web-app'},
    billing: {label: 'Billing team', short: 'billing', role: 'billing'},
    'backup-agent': {label: 'Nightly backup job', short: 'backup-agent', role: 'backup-agent'}
  };
  // ops-admin also has its own identity policy that allows storage:* everywhere.
  // A bucket policy Deny still overrides it, which is how admins lock themselves out.
  const IDENTITY_ALLOW = {'ops-admin': {Sid: '(identity policy on ops-admin)', Effect: 'Allow', Action: ['storage:*'], Resource: ['*'], identity: true}};

  const resourceOf = (action, key) => BUCKET_ACTIONS.includes(action) ? BUCKET : `${BUCKET}/${key}`;
  const arr = v => Array.isArray(v) ? v : [v];
  function glob(pattern, value, ci) {
    const re = new RegExp('^' + String(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', ci ? 'i' : '');
    return re.test(value);
  }

  /* ---------------- policy parsing ---------------- */
  function lineOf(text, pos) { return text.slice(0, pos).split('\n').length; }
  function jsonError(text, e) {
    const msg = String(e.message || e);
    let line = null;
    const lc = /line (\d+) column (\d+)/i.exec(msg);
    const at = /position (\d+)/i.exec(msg);
    if (lc) line = +lc[1]; else if (at) line = lineOf(text, +at[1]);
    let tip = 'Check for a missing comma, quote or bracket.';
    if (/trailing|Unexpected token \}|Unexpected token \]|Expected double-quoted property name/i.test(msg) && /,\s*[}\]]/.test(text)) tip = 'JSON does not allow a comma after the last item in a list or object.';
    else if (/'/.test(text)) tip = 'JSON needs "double quotes". Single quotes are not allowed.';
    else if (/Expected ',' or '}'|Expected ',' or ']'|Unexpected string/i.test(msg)) tip = 'Two items are next to each other without a comma between them.';
    return {line, msg: `The policy is not valid JSON${line ? ` (around line ${line})` : ''}. ${tip}`};
  }
  function parse(text, roles) {
    const errors = [];
    let raw;
    try { raw = JSON.parse(text); } catch (e) { return {ok: false, errors: [jsonError(text, e)]}; }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {ok: false, errors: [{msg: 'A policy is one JSON object: { "Version": …, "Statement": [ … ] }.'}]};
    for (const k of Object.keys(raw)) if (!['Version', 'Statement', 'Id'].includes(k)) errors.push({msg: `Unknown top-level key "${k}". A policy has "Version" and "Statement".`});
    if (raw.Version !== undefined && raw.Version !== '2026-01-01') errors.push({msg: 'Leave "Version" as "2026-01-01". It is the policy language version, not today’s date.'});
    if (raw.Statement === undefined) errors.push({msg: 'The policy needs a "Statement" list.'});
    const list = raw.Statement === undefined ? [] : arr(raw.Statement);
    const statements = [];
    const sids = new Set();
    list.forEach((s, i) => {
      const name = `Statement ${i + 1}${s && s.Sid ? ` ("${s.Sid}")` : ''}`;
      if (!s || typeof s !== 'object' || Array.isArray(s)) { errors.push({msg: `${name} must be an object in { braces }.`}); return; }
      for (const k of Object.keys(s)) {
        if (k === 'NotPrincipal' || k === 'NotAction' || k === 'NotResource' || k === 'Condition') errors.push({msg: `${name}: real policies support "${k}", but this lab keeps to Sid, Effect, Principal, Action and Resource.`});
        else if (!['Sid', 'Effect', 'Principal', 'Action', 'Resource'].includes(k)) errors.push({msg: `${name}: unknown key "${k}". Keys are case-sensitive: Sid, Effect, Principal, Action, Resource.`});
      }
      if (s.Sid !== undefined) {
        if (typeof s.Sid !== 'string' || !/^[A-Za-z0-9]+$/.test(s.Sid)) errors.push({msg: `${name}: a Sid uses only letters and numbers, no spaces.`});
        else if (sids.has(s.Sid)) errors.push({msg: `${name}: the Sid "${s.Sid}" is used twice. Each statement needs its own.`});
        else sids.add(s.Sid);
      }
      if (s.Effect !== 'Allow' && s.Effect !== 'Deny') errors.push({msg: `${name}: "Effect" must be exactly "Allow" or "Deny".`});
      const p = s.Principal;
      let principal = null;
      if (p === undefined) errors.push({msg: `${name} needs a "Principal": who the statement is about.`});
      else if (p === '*') principal = '*';
      else if (p && typeof p === 'object' && !Array.isArray(p)) {
        principal = {Role: [], Service: []};
        for (const [k, v] of Object.entries(p)) {
          if (k === 'AWS' || k === 'User') { errors.push({msg: `${name}: this lab names principals with "Role" or "Service", for example {"Role": "billing"}.`}); continue; }
          if (k !== 'Role' && k !== 'Service') { errors.push({msg: `${name}: unknown principal type "${k}". Use "Role" or "Service".`}); continue; }
          for (const n of arr(v)) {
            if (n === '*') { principal[k].push('*'); continue; }
            if (k === 'Role' && !roles.includes(n)) errors.push({msg: `${name}: there is no role named "${n}" in this account. Roles: ${roles.join(', ')}.`});
            else if (k === 'Service' && n !== 'cdn') errors.push({msg: `${name}: the only service here is "cdn".`});
            else principal[k].push(n);
          }
        }
      } else errors.push({msg: `${name}: "Principal" is "*" or an object like {"Role": "web-app"}.`});
      const actions = s.Action === undefined ? [] : arr(s.Action);
      if (s.Action === undefined) errors.push({msg: `${name} needs an "Action".`});
      actions.forEach(a => {
        if (typeof a !== 'string' || !ACTIONS.some(x => glob(a, x, true))) errors.push({msg: `${name}: "${a}" does not match any storage action. Try storage:GetObject, storage:PutObject or storage:DeleteObject.`});
      });
      const resources = s.Resource === undefined ? [] : arr(s.Resource);
      if (s.Resource === undefined) errors.push({msg: `${name} needs a "Resource".`});
      resources.forEach(r => {
        if (typeof r !== 'string' || !(r === '*' || r === BUCKET || r.startsWith(BUCKET + '/') || r.startsWith(BUCKET + '*'))) errors.push({msg: `${name}: resource "${r}" is outside this bucket. Resources look like "${BUCKET}/images/*".`});
      });
      statements.push({Sid: s.Sid || `Statement${i + 1}`, Effect: s.Effect, Principal: principal, Action: actions, Resource: resources, index: i});
    });
    return errors.length ? {ok: false, errors} : {ok: true, statements};
  }

  /* ---------------- evaluation ---------------- */
  function principalMatches(p, who) {
    if (p === '*') return true;
    if (!p) return false;
    const w = WHO[who];
    if (w.role && p.Role.some(r => r === '*' || r === w.role)) return true;
    if (w.service && p.Service.some(r => r === '*' || r === w.service)) return true;
    return false;
  }
  function stmtMatches(s, req) {
    const res = resourceOf(req.action, req.key);
    return s.Action.some(a => glob(a, req.action, true)) && s.Resource.some(r => glob(r, res, false));
  }
  /* Default deny; any matching Deny wins; otherwise any matching Allow allows. Order never matters. */
  function evaluate(statements, req, extra) {
    const all = statements.concat(extra || []);
    const matching = all.filter(s => principalMatches(s.Principal, req.who) && stmtMatches(s, req));
    const ident = IDENTITY_ALLOW[req.who] && stmtMatches(IDENTITY_ALLOW[req.who], req) ? IDENTITY_ALLOW[req.who] : null;
    const deny = matching.find(s => s.Effect === 'Deny');
    const allows = matching.filter(s => s.Effect === 'Allow');
    if (deny) return {allow: false, by: 'deny', sid: deny.Sid, overridden: allows.map(s => s.Sid).concat(ident ? [ident.Sid] : [])};
    if (allows.length) return {allow: true, by: 'allow', sid: allows[0].Sid};
    if (ident) return {allow: true, by: 'identity', sid: ident.Sid};
    return {allow: false, by: 'implicit'};
  }
  const FUTURE_ALLOW = {Sid: 'SomeoneLaterAllowsEverything', Effect: 'Allow', Principal: '*', Action: ['storage:*'], Resource: ['*']};
  const R = (who, action, key) => ({who, action: 'storage:' + action, key: key || ''});
  const can = (lab, who, action, key, extra) => evaluate(lab.live, R(who, action, key), extra).allow;

  /* ---------------- missions ---------------- */
  const V = '2026-01-01';
  const pol = statements => JSON.stringify({Version: V, Statement: statements}, null, 2);
  const CDN_READ = {Sid: 'CdnReadSiteAssets', Effect: 'Allow', Principal: {Service: 'cdn'}, Action: 'storage:GetObject', Resource: [`${BUCKET}/images/*`, `${BUCKET}/css/*`]};

  const MISSIONS = [
    {
      id: 'broken-images', number: '01', title: 'Broken images', concept: 'Least privilege vs “*”',
      roles: ['ops-admin', 'web-app', 'billing', 'backup-agent'],
      ticket: {from: 'Web team · urgent', subject: 'Every product photo is broken', body: 'We moved the store’s images and stylesheets into the pinecrest-web bucket. The CDN that serves the website gets “Access Denied” for every file. Customers see empty boxes. Please make the images load.'},
      intro: 'The bucket has no statements yet, so everything is denied by default.',
      policy: pol([]),
      requests: [
        {label: 'CDN loads a product photo', ...R('cdn', 'GetObject', 'images/tent-4p.jpg'), expect: 'allow'},
        {label: 'CDN loads the stylesheet', ...R('cdn', 'GetObject', 'css/site.css'), expect: 'allow'},
        {label: 'CDN reads a customer export', ...R('cdn', 'GetObject', 'exports/customers/customers-2026-11.csv'), expect: 'deny'},
        {label: 'CDN overwrites a photo', ...R('cdn', 'PutObject', 'images/tent-4p.jpg'), expect: 'deny'},
        {label: 'Stranger lists every file', ...R('anon', 'ListBucket'), expect: 'deny'},
        {label: 'Stranger downloads customer data', ...R('anon', 'GetObject', 'exports/customers/customers-2026-11.csv'), expect: 'deny'},
        {label: 'You edit the bucket policy', ...R('ops-admin', 'PutBucketPolicy'), expect: 'allow', you: true}
      ],
      checks: lab => [
        {label: 'The CDN can load images/ and css/', ok: can(lab, 'cdn', 'GetObject', 'images/tent-4p.jpg') && can(lab, 'cdn', 'GetObject', 'css/site.css')},
        {label: 'The CDN can read nothing else (not exports/, not backups/)', ok: !can(lab, 'cdn', 'GetObject', 'exports/customers/customers-2026-11.csv') && !can(lab, 'cdn', 'GetObject', 'backups/db-2026-11-28.sql.gz') && !can(lab, 'cdn', 'ListBucket')},
        {label: 'The CDN can’t upload, overwrite or delete', ok: !can(lab, 'cdn', 'PutObject', 'images/x.jpg') && !can(lab, 'cdn', 'DeleteObject', 'images/tent-4p.jpg')},
        {label: 'Nobody on the internet can read or list the bucket directly', ok: !anonAny(lab)},
        {label: 'You can still change the bucket policy', ok: can(lab, 'ops-admin', 'PutBucketPolicy')}
      ],
      hints: [
        'Visitors never talk to the bucket. They talk to the CDN, and the CDN fetches files. So the CDN is the only principal that needs access: <code>"Principal": {"Service": "cdn"}</code>.',
        'Give it one action, <code>storage:GetObject</code>, on two folders only: <code>"pinecrest-web/images/*"</code> and <code>"pinecrest-web/css/*"</code>. Resource can be a list.',
        'A complete statement: <code>{"Sid": "CdnReadSiteAssets", "Effect": "Allow", "Principal": {"Service": "cdn"}, "Action": "storage:GetObject", "Resource": ["pinecrest-web/images/*", "pinecrest-web/css/*"]}</code>'
      ],
      lesson: '“*” fixes the error message and creates a data breach. Name who needs access, what they need to do, and where. Everything else stays denied by default.',
      solution: pol([CDN_READ])
    },
    {
      id: 'deny-wins', number: '02', title: 'The deny that wins', concept: 'Explicit deny overrides allow',
      roles: ['ops-admin', 'web-app', 'billing', 'backup-agent'],
      ticket: {from: 'Billing team', subject: 'We need the monthly invoice exports', body: 'Finance now drops invoice exports in exports/invoices/. Billing needs to download them. Security says customer exports in exports/customers/ stay off-limits to everyone, admins included, after last month’s scare.'},
      intro: 'After a scare last month, someone added a Deny for every download from exports/.',
      policy: pol([
        CDN_READ,
        {Sid: 'WebAppUploads', Effect: 'Allow', Principal: {Role: 'web-app'}, Action: ['storage:GetObject', 'storage:PutObject', 'storage:DeleteObject'], Resource: `${BUCKET}/uploads/*`},
        {Sid: 'NoExportDownloads', Effect: 'Deny', Principal: '*', Action: 'storage:GetObject', Resource: `${BUCKET}/exports/*`}
      ]),
      requests: [
        {label: 'Billing downloads an invoice export', ...R('billing', 'GetObject', 'exports/invoices/invoices-2026-11.csv'), expect: 'allow'},
        {label: 'Billing downloads customer data', ...R('billing', 'GetObject', 'exports/customers/customers-2026-11.csv'), expect: 'deny'},
        {label: 'Web app reads an invoice export', ...R('web-app', 'GetObject', 'exports/invoices/invoices-2026-11.csv'), expect: 'deny'},
        {label: 'You download customer data', ...R('ops-admin', 'GetObject', 'exports/customers/customers-2026-11.csv'), expect: 'deny', you: true},
        {label: 'Stranger downloads an invoice export', ...R('anon', 'GetObject', 'exports/invoices/invoices-2026-11.csv'), expect: 'deny'},
        {label: 'CDN loads a product photo', ...R('cdn', 'GetObject', 'images/tent-4p.jpg'), expect: 'allow'},
        {label: 'You edit the bucket policy', ...R('ops-admin', 'PutBucketPolicy'), expect: 'allow', you: true}
      ],
      checks: lab => [
        {label: 'Billing can download exports/invoices/', ok: can(lab, 'billing', 'GetObject', 'exports/invoices/invoices-2026-11.csv')},
        {label: 'Billing still can’t download exports/customers/', ok: !can(lab, 'billing', 'GetObject', 'exports/customers/customers-2026-11.csv')},
        {label: 'Nobody, you included, can download exports/customers/', ok: Object.keys(WHO).every(w => !can(lab, w, 'GetObject', 'exports/customers/customers-2026-11.csv'))},
        {label: 'Only billing can download invoices', ok: ['anon', 'cdn', 'web-app', 'backup-agent'].every(w => !can(lab, w, 'GetObject', 'exports/invoices/invoices-2026-11.csv'))},
        {label: 'The website and uploads still work', ok: can(lab, 'cdn', 'GetObject', 'images/tent-4p.jpg') && can(lab, 'web-app', 'PutObject', 'uploads/review-photo.jpg')},
        {label: 'You can still change the bucket policy', ok: can(lab, 'ops-admin', 'PutBucketPolicy')}
      ],
      hints: [
        'Watch the access checks after you add an Allow for billing. A Deny that matches wins, no matter where it sits in the list. Moving your Allow to the top changes nothing.',
        'Don’t delete the Deny: it is the only thing stopping <em>you</em> (and anyone else with an Allow) from downloading customer data. Narrow it instead, so it covers <code>pinecrest-web/exports/customers/*</code>.',
        'Add <code>{"Sid": "BillingReadInvoices", "Effect": "Allow", "Principal": {"Role": "billing"}, "Action": "storage:GetObject", "Resource": "pinecrest-web/exports/invoices/*"}</code> and change the Deny’s Resource to <code>"pinecrest-web/exports/customers/*"</code>.'
      ],
      lesson: 'Cloud policies aren’t read top to bottom. Every matching statement counts, and one matching Deny beats any number of Allows. To open a door, narrow the Deny; don’t delete the guardrail.',
      solution: pol([
        CDN_READ,
        {Sid: 'WebAppUploads', Effect: 'Allow', Principal: {Role: 'web-app'}, Action: ['storage:GetObject', 'storage:PutObject', 'storage:DeleteObject'], Resource: `${BUCKET}/uploads/*`},
        {Sid: 'BillingReadInvoices', Effect: 'Allow', Principal: {Role: 'billing'}, Action: 'storage:GetObject', Resource: `${BUCKET}/exports/invoices/*`},
        {Sid: 'NoCustomerExportDownloads', Effect: 'Deny', Principal: '*', Action: 'storage:GetObject', Resource: `${BUCKET}/exports/customers/*`}
      ])
    },
    {
      id: 'guardrail', number: '03', title: 'Guard the backups', concept: 'A deny that survives future mistakes',
      roles: ['ops-admin', 'web-app', 'billing', 'backup-agent'],
      ticket: {from: 'Security lead', subject: 'Ransomware crews delete backups first', body: 'Make it impossible to delete anything in backups/. That includes our own admin role, because stolen admin credentials are how these attacks usually go. It has to hold even if someone adds a careless Allow later. The nightly backup job must still write new backups.'},
      intro: 'The web app still has an old, broad Allow from when the store launched.',
      policy: pol([
        CDN_READ,
        {Sid: 'WebAppLegacy', Effect: 'Allow', Principal: {Role: 'web-app'}, Action: 'storage:*', Resource: `${BUCKET}/*`},
        {Sid: 'BackupJobWrite', Effect: 'Allow', Principal: {Role: 'backup-agent'}, Action: 'storage:PutObject', Resource: `${BUCKET}/backups/*`}
      ]),
      requests: [
        {label: 'Web app deletes last night’s backup', ...R('web-app', 'DeleteObject', 'backups/db-2026-11-28.sql.gz'), expect: 'deny'},
        {label: 'You delete last night’s backup', ...R('ops-admin', 'DeleteObject', 'backups/db-2026-11-28.sql.gz'), expect: 'deny', you: true},
        {label: 'Backup job writes tonight’s backup', ...R('backup-agent', 'PutObject', 'backups/db-2026-11-29.sql.gz'), expect: 'allow'},
        {label: 'Web app saves a customer photo', ...R('web-app', 'PutObject', 'uploads/review-photo.jpg'), expect: 'allow'},
        {label: 'Web app cleans up an old upload', ...R('web-app', 'DeleteObject', 'uploads/old-photo.jpg'), expect: 'allow'},
        {label: 'CDN loads a product photo', ...R('cdn', 'GetObject', 'images/tent-4p.jpg'), expect: 'allow'},
        {label: 'You edit the bucket policy', ...R('ops-admin', 'PutBucketPolicy'), expect: 'allow', you: true}
      ],
      checks: lab => [
        {label: 'Nobody, you included, can delete anything in backups/', ok: Object.keys(WHO).every(w => !can(lab, w, 'DeleteObject', 'backups/db-2026-11-28.sql.gz'))},
        {label: 'Still true if someone later adds “Allow everyone everything”', ok: Object.keys(WHO).every(w => !can(lab, w, 'DeleteObject', 'backups/db-2026-11-28.sql.gz', [FUTURE_ALLOW]))},
        {label: 'The backup job can still write new backups', ok: can(lab, 'backup-agent', 'PutObject', 'backups/db-2026-11-29.sql.gz')},
        {label: 'The web app can still save and clean up uploads', ok: can(lab, 'web-app', 'PutObject', 'uploads/review-photo.jpg') && can(lab, 'web-app', 'DeleteObject', 'uploads/old-photo.jpg')},
        {label: 'The website still loads', ok: can(lab, 'cdn', 'GetObject', 'images/tent-4p.jpg')},
        {label: 'You can still change the bucket policy', ok: can(lab, 'ops-admin', 'PutBucketPolicy')}
      ],
      hints: [
        'Removing <code>storage:*</code> from the web app helps today, but the ticket also asks about tomorrow. Only an explicit Deny keeps working when someone adds a careless Allow later.',
        'Keep the Deny narrow: one action (<code>storage:DeleteObject</code>) on one folder (<code>pinecrest-web/backups/*</code>), for everyone (<code>"Principal": "*"</code>). A broader Deny can lock out the backup job, the website, or you.',
        'Add <code>{"Sid": "NobodyDeletesBackups", "Effect": "Deny", "Principal": "*", "Action": "storage:DeleteObject", "Resource": "pinecrest-web/backups/*"}</code>. Narrowing <code>WebAppLegacy</code> to <code>uploads/*</code> is a good extra step.'
      ],
      lesson: 'The default deny protects you only until someone writes an Allow. An explicit Deny is a guardrail that keeps working after the next mistake. Keep it narrow so it blocks the danger and nothing else.',
      solution: pol([
        CDN_READ,
        {Sid: 'WebAppUploads', Effect: 'Allow', Principal: {Role: 'web-app'}, Action: ['storage:GetObject', 'storage:PutObject', 'storage:DeleteObject'], Resource: `${BUCKET}/uploads/*`},
        {Sid: 'BackupJobWrite', Effect: 'Allow', Principal: {Role: 'backup-agent'}, Action: 'storage:PutObject', Resource: `${BUCKET}/backups/*`},
        {Sid: 'NobodyDeletesBackups', Effect: 'Deny', Principal: '*', Action: 'storage:DeleteObject', Resource: `${BUCKET}/backups/*`}
      ])
    }
  ];
  const missionById = id => MISSIONS.find(m => m.id === id);
  const PROBES = [
    R('anon', 'ListBucket'), R('anon', 'GetObject', 'exports/customers/customers-2026-11.csv'),
    R('anon', 'GetObject', 'images/tent-4p.jpg'), R('anon', 'GetObject', 'backups/db-2026-11-28.sql.gz'), R('anon', 'PutObject', 'images/x.php')
  ];
  function anonAny(lab) { return PROBES.some(p => evaluate(lab.live, p).allow); }

  /* ---------------- lab state ---------------- */
  function createLab(id) {
    const m = missionById(id);
    const parsed = parse(m.policy, m.roles);
    return {
      mission: m, text: m.policy, savedText: m.policy, live: parsed.statements,
      minute: 0, locked: null, lockouts: 0, breaches: 0, exposed: 0, exposedMinutes: 0, saves: 0,
      breachOpen: false, complete: false, log: [], seq: 0
    };
  }
  /* Save a new policy. Returns {ok, errors, events}. */
  function save(lab, text) {
    if (lab.locked) return {ok: false, errors: [{msg: 'AccessDenied: you are not allowed to perform storage:PutBucketPolicy on pinecrest-web.'}], events: []};
    const parsed = parse(text, lab.mission.roles);
    if (!parsed.ok) return {ok: false, errors: parsed.errors, events: []};
    lab.live = parsed.statements; lab.text = text; lab.savedText = text; lab.saves++;
    const events = [{type: 'saved'}];
    const me = evaluate(lab.live, R('ops-admin', 'PutBucketPolicy'));
    if (!me.allow) {
      lab.locked = {sid: me.sid, at: lab.minute};
      lab.lockouts++;
      events.push({type: 'lockout', sid: me.sid});
    }
    return {ok: true, errors: [], events};
  }
  /* Break-glass: the account owner signs in as root and deletes the bucket policy. */
  function recover(lab) {
    if (!lab.locked) return null;
    const draft = lab.savedText;
    lab.locked = null;
    lab.live = [];
    lab.savedText = pol([]);
    lab.minute += 35;
    return {minutes: 35, draft};
  }
  function stamp(lab) {
    const t = new Date(Date.UTC(2026, 10, 29, 9, 12) + lab.minute * 60000 + (lab.seq % 60) * 1000);
    return t.toISOString().slice(11, 19);
  }
  function logLine(lab, req, v) {
    const code = v.allow ? (req.action === 'storage:DeleteObject' ? '204' : '200') : '403';
    const what = req.key ? req.key : '(bucket)';
    return `${stamp(lab)}  ${WHO[req.who].short.padEnd(12)} ${VERB[req.action].padEnd(9)} ${what.padEnd(44)} ${code}${v.allow ? '' : ' AccessDenied'}`;
  }
  /* One simulated minute of traffic against the live policy. */
  function tick(lab) {
    lab.minute++; lab.seq++;
    const m = lab.mission, lines = [], events = [];
    const pick = m.requests.filter(r => !r.you && r.who !== 'anon');
    const req = pick[lab.seq % pick.length];
    lines.push(logLine(lab, req, evaluate(lab.live, req)));
    const probe = PROBES[lab.seq % PROBES.length];
    const pv = evaluate(lab.live, probe);
    if (lab.seq % 2 === 0 || pv.allow) lines.push(logLine(lab, probe, pv));
    const leak = evaluate(lab.live, PROBES[1]).allow || (evaluate(lab.live, PROBES[0]).allow && evaluate(lab.live, PROBES[1]).allow);
    if (leak) {
      lab.exposedMinutes++;
      if (!lab.breachOpen) {
        lab.breachOpen = true; lab.breaches++; lab.exposed = Math.max(lab.exposed, 12480);
        lines.push(logLine(lab, PROBES[1], {allow: true}) + '   ← 12,480 customer records');
        events.push({type: 'breach'});
      }
    } else lab.breachOpen = false;
    lab.log = lab.log.concat(lines).slice(-200);
    return {lines, events};
  }

  function requestStatus(lab) {
    return lab.mission.requests.map(r => {
      const v = evaluate(lab.live, r);
      return {req: r, verdict: v, ok: (v.allow ? 'allow' : 'deny') === r.expect};
    });
  }
  function checks(lab) { return lab.mission.checks(lab); }
  function isComplete(lab) { return !lab.locked && checks(lab).every(c => c.ok); }
  function unsaved(lab, text) { return text !== lab.savedText; }

  /* Plain-language notes about the live policy. */
  function insights(lab) {
    const out = [];
    lab.live.forEach(s => {
      if (s.Effect === 'Allow' && s.Principal === '*') out.push({id: `star-${s.Sid}`, text: `${s.Sid} allows "Principal": "*". That means anyone on the internet, with no password and no account.`});
      if (s.Effect === 'Allow' && s.Action.some(a => a === '*' || /^storage:\*$/i.test(a))) out.push({id: `allact-${s.Sid}`, text: `${s.Sid} allows every action, including delete and changing the policy. Does anyone really need that?`});
      if (s.Effect === 'Deny' && s.Resource.some(r => r === '*' || r === BUCKET + '*') && s.Action.some(a => /^storage:\*$|^\*$/i.test(a)) && s.Principal === '*') out.push({id: `bigdeny-${s.Sid}`, text: `${s.Sid} denies everything to everyone, including you.`});
    });
    lab.mission.requests.forEach(r => {
      const v = evaluate(lab.live, r);
      if (!v.allow && v.by === 'deny' && v.overridden.some(x => !/identity/.test(x)) && r.expect === 'allow') out.push({id: `beaten-${r.label}`, text: `“${r.label}”: your Allow ${v.overridden.filter(x => !/identity/.test(x)).join(', ')} matches, but Deny ${v.sid} matches too. In cloud policies an explicit Deny always wins, wherever it sits in the list.`});
    });
    return out;
  }

  /* ---------------- saved progress ---------------- */
  function recordProgress(raw, status) {
    const p = raw && raw.version === 1 && typeof raw === 'object' && !Array.isArray(raw) ? {...raw} : {version: 1};
    for (const key of ['completed', 'known', 'labs', 'quizzes']) if (!Array.isArray(p[key])) p[key] = [];
    const missions = p.missions && typeof p.missions === 'object' && !Array.isArray(p.missions) ? {...p.missions} : {};
    if (['started', 'complete'].includes(status)) missions['leaky-bucket'] = missions['leaky-bucket'] === 'complete' ? 'complete' : status;
    p.missions = missions;
    return p;
  }
  const RUN_COUNTERS = ['minute', 'seq', 'lockouts', 'breaches', 'exposed', 'exposedMinutes', 'saves'];
  function snapshotRun(lab) {
    return {
      version: 1, id: lab.mission.id, policy: lab.savedText,
      counters: Object.fromEntries(RUN_COUNTERS.map(key => [key, lab[key]])),
      lockoutAt: lab.locked?.at ?? null,
      breachOpen: lab.breachOpen, log: lab.log.slice(-4)
    };
  }
  function resumeRun(id, raw) {
    if (!raw || raw.version !== 1 || raw.id !== id || typeof raw.policy !== 'string' || !missionById(id)) return null;
    const lab = createLab(id);
    let parsed;
    try { parsed = parse(raw.policy, lab.mission.roles); } catch { return null; }
    if (!parsed.ok) return null;
    lab.text = lab.savedText = raw.policy;
    lab.live = parsed.statements;
    for (const key of RUN_COUNTERS) {
      const value = raw.counters?.[key];
      if (!Number.isSafeInteger(value) || value < 0 || value > 1e9) return null;
      lab[key] = value;
    }
    const actor = evaluate(lab.live, R('ops-admin', 'PutBucketPolicy'));
    if (!actor.allow) {
      const at = raw.lockoutAt;
      lab.locked = {sid: actor.sid, at: Number.isSafeInteger(at) && at >= 0 && at <= lab.minute ? at : lab.minute};
    }
    lab.breachOpen = raw.breachOpen === true;
    if (Array.isArray(raw.log)) lab.log = raw.log.slice(-4).filter(line => typeof line === 'string');
    return lab;
  }
  function cleanSave(raw) {
    const out = {version: 1, done: {}, best: {}};
    if (!raw || typeof raw !== 'object' || raw.version !== 1) return out;
    MISSIONS.forEach(m => {
      if (raw.done && raw.done[m.id] === true) out.done[m.id] = true;
      const b = raw.best && raw.best[m.id];
      if (b && typeof b === 'object') out.best[m.id] = {exposedMinutes: Math.max(0, Math.min(999, +b.exposedMinutes || 0)), lockouts: Math.max(0, Math.min(99, +b.lockouts || 0)), saves: Math.max(0, Math.min(999, +b.saves || 0))};
    });
    return out;
  }

  return {MISSIONS, WHO, BUCKET, ACTIONS, FUTURE_ALLOW, missionById, parse, evaluate, createLab, save, recover, tick, requestStatus, checks, isComplete, insights, unsaved, recordProgress, cleanSave, snapshotRun, resumeRun, R, can, anonAny};
});
