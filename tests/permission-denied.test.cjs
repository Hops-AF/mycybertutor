const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../dist/assets/permission-core.js');

const run = (lab, lines) => lines.map(l => P.exec(lab, l));
const out = r => [].concat(r).flatMap(x => x.lines).join('\n');
const ticks = (lab, n) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...P.tick(lab).events); return ev; };
const ok = (lab, id) => P.checks(lab).find(c => c.id === id)?.ok;

const SOLUTIONS = {
  uploads: ['sudo chown www-data:www-data /var/www/html/uploads', 'sudo chmod 755 /var/www/html/uploads'],
  secrets: ['sudo chown root:www-data /var/www/shop/.env', 'sudo chmod 640 /var/www/shop/.env', 'sudo rm /var/backups/.env.bak', 'sudo chmod 600 /home/ops/.ssh/id_ed25519'],
  shared: ['sudo usermod -aG deploy maria', 'sudo chmod g+s /srv/releases', 'sudo chgrp -R deploy /srv/releases', 'sudo chmod -R g+w /srv/releases']
};

test('every mission solution closes its ticket after a quiet hour', () => {
  for (const m of P.MISSIONS) {
    const lab = P.createLab(m.id);
    assert.equal(P.isComplete(lab), false);
    const res = run(lab, SOLUTIONS[m.id]);
    assert.doesNotMatch(out(res), /denied|not permitted|cannot|skipped|invalid/i, `${m.id}: ${out(res)}`);
    assert.equal(P.isComplete(lab), false, `${m.id}: needs the watch`);
    const w = P.watchHour(lab);
    assert.deepEqual(w.events, [], `${m.id}: ${JSON.stringify(w.events)}`);
    assert.equal(P.isComplete(lab), true, `${m.id}: ${JSON.stringify(P.checks(lab))}`);
    assert.equal(lab.abuses + lab.outages, 0);
  }
});

test('mode strings and chmod follow GNU semantics', () => {
  const lab = P.createLab('shared');
  assert.match(out(P.exec(lab, 'ls -ld /srv/src')), /^drwxrws--- .* root +developers/);
  assert.match(out(P.exec(lab, 'stat -c "%a %A %U:%G" /srv/src')), /^2770 drwxrws--- root:developers$/);
  assert.equal(P.modeString({type: 'dir', mode: 0o1777}), 'drwxrwxrwt');
  assert.equal(P.modeString({type: 'file', mode: 0o4644}), '-rwSr--r--');
  const f = {type: 'file', mode: 0o644};
  assert.equal(P.applyMode(f, 'u+x,g=rw,o-r'), 0o760);
  assert.equal(P.applyMode(f, 'a+X'), 0o644, 'X only adds x to dirs or already-executable files');
  assert.equal(P.applyMode({type: 'dir', mode: 0o2775}, '755'), 0o2755, 'three digits keep a directory’s setgid bit');
  assert.equal(P.applyMode({type: 'dir', mode: 0o2775}, '0755'), 0o755);
  assert.match(out(P.exec(lab, 'chmod 700 /srv/releases')), /Operation not permitted/);
  assert.match(out(P.exec(lab, 'sudo chmod 99 /srv/releases')), /invalid mode/);
});

test('access needs x on every directory on the way, and groups count', () => {
  const lab = P.createLab('secrets');
  run(lab, ['sudo chmod 700 /home/ops/.ssh']);
  assert.equal(P.can(lab, 'jsmith', '/home/ops/.ssh/id_ed25519', 'r'), false, 'blocked at the directory');
  assert.match(P.explain(lab, 'jsmith', '/home/ops/.ssh/id_ed25519', 'r'), /can’t get past/);
  assert.equal(P.can(lab, 'ops', '/home/ops/.ssh/id_ed25519', 'r'), true);
  assert.match(out(P.exec(lab, 'sudo -u jsmith cat /home/ops/.ssh/id_ed25519')), /Permission denied/);
  assert.match(out(P.exec(lab, 'namei -l /home/ops/.ssh/id_ed25519')), /drwx------ ops +ops +\.ssh/);
  assert.match(out(P.exec(lab, 'cat /var/log/auth.log | grep -c jsmith')), /^[1-9]/, 'analyst reads adm logs through the group');
  assert.match(out(P.exec(lab, 'sudo -u jsmith cat /var/log/auth.log')), /Permission denied/);
});

test('uploads: 777 works for the app and for jsmith, who plants a web shell', () => {
  const lab = P.createLab('uploads');
  assert.match(out(P.exec(lab, 'sudo -u www-data touch /var/www/html/uploads/a.jpg')), /cannot touch .*Permission denied/);
  P.exec(lab, 'sudo chmod 777 /var/www/html/uploads');
  assert.ok(P.insights(lab).some(i => i.id === 'wide'));
  const ev = ticks(lab, 4);
  assert.ok(ev.some(e => e.type === 'abuse' && e.cause === 'world-writable'));
  assert.equal(ok(lab, 'no-shell'), false);
  assert.match(out(P.exec(lab, 'find /var/www/html -user jsmith')), /\.thumb-cache\.php/);
  assert.doesNotMatch(out(P.exec(lab, 'ls /var/www/html/uploads')), /thumb-cache/, 'hidden without -a');
  assert.match(out(P.exec(lab, 'find /var/www -perm -o+w -type d')), /uploads/);
  run(lab, ['sudo rm /var/www/html/uploads/.thumb-cache.php', ...SOLUTIONS.uploads]);
  P.watchHour(lab);
  assert.equal(P.isComplete(lab), true);
});

test('uploads: a planted incident file in the site root blocks closure after uploads are repaired', () => {
  const lab = P.createLab('uploads');
  run(lab, SOLUTIONS.uploads);
  const root = '/var/www/html';
  const evidence = root + '/wp-check.php';
  lab.fs[evidence] = {...lab.fs[root + '/index.php'], owner: 'jsmith', content: '[simulated incident evidence]', shell: true};
  lab.flags.planted = true;
  P.watchHour(lab);
  assert.equal(P.isComplete(lab), false);
  assert.equal(ok(lab, 'no-shell'), false);
  assert.ok(P.vitals(lab).some(row => row.bad && row.v === root));

  P.exec(lab, 'sudo rm ' + evidence);
  P.watchHour(lab);
  assert.equal(P.isComplete(lab), true);
});

test('uploads: handing the whole web root to the app fails the least-privilege check', () => {
  const lab = P.createLab('uploads');
  P.exec(lab, 'sudo chown -R www-data:www-data /var/www/html');
  assert.equal(ok(lab, 'app-writes'), true);
  assert.equal(ok(lab, 'webroot'), false);
  assert.ok(P.insights(lab).some(i => i.id === 'webroot'));
  assert.match(out(P.exec(lab, 'sudo chown -R www-data /var')), /skipped in this lab/);
});

test('secrets: chmod 600 on a root-owned .env takes the shop down', () => {
  const lab = P.createLab('secrets');
  P.exec(lab, 'sudo chmod 600 /var/www/shop/.env');
  assert.equal(ok(lab, 'env-private'), true);
  assert.equal(ok(lab, 'env-app'), false);
  const ev = ticks(lab, 1);
  assert.equal(ev[0].type, 'outage');
  assert.match(out(P.exec(lab, 'tail -n 1 /var/log/nginx/error.log')), /parse_ini_file.*Permission denied/);
});

test('secrets: SSH refuses a private key others can read', () => {
  const lab = P.createLab('secrets');
  assert.match(out(P.exec(lab, 'cat /var/log/backup.log')), /UNPROTECTED PRIVATE KEY FILE[\s\S]*Permissions 0644/);
  P.exec(lab, 'sudo chmod 640 /home/ops/.ssh/id_ed25519');
  ticks(lab, 15);
  assert.match(out(P.exec(lab, 'tail -n 8 /var/log/backup.log')), /Permissions 0640 .* are too open/);
  P.exec(lab, 'sudo chmod 600 /home/ops/.ssh/id_ed25519');
  ticks(lab, 15);
  assert.match(out(P.exec(lab, 'tail -n 1 /var/log/backup.log')), /backup complete/);
  assert.equal(ok(lab, 'ssh-key'), true);
});

test('shared: usermod -G without -a drops her other groups', () => {
  const lab = P.createLab('shared');
  P.exec(lab, 'sudo usermod -G deploy maria');
  assert.deepEqual(P.groupsOf(lab, 'maria'), ['maria', 'deploy']);
  assert.equal(ok(lab, 'maria-dev'), false);
  assert.ok(P.insights(lab).some(i => i.id === 'replaced'));
  assert.ok(ticks(lab, 10).some(e => e.cause === 'lost-group'));
  P.exec(lab, 'sudo usermod -aG developers maria');
  assert.equal(ok(lab, 'maria-dev'), true);
  assert.match(out(P.exec(lab, 'groups maria')), /maria : maria deploy developers/);
});

test('shared: without setgid the second person can’t add notes; with it they can', () => {
  let lab = P.createLab('shared');
  P.exec(lab, 'sudo usermod -aG deploy maria');
  const ev = ticks(lab, 20);
  assert.ok(ev.some(e => e.cause === 'group-mismatch'));
  lab = P.createLab('shared');
  run(lab, ['sudo usermod -aG deploy maria', 'sudo chmod g+s /srv/releases']);
  assert.deepEqual(ticks(lab, 30), []);
  assert.equal(ok(lab, 'old-builds'), false, 'the folders from before still belong to tom');
  assert.match(out(P.exec(lab, 'ls -l /srv/releases')), /tom +deploy[\s\S]*maria +deploy/);
});

test('shared: admin groups and 777 are flagged', () => {
  const lab = P.createLab('shared');
  P.exec(lab, 'sudo usermod -aG deploy,sudo maria');
  assert.equal(ok(lab, 'no-admin'), false);
  assert.ok(P.insights(lab).some(i => i.id === 'admin'));
  P.exec(lab, 'sudo gpasswd -d maria sudo');
  assert.equal(ok(lab, 'no-admin'), undefined, 'the check hides again once it passes');
  P.exec(lab, 'sudo chmod 777 /srv/releases');
  assert.ok(ticks(lab, 7).some(e => e.type === 'abuse'));
});

test('guardrails and shell parsing', () => {
  const lab = P.createLab('uploads');
  assert.match(out(P.exec(lab, 'sudo chmod -R 777 /')), /skipped in this lab/);
  assert.match(out(P.exec(lab, 'sudo rm -rf /var/www/html/uploads')), /skipped in this lab/);
  assert.match(out(P.exec(lab, 'usermod -aG sudo jsmith')), /usermod: Permission denied/);
  assert.match(out(P.exec(lab, 'sudo -i')), /keeps you as analyst/);
  assert.match(out(P.exec(lab, 'sudo echo hi > /etc/hostname')), /sudo doesn’t apply/);
  assert.equal(out(P.exec(lab, 'nope && echo no')), 'nope: command not found');
  assert.equal(out(P.exec(lab, 'nope || echo yes')), 'nope: command not found\nyes');
  assert.match(out(P.exec(lab, 'getent group adm')), /^adm:x:4:.*analyst/);
  assert.match(out(P.exec(lab, 'echo "open')), /unexpected EOF/);
  assert.equal(P.complete(lab, 'cat /etc/php/8.3/fpm/pool.d/w'), 'cat /etc/php/8.3/fpm/pool.d/www.conf ');
  assert.equal(P.complete(lab, 'sudo chm'), 'sudo chmod ');
  assert.deepEqual(P.exec(lab, 'id').errorLines, []);
  assert.deepEqual(P.exec(lab, 'echo "Permission denied"').errorLines, []);
});

test('saved progress only records closed tickets and validated bests', () => {
  const clean = P.cleanSave({version: 1, done: {uploads: true, other: true}, best: {uploads: {minutes: 1e6, abuses: -2, outages: 'x'}}});
  assert.deepEqual(clean, {version: 1, done: {uploads: true}, best: {uploads: {minutes: 999, abuses: 0, outages: 0}}});
  assert.deepEqual(P.recordProgress(null, 'started').missions, {'permission-denied': 'started'});
  assert.equal(P.recordProgress({version: 1, missions: {'permission-denied': 'complete'}}, 'started').missions['permission-denied'], 'complete');
});

test('a snapshot resumes the case with the same state', () => {
  const original = P.createLab('shared');
  run(original, ['cd /srv/releases', 'sudo usermod -aG deploy maria']);
  ticks(original, 12);
  const data = JSON.parse(JSON.stringify(P.snapshot(original)));
  assert.equal(data.mission, undefined);
  const resumed = P.restore('shared', data);
  assert.ok(resumed);
  assert.equal(P.prompt(resumed), P.prompt(original));
  assert.deepEqual(P.checks(resumed), P.checks(original));
  run(resumed, SOLUTIONS.shared.slice(1));
  P.watchHour(resumed);
  assert.equal(P.isComplete(resumed), true);
  const snap = P.snapshot(P.createLab('secrets'));
  assert.equal(P.restore('missing', snap), null);
  assert.equal(P.restore('secrets', null), null);
  assert.equal(P.restore('secrets', {...snap, fs: {'/': null}}), null);
  assert.equal(P.restore('secrets', {...snap, users: [{name: 'x'}]}), null);
});
