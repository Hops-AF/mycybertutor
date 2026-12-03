const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../dist/assets/firewall-core.js');

const run = (lab, lines) => lines.map(l => C.exec(lab, l));
const out = results => results.flatMap(r => r.lines).join('\n');

test('every mission solution closes its ticket', () => {
  for (const m of C.MISSIONS) {
    const lab = C.createLab(m.id);
    const res = run(lab, m.solution);
    assert.ok(!res.some(r => r.lines.some(l => l.startsWith('%'))), `${m.id}: solution printed an error`);
    for (let i = 0; i < 3; i++) C.tick(lab);
    assert.equal(C.isComplete(lab), true, `${m.id}: ${JSON.stringify(C.checks(lab))}`);
  }
});

test('a deny-only list applied on the uplink locks the admin out through the implicit deny', () => {
  const lab = C.createLab('after-hours');
  const res = run(lab, ['enable', 'conf t', 'access-list 101 deny tcp any any eq telnet', 'interface g0/0', 'ip access-group 101 in']);
  assert.ok(res.at(-1).events.some(e => e.type === 'lockout' && e.cause === 'implicit'));
  assert.equal(lab.session.kind, 'none');
  assert.ok(lab.locked.snapshot.includes('Patients reaching the clinic website'));
  assert.deepEqual(C.exec(lab, 'show access-lists').lines, [], 'no commands run while locked out');
});

test('applying first and adding the rule later locks out at the moment the list gets its first line', () => {
  const lab = C.createLab('after-hours');
  const res = run(lab, ['en', 'conf t', 'int g0/0', 'ip access-group 101 in', 'exit']);
  assert.ok(!res.some(r => r.events.some(e => e.type === 'lockout')), 'a missing list filters nothing');
  const r = C.exec(lab, 'access-list 101 deny tcp any any eq 23');
  assert.ok(r.events.some(e => e.type === 'lockout'));
});

test('a scheduled reload restores startup-config; the console keeps the broken change', () => {
  let lab = C.createLab('after-hours');
  run(lab, ['en', 'reload in 10', '', 'conf t', 'access-list 101 deny tcp any any eq telnet', 'int g0/0', 'ip access-group 101 in']);
  assert.ok(lab.locked && lab.reload);
  assert.equal(C.recover(lab, 'reload').minutes, 10);
  assert.equal(lab.session.kind, 'ssh');
  assert.equal(lab.running.ifaces['GigabitEthernet0/0'].in, null);
  assert.equal(lab.reload, null);

  lab = C.createLab('after-hours');
  run(lab, ['en', 'conf t', 'access-list 101 deny tcp any any eq telnet', 'int g0/0', 'ip access-group 101 in']);
  assert.equal(C.recover(lab, 'console').minutes, 45);
  assert.equal(lab.session.kind, 'console');
  assert.equal(lab.running.ifaces['GigabitEthernet0/0'].in, '101');
  run(lab, ['en', 'conf t', 'access-list 101 permit ip any any', 'end', 'write memory']);
  assert.equal(C.isComplete(lab), true);
  assert.equal(lab.downtime, 45);
});

test('first match wins: a deny below a broad permit never fires until it is moved above', () => {
  const lab = C.createLab('rule-order');
  const records = C.MISSIONS[1].flows.find(f => f.id === 'guest-records');
  assert.equal(C.evaluate(lab.running, records).permit, true);
  run(lab, ['en', 'conf t', 'ip access-list extended GUEST-IN', '15 deny ip 10.10.30.0 0.0.0.255 10.10.40.0 0.0.0.255']);
  const v = C.evaluate(lab.running, records);
  assert.equal(v.permit, false);
  assert.equal(v.steps[0].rule, 15);
});

test('implicit drops are invisible to show access-lists; an explicit deny with log counts and logs', () => {
  const lab = C.createLab('explicit-deny');
  run(lab, ['en']);
  for (let i = 0; i < 3; i++) C.tick(lab);
  assert.ok(lab.implicit['SERVERS-OUT'] > 0);
  assert.ok(!out([C.exec(lab, 'show access-lists')]).includes('deny'));
  assert.ok(!lab.log.some(l => l.includes('IPACCESSLOGP')));
  run(lab, ['conf t', 'ip access-list extended SERVERS-OUT', 'deny ip any any log', 'end']);
  C.tick(lab);
  assert.match(out([C.exec(lab, 'show access-lists SERVERS-OUT')]), /40 deny ip any any log \(\d+ matches\)/);
  assert.ok(lab.log.some(l => l.includes('%SEC-6-IPACCESSLOGP: list SERVERS-OUT denied')));
});

test('a permit added after the catch-all deny is flagged as unreachable', () => {
  const lab = C.createLab('explicit-deny');
  run(lab, ['en', 'conf t', 'ip access-list extended SERVERS-OUT', 'deny ip any any log', 'permit tcp host 10.10.20.25 10.10.40.0 0.0.0.255 eq 22']);
  assert.ok(C.insights(lab).some(i => /line 40 matches every packet/.test(i.text)));
  assert.equal(C.isComplete(lab), false);
});

test('IOS-style parsing: abbreviations, carets, wildcard normalization, help and completion', () => {
  const lab = C.createLab('after-hours');
  assert.deepEqual(C.exec(lab, 'en').lines, []);
  assert.match(C.exec(lab, 'conf t').lines[0], /Enter configuration commands/);
  const bad = C.exec(lab, 'acess-list 101 deny ip any any').lines;
  assert.equal(bad[0], ' '.repeat('FW1(config)#'.length) + '^');
  assert.equal(bad[1], "% Invalid input detected at '^' marker.");
  const mask = C.exec(lab, 'access-list 120 deny ip 10.10.30.0 255.255.255.0 any');
  assert.ok(mask.events.some(e => e.hint === 'mask'));
  assert.match(out([C.exec(lab, 'do show access-lists 120')]), /deny ip 0\.0\.0\.0 255\.255\.255\.0 any/);
  assert.ok(C.help(lab, 'access-list 101 deny tcp any any eq ?').some(l => l.includes('telnet')));
  assert.equal(C.complete(lab, 'access-list 101 de'), 'access-list 101 deny ');
  assert.equal(C.exec(lab, 'access-list 101 deny tcp any any eq ssh').lines[1], "% Invalid input detected at '^' marker.");
  assert.match(C.exec(lab, 'access-list 101').lines[0], /Incomplete command/);
});

test('saved progress only records closed tickets and validated bests', () => {
  const clean = C.cleanSave({version: 1, done: {'after-hours': true, bogus: true, 'rule-order': 'yes'}, best: {'after-hours': {downtime: 1e9, lockouts: -3, safetyNet: 'x'}}, notes: '<script>'});
  assert.deepEqual(clean, {version: 1, done: {'after-hours': true}, best: {'after-hours': {downtime: 999, lockouts: 0, safetyNet: false}}});
  const p = C.recordProgress({version: 1, completed: ['essentials-1'], missions: {'soc-shift': 'complete'}}, 'started');
  assert.deepEqual(p.missions, {'soc-shift': 'complete', 'firewall-lockout': 'started'});
  assert.equal(C.recordProgress({version: 1, missions: {'firewall-lockout': 'complete'}}, 'started').missions['firewall-lockout'], 'complete');
  assert.deepEqual(C.recordProgress(null, 'started'), {
    version: 1, completed: [], known: [], labs: [], quizzes: [], missions: {'firewall-lockout': 'started'},
  });
});
