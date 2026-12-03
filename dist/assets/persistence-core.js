/* Persistence Hunt: a simulated Linux server with an attacker's footholds on it.
   Everything here is a fictional model. Nothing runs on a real machine or touches the network. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PersistenceCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C2 = '203.0.113.66', ATTACKER = '198.51.100.23', CI_IP = '10.0.0.40', ME_IP = '10.0.0.5';
  const ATTACKER_KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIHq8vT2mXk0Lr4c9Qf1pWz7sYd3NbE6uJx5aK2oR8tG sync@vps-4471';
  const CI_KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIM2dP7wQx9cZ4kT1rB8vN6sL3fY0hJ5gE2uA9oW7iKq deploy@ci-runner';
  const MINER_CRON = `*/2 * * * * [captured script-launch evidence: http://${C2}/k.sh]`;
  const BASHRC_LINE = `# [captured script-launch evidence: http://${C2}/u.sh]`;
  const CROND_LINE = `*/5 * * * * root [captured script-launch evidence: http://${C2}/u.sh]`;
  const BASHRC_BASE = ['# ~/.bashrc: executed by bash(1) for non-login shells.', '', '[ -z "$PS1" ] && return', '', 'HISTCONTROL=ignoredups:ignorespace', 'HISTSIZE=1000', '', "PS1='${debian_chroot:+($debian_chroot)}\\u@\\h:\\w\\$ '", '', "alias ll='ls -alF'", "alias la='ls -A'", '', 'if [ -f /etc/bash_completion ]; then', '    . /etc/bash_completion', 'fi'];

  /* ---------------- time ---------------- */
  const START = Date.UTC(2026, 10, 29, 9, 40);
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dt = m => new Date(START + m * 60000);
  const clock = m => { const d = dt(m); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const syslogTime = (m, s = 0) => { const d = dt(m); return `${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(s % 60)}`; };
  const lsTime = m => { const d = dt(m); return `${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };

  /* ---------------- filesystem ---------------- */
  const D = (owner = 'root', mode = 'drwxr-xr-x', mtime = -40000) => ({type: 'dir', owner, group: owner, mode, mtime});
  const F = (content, owner = 'root', mode = '-rw-r--r--', mtime = -40000, extra = {}) => ({type: 'file', content: Array.isArray(content) ? content.join('\n') : content, owner, group: owner, mode, mtime, ...extra});
  function norm(cwd, p) {
    if (!p) return cwd;
    if (p === '~' || p.startsWith('~/')) p = '/home/analyst' + p.slice(1);
    const parts = (p.startsWith('/') ? p : cwd + '/' + p).split('/');
    const out = [];
    for (const s of parts) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s); }
    return '/' + out.join('/');
  }
  const parent = p => p === '/' ? '/' : p.slice(0, p.lastIndexOf('/')) || '/';
  const base = p => p.slice(p.lastIndexOf('/') + 1);
  function children(lab, dir) {
    const pre = dir === '/' ? '/' : dir + '/';
    const out = new Set();
    for (const k of Object.keys(lab.fs)) if (k !== dir && k.startsWith(pre)) out.add(k.slice(pre.length).split('/')[0]);
    return [...out].sort((a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')));
  }
  function mkdirp(lab, dir, owner = 'root') {
    const segs = dir.split('/').filter(Boolean);
    let cur = '';
    for (const s of segs) { cur += '/' + s; if (!lab.fs[cur]) lab.fs[cur] = D(owner, 'drwxr-xr-x', lab.minute); }
  }
  function write(lab, path, content, owner = 'root', mode) {
    mkdirp(lab, parent(path), owner);
    const old = lab.fs[path];
    lab.fs[path] = F(content, old ? old.owner : owner, mode || (old ? old.mode : '-rw-r--r--'), lab.minute, old && old.size ? {size: old.size, kind: old.kind} : {});
  }
  const isRootOnly = f => f && f.priv;

  /* ---------------- users ---------------- */
  const BASE_USERS = [
    ['root', 0, 0, '/root', '/bin/bash'], ['daemon', 1, 1, '/usr/sbin', '/usr/sbin/nologin'], ['www-data', 33, 33, '/var/www', '/usr/sbin/nologin'],
    ['sshd', 110, 65534, '/run/sshd', '/usr/sbin/nologin'], ['mysql', 112, 118, '/nonexistent', '/bin/false'],
    ['ops', 1000, 1000, '/home/ops', '/bin/bash'], ['analyst', 1001, 1001, '/home/analyst', '/bin/bash']
  ];
  function passwdText(lab) {
    return lab.users.map(u => `${u.name}:x:${u.uid}:${u.gid}:${u.gecos || ''}:${u.home}:${u.shell}`).join('\n');
  }
  function shadowText(lab) {
    return lab.users.map(u => `${u.name}:${u.locked ? '!' : ''}${u.uid >= 1000 || u.name === 'root' || u.name === 'deploy' || u.name === 'svc-backup' ? '$y$j9T$' + (u.name.length * 7919).toString(36) + 'Qm1x…' : '*'}:20420:0:99999:7:::`).join('\n');
  }
  const user = (lab, n) => lab.users.find(u => u.name === n);

  /* ---------------- processes ---------------- */
  const BASE_PROCS = () => [
    {pid: 1, user: 'root', cpu: 0.0, mem: 0.3, start: 'Oct19', cmd: '/sbin/init'},
    {pid: 412, user: 'root', cpu: 0.0, mem: 0.1, start: 'Oct19', cmd: '/usr/sbin/cron -f'},
    {pid: 455, user: 'root', cpu: 0.0, mem: 0.2, start: 'Oct19', cmd: 'sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups'},
    {pid: 501, user: 'syslog', cpu: 0.0, mem: 0.1, start: 'Oct19', cmd: '/usr/sbin/rsyslogd -n -iNONE'},
    {pid: 712, user: 'mysql', cpu: 0.8, mem: 9.6, start: 'Oct19', cmd: '/usr/sbin/mysqld'},
    {pid: 838, user: 'root', cpu: 0.0, mem: 0.4, start: 'Oct19', cmd: 'nginx: master process /usr/sbin/nginx -g daemon on; master_process on;'},
    {pid: 839, user: 'www-data', cpu: 0.3, mem: 0.6, start: 'Oct19', cmd: 'nginx: worker process'},
    {pid: 902, user: 'www-data', cpu: 0.6, mem: 1.9, start: 'Oct19', cmd: 'php-fpm: pool www'},
    {pid: 2201, user: 'root', cpu: 0.0, mem: 0.1, start: '09:38', cmd: 'sshd: analyst [priv]'},
    {pid: 2214, user: 'analyst', cpu: 0.0, mem: 0.1, start: '09:38', cmd: '-bash'}
  ];

  /* ---------------- missions ---------------- */
  function authNoise(host, from, to) {
    const out = [];
    for (let m = from; m < to; m += 37) out.push(`${syslogTime(m, 11)} ${host} sshd[${3100 + (m & 255)}]: Accepted publickey for deploy from ${CI_IP} port ${40000 + (m % 9000)} ssh2: ED25519 SHA256:ci7Q2mVx…`);
    return out;
  }
  function bruteForce(host, at) {
    const names = ['admin', 'test', 'ubuntu', 'oracle', 'postgres', 'git', 'deploy', 'user', 'pi', 'ftpuser', 'deploy', 'jenkins', 'deploy'];
    const out = [];
    for (let i = 0; i < 64; i++) {
      const n = names[i % names.length], invalid = n !== 'deploy';
      out.push(`${syslogTime(at + Math.floor(i / 6), i * 7)} ${host} sshd[${5200 + i}]: Failed password for ${invalid ? 'invalid user ' : ''}${n} from ${ATTACKER} port ${41000 + i * 13} ssh2`);
    }
    out.push(`${syslogTime(at + 11, 2)} ${host} sshd[5290]: Accepted password for deploy from ${ATTACKER} port 42210 ssh2`);
    out.push(`${syslogTime(at + 11, 2)} ${host} sshd[5290]: pam_unix(sshd:session): session opened for user deploy(uid=1002) by (uid=0)`);
    return out;
  }

  const MISSIONS = [
    {
      id: 'miner', number: '01', title: 'It came back', concept: 'Kill the cause, not just the process', host: 'web01',
      ticket: {from: 'Monitoring alert · web01', subject: 'CPU at 100% for three hours', body: 'The store is crawling and nothing was deployed today. Find what is eating the CPU on web01 and stop it for good.'},
      intro: 'You are logged in to web01 as analyst. You can use sudo.',
      build(lab) {
        lab.users.push({name: 'deploy', uid: 1002, gid: 1002, home: '/home/deploy', shell: '/bin/bash'});
        write(lab, '/tmp/.X11-unix/.k/kworkerds', '\u007fELF', 'www-data', '-rwxr-xr-x'); lab.fs['/tmp/.X11-unix/.k/kworkerds'].size = '2.4M'; lab.fs['/tmp/.X11-unix/.k/kworkerds'].kind = 'ELF 64-bit LSB executable, x86-64, statically linked, stripped';
        write(lab, '/tmp/.X11-unix/.k/config.json', ['{', `  "pools": [{"url": "${C2}:3333", "user": "4AxTq…", "pass": "web01"}],`, '  "cpu": {"max-threads-hint": 100},', '  "background": true', '}'], 'www-data');
        lab.fs['/tmp/.X11-unix'].mode = 'drwxrwxrwt'; lab.fs['/tmp/.X11-unix/.k'].owner = 'www-data'; lab.fs['/tmp/.X11-unix/.k'].group = 'www-data';
        for (const p of ['/tmp/.X11-unix', '/tmp/.X11-unix/.k', '/tmp/.X11-unix/.k/kworkerds', '/tmp/.X11-unix/.k/config.json']) lab.fs[p].mtime = -183;
        write(lab, '/var/spool/cron/crontabs/www-data', ['# DO NOT EDIT THIS FILE - edit the master and reinstall.', MINER_CRON], 'www-data', '-rw-------');
        lab.fs['/var/spool/cron/crontabs/www-data'].priv = true; lab.fs['/var/spool/cron/crontabs/www-data'].mtime = -186;
        write(lab, '/var/www/html/uploads/avatar.php', '[Evidence summary: this upload passed a request parameter to an operating system command runner.]', 'www-data'); lab.fs['/var/www/html/uploads/avatar.php'].mtime = -190;
        write(lab, '/var/www/html/uploads/IMG_2041.jpg', '(image)', 'www-data'); lab.fs['/var/www/html/uploads/IMG_2041.jpg'].size = '182K';
        const acc = [];
        for (let m = -300; m < -192; m += 9) acc.push(`10.0.0.${20 + (m & 7)} - - [29/Nov/2026:${clock(m)}:14 +0000] "GET /products/tent-4p HTTP/1.1" 200 18234 "-" "Mozilla/5.0"`);
        acc.push(`${ATTACKER} - - [29/Nov/2026:${clock(-191)}:03 +0000] "POST /upload.php HTTP/1.1" 200 61 "-" "python-requests/2.31"`);
        acc.push(`${ATTACKER} - - [29/Nov/2026:${clock(-190)}:40 +0000] "GET /uploads/avatar.php?c=[command probe] HTTP/1.1" 200 54 "-" "python-requests/2.31"`);
        acc.push(`${ATTACKER} - - [29/Nov/2026:${clock(-186)}:12 +0000] "GET /uploads/avatar.php?c=[script launch: ${C2}/k.sh] HTTP/1.1" 200 0 "-" "python-requests/2.31"`);
        for (let m = -180; m < 0; m += 11) acc.push(`10.0.0.${20 + (m & 7)} - - [29/Nov/2026:${clock(m)}:52 +0000] "GET /products/stove-mini HTTP/1.1" 200 15502 "-" "Mozilla/5.0"`);
        write(lab, '/var/log/nginx/access.log', acc, 'www-data');
        const sys = [];
        for (let m = -186; m < 0; m += 2) sys.push(`${syslogTime(m)} web01 CRON[${6000 + m + 400}]: (www-data) CMD ([captured script launch: http://${C2}/k.sh])`);
        write(lab, '/var/log/syslog', sys.slice(-60), 'syslog');
        write(lab, '/var/log/auth.log', authNoise('web01', -600, 0).concat([`${syslogTime(-2)} web01 sshd[2201]: Accepted publickey for analyst from ${ME_IP} port 53122 ssh2`]), 'syslog');
        spawnMiner(lab, true);
      },
      checks: lab => [
        {id: 'miner-process', label: 'Kill the miner process', ok: !lab.procs.some(p => p.tag === 'miner')},
        {id: 'miner-cron', label: 'Remove the cron job that restarts it', ok: !(lab.fs['/var/spool/cron/crontabs/www-data']?.content || '').includes(C2)},
        {id: 'miner-files', label: 'Delete the miner’s hidden files', ok: !lab.fs['/tmp/.X11-unix/.k/kworkerds'] && !lab.fs['/tmp/.X11-unix/.k/config.json']},
        quietCheck(lab)
      ],
      clean: lab => !lab.procs.some(p => p.tag === 'miner') && !(lab.fs['/var/spool/cron/crontabs/www-data']?.content || '').includes(C2) && !lab.fs['/tmp/.X11-unix/.k/kworkerds'],
      hints: [
        'Find the hungry process first: <code>top</code> or <code>ps aux</code>. Then ask <em>why</em> it is running. Look at <code>/var/log/syslog</code>: <code>grep CRON /var/log/syslog | tail</code>.',
        'Cron jobs live per user. The miner runs as www-data, so check its crontab: <code>sudo crontab -l -u www-data</code>. Remove it with <code>sudo crontab -r -u www-data</code>.',
        'Order: remove the cron job, kill the process (<code>sudo kill -9 PID</code>), then delete the files (<code>sudo rm -rf /tmp/.X11-unix/.k</code>, note the dot). Then press <strong>Watch the next hour</strong>.'
      ],
      lesson: 'Killing the process treats the symptom. Attackers plan for that: a cron job, a service, or a login script brings it back. Find what restarts it, remove that first, then the files, then watch.'
    },
    {
      id: 'backdoor', number: '02', title: 'The way back in', concept: 'Close the door they used', host: 'web01',
      ticket: {from: 'Security team', subject: 'web01 is phoning home', body: `Network monitoring shows web01 holding a connection open to ${C2} on port 4444 for two days. Find what’s calling out, remove it, and make sure whoever set it up can’t just log back in. The CI pipeline deploys as the deploy user with its SSH key, so that key must keep working.`},
      intro: 'Same server, two days later. You can use sudo.',
      build(lab) {
        lab.users.push({name: 'deploy', uid: 1002, gid: 1002, home: '/home/deploy', shell: '/bin/bash'});
        write(lab, '/home/deploy/.ssh/authorized_keys', [CI_KEY, ATTACKER_KEY], 'deploy', '-rw-------');
        lab.fs['/home/deploy/.ssh/authorized_keys'].priv = true; lab.fs['/home/deploy/.ssh/authorized_keys'].mtime = -2860;
        lab.fs['/home/deploy/.ssh'].owner = 'deploy'; lab.fs['/home/deploy/.ssh'].mode = 'drwx------'; lab.fs['/home/deploy/.ssh'].priv = true;
        installBackdoor(lab, true);
        write(lab, '/etc/ssh/sshd_config', ['# This is the sshd server system-wide configuration file.', 'Include /etc/ssh/sshd_config.d/*.conf', '', 'Port 22', 'PermitRootLogin no', 'PubkeyAuthentication yes', 'PasswordAuthentication yes', 'KbdInteractiveAuthentication no', 'UsePAM yes', 'X11Forwarding no', 'PrintMotd no', 'Subsystem sftp /usr/lib/openssh/sftp-server']);
        const at = -2880;
        const auth = authNoise('web01', -4000, at).concat(bruteForce('web01', at), [
          `${syslogTime(at + 15, 31)} web01 sudo:   deploy : TTY=pts/1 ; PWD=/home/deploy ; USER=root ; COMMAND=/usr/bin/systemctl enable --now dbus-sync.service`
        ], authNoise('web01', at + 20, -200), [
          `${syslogTime(-1440, 8)} web01 sshd[7781]: Accepted publickey for deploy from ${ATTACKER} port 50112 ssh2: ED25519 SHA256:x4ttK9Lq…`,
          `${syslogTime(-1440, 8)} web01 sshd[7781]: pam_unix(sshd:session): session opened for user deploy(uid=1002) by (uid=0)`
        ], authNoise('web01', -1400, 0), [`${syslogTime(-2)} web01 sshd[2201]: Accepted publickey for analyst from ${ME_IP} port 53122 ssh2`]);
        write(lab, '/var/log/auth.log', auth, 'syslog');
        lab.fs['/var/log/auth.log'].group = 'adm';
        write(lab, '/var/log/syslog', [`${syslogTime(at + 15, 32)} web01 systemd[1]: Started dbus-sync.service - D-Bus session sync.`], 'syslog');
        lab.sshd = {passwordAuth: true};
      },
      checks: lab => [
        {id: 'attacker-key', label: 'Remove the attacker’s SSH key', ok: !(lab.fs['/home/deploy/.ssh/authorized_keys']?.content || '').includes('sync@vps-4471')},
        {id: 'deploy-key', label: 'Keep the CI deploy key working', ok: (lab.fs['/home/deploy/.ssh/authorized_keys']?.content || '').includes(CI_KEY)},
        {id: 'backdoor-service', label: 'Stop and disable the backdoor service', ok: !backdoorActive(lab) && !lab.services['dbus-sync']?.enabled},
        {id: 'backdoor-program', label: 'Delete the backdoor program', ok: !lab.fs['/usr/local/bin/dbus-sync']},
        {id: 'password-access', label: 'Stop password-based access', ok: !passwordLoginWorks(lab)},
        quietCheck(lab)
      ],
      clean: lab => !(lab.fs['/home/deploy/.ssh/authorized_keys']?.content || '').includes('sync@vps-4471') && !backdoorActive(lab) && !lab.services['dbus-sync']?.enabled && !lab.fs['/usr/local/bin/dbus-sync'] && !passwordLoginWorks(lab),
      hints: [
        `Start from the connection: <code>sudo ss -tnp</code> shows which program holds the link to ${C2}. Then <code>systemctl status</code> that program’s name to see if a service starts it.`,
        'A service with <code>Restart=always</code> comes straight back after <code>kill</code>. Use <code>sudo systemctl disable --now dbus-sync</code>, then delete <code>/usr/local/bin/dbus-sync</code>. Then read <code>/var/log/auth.log</code>: how did they get in, and how do they get back?',
        `Remove only the attacker’s key line: <code>sudo sed -i '/sync@vps-4471/d' /home/deploy/.ssh/authorized_keys</code>. Then stop password logins: <code>sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config</code> and <code>sudo systemctl restart ssh</code>.`
      ],
      lesson: 'Getting in and staying in are two different problems. Remove the backdoor, then close the doors they used: the stolen password and the key they added. Otherwise they just log in again tonight.'
    },
    {
      id: 'footholds', number: '03', title: 'Every last foothold', concept: 'Footholds protect each other', host: 'web02',
      ticket: {from: 'Incident lead', subject: 'The svc-backup account keeps coming back', body: 'Yesterday someone deleted a strange account called svc-backup on web02. This morning it was back. Find every foothold the attacker left, remove them so they stay gone, and prove it by watching the server for an hour.'},
      intro: 'You are logged in to web02 as analyst. You can use sudo.',
      build(lab) {
        lab.users.push({name: 'svc-backup', uid: 0, gid: 0, gecos: 'Backup Service', home: '/var/backups/.svc', shell: '/bin/bash', attacker: true});
        write(lab, '/etc/cron.d/sys-update', ['# system update check', 'SHELL=/bin/sh', CROND_LINE], 'root', '-rw-r--r--'); lab.fs['/etc/cron.d/sys-update'].mtime = -1450;
        write(lab, '/root/.bashrc', BASHRC_BASE.concat(['', BASHRC_LINE]), 'root', '-rw-r--r--'); lab.fs['/root/.bashrc'].priv = true; lab.fs['/root/.bashrc'].mtime = -1449;
        lab.fs['/root'].priv = true; lab.fs['/root'].mode = 'drwx------';
        mkdirp(lab, '/var/backups/.svc');
        const auth = authNoise('web02', -4000, -1460).concat([
          `${syslogTime(-1462, 40)} web02 sshd[4410]: Accepted password for ops from ${ATTACKER} port 51800 ssh2`,
          `${syslogTime(-1461, 2)} web02 sudo:      ops : TTY=pts/0 ; PWD=/home/ops ; USER=root ; COMMAND=/usr/bin/bash`,
          `${syslogTime(-1460, 9)} web02 useradd[4471]: new user: name=svc-backup, UID=0, GID=0, home=/var/backups/.svc, shell=/bin/bash, from=/dev/pts/0`,
          `${syslogTime(-1460, 12)} web02 passwd[4473]: pam_unix(passwd:chauthtok): password changed for svc-backup`,
          `${syslogTime(-60, 1)} web02 userdel[8810]: delete user 'svc-backup'`,
          `${syslogTime(-55, 0)} web02 useradd[8901]: new user: name=svc-backup, UID=0, GID=0, home=/var/backups/.svc, shell=/bin/bash`,
          `${syslogTime(-30, 44)} web02 sshd[9020]: Accepted password for svc-backup from ${ATTACKER} port 52611 ssh2`
        ], [`${syslogTime(-2)} web02 sshd[2201]: Accepted publickey for analyst from ${ME_IP} port 53122 ssh2`]);
        write(lab, '/var/log/auth.log', auth, 'syslog');
        const sys = [];
        for (let m = -60; m < 0; m += 5) sys.push(`${syslogTime(m)} web02 CRON[${7000 + m + 100}]: (root) CMD ([captured script launch: http://${C2}/u.sh])`);
        write(lab, '/var/log/syslog', sys, 'syslog');
        lab.sshd = {passwordAuth: true};
        lab.users.find(u => u.name === 'ops').note = 'on-call admin';
      },
      checks: lab => [
        {id: 'root-cron', label: 'Remove the root cron job', ok: !cronDHas(lab)},
        {id: 'shell-startup', label: 'Remove the hidden shell startup line', ok: !(lab.fs['/root/.bashrc']?.content || '').includes(C2)},
        {id: 'extra-admin', label: 'Remove the extra administrator account', ok: !lab.users.some(u => u.uid === 0 && u.name !== 'root')},
        quietCheck(lab)
      ],
      clean: lab => !cronDHas(lab) && !(lab.fs['/root/.bashrc']?.content || '').includes(C2) && !lab.users.some(u => u.uid === 0 && u.name !== 'root'),
      hints: [
        'Three footholds, and each one reinstalls the other two. Look in <code>/etc/cron.d/</code>, in root’s login script <code>/root/.bashrc</code> (use <code>sudo</code>), and for accounts with UID 0: <code>awk -F: \'$3==0\' /etc/passwd</code>.',
        `Two of them download from ${C2}. Cut that off first and they can’t reinstall anything: <code>sudo iptables -A OUTPUT -d ${C2} -j DROP</code>. The third is a person logging in, so remove the account early.`,
        `One line does it all: <code>sudo userdel svc-backup && sudo rm /etc/cron.d/sys-update && sudo sed -i '/${C2}/d' /root/.bashrc</code>. Then press <strong>Watch the next hour</strong>.`
      ],
      lesson: 'Attackers leave more than one way back, and each one repairs the others. Cut off their server first, remove every foothold in one pass, then watch long enough to be sure nothing returns.'
    }
  ];
  const missionById = id => MISSIONS.find(m => m.id === id);
  function quietCheck(lab) {
    const q = lab.quietSince === null ? 0 : Math.min(60, lab.minute - lab.quietSince);
    return {id: 'watch', label: `Watched for an hour and nothing came back${lab.quietSince !== null && q < 60 ? ` (${q} of 60 minutes)` : ''}`, ok: lab.quietSince !== null && q >= 60, quiet: true};
  }
  const cronDHas = lab => Object.keys(lab.fs).some(k => k.startsWith('/etc/cron.d/') && lab.fs[k].type === 'file' && lab.fs[k].content.includes(C2));
  const backdoorActive = lab => !!lab.services['dbus-sync']?.active;
  const passwordLoginWorks = lab => lab.sshd.passwordAuth && !user(lab, 'deploy')?.locked && !user(lab, 'deploy')?.changed;

  /* ---------------- attacker behaviour ---------------- */
  function nextPid(lab) { lab.pidSeq += 3 + (lab.pidSeq % 7); return lab.pidSeq; }
  function spawnMiner(lab, initial) {
    lab.procs.push({pid: initial ? 4412 : nextPid(lab), user: 'www-data', cpu: 97.8 + (lab.minute % 3) / 10, mem: 2.1, start: initial ? '06:34' : clock(lab.minute), cmd: '/tmp/.X11-unix/.k/kworkerds --config=/tmp/.X11-unix/.k/config.json', name: 'kworkerds', tag: 'miner', conn: {port: 3333}});
  }
  function installBackdoor(lab, initial) {
    const restored = [];
    if (!lab.fs['/usr/local/bin/dbus-sync']) { write(lab, '/usr/local/bin/dbus-sync', '\u007fELF', 'root', '-rwxr-xr-x'); Object.assign(lab.fs['/usr/local/bin/dbus-sync'], {size: '894K', kind: 'ELF 64-bit LSB executable, x86-64, dynamically linked, stripped'}); if (!initial) restored.push('/usr/local/bin/dbus-sync'); }
    if (!lab.fs['/etc/systemd/system/dbus-sync.service']) { write(lab, '/etc/systemd/system/dbus-sync.service', ['[Unit]', 'Description=D-Bus session sync', 'After=network-online.target', '', '[Service]', 'ExecStart=/usr/local/bin/dbus-sync', 'Restart=always', 'RestartSec=30', '', '[Install]', 'WantedBy=multi-user.target']); if (!initial) restored.push('dbus-sync.service'); }
    if (initial) for (const p of ['/usr/local/bin/dbus-sync', '/etc/systemd/system/dbus-sync.service']) lab.fs[p].mtime = -2865;
    const s = lab.services['dbus-sync'] || (lab.services['dbus-sync'] = {name: 'dbus-sync', desc: 'D-Bus session sync', unit: '/etc/systemd/system/dbus-sync.service', since: initial ? -2865 : lab.minute});
    if (!s.enabled) { s.enabled = true; if (!initial) restored.push('enabled at boot'); }
    if (!s.active) { s.active = true; s.since = lab.minute; startBackdoorProc(lab, initial); if (!initial) restored.push('running again'); }
    return restored;
  }
  function startBackdoorProc(lab, initial) {
    lab.procs = lab.procs.filter(p => p.tag !== 'backdoor');
    lab.procs.push({pid: initial ? 1187 : nextPid(lab), user: 'root', cpu: 0.1, mem: 0.2, start: initial ? 'Nov27' : clock(lab.minute), cmd: '/usr/local/bin/dbus-sync', name: 'dbus-sync', tag: 'backdoor', conn: {port: 4444}});
  }
  /* The u.sh payload in mission 3: put every foothold back. */
  function reinstallFootholds(lab) {
    const restored = [];
    if (!cronDHas(lab)) { write(lab, '/etc/cron.d/sys-update', ['# system update check', 'SHELL=/bin/sh', CROND_LINE]); restored.push('/etc/cron.d/sys-update'); }
    const rc = lab.fs['/root/.bashrc'];
    if (!rc || !rc.content.includes(C2)) { write(lab, '/root/.bashrc', (rc ? rc.content.split('\n') : []).concat([BASHRC_LINE])); lab.fs['/root/.bashrc'].priv = true; restored.push('the line in /root/.bashrc'); }
    if (!lab.users.some(u => u.name === 'svc-backup')) { lab.users.push({name: 'svc-backup', uid: 0, gid: 0, gecos: 'Backup Service', home: '/var/backups/.svc', shell: '/bin/bash', attacker: true}); restored.push('the svc-backup account'); }
    return restored;
  }
  const blockedOut = (lab, ip) => lab.fw.out.includes(ip);
  const blockedIn = (lab, ip) => lab.fw.in.includes(ip);
  function fetchC2(lab, who, file, out) {
    if (blockedOut(lab, C2)) { out.push(`${syslogTime(lab.minute, 2)} ${lab.host} CRON-HELPER: (${who}) curl: (7) Failed to connect to ${C2} port 80: Connection refused (blocked by your firewall rule)`); return false; }
    return true;
  }
  function cronDue(spec, minute) {
    const f = spec.trim().split(/\s+/)[0];
    if (f === '*') return true;
    const m = /^\*\/(\d+)$/.exec(f);
    return m ? minute % +m[1] === 0 : +f === minute % 60;
  }
  /* One simulated minute. */
  function tick(lab) {
    lab.minute++;
    const host = lab.host, sys = [], auth = [], events = [];
    const mId = lab.mission.id;
    // per-user crontabs
    for (const k of Object.keys(lab.fs).filter(k => k.startsWith('/var/spool/cron/crontabs/') && lab.fs[k].type === 'file')) {
      const u = base(k);
      lab.fs[k].content.split('\n').filter(l => l.trim() && !l.startsWith('#')).forEach(l => {
        if (!cronDue(l, lab.minute)) return;
        const cmd = l.trim().split(/\s+/).slice(5).join(' ');
        sys.push(`${syslogTime(lab.minute)} ${host} CRON[${8000 + lab.minute}]: (${u}) CMD (${cmd})`);
        if (cmd.includes(`${C2}/k.sh`) && fetchC2(lab, u, 'k.sh', sys)) {
          const restored = [];
          if (!lab.fs['/tmp/.X11-unix/.k/kworkerds']) { write(lab, '/tmp/.X11-unix/.k/kworkerds', '\u007fELF', 'www-data', '-rwxr-xr-x'); Object.assign(lab.fs['/tmp/.X11-unix/.k/kworkerds'], {size: '2.4M', kind: 'ELF 64-bit LSB executable, x86-64, statically linked, stripped'}); write(lab, '/tmp/.X11-unix/.k/config.json', `{"pools": [{"url": "${C2}:3333"}], "background": true}`, 'www-data'); restored.push('the miner files in /tmp/.X11-unix/.k'); }
          if (!lab.procs.some(p => p.tag === 'miner')) { spawnMiner(lab); restored.push('the miner process'); }
          if (restored.length) events.push({type: 'reinfect', cause: 'cron', via: `www-data’s crontab (every 2 minutes)`, restored});
        }
      });
    }
    // /etc/cron.d
    for (const k of Object.keys(lab.fs).filter(k => k.startsWith('/etc/cron.d/') && lab.fs[k].type === 'file')) {
      lab.fs[k].content.split('\n').filter(l => /^[\d*]/.test(l.trim())).forEach(l => {
        if (!cronDue(l, lab.minute)) return;
        const parts = l.trim().split(/\s+/);
        const cmd = parts.slice(6).join(' ');
        sys.push(`${syslogTime(lab.minute)} ${host} CRON[${8100 + lab.minute}]: (${parts[5]}) CMD (${cmd})`);
        if (cmd.includes(`${C2}/u.sh`) && fetchC2(lab, parts[5], 'u.sh', sys)) {
          const restored = reinstallFootholds(lab);
          if (restored.length) events.push({type: 'reinfect', cause: 'cron.d', via: `${k} (every 5 minutes, as root)`, restored});
        }
      });
    }
    // systemd Restart=always
    const s = lab.services['dbus-sync'];
    if (s && s.active && !lab.procs.some(p => p.tag === 'backdoor') && !lab.fs['/usr/local/bin/dbus-sync']) {
      s.active = false;
      sys.push(`${syslogTime(lab.minute)} ${host} systemd[1]: dbus-sync.service: Failed at step EXEC spawning /usr/local/bin/dbus-sync: No such file or directory`);
    } else if (s && s.active && !lab.procs.some(p => p.tag === 'backdoor')) {
      startBackdoorProc(lab);
      sys.push(`${syslogTime(lab.minute)} ${host} systemd[1]: dbus-sync.service: Scheduled restart job, restart counter is at ${++s.restarts || (s.restarts = 1)}.`);
      sys.push(`${syslogTime(lab.minute)} ${host} systemd[1]: Started dbus-sync.service - D-Bus session sync.`);
      events.push({type: 'reinfect', cause: 'systemd', via: 'dbus-sync.service (Restart=always)', restored: ['the dbus-sync process']});
    }
    // mission 2: the attacker logs back in every 6 minutes
    if (mId === 'backdoor' && lab.minute % 6 === 3) {
      const port = 50000 + lab.minute * 7 % 9000;
      const keyOk = (lab.fs['/home/deploy/.ssh/authorized_keys']?.content || '').includes('sync@vps-4471');
      if (blockedIn(lab, ATTACKER)) auth.push(`${syslogTime(lab.minute, 5)} ${host} kernel: [UFW BLOCK] IN=eth0 SRC=${ATTACKER} DST=10.0.0.12 PROTO=TCP DPT=22`);
      else if (keyOk || passwordLoginWorks(lab)) {
        auth.push(`${syslogTime(lab.minute, 5)} ${host} sshd[${9000 + lab.minute}]: Accepted ${keyOk ? 'publickey' : 'password'} for deploy from ${ATTACKER} port ${port} ssh2${keyOk ? ': ED25519 SHA256:x4ttK9Lq…' : ''}`);
        lab.attackerSeen = lab.minute;
        const restored = installBackdoor(lab);
        if (restored.length) events.push({type: 'reinfect', cause: keyOk ? 'ssh-key' : 'password', via: keyOk ? 'the attacker’s SSH key in /home/deploy/.ssh/authorized_keys' : 'the deploy password they guessed (password logins are still on)', restored});
      } else auth.push(`${syslogTime(lab.minute, 5)} ${host} sshd[${9000 + lab.minute}]: Connection closed by authenticating user deploy ${ATTACKER} port ${port} [preauth]`);
    }
    if (mId === 'backdoor' && lab.minute % 37 === 0) auth.push(...authNoise(host, lab.minute, lab.minute + 1));
    // mission 3: the on-call admin opens a root shell every 8 minutes; the attacker logs in every 7
    if (mId === 'footholds' && lab.minute % 8 === 4) {
      auth.push(`${syslogTime(lab.minute, 20)} ${host} sudo:      ops : TTY=pts/2 ; PWD=/home/ops ; USER=root ; COMMAND=/usr/bin/bash -i`);
      const rc = lab.fs['/root/.bashrc'];
      if (rc && rc.content.includes(C2) && fetchC2(lab, 'root', 'u.sh', sys)) {
        const restored = reinstallFootholds(lab);
        if (restored.length) events.push({type: 'reinfect', cause: 'bashrc', via: 'the hidden line in /root/.bashrc (it runs whenever someone opens a root shell)', restored});
      }
    }
    if (mId === 'footholds' && lab.minute % 7 === 2) {
      const port = 52000 + lab.minute * 11 % 9000;
      if (blockedIn(lab, ATTACKER)) auth.push(`${syslogTime(lab.minute, 33)} ${host} kernel: [UFW BLOCK] IN=eth0 SRC=${ATTACKER} DST=10.0.0.14 PROTO=TCP DPT=22`);
      else if (lab.users.some(u => u.name === 'svc-backup' && !u.locked)) {
        auth.push(`${syslogTime(lab.minute, 33)} ${host} sshd[${9300 + lab.minute}]: Accepted password for svc-backup from ${ATTACKER} port ${port} ssh2`);
        lab.attackerSeen = lab.minute;
        const restored = reinstallFootholds(lab);
        if (restored.length) events.push({type: 'reinfect', cause: 'account', via: 'the svc-backup account (the attacker logged in and put things back by hand)', restored});
      } else auth.push(`${syslogTime(lab.minute, 33)} ${host} sshd[${9300 + lab.minute}]: Invalid user svc-backup from ${ATTACKER} port ${port}`);
    }
    if (sys.length) appendFile(lab, '/var/log/syslog', sys);
    if (auth.length) appendFile(lab, '/var/log/auth.log', auth);
    events.forEach(() => lab.comebacks++);
    updateQuiet(lab, events.length > 0);
    return {events, lines: events.length ? sys.concat(auth).slice(-4) : []};
  }
  function appendFile(lab, path, lines) {
    const f = lab.fs[path];
    if (!f) return;
    f.content = (f.content ? f.content + '\n' : '') + lines.join('\n');
    f.mtime = lab.minute;
  }
  function updateQuiet(lab, disturbed) {
    const clean = lab.mission.clean(lab);
    if (!clean || disturbed) lab.quietSince = null;
    else if (lab.quietSince === null) lab.quietSince = lab.minute;
  }
  /* Fast-forward: run up to 60 minutes and report what happened. */
  function watchHour(lab) {
    const startMin = lab.minute, events = [];
    if (lab.mission.clean(lab) && lab.quietSince === null) lab.quietSince = lab.minute;
    for (let i = 0; i < 60; i++) {
      const r = tick(lab);
      if (r.events.length) { events.push(...r.events.map(e => ({...e, at: lab.minute}))); break; }
    }
    return {minutes: lab.minute - startMin, events};
  }

  /* ---------------- lab ---------------- */
  function baseFs() {
    const fs = {};
    for (const d of ['/', '/bin', '/boot', '/dev', '/etc', '/etc/cron.d', '/etc/cron.daily', '/etc/ssh', '/etc/systemd', '/etc/systemd/system', '/home', '/home/analyst', '/home/ops', '/opt', '/proc', '/root', '/run', '/srv', '/tmp', '/usr', '/usr/bin', '/usr/lib', '/usr/local', '/usr/local/bin', '/usr/sbin', '/var', '/var/backups', '/var/log', '/var/log/nginx', '/var/spool', '/var/spool/cron', '/var/www', '/var/www/html', '/var/www/html/uploads']) fs[d] = D();
    fs['/tmp'].mode = 'drwxrwxrwt';
    fs['/root'].mode = 'drwx------'; fs['/root'].priv = true;
    fs['/var/spool/cron/crontabs'] = Object.assign(D('root', 'drwx-wx--T'), {priv: true});
    fs['/home/analyst'] = D('analyst'); fs['/home/ops'] = D('ops');
    fs['/var/www/html/uploads'] = D('www-data');
    fs['/etc/hostname'] = F('web01');
    fs['/etc/crontab'] = F(['# /etc/crontab: system-wide crontab', 'SHELL=/bin/sh', 'PATH=/usr/local/sbin:/usr/local/bin:/sbin:/bin:/usr/sbin:/usr/bin', '', '# m h dom mon dow user  command', '17 *    * * *   root    cd / && run-parts --report /etc/cron.hourly', '25 6    * * *   root    test -x /usr/sbin/anacron || run-parts --report /etc/cron.daily']);
    fs['/etc/cron.d/e2scrub_all'] = F(['30 3 * * 0 root test -e /run/systemd/system || SERVICE_MODE=1 /usr/lib/x86_64-linux-gnu/e2fsprogs/e2scrub_all_cron', '10 3 * * * root test -e /run/systemd/system || SERVICE_MODE=1 /sbin/e2scrub_all -A -r']);
    fs['/etc/cron.daily/logrotate'] = F(['#!/bin/sh', '/usr/sbin/logrotate /etc/logrotate.conf'], 'root', '-rwxr-xr-x');
    fs['/etc/ssh/sshd_config'] = F(['Port 22', 'PermitRootLogin no', 'PubkeyAuthentication yes', 'PasswordAuthentication no', 'UsePAM yes']);
    fs['/root/.bashrc'] = Object.assign(F(BASHRC_BASE), {priv: true});
    fs['/home/analyst/.bashrc'] = F(BASHRC_BASE, 'analyst');
    fs['/home/analyst/notes.txt'] = F(['Incident response checklist (taped to the monitor):', '1. Look before you touch: ps, ss, crontab, systemctl, logs.', '2. Contain: cut the attacker off before you start removing things.', '3. Find every way back in, not just the noisy one.', '4. Remove, then watch. If it comes back, you missed something.'], 'analyst');
    fs['/var/www/html/index.php'] = F('<?php require __DIR__."/store/bootstrap.php"; ?>', 'www-data');
    fs['/var/www/html/upload.php'] = F(['<?php', '// TODO: check file type!', 'move_uploaded_file($_FILES["f"]["tmp_name"], "uploads/" . $_FILES["f"]["name"]);', 'echo "ok";'], 'www-data');
    fs['/var/log/syslog'] = F('', 'syslog'); fs['/var/log/auth.log'] = F('', 'syslog');
    fs['/usr/local/bin/backup-db'] = F(['#!/bin/sh', 'mysqldump --all-databases | gzip > /var/backups/db-$(date +%F).sql.gz'], 'root', '-rwxr-xr-x');
    return fs;
  }
  function createLab(id) {
    const m = missionById(id);
    const lab = {
      mission: m, host: m.host, user: 'analyst', cwd: '/home/analyst', minute: 0, pidSeq: 9100,
      fs: baseFs(), users: BASE_USERS.map(([name, uid, gid, home, shell]) => ({name, uid, gid, home, shell})),
      procs: BASE_PROCS(), services: {}, fw: {out: [], in: []}, sshd: {passwordAuth: false},
      history: [], comebacks: 0, quietSince: null, attackerSeen: null, containedFirst: null, firstRemoval: null, complete: false, warned: {}
    };
    lab.fs['/etc/hostname'].content = m.host;
    lab.services.ssh = {name: 'ssh', desc: 'OpenBSD Secure Shell server', active: true, enabled: true, since: -59000, unit: '/lib/systemd/system/ssh.service', system: true};
    lab.services.nginx = {name: 'nginx', desc: 'A high performance web server and a reverse proxy server', active: true, enabled: true, since: -59000, unit: '/lib/systemd/system/nginx.service', system: true};
    lab.services.cron = {name: 'cron', desc: 'Regular background program processing daemon', active: true, enabled: true, since: -59000, unit: '/lib/systemd/system/cron.service', system: true};
    lab.services.mysql = {name: 'mysql', desc: 'MySQL Community Server', active: true, enabled: true, since: -59000, unit: '/lib/systemd/system/mysql.service', system: true};
    m.build(lab);
    if (m.id === 'footholds') lab.fs['/etc/hostname'].content = 'web02';
    return lab;
  }
  const prompt = lab => `${lab.user}@${lab.host}:${lab.cwd === '/home/analyst' ? '~' : lab.cwd.startsWith('/home/analyst/') ? '~' + lab.cwd.slice(13) : lab.cwd}$ `;

  /* ---------------- shell parsing ---------------- */
  function tokenize(line) {
    const out = [];
    let cur = '', q = null, any = false, quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === q) q = null; else if (c === '\\' && q === '"' && i + 1 < line.length) cur += line[++i]; else cur += c; continue; }
      if (c === "'" || c === '"') { q = c; any = true; quoted = true; continue; }
      if (c === '\\' && i + 1 < line.length) { cur += line[++i]; any = true; continue; }
      if (/\s/.test(c)) { if (any) out.push({t: cur, q: quoted}); cur = ''; any = false; quoted = false; continue; }
      if (c === '|' || c === ';' || c === '&' || c === '>') {
        if (any) out.push({t: cur, q: quoted}); cur = ''; any = false; quoted = false;
        if ((c === '&' || c === '|' || c === '>') && line[i + 1] === c) { out.push({op: c + c}); i++; } else out.push({op: c});
        continue;
      }
      cur += c; any = true;
    }
    if (q) return {error: 'unexpected EOF while looking for matching `' + q + "'"};
    if (any) out.push({t: cur, q: quoted});
    return {tokens: out};
  }
  /* Split into commands joined by ; && || and pipelines joined by | */
  function parseLine(line) {
    const tk = tokenize(line);
    if (tk.error) return {error: tk.error};
    const chain = [];
    let pipe = [], cmd = [], join = ';';
    const flushCmd = () => { if (cmd.length) pipe.push(cmd); cmd = []; };
    for (const t of tk.tokens) {
      if (t.op === '|') { if (!cmd.length) return {error: "syntax error near unexpected token `|'"}; flushCmd(); }
      else if (t.op === ';' || t.op === '&&' || t.op === '||') { flushCmd(); if (pipe.length) chain.push({join, pipe}); pipe = []; join = t.op; }
      else if (t.op === '&') { flushCmd(); if (pipe.length) chain.push({join, pipe, bg: true}); pipe = []; join = ';'; }
      else if (t.op === '>' || t.op === '>>') cmd.push({redir: t.op});
      else cmd.push(t);
    }
    flushCmd(); if (pipe.length) chain.push({join, pipe});
    return {chain};
  }

  /* ---------------- commands ---------------- */
  const COMMANDS = ['help', 'ls', 'cd', 'pwd', 'cat', 'less', 'more', 'head', 'tail', 'grep', 'wc', 'sort', 'uniq', 'awk', 'cut', 'ps', 'top', 'kill', 'pkill', 'killall', 'crontab', 'systemctl', 'journalctl', 'ss', 'netstat', 'last', 'who', 'w', 'id', 'whoami', 'hostname', 'uname', 'date', 'uptime', 'history', 'find', 'file', 'rm', 'sed', 'tee', 'echo', 'passwd', 'usermod', 'userdel', 'deluser', 'iptables', 'ufw', 'getent', 'sudo', 'clear', 'curl', 'wget', 'reboot', 'shutdown', 'su', 'nano', 'vi', 'vim', 'chmod', 'touch', 'mkdir', 'stat', 'sleep'];
  const res = (out = [], code = 0, extra = {}) => ({out: [].concat(out), code, ...extra});
  const err = (msg, code = 1) => res([msg], code);
  const nonRootPerm = (lab, ctx, path) => !ctx.root && isRootOnly(lab.fs[path]);
  function canRead(lab, ctx, path) {
    if (ctx.root) return true;
    let p = path;
    while (p !== '/') { if (lab.fs[p]?.priv) return false; p = parent(p); }
    return true;
  }
  function canWrite(lab, ctx, path) {
    if (ctx.root) return true;
    const f = lab.fs[path];
    if (f) return f.owner === 'analyst';
    return lab.fs[parent(path)]?.owner === 'analyst' || parent(path) === '/tmp';
  }
  function readFile(lab, ctx, cmd, p) {
    const path = norm(lab.cwd, p);
    const f = lab.fs[path];
    if (path === '/etc/passwd') return {text: passwdText(lab)};
    if (path === '/etc/shadow') return ctx.root ? {text: shadowText(lab)} : {error: `${cmd}: /etc/shadow: Permission denied`};
    if (!f) {
      if (!canRead(lab, ctx, parent(path))) return {error: `${cmd}: ${p}: Permission denied`};
      return {error: `${cmd}: ${p}: No such file or directory`};
    }
    if (!canRead(lab, ctx, path)) return {error: `${cmd}: ${p}: Permission denied`};
    if (f.type === 'dir') return {error: `${cmd}: ${p}: Is a directory`};
    if (f.content.startsWith('\u007fELF')) return {text: '\u007fELF\u0002\u0001\u0001\u0000\u0000…(binary file, unreadable as text: try `file`)', binary: true};
    return {text: f.content};
  }
  function expandGlob(lab, arg) {
    if (!arg.includes('*') && !arg.includes('?')) return [arg];
    const path = norm(lab.cwd, arg), dir = parent(path), pat = base(path);
    const re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
    const hits = children(lab, dir).filter(n => re.test(n) && (pat.startsWith('.') || !n.startsWith('.')));
    if (!hits.length) return [arg];
    const prefix = arg.slice(0, arg.length - base(arg).length);
    return hits.map(h => prefix + h);
  }
  function flags(args) {
    const f = new Set(), rest = [];
    let opts = {};
    args.forEach((a, i) => {
      if (a.startsWith('--')) { f.add(a); }
      else if (a.startsWith('-') && a.length > 1 && !/^-\d/.test(a)) a.slice(1).split('').forEach(c => f.add(c));
      else rest.push(a);
    });
    return {f, rest, opts};
  }

  function lsLine(lab, name, f) {
    const size = f.size || (f.type === 'dir' ? '4.0K' : String((f.content || '').length));
    return `${f.mode.padEnd(10)} ${f.type === 'dir' ? 2 : 1} ${(f.owner || 'root').padEnd(8)} ${(f.group || f.owner || 'root').padEnd(8)} ${size.padStart(5)} ${lsTime(f.mtime)} ${name}`;
  }
  function cmdLs(lab, ctx, args) {
    const {f, rest} = flags(args);
    const all = f.has('a') || f.has('A'), long = f.has('l');
    const targets = rest.length ? rest.flatMap(a => expandGlob(lab, a)) : ['.'];
    const out = [];
    let code = 0;
    targets.forEach((t, i) => {
      const path = norm(lab.cwd, t), node = lab.fs[path];
      if (!node) { out.push(`ls: cannot access '${t}': ${canRead(lab, ctx, parent(path)) ? 'No such file or directory' : 'Permission denied'}`); code = 2; return; }
      if (!canRead(lab, ctx, path) && node.type === 'dir') { out.push(`ls: cannot open directory '${t}': Permission denied`); code = 2; return; }
      if (node.type === 'file') { out.push(long ? lsLine(lab, t, node) : t); return; }
      if (targets.length > 1) out.push((i ? '\n' : '') + t + ':');
      let names = children(lab, path).filter(n => all || !n.startsWith('.'));
      if (long) {
        out.push(`total ${names.length * 4}`);
        if (all) { out.push(lsLine(lab, '.', node)); out.push(lsLine(lab, '..', lab.fs[parent(path)] || node)); }
        names.forEach(n => out.push(lsLine(lab, n, lab.fs[path === '/' ? '/' + n : path + '/' + n])));
      } else {
        if (all) names = ['.', '..'].concat(names);
        if (names.length) out.push(names.join('  '));
      }
    });
    return res(out, code);
  }
  function procLines(lab, wide) {
    return lab.procs.slice().sort((a, b) => a.pid - b.pid).map(p => wide
      ? `${p.user.padEnd(9)}${String(p.pid).padStart(6)} ${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(4)} ${String(Math.round(p.mem * 82000)).padStart(7)} ${String(Math.round(p.mem * 40000)).padStart(6)} ${p.user === 'analyst' ? 'pts/0 ' : '?     '} ${(p.tag === 'miner' ? 'Rl' : p.user === 'analyst' ? 'Ss' : 'Ss').padEnd(4)} ${p.start.padEnd(5)} ${p.tag === 'miner' ? '187:22' : '  0:00'} ${p.cmd}`
      : `${p.user.padEnd(9)}${String(p.pid).padStart(6)} ${p.cmd}`);
  }
  function cmdPs(lab, ctx, args) {
    const joined = args.join(' ');
    const extra = {pid: 9999, user: 'analyst', cpu: 0, mem: 0.1, start: clock(lab.minute), cmd: `ps ${joined}`.trim()};
    const procs = lab.procs.concat([extra]);
    const save = lab.procs; lab.procs = procs;
    let out;
    if (/aux|-e|-A|ax/.test(joined)) out = ['USER         PID  %CPU %MEM     VSZ    RSS TTY    STAT START  TIME COMMAND'].concat(procLines(lab, true));
    else out = ['    PID TTY          TIME CMD', '   2214 pts/0    00:00:00 bash', '   9999 pts/0    00:00:00 ps'];
    lab.procs = save;
    return res(out);
  }
  function load(lab) { return lab.procs.some(p => p.tag === 'miner') ? '3.98, 3.95, 3.91' : '0.21, 0.34, 0.88'; }
  function cmdTop(lab) {
    const miner = lab.procs.some(p => p.tag === 'miner');
    const sorted = lab.procs.slice().sort((a, b) => b.cpu - a.cpu).slice(0, 10);
    return res([
      `top - ${clock(lab.minute)}:07 up 41 days,  3:02,  1 user,  load average: ${load(lab)}`,
      `Tasks: ${lab.procs.length + 96} total,   ${miner ? 2 : 1} running, ${lab.procs.length + 94} sleeping,   0 stopped,   0 zombie`,
      `%Cpu(s): ${miner ? '98.9 us,  0.8 sy,  0.0 ni,  0.3 id' : ' 1.2 us,  0.4 sy,  0.0 ni, 98.4 id'},  0.0 wa,  0.0 hi,  0.0 si,  0.0 st`,
      'MiB Mem :   7951.2 total,   1208.4 free,   2711.9 used,   4030.9 buff/cache',
      '',
      '    PID USER      PR  NI    VIRT    RES  %CPU  %MEM     TIME+ COMMAND',
      ...sorted.map(p => `${String(p.pid).padStart(7)} ${p.user.padEnd(9)} 20   0 ${String(Math.round(p.mem * 82000)).padStart(7)} ${String(Math.round(p.mem * 40000)).padStart(6)} ${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(5)} ${(p.tag === 'miner' ? '187:22.41' : '0:00.84').padStart(9)} ${p.name || p.cmd.split(' ')[0].replace(/^.*\//, '').replace(/:$/, '')}`),
      '',
      '(In this lab, top prints one snapshot and exits.)'
    ]);
  }
  function killProc(lab, ctx, pid, sig, out) {
    const p = lab.procs.find(x => x.pid === pid);
    if (!p) { out.push(`kill: (${pid}) - No such process`); return false; }
    if (!ctx.root && p.user !== 'analyst') { out.push(`kill: (${pid}) - Operation not permitted`); return false; }
    if (p.pid === 1 || /sshd: analyst|-bash/.test(p.cmd)) { out.push(`kill: (${pid}) - That would end your own session or the whole server. Skipped in this lab.`); return false; }
    if (['nginx', 'mysqld', 'php-fpm', 'cron', 'sshd', 'rsyslogd'].some(n => p.cmd.includes(n)) && !p.tag) { out.push(`kill: (${pid}) - That is a normal ${p.cmd.split(' ')[0].replace(/^.*\//, '').replace(/:$/, '')} process the store needs. Skipped in this lab.`); return false; }
    lab.procs = lab.procs.filter(x => x !== p);
    if (p.tag === 'backdoor' && lab.services['dbus-sync']?.active) appendFile(lab, '/var/log/syslog', [`${syslogTime(lab.minute)} ${lab.host} systemd[1]: dbus-sync.service: Main process exited, code=killed, status=${sig === 15 ? '15/TERM' : '9/KILL'}`]);
    lab.killed = (lab.killed || 0) + 1;
    return true;
  }
  function cmdKill(lab, ctx, args) {
    const {rest} = flags(args);
    const sig = args.some(a => /^-(9|KILL|s ?KILL)$/i.test(a)) ? 9 : 15;
    const pids = rest.filter(a => /^\d+$/.test(a)).map(Number);
    if (!pids.length) return err('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]', 2);
    const out = [];
    let ok = true;
    pids.forEach(p => { ok = killProc(lab, ctx, p, sig, out) && ok; });
    return res(out, ok ? 0 : 1, {killed: true});
  }
  function cmdPkill(lab, ctx, args, name) {
    const {f, rest} = flags(args);
    const pat = rest[rest.length - 1];
    if (!pat) return err(`${name}: no process name specified`, 2);
    const full = f.has('f');
    const hits = lab.procs.filter(p => (full ? p.cmd : (p.name || p.cmd.split(' ')[0].replace(/^.*\//, ''))).includes(pat));
    if (!hits.length) return name === 'killall' ? err(`${pat}: no process found`) : res([], 1);
    const out = [];
    hits.forEach(p => killProc(lab, ctx, p.pid, 9, out));
    return res(name === 'pkill' ? out.map(l => l.replace(/^kill: \((\d+)\) - Operation not permitted$/, 'pkill: killing pid $1 failed: Operation not permitted')) : out, out.length ? 1 : 0, {killed: true});
  }
  function crontabPath(u) { return `/var/spool/cron/crontabs/${u}`; }
  function cmdCrontab(lab, ctx, args) {
    let u = 'analyst', mode = null;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-u') { u = args[++i]; if (!u) return err('crontab: option requires an argument -- \'u\''); }
      else if (/^-[lre]+$/.test(a) || a === '-ir') { if (a.includes('l')) mode = 'l'; else if (a.includes('r')) mode = 'r'; else if (a.includes('e')) mode = 'e'; }
    }
    if (u !== 'analyst' && !ctx.root) return err('crontab: must be privileged to use -u');
    if (!user(lab, u)) return err(`crontab: user '${u}' unknown`);
    const p = crontabPath(u), f = lab.fs[p];
    if (mode === 'l' || !mode) return f ? res(f.content.split('\n')) : err(`no crontab for ${u}`);
    if (mode === 'r') { if (!f) return err(`no crontab for ${u}`); delete lab.fs[p]; noteRemoval(lab); return res([]); }
    return res(['crontab: there is no text editor in this lab.', `To delete one line, use sed:  sudo sed -i '/text-in-the-line/d' ${p}`, `To delete the whole crontab:  sudo crontab -r -u ${u}`], 1);
  }
  function unitName(n) { const u = (n || '').replace(/\.service$/, ''); return u === 'sshd' ? 'ssh' : u; }
  function cmdSystemctl(lab, ctx, args) {
    const {f, rest} = flags(args);
    const verb = rest[0], name = unitName(rest[1]);
    const needRoot = ['stop', 'start', 'restart', 'enable', 'disable', 'daemon-reload', 'mask', 'reload'].includes(verb);
    if (needRoot && !ctx.root) return err(`Failed to ${verb} ${rest[1] || ''}: Interactive authentication required.\nSee system logs and 'systemctl status ${rest[1] || ''}' for details.`.split('\n').join('\n'), 1);
    if (!verb || verb === 'list-units' || verb === 'list-unit-files') {
      const rows = Object.values(lab.services).filter(s => verb !== 'list-units' || s.active || f.has('--all'));
      return res(['  UNIT                         LOAD   ACTIVE   SUB     DESCRIPTION', ...rows.map(s => `  ${(s.name + '.service').padEnd(28)} loaded ${s.active ? 'active  ' : 'inactive'} ${s.active ? 'running' : 'dead   '} ${s.desc}`), '', `${rows.length} loaded units listed.`]);
    }
    if (verb === 'daemon-reload') { Object.keys(lab.services).forEach(k => { const s = lab.services[k]; if (!s.system && !lab.fs[s.unit] && !s.active) delete lab.services[k]; }); return res([]); }
    if (verb === 'list-timers') return res(['NEXT                        LEFT     LAST                        PASSED  UNIT                         ACTIVATES', `Sun 2026-11-29 ${clock(lab.minute + 20)}:00 UTC 19min left n/a                         n/a     apt-daily.timer              apt-daily.service`, '', '1 timers listed.']);
    if (!name) return err(`Too few arguments.`);
    const s = lab.services[name];
    if (!s) return err(`Unit ${name}.service could not be found.`, verb === 'status' ? 4 : 5);
    const doStop = () => { if (s.active) { s.active = false; lab.procs = lab.procs.filter(p => p.tag !== (name === 'dbus-sync' ? 'backdoor' : '__')); noteRemoval(lab); } };
    if (verb === 'status') {
      const proc = lab.procs.find(p => name === 'dbus-sync' ? p.tag === 'backdoor' : p.cmd.includes(name === 'ssh' ? 'sshd' : name));
      return res([
        `${s.active ? '●' : '○'} ${name}.service - ${s.desc}`,
        `     Loaded: loaded (${s.unit}; ${s.enabled ? 'enabled' : 'disabled'}; preset: enabled)`,
        `     Active: ${s.active ? `active (running) since ${syslogTime(s.since).replace(/^\w+ +\d+ /, 'Sun 2026-11-29 ')} UTC` : 'inactive (dead)'}`,
        ...(s.active && proc ? [`   Main PID: ${proc.pid} (${proc.name || name})`, `     CGroup: /system.slice/${name}.service`, `             └─${proc.pid} ${proc.cmd}`] : []),
        ...(name === 'dbus-sync' && lab.services['dbus-sync'].restarts ? ['', `${syslogTime(lab.minute)} ${lab.host} systemd[1]: dbus-sync.service: Scheduled restart job, restart counter is at ${s.restarts}.`] : [])
      ], s.active ? 0 : 3);
    }
    if (verb === 'stop') { doStop(); return res([]); }
    if (verb === 'start') { if (name === 'dbus-sync') { if (!lab.fs['/usr/local/bin/dbus-sync']) return err(`Job for dbus-sync.service failed because the control process exited with error code.`); s.active = true; s.since = lab.minute; startBackdoorProc(lab); } else { s.active = true; } return res([]); }
    if (verb === 'restart' || verb === 'reload') {
      if (name === 'ssh' || name === 'sshd') { lab.sshd.passwordAuth = /^\s*PasswordAuthentication\s+yes/m.test(lab.fs['/etc/ssh/sshd_config'].content) || !/^\s*PasswordAuthentication\s+no/m.test(lab.fs['/etc/ssh/sshd_config'].content); lab.sshdRestarted = true; noteRemoval(lab); }
      if (name === 'dbus-sync') { if (lab.fs['/usr/local/bin/dbus-sync']) { s.active = true; startBackdoorProc(lab); } }
      if (name === 'cron') {}
      return res([]);
    }
    if (verb === 'enable') { s.enabled = true; if (f.has('--now')) { s.active = true; if (name === 'dbus-sync') startBackdoorProc(lab); } return res([`Created symlink /etc/systemd/system/multi-user.target.wants/${name}.service → ${s.unit}.`]); }
    if (verb === 'disable' || verb === 'mask') {
      const was = s.enabled; s.enabled = false; noteRemoval(lab);
      if (f.has('--now')) doStop();
      if (s.system && ['ssh', 'nginx', 'mysql', 'cron'].includes(name)) { s.enabled = true; return res([`Skipped in this lab: ${name} is part of the normal server. Disabling it would take the store offline.`], 1); }
      return res(was ? [`Removed "/etc/systemd/system/multi-user.target.wants/${name}.service".`] : []);
    }
    return err(`Unknown command verb ${verb}.`);
  }
  function cmdJournal(lab, ctx, args) {
    const i = args.indexOf('-u'), name = unitName(i >= 0 ? args[i + 1] : '');
    const lines = (lab.fs['/var/log/syslog'].content || '').split('\n').filter(l => l && (!name || l.includes(name)));
    if (!lines.length) return res(['-- No entries --']);
    return res(lines.slice(-15));
  }
  function cmdSs(lab, ctx, args, name) {
    const fl = args.join(' ');
    const listen = /l/.test(fl.replace(/--?\w*all\w*/, '')) && !/a/.test(fl.replace(/-[^ ]*l/, ''));
    const showP = /p/.test(fl);
    const rows = [];
    const proc = (n, pid, owner) => showP && (ctx.root || owner === 'analyst') ? `users:(("${n}",pid=${pid},fd=${3 + pid % 5}))` : '';
    const L = [['0.0.0.0:22', 'sshd', 455], ['0.0.0.0:80', 'nginx', 838], ['127.0.0.1:3306', 'mysqld', 712]];
    const E = [['10.0.0.12:22', `${ME_IP}:53122`, 'sshd', 2201, 'root', 'ESTAB']];
    lab.procs.filter(p => p.conn).forEach((p, k) => E.push([`10.0.0.12:${44810 + k * 731}`, `${C2}:${p.conn.port}`, p.name, p.pid, p.user, blockedOut(lab, C2) ? 'SYN-SENT' : 'ESTAB']));
    if (lab.attackerSeen !== null && lab.minute - lab.attackerSeen < 2) E.push(['10.0.0.12:22', `${ATTACKER}:${50000 + lab.attackerSeen * 7 % 9000}`, 'sshd', 9000 + lab.attackerSeen, 'root', 'ESTAB']);
    if (name === 'netstat') {
      rows.push('Active Internet connections (' + (listen ? 'only servers' : 'w/o servers') + ')', 'Proto Recv-Q Send-Q Local Address           Foreign Address         State       PID/Program name');
      (listen ? L.map(l => [l[0], '0.0.0.0:*', l[1], l[2], 'root', 'LISTEN']) : E).forEach(e => rows.push(`tcp        0      0 ${e[0].padEnd(23)} ${e[1].padEnd(23)} ${(e[5] === 'ESTAB' ? 'ESTABLISHED' : e[5]).padEnd(11)} ${showP && (ctx.root || e[4] === 'analyst') ? e[3] + '/' + e[2] : '-'}`));
      return res(rows);
    }
    rows.push('State      Recv-Q Send-Q   Local Address:Port      Peer Address:Port   Process');
    (listen ? L.map(l => [l[0], '0.0.0.0:*', l[1], l[2], 'root', 'LISTEN']) : E).forEach(e => rows.push(`${e[5].padEnd(10)} 0      ${listen ? '128' : '0  '}      ${e[0].padStart(19)}  ${e[1].padStart(19)}   ${proc(e[2], e[3], e[4])}`));
    if (showP && !ctx.root) rows.push('', '(Process names for other users’ connections are hidden. Run it with sudo to see them.)');
    return res(rows);
  }
  function cmdLast(lab) {
    const rows = [`analyst  pts/0        ${ME_IP.padEnd(16)} Sun Nov 29 09:38   still logged in`];
    const a = (lab.fs['/var/log/auth.log'].content || '').split('\n').filter(l => /Accepted (password|publickey) for/.test(l) && !l.includes(CI_IP) && !l.includes('analyst')).slice(-8).reverse();
    a.forEach(l => {
      const m = /^(\w+ +\d+ \d+:\d+):\d+ \S+ sshd\[\d+\]: Accepted \w+ for (\S+) from (\S+)/.exec(l);
      if (m) rows.push(`${m[2].padEnd(8)} pts/1        ${m[3].padEnd(16)} ${m[1].replace(/^(\w+) +(\d+)/, 'Sun $1 $2')} - ${m[1].slice(-5)}  (00:2${m[1].length % 9})`);
    });
    rows.push('', 'wtmp begins Sat Nov  1 00:00:01 2026');
    return res(rows);
  }
  function cmdFind(lab, ctx, args) {
    let start = '.', i = 0;
    if (args[0] && !args[0].startsWith('-')) { start = args[0]; i = 1; }
    const tests = [];
    for (; i < args.length; i++) {
      const a = args[i], v = args[i + 1];
      if (a === '-name' || a === '-iname') { const re = new RegExp('^' + v.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', a === '-iname' ? 'i' : ''); tests.push((p) => re.test(base(p))); i++; }
      else if (a === '-type') { tests.push((p, n) => (v === 'd') === (n.type === 'dir')); i++; }
      else if (a === '-user') { tests.push((p, n) => n.owner === v); i++; }
      else if (a === '-mmin' || a === '-mtime') { const k = parseInt(v, 10), mul = a === '-mtime' ? 1440 : 1; tests.push((p, n) => v.startsWith('-') ? lab.minute - n.mtime < Math.abs(k) * mul : v.startsWith('+') ? lab.minute - n.mtime > k * mul : Math.floor((lab.minute - n.mtime) / mul) === k); i++; }
      else if (a === '-perm' || a === '-newer' || a === '-size') { i++; }
      else if (a === '-ls' || a === '-print' || a === '2>/dev/null') {}
      else return err(`find: unknown predicate '${a}'`);
    }
    const root = norm(lab.cwd, start);
    if (!lab.fs[root]) return err(`find: '${start}': No such file or directory`);
    const out = [], denied = new Set();
    const keys = Object.keys(lab.fs).filter(k => k === root || k.startsWith(root === '/' ? '/' : root + '/')).sort();
    for (const k of keys) {
      if (!canRead(lab, ctx, parent(k)) && k !== root) { let d = parent(k); while (!canRead(lab, ctx, parent(d)) && parent(d) !== d) d = parent(d); denied.add(d); continue; }
      if (k.startsWith('/proc')) continue;
      if (tests.every(t => t(k, lab.fs[k]))) out.push(start === '.' ? '.' + k.slice(lab.cwd.length) || '.' : k);
    }
    const errs = [...denied].map(d => `find: '${d}': Permission denied`);
    return res(out.concat(errs), errs.length ? 1 : 0);
  }
  function rmPath(lab, ctx, t, f, out) {
    const path = norm(lab.cwd, t), node = lab.fs[path];
    if (!node) { if (!f.has('f')) out.push(`rm: cannot remove '${t}': ${canRead(lab, ctx, parent(path)) ? 'No such file or directory' : 'Permission denied'}`); return; }
    if (['/', '/etc', '/usr', '/var', '/home', '/root', '/bin', '/tmp', '/var/log', '/etc/cron.d', '/etc/ssh', '/home/deploy', '/home/deploy/.ssh', '/var/www', '/var/www/html', '/etc/systemd/system', '/usr/local/bin', '/var/spool/cron/crontabs'].includes(path)) { out.push(`rm: refusing to remove '${t}' in this lab: it would wreck the server, not the attacker.`); return; }
    if (path === '/etc/passwd' || path === '/etc/shadow' || path.startsWith('/var/log/')) { out.push(`rm: refusing to remove '${t}' in this lab. ${path.startsWith('/var/log') ? 'Logs are your evidence.' : 'Use userdel to remove an account.'}`); return; }
    if (node.type === 'dir' && !f.has('r') && !f.has('R')) { out.push(`rm: cannot remove '${t}': Is a directory`); return; }
    if (!ctx.root && !(canWrite(lab, ctx, path) && canWrite(lab, ctx, parent(path)))) { out.push(`rm: cannot remove '${t}': Permission denied`); return; }
    for (const k of Object.keys(lab.fs)) if (k === path || k.startsWith(path + '/')) delete lab.fs[k];
    if (path === '/home/deploy/.ssh/authorized_keys') lab.warned.keysFile = true;
    if (path === '/root/.bashrc') lab.warned.bashrcFile = true;
    noteRemoval(lab);
  }
  function cmdRm(lab, ctx, args) {
    const {f, rest} = flags(args);
    if (!rest.length) return err("rm: missing operand");
    const out = [];
    rest.flatMap(a => expandGlob(lab, a)).forEach(t => rmPath(lab, ctx, t, f, out));
    return res(out, out.length ? 1 : 0);
  }
  function cmdSed(lab, ctx, args) {
    const {f, rest} = flags(args);
    if (!f.has('i')) return err("sed: this lab only supports editing in place, like  sed -i '/pattern/d' FILE");
    const [expr, file] = rest;
    if (!expr || !file) return err('Usage: sed -i \'/pattern/d\' FILE   or   sed -i \'s/old/new/\' FILE');
    const path = norm(lab.cwd, file), node = lab.fs[path];
    if (path === '/etc/passwd') return err('sed: use userdel to remove an account in this lab.');
    if (!node || node.type !== 'file') return err(`sed: can't read ${file}: No such file or directory`, 2);
    if (!canRead(lab, ctx, path) || !canWrite(lab, ctx, path)) return err(`sed: couldn't open temporary file ${parent(path)}/sedAx91Qf: Permission denied`, 4);
    let lines = node.content.split('\n');
    let m;
    const toRe = s => { try { return new RegExp(s); } catch (_) { return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); } };
    if ((m = /^\/(.*)\/d$/.exec(expr))) lines = lines.filter(l => !toRe(m[1]).test(l));
    else if ((m = /^s(.)(.*?)\1(.*?)\1(g?)$/.exec(expr))) { const re = new RegExp(toRe(m[2]).source, m[4] ? 'g' : ''); lines = lines.map(l => l.replace(re, m[3])); }
    else if ((m = /^(\d+)d$/.exec(expr))) lines = lines.filter((_, i) => i + 1 !== +m[1]);
    else return err(`sed: -e expression #1, char ${expr.length}: unknown command: \`${expr.slice(-1)}'`);
    const before = node.content;
    node.content = lines.join('\n'); node.mtime = lab.minute;
    if (before !== node.content) noteRemoval(lab);
    return res([]);
  }
  function cmdTee(lab, ctx, args, input) {
    const {f, rest} = flags(args);
    const file = rest[0];
    if (!file) return res(input);
    const path = norm(lab.cwd, file);
    if (!canWrite(lab, ctx, path)) return err(`tee: ${file}: Permission denied`);
    const node = lab.fs[path];
    const text = input.join('\n');
    if (f.has('a') && node) { node.content = node.content ? node.content + '\n' + text : text; node.mtime = lab.minute; }
    else write(lab, path, text, ctx.root ? 'root' : 'analyst');
    return res(input);
  }
  function cmdUserdel(lab, ctx, args, name) {
    const {rest} = flags(args);
    const u = rest[0];
    if (!ctx.root) return err(`${name}: Permission denied.\n${name}: cannot lock /etc/passwd; try again later.`.split('\n')[0]);
    const x = user(lab, u);
    if (!x) return err(`${name}: user '${u}' does not exist`, 6);
    if (['root', 'analyst', 'ops', 'www-data', 'mysql', 'sshd', 'daemon', 'deploy'].includes(u)) return err(`${name}: skipped in this lab: ${u} is a normal account the server needs.`);
    lab.users = lab.users.filter(y => y !== x);
    noteRemoval(lab);
    return res([]);
  }
  function cmdPasswd(lab, ctx, args) {
    const {f, rest} = flags(args);
    const u = rest[0] || 'analyst';
    if (!ctx.root && u !== 'analyst') return err(`passwd: You may not view or modify password information for ${u}.`);
    const x = user(lab, u);
    if (!x) return err(`passwd: user '${u}' does not exist`);
    if (f.has('l')) { x.locked = true; noteRemoval(lab); return res([`passwd: password changed.`]); }
    if (f.has('S')) return res([`${u} ${x.locked ? 'L' : 'P'} 11/27/2026 0 99999 7 -1`]);
    x.changed = true; noteRemoval(lab);
    return res(['New password: ', 'Retype new password: ', 'passwd: password updated successfully', '(This lab set a strong random password for you.)']);
  }
  function cmdUsermod(lab, ctx, args) {
    const {f, rest} = flags(args);
    if (!ctx.root) return err('usermod: Permission denied.');
    const x = user(lab, rest[rest.length - 1]);
    if (!x) return err(`usermod: user '${rest[rest.length - 1]}' does not exist`, 6);
    if (f.has('L')) { x.locked = true; noteRemoval(lab); return res([]); }
    return err('usermod: this lab supports usermod -L USER (lock the password).');
  }
  function cmdIptables(lab, ctx, args) {
    if (!ctx.root) return err('iptables v1.8.10 (nf_tables): Could not fetch rule set generation id: Permission denied (you must be root)', 4);
    const j = args.join(' ');
    if (/-L|-S/.test(j)) {
      return res(['Chain INPUT (policy ACCEPT)', 'target     prot opt source               destination', ...lab.fw.in.map(ip => `DROP       all  --  ${ip.padEnd(20)} 0.0.0.0/0`), '', 'Chain OUTPUT (policy ACCEPT)', 'target     prot opt source               destination', ...lab.fw.out.map(ip => `DROP       all  --  0.0.0.0/0            ${ip}`)]);
    }
    const chain = /-[AI]\s+(INPUT|OUTPUT)/i.exec(j), target = /-j\s+(DROP|REJECT)/i.exec(j);
    const d = /-d\s+([\d.]+)/.exec(j), s = /-s\s+([\d.]+)/.exec(j);
    if (!chain || !target || !(d || s)) return err(`iptables: this lab supports  iptables -A OUTPUT -d IP -j DROP  and  iptables -A INPUT -s IP -j DROP`, 2);
    const ip = (d || s)[1];
    if (ip === ME_IP || ip === CI_IP || ip.startsWith('10.')) return err(`iptables: skipped in this lab: ${ip} is on your own network${ip === ME_IP ? ' (it’s you)' : ip === CI_IP ? ' (the CI runner)' : ''}.`);
    addBlock(lab, chain[1].toUpperCase() === 'OUTPUT' ? 'out' : 'in', ip);
    return res([]);
  }
  function addBlock(lab, dir, ip) {
    if (!lab.fw[dir].includes(ip)) lab.fw[dir].push(ip);
    if (lab.containedFirst === null) lab.containedFirst = lab.firstRemoval === null;
  }
  function cmdUfw(lab, ctx, args) {
    if (!ctx.root) return err('ERROR: You need to be root to run this script');
    const j = args.join(' ');
    if (/^status/.test(j)) return res(['Status: active', '', 'To                         Action      From', '--                         ------      ----', '22/tcp                     ALLOW       Anywhere', '80/tcp                     ALLOW       Anywhere', ...lab.fw.in.map(ip => `Anywhere                   DENY        ${ip}`), ...lab.fw.out.map(ip => `${ip.padEnd(26)} DENY OUT    Anywhere`)]);
    let m;
    if ((m = /deny out (?:to )?([\d.]+)/.exec(j))) { addBlock(lab, 'out', m[1]); return res(['Rule added']); }
    if ((m = /deny (?:in )?from ([\d.]+)/.exec(j))) { if (m[1].startsWith('10.')) return err('ufw: skipped in this lab: that address is on your own network.'); addBlock(lab, 'in', m[1]); return res(['Rule added']); }
    return err('ufw: this lab supports  ufw deny out to IP,  ufw deny from IP  and  ufw status');
  }
  function noteRemoval(lab) { if (lab.firstRemoval === null) lab.firstRemoval = lab.minute; }

  /* filters that work on piped input */
  function grepLines(args, lines, files, lab, ctx) {
    const {f, rest} = flags(args);
    const pat = rest[0];
    if (pat === undefined) return err('Usage: grep [OPTION]... PATTERNS [FILE]...', 2);
    let re;
    try { re = new RegExp(pat, f.has('i') ? 'i' : ''); } catch (_) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), f.has('i') ? 'i' : ''); }
    const srcs = rest.slice(1).flatMap(a => expandGlob(lab, a));
    const out = [];
    let errs = [];
    let count = 0;
    const multi = srcs.length > 1 || f.has('r') || f.has('R');
    const scan = (name, text) => {
      let c = 0;
      text.split('\n').forEach((l, i) => { if (re.test(l) !== f.has('v')) { c++; if (!f.has('c') && !f.has('l')) out.push(`${multi ? name + ':' : ''}${f.has('n') ? (i + 1) + ':' : ''}${l}`); } });
      if (f.has('c')) out.push(`${multi ? name + ':' : ''}${c}`);
      if (f.has('l') && c) out.push(name);
      count += c;
    };
    if (!srcs.length) scan('(standard input)', lines.join('\n'));
    else srcs.forEach(s => {
      const path = norm(lab.cwd, s);
      if ((f.has('r') || f.has('R')) && lab.fs[path]?.type === 'dir') {
        Object.keys(lab.fs).filter(k => k.startsWith(path === '/' ? '/' : path + '/') && lab.fs[k].type === 'file').sort().forEach(k => { if (canRead(lab, ctx, k)) { if (!lab.fs[k].content.startsWith('\u007fELF')) scan(k, lab.fs[k].content); } else errs.push(`grep: ${k}: Permission denied`); });
        return;
      }
      const r = readFile(lab, ctx, 'grep', s);
      if (r.error) errs.push(r.error); else if (!r.binary) scan(s, r.text);
    });
    return res(out.concat(errs), count ? 0 : errs.length ? 2 : 1);
  }
  function awk(args, lines) {
    let sep = /\s+/, i = 0;
    if (args[0] && args[0].startsWith('-F')) { const s = args[0].length > 2 ? args[0].slice(2) : args[++i]; sep = s === ' ' ? /\s+/ : s; i++; }
    const prog = args[i] || '';
    const m = /^\s*(?:\$(\d+)\s*(==|!=)\s*"?([^"{ ]*)"?)?\s*(?:\{\s*print\s*([^}]*)\})?\s*$/.exec(prog);
    if (!m || (!m[1] && !m[4])) return err(`awk: this lab understands  '{print $1}',  '$3==0'  and  -F: '$3==0 {print $1}'`, 2);
    const out = [];
    lines.forEach(l => {
      const fieldsRaw = sep instanceof RegExp ? l.trim().split(sep) : l.split(sep);
      const fld = n => n === 0 ? l : fieldsRaw[n - 1] ?? '';
      if (m[1] && ((fld(+m[1]) === m[3]) !== (m[2] === '=='))) return;
      if (!m[4]) { out.push(l); return; }
      out.push(m[4].split(',').map(x => { const k = /\$(\d+)/.exec(x); return k ? fld(+k[1]) : x.trim().replace(/^"|"$/g, ''); }).join(' '));
    });
    return res(out);
  }

  const HELP = [
    'Commands in this lab (most take the usual options):',
    '  Look:     ls -la  cd  pwd  cat  head  tail  less  file  find  stat',
    '  Search:   grep [-i -v -c -n -r]   … | sort | uniq -c | sort -rn   awk   cut   wc -l',
    '  Running:  ps aux  top  kill [-9] PID  pkill NAME  systemctl status|stop|disable NAME  journalctl -u NAME',
    '  Network:  ss -tnp  netstat -tnp  iptables -A OUTPUT -d IP -j DROP  ufw deny out to IP',
    '  People:   who  w  last  id  getent passwd  passwd -l USER  userdel USER',
    '  Cron:     crontab -l [-u USER]  crontab -r [-u USER]  ls /etc/cron.d',
    '  Edit:     sed -i \'/pattern/d\' FILE   sed -i \'s/old/new/\' FILE   rm [-rf] PATH   echo TEXT | sudo tee -a FILE',
    '  Join:     a ; b   a && b   a | b',
    'Put sudo in front of commands that need root. Press ↑ for history and Tab to complete paths.'
  ];

  function run(lab, argv, ctx, input) {
    const words = argv.filter(a => !a.redir).map(a => a.t);
    let [name, ...args] = words;
    if (!name) return res([]);
    args = args.flatMap(a => (/[*?]/.test(a) && !['grep', 'find', 'sed', 'awk', 'crontab'].includes(name) ? expandGlob(lab, a) : [a]));
    switch (name) {
      case 'sudo': {
        if (!args.length) return err('usage: sudo command');
        if (['-i', '-s', 'su', 'bash', '-'].includes(args[0])) return res(['This lab keeps you as analyst so every action is logged with your name.', 'Put sudo in front of each command instead, e.g.  sudo cat /root/.bashrc', 'Tip: a root login shell would also run /root/.bashrc. On a compromised box, that is exactly what the attacker wants.'], 1);
        if (ctx.root) return run(lab, argv.slice(1), ctx, input);
        const sub = argv.slice(1);
        if (sub[0] && sub[0].t === 'cd') return err('sudo: cd: command not found');
        return run(lab, sub, {...ctx, root: true}, input);
      }
      case 'su': return res(['su: Authentication failure (this lab keeps you as analyst: use sudo before a command instead)'], 1);
      case 'help': return res(HELP);
      case 'pwd': return res([lab.cwd]);
      case 'cd': {
        const t = norm(lab.cwd, args[0] || '~');
        if (!lab.fs[t]) return err(`-bash: cd: ${args[0]}: No such file or directory`);
        if (lab.fs[t].type !== 'dir') return err(`-bash: cd: ${args[0]}: Not a directory`);
        if (!canRead(lab, {root: false}, t)) return err(`-bash: cd: ${args[0]}: Permission denied`);
        lab.cwd = t; return res([]);
      }
      case 'ls': return cmdLs(lab, ctx, args);
      case 'cat': case 'less': case 'more': {
        if (!args.length) return res(input);
        const out = [];
        let code = 0;
        args.filter(a => !a.startsWith('-')).forEach(a => { const r = readFile(lab, ctx, name, a); if (r.error) { out.push(r.error); code = 1; } else out.push(...r.text.split('\n')); });
        return res(out, code);
      }
      case 'head': case 'tail': {
        let n = 10;
        const files = [];
        for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-n') n = parseInt(args[++i], 10) || 10; else if (/^-n?\d+$/.test(a)) n = parseInt(a.replace(/\D/g, ''), 10); else if (a === '-f' || a === '-F') return err(`${name}: -f follows a file forever. In this lab, watch the Activity and use ${name} again.`); else files.push(a); }
        let lines = input;
        if (files.length) { const r = readFile(lab, ctx, name, files[0]); if (r.error) return err(r.error); lines = r.text.split('\n'); }
        return res(name === 'head' ? lines.slice(0, n) : lines.slice(-n));
      }
      case 'grep': case 'egrep': return grepLines(args, input, [], lab, ctx);
      case 'wc': { let lines = input; const files = args.filter(a => !a.startsWith('-')); if (files.length) { const r = readFile(lab, ctx, 'wc', files[0]); if (r.error) return err(r.error); lines = r.text.split('\n'); } return res([String(lines.filter((l, i) => l !== '' || i < lines.length - 1).length) + (files[0] ? ' ' + files[0] : '')]); }
      case 'sort': { const {f} = flags(args); let l = input.slice(); l.sort(f.has('n') ? (a, b) => parseFloat(a) - parseFloat(b) : undefined); if (f.has('r')) l.reverse(); if (f.has('u')) l = [...new Set(l)]; return res(l); }
      case 'uniq': { const {f} = flags(args); const out = []; let prev = null, c = 0; input.concat([null]).forEach(l => { if (l === prev) c++; else { if (prev !== null) out.push(f.has('c') ? `${String(c).padStart(7)} ${prev}` : prev); prev = l; c = 1; } }); return res(out); }
      case 'awk': { const files = []; const a2 = args.slice(); const prog = a2.findIndex(a => /\{|\$/.test(a)); if (prog >= 0 && a2[prog + 1]) { files.push(a2[prog + 1]); a2.splice(prog + 1); } let lines = input; if (files.length) { const r = readFile(lab, ctx, 'awk', files[0]); if (r.error) return err(r.error); lines = r.text.split('\n'); } return awk(a2, lines); }
      case 'cut': { const d = (/-d\s?(.)/.exec(args.join(' ')) || [])[1] || '\t', fi = parseInt((/-f\s?(\d+)/.exec(args.join(' ')) || [])[1] || '1', 10); const file = args.filter(a => !a.startsWith('-') && a !== d).pop(); let lines = input; if (file && !/^\d+$/.test(file)) { const r = readFile(lab, ctx, 'cut', file); if (r.error) return err(r.error); lines = r.text.split('\n'); } return res(lines.map(l => l.split(d)[fi - 1] ?? '')); }
      case 'ps': return cmdPs(lab, ctx, args);
      case 'top': case 'htop': return cmdTop(lab);
      case 'kill': return cmdKill(lab, ctx, args);
      case 'pkill': case 'killall': return cmdPkill(lab, ctx, args, name);
      case 'crontab': return cmdCrontab(lab, ctx, args);
      case 'systemctl': case 'service': return name === 'service' ? cmdSystemctl(lab, ctx, [args[1], args[0]]) : cmdSystemctl(lab, ctx, args);
      case 'journalctl': return cmdJournal(lab, ctx, args);
      case 'ss': case 'netstat': return cmdSs(lab, ctx, args, name);
      case 'last': return cmdLast(lab);
      case 'who': return res([`analyst  pts/0        2026-11-29 09:38 (${ME_IP})`].concat(lab.attackerSeen !== null && lab.minute - lab.attackerSeen < 2 ? [`${lab.mission.id === 'footholds' ? 'svc-backup' : 'deploy'}   pts/1        2026-11-29 ${clock(lab.attackerSeen)} (${ATTACKER})`] : []));
      case 'w': return res([` ${clock(lab.minute)}:12 up 41 days,  3:02,  1 user,  load average: ${load(lab)}`, 'USER     TTY      FROM             LOGIN@   IDLE   JCPU   PCPU WHAT', `analyst  pts/0    ${ME_IP.padEnd(16)} 09:38    0.00s  0.04s  0.00s w`]);
      case 'id': return res([ctx.root ? 'uid=0(root) gid=0(root) groups=0(root)' : 'uid=1001(analyst) gid=1001(analyst) groups=1001(analyst),4(adm),27(sudo)']);
      case 'whoami': return res([ctx.root ? 'root' : 'analyst']);
      case 'hostname': return res([lab.host]);
      case 'uname': return res([args.includes('-a') ? `Linux ${lab.host} 6.8.0-49-generic #49-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux` : 'Linux']);
      case 'date': return res([`Sun Nov 29 ${clock(lab.minute)}:12 UTC 2026`]);
      case 'uptime': return res([` ${clock(lab.minute)}:12 up 41 days,  3:02,  1 user,  load average: ${load(lab)}`]);
      case 'history': return res(lab.history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`));
      case 'find': return cmdFind(lab, ctx, args);
      case 'file': return res(args.map(a => { const p = norm(lab.cwd, a), n = lab.fs[p]; if (!n) return `${a}: cannot open \`${a}' (No such file or directory)`; if (!canRead(lab, ctx, p)) return `${a}: cannot open \`${a}' (Permission denied)`; return `${a}: ${n.type === 'dir' ? 'directory' : n.kind || (n.content.startsWith('#!') ? 'POSIX shell script, ASCII text executable' : n.content.startsWith('<?php') ? 'PHP script, ASCII text' : n.content.startsWith('{') ? 'JSON text data' : 'ASCII text')}`; }));
      case 'stat': return res(args.flatMap(a => { const p = norm(lab.cwd, a), n = lab.fs[p]; if (!n) return [`stat: cannot statx '${a}': No such file or directory`]; return [`  File: ${a}`, `Access: (${n.mode})  Uid: ( ${n.owner})   Gid: ( ${n.group || n.owner})`, `Modify: 2026-11-${String(dt(n.mtime).getUTCDate()).padStart(2, '0')} ${lsTime(n.mtime).slice(-5)}:41.000000000 +0000`]; }));
      case 'rm': return cmdRm(lab, ctx, args);
      case 'sed': return cmdSed(lab, ctx, args);
      case 'tee': return cmdTee(lab, ctx, args, input);
      case 'echo': return res([args.join(' ')]);
      case 'passwd': return cmdPasswd(lab, ctx, args);
      case 'usermod': return cmdUsermod(lab, ctx, args);
      case 'userdel': case 'deluser': return cmdUserdel(lab, ctx, args, name);
      case 'getent': return args[0] === 'passwd' ? res(passwdText(lab).split('\n').filter(l => !args[1] || l.startsWith(args[1] + ':'))) : err('getent: this lab supports getent passwd [USER]');
      case 'iptables': return cmdIptables(lab, ctx, args);
      case 'ufw': return cmdUfw(lab, ctx, args);
      case 'clear': return res([], 0, {clear: true});
      case 'sleep': return res(['Use the “Watch the next hour” button to let time pass in this lab.']);
      case 'curl': case 'wget': return res([`${name}: blocked in this lab. Never download the attacker’s files onto a server you’re investigating: you could run their next stage yourself.`], 1);
      case 'reboot': case 'shutdown': return res(['Not now. Rebooting a compromised server wipes the evidence in memory, and persistence (cron, services, accounts) survives a reboot anyway.'], 1);
      case 'nano': case 'vi': case 'vim': return res([`${name}: there is no text editor in this lab. Use sed to change a file:`, "  sudo sed -i '/text-in-the-line/d' FILE     deletes matching lines", "  sudo sed -i 's/old/new/' FILE             replaces text"], 1);
      case 'chmod': case 'chown': case 'touch': case 'mkdir': return res([`${name}: not needed for these tickets, so this lab leaves it out.`], 1);
      default: return err(`${name}: command not found`, 127);
    }
  }

  function exec(lab, line) {
    const out = [], events = [], errorLines = [];
    const text = line.trim();
    if (!text) return {lines: [], events, errorLines};
    lab.history.push(text);
    const parsed = parseLine(text);
    if (parsed.error) {
      const error = `-bash: ${parsed.error}`;
      return {lines: [error], events, errorLines: [error]};
    }
    let last = 0;
    for (const step of parsed.chain) {
      if (step.join === '&&' && last !== 0) continue;
      if (step.join === '||' && last === 0) continue;
      let input = [];
      let r = res([]);
      for (const argv of step.pipe) {
        const redir = argv.findIndex(a => a.redir);
        let target = null, append = false;
        let quietErr = false;
        if (redir >= 0) { target = argv[redir + 1] && argv[redir + 1].t; append = argv[redir].redir === '>>'; if (argv[redir - 1] && argv[redir - 1].t === '2' && !argv[redir - 1].q) { quietErr = true; argv.splice(redir - 1); } else argv.splice(redir); }
        r = run(lab, argv, {root: false}, input);
        if (quietErr) { r = res(r.out.filter(l => !/Permission denied|No such file/.test(l)), r.code); target = null; }
        if (target) {
          if (target === '/dev/null') { input = []; r = res([], r.code); continue; }
          const path = norm(lab.cwd, target);
          if (!canWrite(lab, {root: false}, path)) { r = err(`-bash: ${target}: Permission denied${argv[0] && argv[0].t === 'sudo' ? '  (sudo does not apply to the >> redirect. Try: … | sudo tee -a FILE)' : ''}`); input = []; continue; }
          const n = lab.fs[path];
          if (append && n) { n.content += '\n' + r.out.join('\n'); n.mtime = lab.minute; } else write(lab, path, r.out.join('\n'), 'analyst');
          r = res([], r.code);
        }
        input = r.out;
        if (r.clear) events.push({type: 'clear'});
      }
      out.push(...r.out);
      if (r.code !== 0) errorLines.push(...r.out);
      last = r.code;
    }
    updateQuiet(lab, false);
    return {lines: out, events, errorLines};
  }

  /* Tab completion for paths and commands. */
  function complete(lab, text) {
    const m = /(\S*)$/.exec(text);
    const word = m[1], head = text.slice(0, text.length - word.length);
    const isCmd = !head.trim() || /(\||;|&&|sudo)\s*$/.test(head);
    if (isCmd && !word.includes('/')) {
      const hits = COMMANDS.filter(c => c.startsWith(word));
      if (hits.length === 1) return head + hits[0] + ' ';
      return null;
    }
    const dirPart = word.includes('/') ? word.slice(0, word.lastIndexOf('/') + 1) : '';
    const dir = norm(lab.cwd, dirPart || '.');
    if (!lab.fs[dir] || !canRead(lab, {root: true}, dir)) return null;
    const stem = word.slice(dirPart.length);
    const hits = children(lab, dir).filter(n => n.startsWith(stem) && (stem.startsWith('.') || !n.startsWith('.')));
    if (!hits.length) return null;
    let common = hits[0];
    for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1);
    if (hits.length === 1) { const full = (dir === '/' ? '/' : dir + '/') + hits[0]; return head + dirPart + hits[0] + (lab.fs[full]?.type === 'dir' ? '/' : ' '); }
    return common.length > stem.length ? head + dirPart + common : null;
  }

  function checks(lab) { return lab.mission.checks(lab); }
  function isComplete(lab) { return checks(lab).every(c => c.ok); }
  /* Plain-language notes the coach can show. */
  function insights(lab) {
    const out = [];
    if (lab.warned.keysFile) out.push({id: 'keysfile', text: 'You deleted deploy’s whole authorized_keys file, so the CI pipeline’s key went with the attacker’s. Put the CI key back with:  echo \'' + CI_KEY + '\' | sudo tee -a /home/deploy/.ssh/authorized_keys'});
    if (lab.warned.bashrcFile) out.push({id: 'bashrcfile', text: 'You deleted root’s whole .bashrc. It works, but next time remove only the bad line with sed, so you don’t break the admins’ shell settings.'});
    if (lab.mission.id === 'backdoor' && lab.sshd.passwordAuth && /^\s*PasswordAuthentication\s+no/m.test(lab.fs['/etc/ssh/sshd_config']?.content || '') && !lab.sshdRestarted) out.push({id: 'sshd-restart', text: 'sshd_config now says PasswordAuthentication no, but the running SSH server still uses the old settings. Restart it: sudo systemctl restart ssh'});
    return out;
  }

  /* ---------------- saved progress ---------------- */
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isText = value => typeof value === 'string';
  const isMinute = value => value === null || Number.isSafeInteger(value);
  const textList = value => Array.isArray(value) && value.every(isText);
  function snapshot(lab) {
    const {mission, host, user, complete, ...data} = lab;
    return {...data, history: data.history.slice(-100)};
  }
  function restore(id, data) {
    const mission = missionById(id);
    if (!mission || !isRecord(data)) return null;
    const {cwd, minute, pidSeq, fs, users, procs, services, fw, sshd, history, comebacks,
      quietSince, attackerSeen, containedFirst, firstRemoval, warned, killed, sshdRestarted} = data;
    if (!isText(cwd) || !cwd.startsWith('/') ||
        ![minute, pidSeq, comebacks].every(n => Number.isSafeInteger(n) && n >= 0) ||
        ![quietSince, attackerSeen, firstRemoval].every(isMinute) ||
        (containedFirst !== null && typeof containedFirst !== 'boolean') || !isRecord(warned)) return null;
    if (!isRecord(fs) || !Object.entries(fs).every(([path, file]) => path.startsWith('/') &&
        isRecord(file) && (file.type === 'dir' || (file.type === 'file' && isText(file.content))) &&
        [file.owner, file.group, file.mode].every(isText) && Number.isSafeInteger(file.mtime))) return null;
    if (!Array.isArray(users) || !users.every(u => isRecord(u) && [u.name, u.home, u.shell].every(isText) &&
        Number.isSafeInteger(u.uid) && Number.isSafeInteger(u.gid)) ||
        !Array.isArray(procs) || !procs.every(p => isRecord(p) && Number.isSafeInteger(p.pid) &&
          [p.user, p.start, p.cmd].every(isText) && Number.isFinite(p.cpu) && Number.isFinite(p.mem) &&
          (p.conn === undefined || (isRecord(p.conn) && Number.isSafeInteger(p.conn.port))))) return null;
    if (!isRecord(services) || !Object.values(services).every(service => isRecord(service) &&
        [service.name, service.desc, service.unit].every(isText) && Number.isSafeInteger(service.since)) ||
        !isRecord(fw) || !textList(fw.in) || !textList(fw.out) || !isRecord(sshd) ||
        typeof sshd.passwordAuth !== 'boolean' || !textList(history)) return null;
    return {mission, host: mission.host, user: 'analyst', complete: false,
      cwd, minute, pidSeq, fs, users, procs, services, fw, sshd, history, comebacks, quietSince,
      attackerSeen, containedFirst, firstRemoval, warned, killed, sshdRestarted};
  }
  function recordProgress(raw, status) {
    const p = raw && raw.version === 1 && typeof raw === 'object' && !Array.isArray(raw) ? {...raw} : {version: 1};
    for (const key of ['completed', 'known', 'labs', 'quizzes']) if (!Array.isArray(p[key])) p[key] = [];
    const missions = p.missions && typeof p.missions === 'object' && !Array.isArray(p.missions) ? {...p.missions} : {};
    if (['started', 'complete'].includes(status)) missions['persistence-hunt'] = missions['persistence-hunt'] === 'complete' ? 'complete' : status;
    p.missions = missions;
    return p;
  }
  function cleanSave(raw) {
    const out = {version: 1, done: {}, best: {}};
    if (!raw || typeof raw !== 'object' || raw.version !== 1) return out;
    MISSIONS.forEach(m => {
      if (raw.done && raw.done[m.id] === true) out.done[m.id] = true;
      const b = raw.best && raw.best[m.id];
      if (b && typeof b === 'object') out.best[m.id] = {minutes: Math.max(0, Math.min(999, +b.minutes || 0)), comebacks: Math.max(0, Math.min(99, +b.comebacks || 0)), contained: b.contained === true};
    });
    return out;
  }

  return {MISSIONS, C2, ATTACKER, CI_KEY, missionById, createLab, exec, tick, watchHour, prompt, complete, checks, isComplete, insights, clock, recordProgress, cleanSave, snapshot, restore, tokenize, parseLine};
});
