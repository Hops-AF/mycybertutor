const test = require('node:test');
const assert = require('node:assert/strict');
const B = require('../dist/assets/bucket-core.js');

const policy = statements => JSON.stringify({Version: '2026-01-01', Statement: statements}, null, 2);

test('every mission solution closes its ticket', () => {
  for (const m of B.MISSIONS) {
    const lab = B.createLab(m.id);
    assert.equal(B.isComplete(lab), false, `${m.id} starts open`);
    const r = B.save(lab, m.solution);
    assert.ok(r.ok, `${m.id}: ${JSON.stringify(r.errors)}`);
    assert.equal(B.isComplete(lab), true, `${m.id}: ${JSON.stringify(B.checks(lab))}`);
    assert.ok(B.requestStatus(lab).every(s => s.ok), `${m.id}: every access check matches the ticket`);
  }
});

test('default deny: an empty policy blocks the CDN but not the admin, whose own identity policy allows', () => {
  const lab = B.createLab('broken-images');
  assert.equal(B.can(lab, 'cdn', 'GetObject', 'images/tent-4p.jpg'), false);
  assert.equal(B.evaluate(lab.live, B.R('cdn', 'GetObject', 'images/a.jpg')).by, 'implicit');
  assert.equal(B.can(lab, 'ops-admin', 'PutBucketPolicy'), true);
});

test('Principal "*" fixes the images and leaks customer data to a scanner', () => {
  const lab = B.createLab('broken-images');
  B.save(lab, policy([{Effect: 'Allow', Principal: '*', Action: 'storage:GetObject', Resource: 'pinecrest-web/*'}]));
  assert.equal(B.can(lab, 'cdn', 'GetObject', 'images/tent-4p.jpg'), true);
  const r = B.tick(lab);
  assert.ok(r.events.some(e => e.type === 'breach'));
  assert.equal(lab.exposed, 12480);
  assert.equal(B.isComplete(lab), false);
  assert.ok(B.insights(lab).some(i => /anyone on the internet/.test(i.text)));
});

test('explicit deny wins regardless of order; narrowing the deny opens only invoices', () => {
  const lab = B.createLab('deny-wins');
  const start = JSON.parse(lab.text).Statement;
  const billing = {Sid: 'BillingFirst', Effect: 'Allow', Principal: {Role: 'billing'}, Action: 'storage:GetObject', Resource: 'pinecrest-web/exports/invoices/*'};
  B.save(lab, policy([billing, ...start]));
  const v = B.evaluate(lab.live, B.R('billing', 'GetObject', 'exports/invoices/invoices-2026-11.csv'));
  assert.equal(v.allow, false);
  assert.equal(v.sid, 'NoExportDownloads');
  assert.ok(B.insights(lab).some(i => /explicit Deny always wins/.test(i.text)));

  // Deleting the guardrail lets the admin (identity Allow) read customer exports.
  B.save(lab, policy([billing, ...start.filter(s => s.Effect !== 'Deny')]));
  assert.equal(B.can(lab, 'ops-admin', 'GetObject', 'exports/customers/customers-2026-11.csv'), true);
  assert.equal(B.isComplete(lab), false);
});

test('a broad deny locks the admin out; break-glass deletes the policy and keeps the draft', () => {
  const lab = B.createLab('guardrail');
  const r = B.save(lab, policy([...JSON.parse(lab.text).Statement, {Sid: 'LockItAll', Effect: 'Deny', Principal: '*', Action: 'storage:*', Resource: '*'}]));
  assert.ok(r.events.some(e => e.type === 'lockout' && e.sid === 'LockItAll'));
  assert.equal(B.save(lab, lab.mission.solution).ok, false, 'locked out: saves are refused');
  const back = B.recover(lab);
  assert.equal(back.minutes, 35);
  assert.match(back.draft, /LockItAll/);
  assert.deepEqual(lab.live, []);
  assert.equal(B.can(lab, 'cdn', 'GetObject', 'images/tent-4p.jpg'), false, 'no policy: the website is broken until you save');
  assert.ok(B.save(lab, lab.mission.solution).ok);
  assert.equal(B.isComplete(lab), true);
});

test('only an explicit deny survives a future broad allow', () => {
  const lab = B.createLab('guardrail');
  const narrowed = policy(JSON.parse(B.MISSIONS[2].solution).Statement.filter(s => s.Effect !== 'Deny'));
  B.save(lab, narrowed);
  const checks = B.checks(lab);
  assert.equal(checks[1].ok, false, 'removing the allow is not enough');
  assert.equal(checks[0].ok, false, 'the admin identity policy still allows delete');
});

test('parser explains common JSON and policy mistakes', () => {
  const roles = B.MISSIONS[0].roles;
  assert.match(B.parse('{"Version": "2026-01-01", "Statement": [{"Effect": "Allow",}]}', roles).errors[0].msg, /comma after the last item/);
  assert.match(B.parse("{'Version': '2026-01-01'}", roles).errors[0].msg, /double quotes/);
  const errs = B.parse(policy([{Effect: 'allow', Principal: {Role: 'admins'}, Action: 'storage:GetObjects', Resource: 'other-bucket/*'}]), roles).errors.map(e => e.msg).join('\n');
  assert.match(errs, /exactly "Allow" or "Deny"/);
  assert.match(errs, /no role named "admins"/);
  assert.match(errs, /does not match any storage action/);
  assert.match(errs, /outside this bucket/);
  assert.match(B.parse(policy([{Effect: 'Allow', Principal: {AWS: '*'}, Action: 's3:GetObject', Resource: '*'}]), roles).errors.map(e => e.msg).join(' '), /"Role" or "Service"/);
  assert.ok(B.parse(policy([{Effect: 'Allow', Principal: {Service: 'cdn'}, Action: 'storage:Get*', Resource: 'pinecrest-web/images/*'}]), roles).ok);
});

test('saved progress only records closed tickets and validated bests', () => {
  const clean = B.cleanSave({version: 1, done: {'broken-images': true, nope: true}, best: {'broken-images': {exposedMinutes: 5000, lockouts: -1, saves: 'x'}}});
  assert.deepEqual(clean, {version: 1, done: {'broken-images': true}, best: {'broken-images': {exposedMinutes: 999, lockouts: 0, saves: 0}}});
  assert.deepEqual(B.recordProgress(null, 'started').missions, {'leaky-bucket': 'started'});
  assert.equal(B.recordProgress({version: 1, missions: {'leaky-bucket': 'complete'}}, 'started').missions['leaky-bucket'], 'complete');
});

test('an unfinished leaking policy round-trips through browser storage', () => {
  const lab = B.createLab('broken-images');
  const broad = policy([{Effect: 'Allow', Principal: '*', Action: 'storage:GetObject', Resource: 'pinecrest-web/*'}]);
  B.save(lab, broad);
  B.tick(lab);
  B.tick(lab);
  const raw = JSON.parse(JSON.stringify(B.snapshotRun(lab)));
  const resumed = B.resumeRun('broken-images', raw);

  assert.equal(resumed.savedText, broad);
  assert.deepEqual(B.requestStatus(resumed), B.requestStatus(lab));
  assert.equal(resumed.exposedMinutes, 2);
  assert.equal(resumed.breaches, 1);
  assert.deepEqual(B.tick(resumed), B.tick(lab), 'the scanner log continues without another first-exposure warning');
  assert.equal(B.resumeRun('deny-wins', raw), null);
  assert.equal(B.resumeRun('broken-images', {...raw, policy: '{'}), null);
  assert.equal(B.resumeRun('broken-images', {...raw, counters: {...raw.counters, minute: 'bad'}}), null);
});

test('a locked policy and a recovered empty policy restore consistently', () => {
  const lab = B.createLab('guardrail');
  const lockedPolicy = policy([{Sid: 'TooWide', Effect: 'Deny', Principal: '*', Action: 'storage:*', Resource: '*'}]);
  B.tick(lab);
  B.save(lab, lockedPolicy);
  const locked = B.resumeRun('guardrail', B.snapshotRun(lab));
  assert.deepEqual(locked.locked, {sid: 'TooWide', at: 1});
  assert.equal(locked.lockouts, 1);
  assert.equal(B.save(locked, locked.mission.solution).ok, false);

  const {draft} = B.recover(locked);
  const recovered = B.resumeRun('guardrail', B.snapshotRun(locked));
  assert.equal(draft, lockedPolicy);
  assert.equal(recovered.locked, null);
  assert.deepEqual(recovered.live, []);
  assert.equal(recovered.minute, 36);
  assert.equal(recovered.lockouts, 1);
});
