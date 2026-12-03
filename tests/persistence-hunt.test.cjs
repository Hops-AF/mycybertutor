const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../dist/assets/persistence-core.js');

const run = (lab, lines) => lines.map(l => P.exec(lab, l));
const out = r => [].concat(r).flatMap(x => x.lines).join('\n');
const ticks = (lab, n) => { const ev = []; for (let i = 0; i < n; i++) ev.push(...P.tick(lab).events); return ev; };

const SOLUTIONS = {
  miner: ['sudo crontab -r -u www-data', 'sudo pkill -9 kworkerds', 'sudo rm -rf /tmp/.X11-unix/.k'],
  backdoor: [
    'sudo systemctl disable --now dbus-sync', 'sudo rm /usr/local/bin/dbus-sync',
    "sudo sed -i '/sync@vps-4471/d' /home/deploy/.ssh/authorized_keys",
    "sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", 'sudo systemctl restart sshd'
  ],
  footholds: [`sudo iptables -A OUTPUT -d ${P.C2} -j DROP`, `sudo userdel svc-backup && sudo rm /etc/cron.d/sys-update && sudo sed -i '/${P.C2}/d' /root/.bashrc`]
};

test('every mission solution closes its ticket after a quiet hour', () => {
  for (const m of P.MISSIONS) {
    const lab = P.createLab(m.id);
    const res = run(lab, SOLUTIONS[m.id]);
    assert.doesNotMatch(out(res), /denied|not found|cannot|refusing|Usage|usage|Skipped/, `${m.id}: solution printed ${out(res)}`);
    assert.equal(P.isComplete(lab), false, `${m.id}: needs the watch`);
    const w = P.watchHour(lab);
    assert.deepEqual(w.events, [], `${m.id}: ${JSON.stringify(w.events)}`);
    assert.equal(P.isComplete(lab), true, `${m.id}: ${JSON.stringify(P.checks(lab))}`);
  }
});

test('killing the miner without removing the cron job: it comes back within two minutes', () => {
  const lab = P.createLab('miner');
  assert.match(out(P.exec(lab, 'ps aux')), /kworkerds/);
  assert.match(out(P.exec(lab, 'kill -9 4412')), /Operation not permitted/);
  P.exec(lab, 'sudo kill -9 4412');
  assert.doesNotMatch(out(P.exec(lab, 'ps aux')), /kworkerds/);
  const ev = ticks(lab, 2);
  assert.ok(ev.some(e => e.type === 'reinfect' && e.cause === 'cron'));
  assert.match(out(P.exec(lab, 'top')), /kworkerds/);
});

test('discovery commands reveal the footholds; root-only places need sudo', () => {
  const lab = P.createLab('miner');
  assert.match(out(P.exec(lab, 'crontab -l -u www-data')), /must be privileged/);
  assert.match(out(P.exec(lab, 'sudo crontab -l -u www-data')), /203\.0\.113\.66\/k\.sh/);
  assert.doesNotMatch(out(P.exec(lab, 'ls /tmp')), /X11/);
  assert.match(out(P.exec(lab, 'ls -la /tmp')), /\.X11-unix/);
  assert.match(out(P.exec(lab, 'grep CRON /var/log/syslog | tail -n 2')), /www-data/);
  assert.match(out(P.exec(lab, 'file /tmp/.X11-unix/.k/kworkerds')), /ELF 64-bit/);
  assert.match(out(P.exec(lab, 'grep avatar.php /var/log/nginx/access.log | wc -l')), /^2$/);
  assert.match(out(P.exec(lab, 'find /tmp -mmin -300 -type f')), /kworkerds/);
});

test('a Restart=always service survives kill; disabling it holds', () => {
  const lab = P.createLab('backdoor');
  assert.match(out(P.exec(lab, 'ss -tnp')), /Run it with sudo/);
  assert.match(out(P.exec(lab, 'sudo ss -tnp')), /dbus-sync.*|203\.0\.113\.66:4444/);
  P.exec(lab, 'sudo pkill dbus-sync');
  assert.ok(ticks(lab, 1).some(e => e.cause === 'systemd'));
  P.exec(lab, 'sudo systemctl disable --now dbus-sync');
  assert.match(out(P.exec(lab, 'systemctl status dbus-sync')), /inactive \(dead\)/);
});

test('removing the backdoor but leaving the key: the attacker logs back in and reinstalls it', () => {
  const lab = P.createLab('backdoor');
  run(lab, ['sudo systemctl disable --now dbus-sync', 'sudo rm /usr/local/bin/dbus-sync /etc/systemd/system/dbus-sync.service']);
  const ev = ticks(lab, 6);
  const back = ev.find(e => e.type === 'reinfect');
  assert.equal(back.cause, 'ssh-key');
  assert.match(out(P.exec(lab, 'grep Accepted /var/log/auth.log | tail -n 1')), /Accepted publickey for deploy from 198\.51\.100\.23/);
  assert.match(out(P.exec(lab, 'systemctl status dbus-sync')), /active \(running\)/);
});

test('deleting the key but keeping password logins: the guessed password still works until sshd restarts', () => {
  const lab = P.createLab('backdoor');
  run(lab, ['sudo systemctl disable --now dbus-sync', 'sudo rm /usr/local/bin/dbus-sync', "sudo sed -i '/sync@vps-4471/d' /home/deploy/.ssh/authorized_keys",
    "sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config"]);
  assert.ok(P.insights(lab).some(i => i.id === 'sshd-restart'));
  const ev = ticks(lab, 6);
  assert.equal(ev.find(e => e.type === 'reinfect').cause, 'password');
  assert.equal(P.checks(lab)[1].ok, true, 'the CI key is kept');
});

test('deleting the whole authorized_keys file breaks CI; tee -a puts the key back', () => {
  const lab = P.createLab('backdoor');
  P.exec(lab, 'sudo rm /home/deploy/.ssh/authorized_keys');
  assert.equal(P.checks(lab)[1].ok, false);
  assert.ok(P.insights(lab).some(i => i.id === 'keysfile'));
  assert.match(out(P.exec(lab, `sudo echo '${P.CI_KEY}' >> /home/deploy/.ssh/authorized_keys`)), /sudo does not apply/);
  P.exec(lab, `echo '${P.CI_KEY}' | sudo tee -a /home/deploy/.ssh/authorized_keys`);
  assert.equal(P.checks(lab)[1].ok, true);
});

test('footholds reinstall each other until the attacker server is blocked', () => {
  let lab = P.createLab('footholds');
  assert.match(out(P.exec(lab, "awk -F: '$3==0' /etc/passwd")), /svc-backup:x:0:0/);
  P.exec(lab, 'sudo userdel svc-backup');
  const ev = ticks(lab, 5);
  assert.ok(ev.some(e => e.type === 'reinfect' && e.restored.includes('the svc-backup account')));

  lab = P.createLab('footholds');
  run(lab, [`sudo iptables -A OUTPUT -d ${P.C2} -j DROP`, 'sudo userdel svc-backup']);
  assert.deepEqual(ticks(lab, 9).filter(e => e.type === 'reinfect'), []);
  assert.match(out(P.exec(lab, 'grep Failed /var/log/syslog | tail -n 1')), /blocked by your firewall rule/);
  run(lab, ['sudo rm /etc/cron.d/sys-update', `sudo sed -i '/${P.C2}/d' /root/.bashrc`]);
  assert.match(out(P.exec(lab, 'sudo cat /root/.bashrc')), /alias ll/);
  P.watchHour(lab);
  assert.equal(P.isComplete(lab), true);
});

test('shell parsing: pipes, chains, quotes, globs, redirects and completion', () => {
  const lab = P.createLab('footholds');
  assert.equal(out(P.exec(lab, 'false_cmd && echo no')), 'false_cmd: command not found');
  assert.equal(out(P.exec(lab, 'false_cmd || echo yes')), 'false_cmd: command not found\nyes');
  assert.match(out(P.exec(lab, 'cat /etc/passwd | grep -c bash')), /^\d+$/);
  assert.equal(out(P.exec(lab, 'echo "a b" | cut -d" " -f2')), 'b');
  assert.equal(out(P.exec(lab, 'find / -name sys-update 2>/dev/null')), '/etc/cron.d/sys-update');
  assert.equal(P.complete(lab, 'cat /etc/cron.d/sy'), 'cat /etc/cron.d/sys-update ');
  assert.equal(P.complete(lab, 'syst'), 'systemctl ');
  assert.match(out(P.exec(lab, 'sudo -i')), /keeps you as analyst/);
  assert.match(out(P.exec(lab, 'echo "unterminated')), /unexpected EOF/);
  assert.match(out(P.exec(lab, 'sudo rm -rf /etc')), /refusing/);
  assert.match(out(P.exec(lab, 'ls /etc/cron.d/*')), /sys-update/);
});

test('saved progress only records closed tickets and validated bests', () => {
  const clean = P.cleanSave({version: 1, done: {miner: true, other: true}, best: {miner: {minutes: 1e6, comebacks: -2, contained: 'yes'}}});
  assert.deepEqual(clean, {version: 1, done: {miner: true}, best: {miner: {minutes: 999, comebacks: 0, contained: false}}});
  assert.deepEqual(P.recordProgress(null, 'started').missions, {'persistence-hunt': 'started'});
  assert.equal(P.recordProgress({version: 1, missions: {'persistence-hunt': 'complete'}}, 'started').missions['persistence-hunt'], 'complete');
});

test('command feedback can distinguish simulated errors from ordinary output', () => {
  const lab = P.createLab('miner');
  const result = P.exec(lab, 'echo "Permission denied"; unknown_command || echo recovered');
  assert.deepEqual(result.lines, ['Permission denied', 'unknown_command: command not found', 'recovered']);
  assert.deepEqual(result.errorLines, ['unknown_command: command not found']);
  assert.match(P.exec(lab, 'echo "unfinished').errorLines[0], /unexpected EOF/);
  assert.deepEqual(P.exec(lab, 'ps aux').errorLines, []);
});

test('an unfinished server snapshot resumes the case with the same state and history', () => {
  const original = P.createLab('backdoor');
  run(original, ['cd /etc/ssh', 'sudo systemctl disable --now dbus-sync', 'sudo rm /usr/local/bin/dbus-sync']);
  const data = JSON.parse(JSON.stringify(P.snapshot(original)));
  assert.equal(data.mission, undefined);
  const resumed = P.restore('backdoor', data);
  assert.ok(resumed);
  assert.equal(P.prompt(resumed), P.prompt(original));
  assert.deepEqual(P.checks(resumed), P.checks(original));
  assert.deepEqual(resumed.history, original.history);
  assert.equal(resumed.minute, original.minute);
  run(resumed, SOLUTIONS.backdoor.slice(2));
  P.watchHour(resumed);
  assert.equal(P.isComplete(resumed), true);
});

test('invalid and incomplete server snapshots fall back to a fresh ticket', () => {
  const snapshot = P.snapshot(P.createLab('footholds'));
  assert.equal(P.restore('missing', snapshot), null);
  assert.equal(P.restore('footholds', null), null);
  assert.equal(P.restore('footholds', {...snapshot, fw: {out: [], in: null}}), null);
  assert.equal(P.restore('footholds', {...snapshot, fs: {'/': null}}), null);
});
