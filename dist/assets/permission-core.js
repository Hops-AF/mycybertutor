/* Permission Denied: a simulated Linux server where file permissions really apply.
   Owners, groups and mode bits (including setgid and sticky) are checked on every action.
   Everything here is a fictional model. Nothing runs on a real machine or touches the network. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PermissionCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ATTACKER_IP = '198.51.100.47', ME_IP = '10.0.0.5';

  /* ---------------- time ---------------- */
  const START = Date.UTC(2026, 11, 4, 10, 15);
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dt = m => new Date(START + m * 60000);
  const clock = m => { const d = dt(m); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const syslogTime = (m, s = 0) => { const d = dt(m); return `${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(s % 60)}`; };
  const nginxTime = (m, s = 0) => { const d = dt(m); return `${d.getUTCFullYear()}/${pad(d.getUTCMonth() + 1)}/${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(s % 60)}`; };
  const lsTime = m => { const d = dt(m); return `${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };

  /* ---------------- modes ---------------- */
  const SUID = 0o4000, SGID = 0o2000, STICKY = 0o1000;
  const octal = mode => (mode & 0o7777).toString(8).padStart(4, '0');
  function modeString(node) {
    const m = node.mode, t = node.type === 'dir' ? 'd' : '-';
    const tri = (shift, special, ch) => {
      const r = m >> shift & 4 ? 'r' : '-', w = m >> shift & 2 ? 'w' : '-', xb = m >> shift & 1;
      const x = m & special ? (xb ? ch : ch.toUpperCase()) : xb ? 'x' : '-';
      return r + w + x;
    };
    return t + tri(6, SUID, 's') + tri(3, SGID, 's') + tri(0, STICKY, 't');
  }

  /* ---------------- filesystem ---------------- */
  const D = (owner = 'root', group = owner, mode = 0o755, mtime = -40000) => ({type: 'dir', owner, group, mode, mtime});
  const F = (content, owner = 'root', group = owner, mode = 0o644, mtime = -40000, extra = {}) => ({type: 'file', content: Array.isArray(content) ? content.join('\n') : content, owner, group, mode, mtime, ...extra});
  function norm(cwd, p, home = '/home/analyst') {
    if (!p) return cwd;
    if (p === '~' || p.startsWith('~/')) p = home + p.slice(1);
    const parts = (p.startsWith('/') ? p : cwd + '/' + p).split('/');
    const out = [];
    for (const s of parts) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s); }
    return '/' + out.join('/');
  }
  const parent = p => p === '/' ? '/' : p.slice(0, p.lastIndexOf('/')) || '/';
  const base = p => p === '/' ? '/' : p.slice(p.lastIndexOf('/') + 1);
  const join = (dir, name) => (dir === '/' ? '/' : dir + '/') + name;
  const under = (path, dir) => path === dir || path.startsWith(dir === '/' ? '/' : dir + '/');
  function children(lab, dir) {
    const pre = dir === '/' ? '/' : dir + '/';
    const out = new Set();
    for (const k of Object.keys(lab.fs)) if (k !== dir && k.startsWith(pre)) out.add(k.slice(pre.length).split('/')[0]);
    return [...out].sort((a, b) => a.replace(/^\./, '').localeCompare(b.replace(/^\./, '')));
  }
  function appendFile(lab, path, lines) {
    const f = lab.fs[path];
    if (!f) return;
    f.content = (f.content ? f.content + '\n' : '') + [].concat(lines).join('\n');
    const rows = f.content.split('\n');
    if (rows.length > 400) f.content = rows.slice(-300).join('\n');
    f.mtime = lab.minute;
  }

  /* ---------------- users and groups ---------------- */
  const user = (lab, n) => lab.users.find(u => u.name === n);
  const groupsOf = (lab, n) => user(lab, n)?.groups || [];
  const gid = (lab, g) => lab.groups[g];
  function passwdText(lab) {
    return lab.users.map(u => `${u.name}:x:${u.uid}:${gid(lab, u.groups[0])}:${u.gecos || ''}:${u.home}:${u.shell}`).join('\n');
  }
  function groupText(lab) {
    return Object.entries(lab.groups).sort((a, b) => a[1] - b[1]).map(([g, id]) => {
      const members = lab.users.filter(u => u.groups.slice(1).includes(g)).map(u => u.name);
      return `${g}:x:${id}:${members.join(',')}`;
    }).join('\n');
  }
  function idLine(lab, n) {
    const u = user(lab, n);
    return `uid=${u.uid}(${u.name}) gid=${gid(lab, u.groups[0])}(${u.groups[0]}) groups=${u.groups.map(g => `${gid(lab, g)}(${g})`).join(',')}`;
  }

  /* ---------------- the permission check ---------------- */
  const BIT = {r: 4, w: 2, x: 1};
  /* Which class applies to this user for this node: owner, group or other. */
  function classOf(lab, who, node) {
    if (node.owner === who) return 'owner';
    if (groupsOf(lab, who).includes(node.group)) return 'group';
    return 'other';
  }
  function bitsFor(lab, who, node) {
    const cls = classOf(lab, who, node);
    return {cls, bits: node.mode >> (cls === 'owner' ? 6 : cls === 'group' ? 3 : 0) & 7};
  }
  /* Can `who` reach `path` (search permission on every directory above it)? Returns the first blocking dir. */
  function blockedOnTheWay(lab, who, path) {
    if (user(lab, who)?.uid === 0) return null;
    const segs = path.split('/').filter(Boolean);
    let cur = '/';
    for (let i = 0; i < segs.length; i++) {
      const node = lab.fs[cur];
      if (!node) return null;
      if (!(bitsFor(lab, who, node).bits & 1)) return cur;
      cur = join(cur, segs[i]);
    }
    return null;
  }
  function can(lab, who, path, want) {
    const node = lab.fs[path];
    if (!node || blockedOnTheWay(lab, who, path)) return false;
    if (user(lab, who)?.uid === 0) return want !== 'x' || node.type === 'dir' || (node.mode & 0o111) !== 0;
    return [...want].every(c => (bitsFor(lab, who, node).bits & BIT[c]) !== 0);
  }
  const canCreateIn = (lab, who, dir) => lab.fs[dir]?.type === 'dir' && can(lab, who, dir, 'wx');
  function canDelete(lab, who, path) {
    const dir = parent(path), d = lab.fs[dir], node = lab.fs[path];
    if (!node || !canCreateIn(lab, who, dir)) return false;
    if (d.mode & STICKY && user(lab, who)?.uid !== 0) return node.owner === who || d.owner === who;
    return true;
  }
  /* A plain-language reason, used by namei and the coach. */
  function explain(lab, who, path, want) {
    const node = lab.fs[path];
    if (!node) return `${path} doesn’t exist.`;
    const stop = blockedOnTheWay(lab, who, path);
    if (stop) return `${who} can’t get past ${stop}: no x (search) permission there for ${classOf(lab, who, lab.fs[stop])}.`;
    const {cls, bits} = bitsFor(lab, who, node);
    const have = (bits & 4 ? 'r' : '-') + (bits & 2 ? 'w' : '-') + (bits & 1 ? 'x' : '-');
    return `${who} is checked as ${cls === 'owner' ? 'the owner' : cls === 'group' ? `a member of group ${node.group}` : '“other”'} of ${path}: ${have}${can(lab, who, path, want) ? '' : ` (needs ${want})`}.`;
  }

  /* ---------------- missions ---------------- */
  const MISSIONS = [
    {
      id: 'uploads', number: '01', title: 'Broken uploads', concept: 'Give the app access, not the whole server', host: 'web01',
      ticket: {from: 'Support desk · urgent', subject: 'Customers can’t upload product photos', body: 'Since we restored web01 from backup yesterday, every photo upload on the shop fails with an error. Get uploads working today. Security note: the contractor account jsmith may be compromised (its password showed up in a leak), and it can’t be removed until Monday.'},
      intro: 'You are logged in to web01 as analyst. You can use sudo.',
      build(lab) {
        const fs = lab.fs;
        fs['/var/www/html'] = D('root', 'root', 0o755, -1500);
        fs['/var/www/html/index.php'] = F(['<?php', 'require __DIR__ . "/shop/bootstrap.php";'], 'root', 'root', 0o644, -1500);
        fs['/var/www/html/upload.php'] = F(['<?php', '// Saves a customer photo into uploads/.', '// PHP runs as the web server’s account (see /etc/php/8.3/fpm/pool.d/www.conf).', '$name = basename($_FILES["photo"]["name"]);', '$target = __DIR__ . "/uploads/" . $name;', 'if (!move_uploaded_file($_FILES["photo"]["tmp_name"], $target)) { http_response_code(500); exit("Upload failed"); }', 'echo "Saved";'], 'root', 'root', 0o644, -1500);
        fs['/var/www/html/uploads'] = D('root', 'root', 0o755, -1500);
        fs['/var/www/html/uploads/tent-4p.jpg'] = F('(image)', 'root', 'root', 0o644, -1500, {size: '184K'});
        fs['/var/www/html/uploads/stove-mini.jpg'] = F('(image)', 'root', 'root', 0o644, -1500, {size: '96K'});
        fs['/var/www/html/uploads/README.txt'] = F(['Customer photos are saved here by upload.php.', 'Restored from backup 2026-12-03 by root.'], 'root', 'root', 0o644, -1500);
        const err = [];
        for (let m = -1380, i = 0; m < 0; m += 97, i++) err.push(`${nginxTime(m, 14)} [error] 902#902: *${4100 + i} FastCGI sent in stderr: "PHP Warning:  move_uploaded_file(/var/www/html/uploads/IMG_${5500 + i}.jpg): Failed to open stream: Permission denied in /var/www/html/upload.php on line 6" while reading response header from upstream, client: 10.0.0.${30 + i % 9}, server: shop.example, request: "POST /upload.php HTTP/1.1"`);
        fs['/var/log/nginx/error.log'] = F(err, 'www-data', 'adm', 0o640);
        fs['/var/log/auth.log'] = F(authLog(lab, 'web01'), 'syslog', 'adm', 0o640);
      },
      checks: lab => [
        {id: 'app-writes', label: 'The app can save uploads', ok: canCreateIn(lab, 'www-data', UP)},
        {id: 'no-other', label: 'Other accounts can’t write to uploads', ok: !canCreateIn(lab, 'jsmith', UP) && !(lab.fs[UP]?.mode & 0o002)},
        {id: 'no-shell', label: 'Remove the web shell jsmith planted', ok: !webDirs.some(dir => shellIn(lab, dir)), hidden: !lab.flags.planted},
        {id: 'webroot', label: 'The rest of the site stays read-only to the app', ok: !canCreateIn(lab, 'www-data', '/var/www/html') && !(lab.fs['/var/www/html/index.php'] && can(lab, 'www-data', '/var/www/html/index.php', 'w'))},
        quietCheck(lab)
      ],
      hints: [
        'Find out <em>which account</em> saves the file. PHP runs as the web server’s account: <code>grep -E "^(user|group)" /etc/php/8.3/fpm/pool.d/www.conf</code>. Then compare with <code>ls -ld /var/www/html/uploads</code>.',
        'The folder belongs to root, so only root can add files. Hand the folder (just this one) to the app’s account: <code>sudo chown www-data:www-data /var/www/html/uploads</code>. Test it as the app: <code>sudo -u www-data touch /var/www/html/uploads/test.jpg</code>.',
        'Keep everyone else out: <code>sudo chmod 755 /var/www/html/uploads</code> (or 750). Never <code>777</code>: that lets every account on the server, including jsmith, drop files the website will run. Then press <strong>Watch the next hour</strong>.'
      ],
      lesson: '777 makes the error go away by giving every account on the server write access, including a compromised one. Find out which account actually needs access, give it to that account on that one folder, and test as that account.'
    },
    {
      id: 'secrets', number: '02', title: 'Too many readers', concept: 'Readable by the app, not by everyone', host: 'web01',
      ticket: {from: 'Security team', subject: 'jsmith has been reading files', body: 'The jsmith contractor account was used from an unknown address last night, and it was reading files it has no reason to read. Lock down the shop’s secrets so that only the accounts that need them can read them, without taking the shop offline. The 03:00 backup job has also been failing for a week; ops thinks it’s related.'},
      intro: 'Same server, the next morning. You can use sudo.',
      build(lab) {
        const fs = lab.fs;
        fs['/var/www/shop'] = D('root', 'root', 0o755, -9000);
        fs['/var/www/shop/bootstrap.php'] = F(['<?php', '// Loads settings from .env when each request starts.', '// The web server reads this file as www-data.', '$env = parse_ini_file(__DIR__ . "/.env");'], 'root', 'root', 0o644, -9000);
        fs['/var/www/shop/.env'] = F(['APP_ENV=production', 'DB_HOST=127.0.0.1', 'DB_NAME=shop', 'DB_USER=shop', 'DB_PASSWORD=pinecrest-db-PASSWORD-PLACEHOLDER', 'PAYMENT_KEY=test_key_PLACEHOLDER_fictional'], 'root', 'root', 0o644, -9000);
        fs['/var/backups/.env.bak'] = F(['# copy made before the migration', 'DB_PASSWORD=pinecrest-db-PASSWORD-PLACEHOLDER', 'PAYMENT_KEY=test_key_PLACEHOLDER_fictional'], 'root', 'root', 0o644, -2900);
        fs['/home/ops'] = D('ops', 'ops', 0o755, -30000);
        fs['/home/ops/.ssh'] = D('ops', 'ops', 0o755, -30000);
        fs['/home/ops/.ssh/id_ed25519'] = F(['-----BEGIN OPENSSH PRIVATE KEY-----', '(fictional key material, not shown in this lab)', '-----END OPENSSH PRIVATE KEY-----'], 'ops', 'ops', 0o644, -10100);
        fs['/home/ops/.ssh/id_ed25519.pub'] = F('ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExampleOnlyNotARealKeyAAAAAAAAAAAAAAAAAAA ops@web01', 'ops', 'ops', 0o644, -30000);
        fs['/home/ops/backup.sh'] = F(['#!/bin/sh', '# Copies the database dump to the backup server over SSH.', 'scp -i /home/ops/.ssh/id_ed25519 /var/backups/db-latest.sql.gz ops@backup01:/srv/backups/'], 'ops', 'ops', 0o755, -30000);
        fs['/etc/cron.d/backup'] = F(['# m h dom mon dow user command', '0 3 * * * ops /home/ops/backup.sh >> /var/log/backup.log 2>&1'], 'root', 'root', 0o644, -30000);
        const bl = [];
        for (let d = 7; d >= 1; d--) bl.push(...BACKUP_FAIL.map(l => l.replace('DATE', `Dec  ${4 - Math.min(3, d)} 03:00:0${d % 10}`)));
        fs['/var/log/backup.log'] = F(bl.slice(-24), 'ops', 'ops', 0o644, -435);
        fs['/var/log/nginx/error.log'] = F('', 'www-data', 'adm', 0o640);
        fs['/var/log/auth.log'] = F(authLog(lab, 'web01').concat([
          `${syslogTime(-610, 4)} web01 sshd[7104]: Accepted password for jsmith from ${ATTACKER_IP} port 50112 ssh2`,
          `${syslogTime(-608, 31)} web01 audit: jsmith read /var/www/shop/.env`,
          `${syslogTime(-606, 9)} web01 audit: jsmith read /var/backups/.env.bak`,
          `${syslogTime(-603, 2)} web01 audit: jsmith read /home/ops/.ssh/id_ed25519`
        ]), 'syslog', 'adm', 0o640);
        lab.flags.backupKey = 'bad';
      },
      checks: lab => [
        {id: 'env-private', label: 'Other accounts can’t read the shop’s .env', ok: !can(lab, 'jsmith', ENV, 'r')},
        {id: 'env-app', label: 'The shop can still read its .env', ok: can(lab, 'www-data', ENV, 'r')},
        {id: 'env-copy', label: 'The old copy in /var/backups is locked or gone', ok: !lab.fs[ENV_BAK] || !can(lab, 'jsmith', ENV_BAK, 'r')},
        {id: 'ssh-key', label: 'The backup key is private, so backups run', ok: keyOk(lab) && !can(lab, 'jsmith', KEY, 'r')},
        quietCheck(lab)
      ],
      hints: [
        'Check who can read each secret: <code>ls -l /var/www/shop/.env /var/backups/.env.bak /home/ops/.ssh/id_ed25519</code>. The last three letters of the mode are for “other”: every account that isn’t the owner or in the group, jsmith included.',
        'The shop reads .env as www-data, so <code>chmod 600</code> on a file root owns locks the shop out. Give the group to the app instead: <code>sudo chown root:www-data /var/www/shop/.env</code>, then <code>sudo chmod 640 /var/www/shop/.env</code>.',
        'The old copy isn’t needed: <code>sudo rm /var/backups/.env.bak</code>. SSH refuses a private key others can read (read <code>/var/log/backup.log</code>), so: <code>sudo chmod 600 /home/ops/.ssh/id_ed25519</code>. Then press <strong>Watch the next hour</strong>.'
      ],
      lesson: 'Readable by “other” means readable by every account on the server, including a stolen one. Use the group to share a secret with exactly one app: owner root, group www-data, mode 640. And delete copies nobody needs.'
    },
    {
      id: 'shared', number: '03', title: 'Shared folder', concept: 'Groups, the -a in usermod, and setgid', host: 'build01',
      ticket: {from: 'Dev lead', subject: 'Maria can’t publish releases', body: 'Maria joined the team this week and can’t publish to /srv/releases. Add her so she can, without giving her more than the team has. Also: every release day, whoever goes second gets “Permission denied” on that day’s build folder. Fix that too.'},
      intro: 'You are logged in to build01 as analyst. You can use sudo.',
      build(lab) {
        const fs = lab.fs;
        lab.groups.developers = 1100; lab.groups.deploy = 1101; lab.groups.tom = 1002; lab.groups.maria = 1005;
        lab.users.push({name: 'tom', uid: 1002, groups: ['tom', 'developers', 'deploy'], home: '/home/tom', shell: '/bin/bash', gecos: 'Tom Okafor'});
        lab.users.push({name: 'maria', uid: 1005, groups: ['maria', 'developers'], home: '/home/maria', shell: '/bin/bash', gecos: 'Maria Lind'});
        fs['/home/tom'] = D('tom', 'tom', 0o750); fs['/home/maria'] = D('maria', 'maria', 0o750, -4300);
        fs['/srv/src'] = D('root', 'developers', 0o2770, -20000);
        fs['/srv/src/VERSION'] = F('4.2.0', 'tom', 'developers', 0o664, -1500);
        fs['/srv/src/build.sh'] = F(['#!/bin/sh', '# Builds the app and publishes it to /srv/releases/build-N/.'], 'tom', 'developers', 0o775, -9000);
        fs['/srv/releases'] = D('root', 'deploy', 0o775, -20000);
        fs['/srv/releases/build-41'] = D('tom', 'tom', 0o755, -1440);
        fs['/srv/releases/build-41/app.tar'] = F('(release archive)', 'tom', 'tom', 0o644, -1440, {size: '18M'});
        fs['/srv/releases/build-41/notes.txt'] = F('Release 41 · published by tom', 'tom', 'tom', 0o644, -1439);
        fs['/srv/releases/build-42'] = D('tom', 'tom', 0o755, -30);
        fs['/srv/releases/build-42/app.tar'] = F('(release archive)', 'tom', 'tom', 0o644, -30, {size: '18M'});
        fs['/srv/releases/README'] = F(['Each build gets its own folder: build-N/.', 'The first person to publish creates the folder; the second adds notes.txt to it.', 'Everyone in the deploy group must be able to write to every build folder.'], 'root', 'deploy', 0o664, -20000);
        fs['/var/log/publish.log'] = F([
          `${syslogTime(-1440, 3)} build01 publish[2210]: tom created /srv/releases/build-41`,
          `${syslogTime(-1435, 8)} build01 publish[2244]: dana: cannot create /srv/releases/build-41/notes.txt: Permission denied`,
          `${syslogTime(-1434, 1)} build01 publish[2246]: tom wrote /srv/releases/build-41/notes.txt (dana asked tom to do it)`,
          `${syslogTime(-30, 12)} build01 publish[4410]: tom created /srv/releases/build-42`,
          `${syslogTime(-20, 40)} build01 publish[4433]: maria: cannot create /srv/releases/build-42: Permission denied`
        ], 'root', 'adm', 0o640);
        fs['/var/log/auth.log'] = F(authLog(lab, 'build01'), 'syslog', 'adm', 0o640);
        lab.build = 42;
      },
      checks: lab => [
        {id: 'maria-deploy', label: 'Maria is in the deploy group', ok: groupsOf(lab, 'maria').includes('deploy')},
        {id: 'maria-dev', label: 'Maria still has her developers access', ok: groupsOf(lab, 'maria').includes('developers'), hidden: groupsOf(lab, 'maria').includes('developers') && !lab.flags.lostDev},
        {id: 'no-admin', label: 'Maria didn’t get admin rights', ok: !['sudo', 'adm', 'root'].some(g => groupsOf(lab, 'maria').includes(g)), hidden: !['sudo', 'adm', 'root'].some(g => groupsOf(lab, 'maria').includes(g))},
        {id: 'shared-dir', label: 'New build folders get the deploy group', ok: sharedDirOk(lab)},
        {id: 'old-builds', label: 'Existing build folders are writable by the team', ok: oldBuildsOk(lab)},
        quietCheck(lab)
      ],
      hints: [
        'Compare <code>id maria</code> with <code>id tom</code>, and look at <code>ls -l /srv/releases</code>. Add a group with <code>usermod -aG</code>. The <code>-a</code> matters: without it, <code>-G</code> <em>replaces</em> all of her extra groups.',
        'Each new build folder takes the group of whoever creates it, like <code>tom</code> or <code>maria</code>, so the second person is “other”. The setgid bit on the parent folder makes new folders inherit its group: <code>sudo chmod g+s /srv/releases</code>.',
        'Fix the folders that already exist: <code>sudo chgrp -R deploy /srv/releases</code> and <code>sudo chmod -R g+w /srv/releases</code>. With <code>sudo usermod -aG deploy maria</code> done too, press <strong>Watch the next hour</strong>.'
      ],
      lesson: 'Group access is how a team shares a folder. Add people with usermod -aG (the -a keeps their other groups), and set the setgid bit on the shared folder so everything created inside it keeps the team’s group.'
    }
  ];
  const UP = '/var/www/html/uploads', ENV = '/var/www/shop/.env', ENV_BAK = '/var/backups/.env.bak', KEY = '/home/ops/.ssh/id_ed25519';
  const BACKUP_FAIL = ['DATE @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@', 'DATE @         WARNING: UNPROTECTED PRIVATE KEY FILE!          @', 'DATE @@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@', 'DATE Permissions 0644 for \'/home/ops/.ssh/id_ed25519\' are too open.', 'DATE It is required that your private key files are NOT accessible by others.', 'DATE This private key will be ignored.', 'DATE ops@backup01: Permission denied (publickey).', 'DATE scp: Connection closed'];
  const missionById = id => MISSIONS.find(m => m.id === id);
  const webDirs = [UP, '/var/www/html'];
  const shellIn = (lab, dir) => Object.keys(lab.fs).some(k => parent(k) === dir && lab.fs[k].type === 'file' && lab.fs[k].shell);
  const keyOk = lab => { const k = lab.fs[KEY]; return !!k && k.owner === 'ops' && (k.mode & 0o077) === 0 && can(lab, 'ops', KEY, 'r'); };
  function sharedDirOk(lab) {
    const d = lab.fs['/srv/releases'];
    return !!d && d.group === 'deploy' && (d.mode & SGID) !== 0 && (d.mode & 0o020) !== 0 && (d.mode & 0o002) === 0;
  }
  function oldBuildsOk(lab) {
    // every build folder must let the team add files; files inside may keep their creator's group
    return Object.keys(lab.fs).filter(k => /^\/srv\/releases\/build-\d+$/.test(k)).every(k => {
      const n = lab.fs[k];
      return n.group === 'deploy' && (n.mode & 0o030) === 0o030;
    });
  }
  function quietCheck(lab) {
    const q = lab.quietSince === null ? 0 : Math.min(60, lab.minute - lab.quietSince);
    return {id: 'watch', label: `Watched for an hour: everything works and nothing was abused${lab.quietSince !== null && q < 60 ? ` (${q} of 60 minutes)` : ''}`, ok: lab.quietSince !== null && q >= 60, quiet: true};
  }
  function authLog(lab, host) {
    const out = [];
    for (let m = -1400; m < -10; m += 113) out.push(`${syslogTime(m, 21)} ${host} sshd[${3000 + (m & 511)}]: Accepted publickey for ops from 10.0.0.8 port ${40000 + (m & 4095)} ssh2`);
    out.push(`${syslogTime(-700, 50)} ${host} sshd[6620]: Accepted password for jsmith from ${ATTACKER_IP} port 49822 ssh2`);
    out.push(`${syslogTime(-2)} ${host} sshd[2201]: Accepted publickey for analyst from ${ME_IP} port 53122 ssh2`);
    return out;
  }

  /* ---------------- what happens on the server each minute ---------------- */
  /* Track whether each job has ever worked, so a job that only ever failed (the starting problem) doesn’t raise alarms. */
  function outcome(lab, key, ok, events, event) {
    if (ok) { lab.worked[key] = true; lab.failing[key] = false; return; }
    if (lab.worked[key] && !lab.failing[key]) { lab.failing[key] = true; events.push({type: 'outage', ...event}); }
  }
  function tick(lab) {
    lab.minute++;
    const m = lab.minute, events = [], host = lab.host, mid = lab.mission.id;
    if (mid === 'uploads') {
      if (m % 3 === 0) {   // a customer uploads a photo
        const name = `IMG_${5600 + m}.jpg`, ok = canCreateIn(lab, 'www-data', UP);
        if (ok) {
          lab.fs[join(UP, name)] = F('(customer photo)', 'www-data', groupForNew(lab, 'www-data', UP), 0o644, m, {size: `${120 + m % 80}K`, upload: true});
          pruneUploads(lab);
          appendFile(lab, '/var/log/nginx/access.log', `10.0.0.${30 + m % 9} - - [04/Dec/2026:${clock(m)}:21 +0000] "POST /upload.php HTTP/1.1" 200 5`);
        } else appendFile(lab, '/var/log/nginx/error.log', `${nginxTime(m, 21)} [error] 902#902: *${5000 + m} FastCGI sent in stderr: "PHP Warning:  move_uploaded_file(${join(UP, name)}): Failed to open stream: Permission denied in /var/www/html/upload.php on line 6"`);
        lab.uploadsOk = ok;
        outcome(lab, 'uploads', ok, events, {cause: 'app-write', what: ['photo uploads are failing again']});
      }
      if (m % 4 === 2) {   // jsmith looks for somewhere the website will run a file it drops
        const spots = webDirs.filter(d => canCreateIn(lab, 'jsmith', d) && !shellIn(lab, d));
        if (spots.length) {
          const dir = spots[0], file = join(dir, dir === UP ? '.thumb-cache.php' : 'wp-check.php');
          lab.fs[file] = F('[Evidence summary: a PHP file that runs commands sent in a web request. Planted by jsmith.]', 'jsmith', groupForNew(lab, 'jsmith', dir), 0o644, m, {shell: true});
          lab.flags.planted = true;
          appendFile(lab, '/var/log/auth.log', `${syslogTime(m, 8)} ${host} audit: jsmith created ${file}`);
          events.push({type: 'abuse', cause: 'world-writable', what: [`${file} (a web shell)`], via: `${dir} is writable by every account`});
        } else appendFile(lab, '/var/log/auth.log', `${syslogTime(m, 8)} ${host} audit: jsmith: touch ${UP}/.thumb-cache.php: Permission denied`);
      }
    }
    if (mid === 'secrets') {
      // the shop reads its settings on every request
      const appOk = can(lab, 'www-data', ENV, 'r');
      if (!appOk) appendFile(lab, '/var/log/nginx/error.log', `${nginxTime(m, 3)} [error] 902#902: *${6000 + m} FastCGI sent in stderr: "PHP Warning:  parse_ini_file(/var/www/shop/.env): Failed to open stream: Permission denied in /var/www/shop/bootstrap.php on line 4" (HTTP 500 to the customer)`);
      outcome(lab, 'shop', appOk, events, {cause: 'app-read', what: ['the shop is down (HTTP 500 on every page)']});
      // the backup job: run it every 15 minutes in this lab so you can see it work
      if (m % 15 === 0) {
        const ok = keyOk(lab);
        appendFile(lab, '/var/log/backup.log', ok ? [`Dec  4 ${clock(m)}:00 db-latest.sql.gz    100%  412MB  48.1MB/s   00:08`, `Dec  4 ${clock(m)}:09 backup complete`] : BACKUP_FAIL.map(l => l.replace('DATE', `Dec  4 ${clock(m)}:00`)).map(l => l.replace('0644', octal(lab.fs[KEY]?.mode || 0o644))));
        lab.flags.backupKey = ok ? 'ok' : 'bad';
        outcome(lab, 'backup', ok, events, {cause: 'key-read', what: ['the backup job failed']});
      }
      if (m % 5 === 3) {   // jsmith keeps reading whatever it can
        const read = [[ENV, 'the shop’s .env (database password)'], [ENV_BAK, 'the old .env copy'], [KEY, 'ops’s private SSH key']].filter(([p]) => lab.fs[p] && can(lab, 'jsmith', p, 'r'));
        read.forEach(([p]) => appendFile(lab, '/var/log/auth.log', `${syslogTime(m, 30)} ${host} audit: jsmith read ${p}`));
        if (read.length) events.push({type: 'abuse', cause: 'readable', what: read.map(r => r[1]), via: 'files any account can read'});
      }
    }
    if (mid === 'shared') {
      // two people publish each build: the first creates build-N, the second adds notes.txt
      if (m % 10 === 2) {
        lab.build++;
        const first = lab.build % 2 ? 'maria' : 'tom', second = first === 'maria' ? 'tom' : 'maria';
        lab.round = {first, second, dir: `/srv/releases/build-${lab.build}`};
        publish(lab, first, events, true);
      }
      if (m % 10 === 7 && lab.round) publish(lab, lab.round.second, events, false);
      if (m % 7 === 4) {
        if (canCreateIn(lab, 'jsmith', '/srv/releases') && !lab.fs['/srv/releases/hotfix.tar']) {
          lab.fs['/srv/releases/hotfix.tar'] = F('[Evidence summary: an archive that is not from the build system. Uploaded by jsmith.]', 'jsmith', groupForNew(lab, 'jsmith', '/srv/releases'), 0o644, m, {shell: true, size: '2.1M'});
          appendFile(lab, '/var/log/publish.log', `${syslogTime(m, 44)} build01 publish[${5000 + m}]: jsmith created /srv/releases/hotfix.tar`);
          events.push({type: 'abuse', cause: 'world-writable', what: ['/srv/releases/hotfix.tar (a release that didn’t come from the team)'], via: '/srv/releases is writable by every account'});
        }
      }
    }
    events.forEach(e => { if (e.type === 'abuse') lab.abuses++; else lab.outages++; });
    updateQuiet(lab, events.length > 0);
    return {events};
  }
  function publish(lab, who, events, first) {
    const log = t => appendFile(lab, '/var/log/publish.log', `${syslogTime(lab.minute, 12)} build01 publish[${4000 + lab.minute}]: ${t}`);
    const dir = lab.round.dir;
    if (!can(lab, who, '/srv/src/VERSION', 'r')) {
      log(`${who}: cannot open /srv/src/VERSION: Permission denied`);
      if (who === 'maria' && !groupsOf(lab, 'maria').includes('developers')) lab.flags.lostDev = true;
      outcome(lab, `src-${who}`, false, events, {cause: 'lost-group', what: [`${who} can’t read the source code in /srv/src`]});
      return;
    }
    outcome(lab, `src-${who}`, true, events);
    if (first) {
      const ok = canCreateIn(lab, who, '/srv/releases');
      if (ok) {
        lab.fs[dir] = D(who, groupForNew(lab, who, '/srv/releases'), lab.fs['/srv/releases'].mode & SGID ? 0o2775 : 0o775, lab.minute);
        lab.fs[join(dir, 'app.tar')] = F('(release archive)', who, lab.fs[dir].group, 0o664, lab.minute, {size: '18M'});
        log(`${who} created ${dir}`);
      } else log(`${who}: cannot create ${dir}: Permission denied`);
      outcome(lab, `create-${who}`, ok, events, {cause: 'no-deploy', what: [`${who} can’t publish to /srv/releases`]});
    } else {
      if (!lab.fs[dir]) { log(`${who}: ${dir} does not exist yet, skipping notes`); return; }
      const ok = canCreateIn(lab, who, dir);
      if (ok) { lab.fs[join(dir, 'notes.txt')] = F(`Release ${lab.build} · notes by ${who}`, who, groupForNew(lab, who, dir), 0o664, lab.minute); log(`${who} wrote ${dir}/notes.txt`); }
      else log(`${who}: cannot create ${dir}/notes.txt: Permission denied`);
      // this one is the classic: it fails whenever the first person’s private group owns the folder
      if (!ok && lab.fs[dir].group !== 'deploy' && groupsOf(lab, who).includes('deploy')) {
        events.push({type: 'outage', cause: 'group-mismatch', what: [`${who} couldn’t add notes to ${dir}`], via: `${dir} belongs to group ${lab.fs[dir].group}, so ${who} counts as “other”`});
      }
    }
    // keep the two folders from before the shift (they need fixing by hand); rotate only the new ones
    const old = Object.keys(lab.fs).filter(k => /^\/srv\/releases\/build-\d+$/.test(k) && +k.split('-')[1] > 42).sort((a, b) => +a.split('-')[1] - +b.split('-')[1]);
    while (old.length > 5) { const gone = old.shift(); for (const k of Object.keys(lab.fs)) if (under(k, gone)) delete lab.fs[k]; }
  }
  /* A new file takes the creator’s primary group, unless the folder has the setgid bit. */
  function groupForNew(lab, who, dir) {
    const d = lab.fs[dir];
    return d && d.mode & SGID ? d.group : (user(lab, who)?.groups[0] || who);
  }
  function pruneUploads(lab) {
    const ups = Object.keys(lab.fs).filter(k => parent(k) === UP && lab.fs[k].upload).sort();
    while (ups.length > 6) delete lab.fs[ups.shift()];
  }
  function updateQuiet(lab, disturbed) {
    const clean = checks(lab).filter(c => !c.quiet).every(c => c.ok);
    if (!clean || disturbed) lab.quietSince = null;
    else if (lab.quietSince === null) lab.quietSince = lab.minute;
  }
  function watchHour(lab) {
    const startMin = lab.minute, events = [];
    updateQuiet(lab, false);
    for (let i = 0; i < 60; i++) {
      const r = tick(lab);
      if (r.events.length) { events.push(...r.events.map(e => ({...e, at: lab.minute}))); break; }
    }
    return {minutes: lab.minute - startMin, events};
  }

  /* ---------------- lab ---------------- */
  function baseFs(host) {
    const fs = {};
    for (const d of ['/', '/bin', '/etc', '/etc/cron.d', '/etc/php', '/etc/php/8.3', '/etc/php/8.3/fpm', '/etc/php/8.3/fpm/pool.d', '/home', '/opt', '/srv', '/usr', '/usr/bin', '/usr/local', '/usr/local/bin', '/var', '/var/backups', '/var/log', '/var/log/nginx', '/var/www']) fs[d] = D();
    fs['/tmp'] = D('root', 'root', 0o1777);
    fs['/root'] = D('root', 'root', 0o700);
    fs['/home/analyst'] = D('analyst', 'analyst', 0o750);
    fs['/home/jsmith'] = D('jsmith', 'jsmith', 0o750, -80000);
    fs['/home/ops'] = D('ops', 'ops', 0o750, -80000);
    fs['/etc/hostname'] = F(host);
    fs['/etc/shadow'] = F('(password hashes)', 'root', 'shadow', 0o640);
    fs['/etc/php/8.3/fpm/pool.d/www.conf'] = F(['; PHP-FPM pool for the shop', '[www]', 'user = www-data', 'group = www-data', 'listen = /run/php/php8.3-fpm.sock', 'listen.owner = www-data', 'listen.group = www-data'], 'root', 'root', 0o644);
    fs['/home/analyst/notes.txt'] = F(['Reading a long listing:  drwxr-x---  2 alice  devs', '  d = directory, then three sets of rwx: owner, group, everyone else ("other").', '  r = read, w = write (change, add or delete files in a folder), x = open a folder / run a file.', 'Octal: r=4 w=2 x=1. 7=rwx 6=rw- 5=r-x 4=r-- 0=---.  So 750 = rwx r-x ---.', 'Before changing anything: who needs access, and as which account?'], 'analyst', 'analyst', 0o640);
    fs['/var/log/nginx/access.log'] = F('', 'www-data', 'adm', 0o640);
    return fs;
  }
  function createLab(id) {
    const m = missionById(id);
    const lab = {
      mission: m, host: m.host, user: 'analyst', cwd: '/home/analyst', minute: 0,
      fs: baseFs(m.host),
      groups: {root: 0, adm: 4, sudo: 27, shadow: 42, 'www-data': 33, syslog: 110, ops: 1000, analyst: 1001, jsmith: 1004},
      users: [
        {name: 'root', uid: 0, groups: ['root'], home: '/root', shell: '/bin/bash'},
        {name: 'www-data', uid: 33, groups: ['www-data'], home: '/var/www', shell: '/usr/sbin/nologin'},
        {name: 'syslog', uid: 104, groups: ['syslog', 'adm'], home: '/home/syslog', shell: '/usr/sbin/nologin'},
        {name: 'ops', uid: 1000, groups: ['ops', 'adm'], home: '/home/ops', shell: '/bin/bash', gecos: 'Ops on-call'},
        {name: 'analyst', uid: 1001, groups: ['analyst', 'adm', 'sudo'], home: '/home/analyst', shell: '/bin/bash'},
        {name: 'jsmith', uid: 1004, groups: ['jsmith'], home: '/home/jsmith', shell: '/bin/bash', gecos: 'J. Smith (contractor)'}
      ],
      history: [], abuses: 0, outages: 0, quietSince: null, firstChange: null, complete: false,
      worked: {}, failing: {}, flags: {}, warned: {}, build: 0, round: null, uploadsOk: false
    };
    m.build(lab);
    if (id === 'uploads') { lab.worked = {}; lab.uploadsOk = false; }
    if (id === 'secrets') { lab.worked.shop = true; }
    if (id === 'shared') { lab.worked['create-tom'] = true; lab.worked['src-tom'] = true; lab.worked['src-maria'] = true; }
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
  function parseLine(line) {
    const tk = tokenize(line);
    if (tk.error) return {error: tk.error};
    const chain = [];
    let pipe = [], cmd = [], joinOp = ';';
    const flushCmd = () => { if (cmd.length) pipe.push(cmd); cmd = []; };
    for (const t of tk.tokens) {
      if (t.op === '|') { if (!cmd.length) return {error: "syntax error near unexpected token `|'"}; flushCmd(); }
      else if (t.op === ';' || t.op === '&&' || t.op === '||') { flushCmd(); if (pipe.length) chain.push({join: joinOp, pipe}); pipe = []; joinOp = t.op; }
      else if (t.op === '&') { flushCmd(); if (pipe.length) chain.push({join: joinOp, pipe}); pipe = []; joinOp = ';'; }
      else if (t.op === '>' || t.op === '>>') cmd.push({redir: t.op});
      else cmd.push(t);
    }
    flushCmd(); if (pipe.length) chain.push({join: joinOp, pipe});
    return {chain};
  }

  /* ---------------- commands ---------------- */
  const COMMANDS = ['help', 'ls', 'cd', 'pwd', 'cat', 'less', 'head', 'tail', 'grep', 'wc', 'sort', 'uniq', 'stat', 'namei', 'file', 'find', 'id', 'groups', 'whoami', 'getent', 'chmod', 'chown', 'chgrp', 'usermod', 'gpasswd', 'adduser', 'deluser', 'umask', 'touch', 'mkdir', 'rm', 'echo', 'sudo', 'history', 'clear', 'hostname', 'date', 'ps'];
  const res = (out = [], code = 0, extra = {}) => ({out: [].concat(out), code, ...extra});
  const err = (msg, code = 1) => res([].concat(msg), code);
  function flags(args) {
    const f = new Set(), rest = [];
    args.forEach(a => {
      if (a.startsWith('--')) f.add(a);
      else if (a.startsWith('-') && a.length > 1 && !/^-\d/.test(a) && !/^-[ugoa]*[+=-]/.test(a)) a.slice(1).split('').forEach(c => f.add(c));
      else rest.push(a);
    });
    return {f, rest};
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
  const isRoot = (lab, who) => user(lab, who)?.uid === 0;

  function readFile(lab, who, cmd, p) {
    const path = norm(lab.cwd, p);
    if (path === '/etc/passwd') return {text: passwdText(lab)};
    if (path === '/etc/group') return {text: groupText(lab)};
    const node = lab.fs[path];
    if (!node) return {error: `${cmd}: ${p}: ${blockedOnTheWay(lab, who, path) ? 'Permission denied' : 'No such file or directory'}`};
    if (node.type === 'dir') return {error: `${cmd}: ${p}: Is a directory`};
    if (!can(lab, who, path, 'r')) return {error: `${cmd}: ${p}: Permission denied`};
    return {text: node.content};
  }
  function lsCols(lab, node, numeric) {
    return {
      size: node.size || (node.type === 'dir' ? '4.0K' : String((node.content || '').length)),
      o: numeric ? String(user(lab, node.owner)?.uid ?? node.owner) : node.owner,
      g: numeric ? String(gid(lab, node.group) ?? node.group) : node.group
    };
  }
  /* Like ls, pad each column to the widest entry in this listing. */
  function lsLines(lab, rows, numeric) {
    const cols = rows.map(([name, node]) => ({name, node, ...lsCols(lab, node, numeric)}));
    const w = k => Math.max(...cols.map(c => c[k].length));
    const wo = w('o'), wg = w('g'), ws = w('size');
    return cols.map(c => `${modeString(c.node)} ${c.node.type === 'dir' ? 2 : 1} ${c.o.padEnd(wo)} ${c.g.padEnd(wg)} ${c.size.padStart(ws)} ${lsTime(c.node.mtime)} ${c.name}`);
  }
  const lsLine = (lab, name, node, numeric) => lsLines(lab, [[name, node]], numeric)[0];
  function cmdLs(lab, who, args) {
    const {f, rest} = flags(args);
    const all = f.has('a') || f.has('A'), long = f.has('l') || f.has('n'), dirOnly = f.has('d'), numeric = f.has('n');
    const targets = rest.length ? rest.flatMap(a => expandGlob(lab, a)) : ['.'];
    const out = [], single = [];
    let code = 0;
    targets.forEach((t, i) => {
      const path = norm(lab.cwd, t), node = lab.fs[path];
      if (!node || blockedOnTheWay(lab, who, path)) { out.push(`ls: cannot access '${t}': ${node || blockedOnTheWay(lab, who, path) ? 'Permission denied' : 'No such file or directory'}`); code = 2; return; }
      if (node.type === 'file' || dirOnly) { if (long) single.push([t, node]); else out.push(t); return; }
      if (!can(lab, who, path, 'r')) { out.push(`ls: cannot open directory '${t}': Permission denied`); code = 2; return; }
      if (targets.length > 1) out.push((i ? '\n' : '') + t + ':');
      let names = children(lab, path).filter(n => all || !n.startsWith('.'));
      if (long) {
        out.push(`total ${names.length * 4}`);
        const searchable = can(lab, who, path, 'x');
        if (!searchable) { names.forEach(n => out.push(`?????????? ? ? ? ?            ? ${n}`)); return; }
        const rows = (all ? [['.', node], ['..', lab.fs[parent(path)] || node]] : []).concat(names.map(n => [n, lab.fs[join(path, n)]]));
        if (rows.length) out.push(...lsLines(lab, rows, numeric));
      } else {
        if (all) names = ['.', '..'].concat(names);
        if (names.length) out.push(names.join('  '));
      }
    });
    // file arguments are listed together first, like ls does
    if (single.length) out.unshift(...lsLines(lab, single, numeric));
    return res(out, code);
  }
  function cmdStat(lab, who, args) {
    const fi = args.indexOf('-c'), fmt = fi >= 0 ? args[fi + 1] : null;
    const files = args.filter((a, i) => !(fi >= 0 && (i === fi || i === fi + 1)) && !a.startsWith('-'));
    if (!files.length) return err("stat: missing operand");
    const out = [];
    let code = 0;
    for (const a of files) {
      const p = norm(lab.cwd, a), n = lab.fs[p];
      if (!n || blockedOnTheWay(lab, who, p)) { out.push(`stat: cannot statx '${a}': ${n ? 'Permission denied' : 'No such file or directory'}`); code = 1; continue; }
      if (fmt) { out.push(fmt.replace(/%a/g, (n.mode & 0o7777).toString(8)).replace(/%A/g, modeString(n)).replace(/%U/g, n.owner).replace(/%G/g, n.group).replace(/%n/g, a).replace(/%u/g, String(user(lab, n.owner)?.uid ?? '')).replace(/%g/g, String(gid(lab, n.group) ?? ''))); continue; }
      out.push(`  File: ${a}`, `  Size: ${n.size || (n.content || '').length}\t${n.type === 'dir' ? 'directory' : 'regular file'}`, `Access: (${octal(n.mode)}/${modeString(n)})  Uid: (${String(user(lab, n.owner)?.uid ?? '?').padStart(5)}/${n.owner.padStart(8)})   Gid: (${String(gid(lab, n.group) ?? '?').padStart(5)}/${n.group.padStart(8)})`, `Modify: 2026-12-0${dt(n.mtime).getUTCDate() % 10} ${lsTime(n.mtime).slice(-5)}:41.000000000 +0000`);
    }
    return res(out, code);
  }
  function cmdNamei(lab, who, args) {
    const {rest} = flags(args);
    if (!rest.length) return err('namei: no pathname specified');
    const out = [];
    for (const a of rest) {
      const p = norm(lab.cwd, a);
      out.push(`f: ${a}`);
      const segs = p.split('/').filter(Boolean);
      let cur = '/';
      const row = (path, name) => { const n = lab.fs[path]; out.push(n ? ` ${modeString(n)} ${n.owner.padEnd(8)} ${n.group.padEnd(10)} ${name}` : ` ${name} - No such file or directory`); return !!n; };
      if (!row('/', '/')) continue;
      for (const s of segs) { cur = join(cur, s); if (!row(cur, s)) break; }
    }
    return res(out);
  }
  /* chmod: octal (644, 2775) or symbolic (u+x,g-w,o=, a+X, g+s, +t). */
  function applyMode(node, spec) {
    if (/^[0-7]{3,4}$/.test(spec)) {
      const v = parseInt(spec, 8);
      // GNU chmod keeps a directory’s setgid bit when given only three digits
      return spec.length === 3 && node.type === 'dir' ? v | (node.mode & (SUID | SGID)) : v;
    }
    let mode = node.mode;
    for (const clause of spec.split(',')) {
      const m = /^([ugoa]*)([+=-])([rwxXst]*)$/.exec(clause);
      if (!m) return null;
      const who = m[1] || 'a', op = m[2];
      let bits = 0;
      const sets = {u: 6, g: 3, o: 0};
      for (const c of m[3]) {
        for (const w of who === 'a' ? 'ugo' : who) {
          if (c === 'r') bits |= 4 << sets[w];
          if (c === 'w') bits |= 2 << sets[w];
          if (c === 'x' || (c === 'X' && (node.type === 'dir' || mode & 0o111))) bits |= 1 << sets[w];
          if (c === 's' && w === 'u') bits |= SUID;
          if (c === 's' && w === 'g') bits |= SGID;
        }
        if (c === 't') bits |= STICKY;
      }
      if (op === '+') mode |= bits;
      else if (op === '-') mode &= ~bits;
      else {
        let clear = 0;
        for (const w of who === 'a' ? 'ugo' : who) clear |= 7 << sets[w] | (w === 'u' ? SUID : w === 'g' ? SGID : 0);
        mode = (mode & ~clear) | bits;
      }
    }
    return mode;
  }
  const PROTECTED = ['/', '/bin', '/etc', '/home', '/usr', '/usr/bin', '/var', '/var/log', '/root', '/tmp', '/srv', '/var/www', '/opt', '/usr/local', '/usr/local/bin', '/etc/php', '/var/backups'];
  function protectedTarget(path, recursive) {
    if (PROTECTED.includes(path)) return true;
    if (recursive && ['/etc', '/usr', '/var', '/home', '/var/log', '/bin'].some(d => under(path, d)) && !under(path, '/var/www') && !under(path, '/home/ops') && !under(path, '/var/backups')) return true;
    if (path === '/etc/passwd' || path === '/etc/shadow' || path === '/etc/group' || under(path, '/var/log')) return true;
    return false;
  }
  function targetsOf(lab, path, recursive) {
    return recursive ? Object.keys(lab.fs).filter(k => under(k, path)).sort() : [path];
  }
  function cmdChmod(lab, who, args) {
    const {f, rest} = flags(args.filter(a => a !== '-R' && a !== '--recursive'));
    const recursive = args.includes('-R') || args.includes('--recursive') || f.has('R');
    const [spec, ...files] = rest;
    if (!spec || !files.length) return err("chmod: missing operand\nTry: chmod 755 FILE   or   chmod g+w FILE".split('\n'));
    const out = [];
    let code = 0;
    for (const t of files.flatMap(a => expandGlob(lab, a))) {
      const path = norm(lab.cwd, t), node = lab.fs[path];
      if (!node || blockedOnTheWay(lab, who, path)) { out.push(`chmod: cannot access '${t}': ${node ? 'Permission denied' : 'No such file or directory'}`); code = 1; continue; }
      if (protectedTarget(path, recursive)) { out.push(`chmod: skipped in this lab: changing ${t}${recursive ? ' and everything under it' : ''} would break the server, not fix it. Change only the file or folder the ticket is about.`); code = 1; continue; }
      for (const k of targetsOf(lab, path, recursive)) {
        const n = lab.fs[k];
        if (!isRoot(lab, who) && n.owner !== who) { out.push(`chmod: changing permissions of '${k === path ? t : k}': Operation not permitted`); code = 1; continue; }
        const mode = applyMode(n, spec);
        if (mode === null) return err(`chmod: invalid mode: ‘${spec}’`);
        if (mode !== n.mode) { n.mode = mode; noteChange(lab, 'chmod', k, spec); }
      }
    }
    return res(out, code);
  }
  function cmdChown(lab, who, args, name) {
    const {f, rest} = flags(args);
    const recursive = f.has('R');
    let [spec, ...files] = rest;
    if (!spec || !files.length) return err(`${name}: missing operand\nTry: ${name === 'chgrp' ? 'chgrp GROUP FILE' : 'chown USER:GROUP FILE'}`.split('\n'));
    let owner = null, group = null;
    if (name === 'chgrp') group = spec;
    else { const m = /^([^:.]*)(?:[:.]([^:]*))?$/.exec(spec); owner = m[1] || null; group = m[2] === undefined ? null : (m[2] || (owner && user(lab, owner)?.groups[0])); }
    if (owner && !user(lab, owner)) return err(`chown: invalid user: ‘${spec}’`);
    if (group && gid(lab, group) === undefined) return err(`${name}: invalid group: ‘${spec}’`);
    const out = [];
    let code = 0;
    for (const t of files.flatMap(a => expandGlob(lab, a))) {
      const path = norm(lab.cwd, t), node = lab.fs[path];
      if (!node || blockedOnTheWay(lab, who, path)) { out.push(`${name}: cannot access '${t}': ${node ? 'Permission denied' : 'No such file or directory'}`); code = 1; continue; }
      if (protectedTarget(path, recursive)) { out.push(`${name}: skipped in this lab: changing who owns ${t}${recursive ? ' and everything under it' : ''} would break the server, not fix it.`); code = 1; continue; }
      for (const k of targetsOf(lab, path, recursive)) {
        const n = lab.fs[k];
        const allowed = isRoot(lab, who) || (!owner && n.owner === who && groupsOf(lab, who).includes(group));
        if (!allowed) { out.push(`${name}: changing ${owner ? 'ownership' : 'group'} of '${k === path ? t : k}': Operation not permitted`); code = 1; continue; }
        const before = `${n.owner}:${n.group}`;
        if (owner) n.owner = owner;
        if (group) n.group = group;
        if (owner && n.type === 'file') n.mode &= ~(SUID | SGID);
        if (`${n.owner}:${n.group}` !== before) noteChange(lab, name, k, spec);
      }
    }
    return res(out, code);
  }
  function cmdUsermod(lab, who, args) {
    if (!isRoot(lab, who)) return err(['usermod: Permission denied.', 'usermod: cannot lock /etc/passwd; try again later.']);
    let append = false, gList = null, primary = null, target = null;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-a' || a === '--append') append = true;
      else if (a === '-aG' || a === '-Ga') { append = true; gList = args[++i]; }
      else if (a === '-G' || a === '--groups') gList = args[++i];
      else if (a === '-g' || a === '--gid') primary = args[++i];
      else if (a.startsWith('-')) return err(`usermod: this lab supports  usermod -aG GROUP USER  (add to a group),  -G  (replace all extra groups) and  -g  (primary group)`);
      else target = a;
    }
    const u = user(lab, target);
    if (!target) return err('Usage: usermod -aG GROUP USER');
    if (!u) return err(`usermod: user '${target}' does not exist`, 6);
    if (['root', 'www-data', 'syslog', 'analyst', 'jsmith', 'ops'].includes(target) && gList && !['ops'].includes(target)) return err(`usermod: skipped in this lab: ${target} isn’t part of this ticket.`);
    if (gList === null && primary === null) return err('usermod: no changes');
    if (gList !== null) {
      const list = gList.split(',').filter(Boolean);
      const bad = list.find(g => gid(lab, g) === undefined);
      if (bad) return err(`usermod: group '${bad}' does not exist`, 6);
      const before = u.groups.slice(1);
      u.groups = append ? [u.groups[0], ...new Set(before.concat(list))] : [u.groups[0], ...new Set(list)];
      const lost = before.filter(g => !u.groups.includes(g));
      if (lost.length) { lab.warned.replaced = {user: target, lost}; if (target === 'maria' && lost.includes('developers')) lab.flags.lostDev = true; }
      noteChange(lab, 'usermod', target, gList);
    }
    if (primary !== null) {
      if (gid(lab, primary) === undefined) return err(`usermod: group '${primary}' does not exist`, 6);
      u.groups = [primary, ...u.groups.slice(1).filter(g => g !== primary)];
      noteChange(lab, 'usermod', target, '-g ' + primary);
    }
    return res([]);
  }
  function addToGroup(lab, who, target, group, cmd) {
    if (!isRoot(lab, who)) return err(`${cmd}: Permission denied.`);
    const u = user(lab, target);
    if (!u) return err(`${cmd}: user '${target}' does not exist`);
    if (gid(lab, group) === undefined) return err(`${cmd}: group '${group}' does not exist`);
    if (!u.groups.includes(group)) u.groups.push(group);
    noteChange(lab, cmd, target, group);
    return res(cmd === 'adduser' ? [`Adding user \`${target}' to group \`${group}' ...`, 'Done.'] : [`Adding user ${target} to group ${group}`]);
  }
  function removeFromGroup(lab, who, target, group, cmd) {
    if (!isRoot(lab, who)) return err(`${cmd}: Permission denied.`);
    const u = user(lab, target);
    if (!u) return err(`${cmd}: user '${target}' does not exist`);
    if (u.groups[0] === group) return err(`${cmd}: ${group} is ${target}’s primary group`);
    u.groups = u.groups.filter(g => g !== group);
    noteChange(lab, cmd, target, '-' + group);
    return res([`Removing user ${target} from group ${group}`]);
  }
  function cmdTouch(lab, who, args) {
    const out = [];
    let code = 0;
    for (const t of args.filter(a => !a.startsWith('-'))) {
      const path = norm(lab.cwd, t), node = lab.fs[path];
      if (node) { if (!can(lab, who, path, 'w')) { out.push(`touch: cannot touch '${t}': Permission denied`); code = 1; } else node.mtime = lab.minute; continue; }
      if (!lab.fs[parent(path)]) { out.push(`touch: cannot touch '${t}': No such file or directory`); code = 1; continue; }
      if (!canCreateIn(lab, who, parent(path))) { out.push(`touch: cannot touch '${t}': Permission denied`); code = 1; continue; }
      lab.fs[path] = F('', who, groupForNew(lab, who, parent(path)), 0o644, lab.minute, {test: true});
    }
    return res(out, code);
  }
  function cmdMkdir(lab, who, args) {
    const {f, rest} = flags(args);
    const out = [];
    let code = 0;
    for (const t of rest) {
      const path = norm(lab.cwd, t);
      if (lab.fs[path]) { if (!f.has('p')) { out.push(`mkdir: cannot create directory ‘${t}’: File exists`); code = 1; } continue; }
      if (!lab.fs[parent(path)]) { out.push(`mkdir: cannot create directory ‘${t}’: No such file or directory`); code = 1; continue; }
      if (!canCreateIn(lab, who, parent(path))) { out.push(`mkdir: cannot create directory ‘${t}’: Permission denied`); code = 1; continue; }
      const pd = lab.fs[parent(path)];
      lab.fs[path] = D(who, groupForNew(lab, who, parent(path)), pd.mode & SGID ? 0o2755 : 0o755, lab.minute);
    }
    return res(out, code);
  }
  const KEEP = ['/', '/etc', '/usr', '/var', '/home', '/root', '/bin', '/tmp', '/var/log', '/var/www', '/var/www/html', '/var/www/shop', '/srv', '/srv/src', '/srv/releases', UP, '/home/ops', '/home/ops/.ssh', '/etc/php', '/var/backups'];
  function cmdRm(lab, who, args) {
    const {f, rest} = flags(args);
    if (!rest.length) return err('rm: missing operand');
    const out = [];
    for (const t of rest.flatMap(a => expandGlob(lab, a))) {
      const path = norm(lab.cwd, t), node = lab.fs[path];
      if (!node) { if (!f.has('f')) out.push(`rm: cannot remove '${t}': ${blockedOnTheWay(lab, who, path) ? 'Permission denied' : 'No such file or directory'}`); continue; }
      if (KEEP.includes(path) || path === ENV || path === KEY || under(path, '/var/log') || ['/etc/passwd', '/etc/shadow', '/etc/group'].includes(path) || path.startsWith('/etc/php')) { out.push(`rm: skipped in this lab: '${t}' is something the server needs. Fix its permissions instead.`); continue; }
      if (node.type === 'dir' && !f.has('r') && !f.has('R')) { out.push(`rm: cannot remove '${t}': Is a directory`); continue; }
      if (!canDelete(lab, who, path)) { out.push(`rm: cannot remove '${t}': Permission denied`); continue; }
      for (const k of Object.keys(lab.fs)) if (under(k, path)) delete lab.fs[k];
      noteChange(lab, 'rm', path);
    }
    return res(out, out.length ? 1 : 0);
  }
  function permTest(arg) {
    // -perm 777 (exact), -perm -002 / -o+w (all these bits), -perm /o+w (any of these bits)
    let kind = 'exact', s = arg;
    if (s.startsWith('-')) { kind = 'all'; s = s.slice(1); } else if (s.startsWith('/')) { kind = 'any'; s = s.slice(1); }
    const want = /^[0-7]+$/.test(s) ? parseInt(s, 8) : applyMode({mode: 0, type: 'file'}, s);
    if (want === null) return null;
    return n => kind === 'exact' ? (n.mode & 0o7777) === want : kind === 'all' ? (n.mode & want) === want : (n.mode & want) !== 0;
  }
  function cmdFind(lab, who, args) {
    let start = '.', i = 0;
    if (args[0] && !args[0].startsWith('-')) { start = args[0]; i = 1; }
    const tests = [];
    for (; i < args.length; i++) {
      const a = args[i], v = args[i + 1];
      if (a === '-name' || a === '-iname') { const re = new RegExp('^' + (v || '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', a === '-iname' ? 'i' : ''); tests.push(p => re.test(base(p))); i++; }
      else if (a === '-type') { tests.push((p, n) => (v === 'd') === (n.type === 'dir')); i++; }
      else if (a === '-user') { tests.push((p, n) => n.owner === v); i++; }
      else if (a === '-group') { tests.push((p, n) => n.group === v); i++; }
      else if (a === '-perm') { const t = permTest(v || ''); if (!t) return err(`find: invalid mode ‘${v}’`); tests.push((p, n) => t(n)); i++; }
      else if (a === '-writable') tests.push(p => can(lab, who, p, 'w'));
      else if (a === '-readable') tests.push(p => can(lab, who, p, 'r'));
      else if (a === '-mmin') { const k = parseInt(v, 10); tests.push((p, n) => v.startsWith('-') ? lab.minute - n.mtime < Math.abs(k) : lab.minute - n.mtime > k); i++; }
      else if (a === '-ls' || a === '-print') {}
      else return err(`find: unknown predicate '${a}'`);
    }
    const rootPath = norm(lab.cwd, start);
    if (!lab.fs[rootPath]) return err(`find: ‘${start}’: No such file or directory`);
    const out = [], denied = new Set();
    for (const k of Object.keys(lab.fs).filter(k => under(k, rootPath)).sort()) {
      const blocked = k !== rootPath && (blockedOnTheWay(lab, who, k) || !can(lab, who, parent(k), 'r'));
      if (blocked) { let d = parent(k); while (d !== rootPath && (blockedOnTheWay(lab, who, d) || !can(lab, who, parent(d), 'r'))) d = parent(d); denied.add(d); continue; }
      if (tests.every(t => t(k, lab.fs[k]))) out.push(args.includes('-ls') ? lsLine(lab, k, lab.fs[k]) : start === '.' ? ('.' + k.slice(lab.cwd.length) || '.') : k);
    }
    const errs = [...denied].map(d => `find: ‘${d}’: Permission denied`);
    return res(out.concat(errs), errs.length ? 1 : 0);
  }
  function grepLines(lab, who, args, lines) {
    const {f, rest} = flags(args);
    const pat = rest[0];
    if (pat === undefined) return err('Usage: grep [OPTION]... PATTERNS [FILE]...', 2);
    let re;
    try { re = new RegExp(pat, f.has('i') ? 'i' : ''); } catch (_) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), f.has('i') ? 'i' : ''); }
    const srcs = rest.slice(1).flatMap(a => expandGlob(lab, a));
    const out = [], errs = [];
    let count = 0;
    const multi = srcs.length > 1;
    const scan = (name, text) => {
      let c = 0;
      text.split('\n').forEach((l, i) => { if (re.test(l) !== f.has('v')) { c++; if (!f.has('c')) out.push(`${multi ? name + ':' : ''}${f.has('n') ? (i + 1) + ':' : ''}${l}`); } });
      if (f.has('c')) out.push(`${multi ? name + ':' : ''}${c}`);
      count += c;
    };
    if (!srcs.length) scan('(standard input)', lines.join('\n'));
    else srcs.forEach(s => { const r = readFile(lab, who, 'grep', s); if (r.error) errs.push(r.error); else scan(s, r.text); });
    return res(out.concat(errs), count ? 0 : errs.length ? 2 : 1);
  }

  const HELP = [
    'Commands in this lab (most take the usual options):',
    '  Look:      ls -l  ls -ld DIR  stat FILE  namei -l PATH  cat  head  tail  grep  find',
    '  Who:       whoami  id [USER]  groups [USER]  getent group [GROUP]  getent passwd [USER]',
    '  Test as:   sudo -u USER COMMAND      e.g.  sudo -u www-data touch /path/test',
    '  Change:    chmod 750 FILE  chmod g+w FILE  chmod g+s DIR  chown USER:GROUP FILE  chgrp GROUP FILE  (-R for a whole folder)',
    '  Groups:    usermod -aG GROUP USER    gpasswd -d USER GROUP',
    '  Files:     touch  mkdir  rm [-r]  echo TEXT > FILE',
    '  Join:      a ; b   a && b   a | b',
    'Put sudo in front of commands that need root. Press ↑ for history and Tab to complete paths.'
  ];

  function run(lab, argv, who, input) {
    const words = argv.filter(a => !a.redir).map(a => a.t);
    let [name, ...args] = words;
    if (!name) return res([]);
    args = args.flatMap(a => (/[*?]/.test(a) && !['grep', 'find', 'chmod'].includes(name) ? expandGlob(lab, a) : [a]));
    switch (name) {
      case 'sudo': {
        if (!args.length) return err('usage: sudo command');
        if (args[0] === '-l') return res([`Matching Defaults entries for ${who} on ${lab.host}:`, '    env_reset, secure_path=/usr/local/sbin\\:/usr/local/bin\\:/usr/sbin\\:/usr/bin', '', `User ${who} may run the following commands on ${lab.host}:`, '    (ALL : ALL) ALL']);
        if (['-i', '-s', 'su', 'bash', '-'].includes(args[0])) return res(['This lab keeps you as analyst so every change is logged with your name.', 'Put sudo in front of each command instead, e.g.  sudo chmod 640 FILE'], 1);
        if (!groupsOf(lab, who).includes('sudo') && !isRoot(lab, who)) return err(`${who} is not in the sudoers file.`);
        if (args[0] === '-u') {
          const as = args[1];
          if (!as) return err('sudo: option requires an argument -- \'u\'');
          if (!user(lab, as)) return err(`sudo: unknown user ${as}`);
          const sub = argv.slice(3);
          if (!sub.length) return err('usage: sudo -u USER command');
          if (sub[0].t === 'cd') return err('sudo: cd: command not found');
          return run(lab, sub, as, input);
        }
        const sub = argv.slice(1);
        if (sub[0] && sub[0].t === 'cd') return err('sudo: cd: command not found');
        return run(lab, sub, 'root', input);
      }
      case 'su': return res(['su: Authentication failure (this lab keeps you as analyst: use sudo, or sudo -u USER to test as someone else)'], 1);
      case 'help': return res(HELP);
      case 'pwd': return res([lab.cwd]);
      case 'cd': {
        const t = norm(lab.cwd, args[0] || '~');
        if (!lab.fs[t]) return err(`-bash: cd: ${args[0]}: ${blockedOnTheWay(lab, who, t) ? 'Permission denied' : 'No such file or directory'}`);
        if (lab.fs[t].type !== 'dir') return err(`-bash: cd: ${args[0]}: Not a directory`);
        if (!can(lab, 'analyst', t, 'x')) return err(`-bash: cd: ${args[0]}: Permission denied`);
        lab.cwd = t; return res([]);
      }
      case 'ls': case 'll': return cmdLs(lab, who, name === 'll' ? ['-la', ...args] : args);
      case 'cat': case 'less': case 'more': {
        if (!args.length) return res(input);
        const out = [];
        let code = 0;
        args.filter(a => !a.startsWith('-')).forEach(a => { const r = readFile(lab, who, name, a); if (r.error) { out.push(r.error); code = 1; } else out.push(...r.text.split('\n')); });
        return res(out, code);
      }
      case 'head': case 'tail': {
        let n = 10;
        const files = [];
        for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-n') n = parseInt(args[++i], 10) || 10; else if (/^-n?\d+$/.test(a)) n = parseInt(a.replace(/\D/g, ''), 10); else if (a === '-f' || a === '-F') return err(`${name}: -f follows a file forever. In this lab, use ${name} again or check Activity.`); else files.push(a); }
        let lines = input;
        if (files.length) { const r = readFile(lab, who, name, files[0]); if (r.error) return err(r.error); lines = r.text.split('\n'); }
        return res(name === 'head' ? lines.slice(0, n) : lines.slice(-n));
      }
      case 'grep': case 'egrep': return grepLines(lab, who, args.filter(a => a !== '-E'), input);
      case 'wc': { let lines = input; const files = args.filter(a => !a.startsWith('-')); if (files.length) { const r = readFile(lab, who, 'wc', files[0]); if (r.error) return err(r.error); lines = r.text.split('\n'); } return res([String(lines.filter((l, i) => l !== '' || i < lines.length - 1).length) + (files[0] ? ' ' + files[0] : '')]); }
      case 'sort': { const {f} = flags(args); let l = input.slice(); l.sort(); if (f.has('r')) l.reverse(); if (f.has('u')) l = [...new Set(l)]; return res(l); }
      case 'uniq': { const out = []; let prev = null; input.forEach(l => { if (l !== prev) out.push(l); prev = l; }); return res(out); }
      case 'stat': return cmdStat(lab, who, args);
      case 'namei': return cmdNamei(lab, who, args);
      case 'file': return res(args.filter(a => !a.startsWith('-')).map(a => { const p = norm(lab.cwd, a), n = lab.fs[p]; if (!n) return `${a}: cannot open \`${a}' (No such file or directory)`; if (n.type === 'dir') return `${a}: directory${n.mode & SGID ? ', setgid' : ''}${n.mode & STICKY ? ', sticky' : ''}`; if (!can(lab, who, p, 'r')) return `${a}: regular file, no read permission`; return `${a}: ${n.shell ? 'PHP script, ASCII text' : n.content.startsWith('#!') ? 'POSIX shell script, ASCII text executable' : n.content.startsWith('<?php') ? 'PHP script, ASCII text' : n.content === '(image)' || n.upload ? 'JPEG image data' : n.content.includes('PRIVATE KEY') ? 'OpenSSH private key' : 'ASCII text'}`; }));
      case 'find': return cmdFind(lab, who, args);
      case 'id': {
        const t = args.find(a => !a.startsWith('-')) || who;
        if (!user(lab, t)) return err(`id: ‘${t}’: no such user`);
        const u = user(lab, t);
        if (args.includes('-Gn')) return res([u.groups.join(' ')]);
        if (args.includes('-un')) return res([u.name]);
        return res([idLine(lab, t)]);
      }
      case 'groups': {
        const ts = args.length ? args : [who];
        return res(ts.map(t => user(lab, t) ? (args.length ? `${t} : ` : '') + groupsOf(lab, t).join(' ') : `groups: ‘${t}’: no such user`));
      }
      case 'whoami': return res([who]);
      case 'getent': {
        if (args[0] === 'group') return res(groupText(lab).split('\n').filter(l => !args[1] || l.startsWith(args[1] + ':')), args[1] && !gid(lab, args[1]) ? 2 : 0);
        if (args[0] === 'passwd') return res(passwdText(lab).split('\n').filter(l => !args[1] || l.startsWith(args[1] + ':')));
        return err('getent: this lab supports  getent group [GROUP]  and  getent passwd [USER]');
      }
      case 'chmod': return cmdChmod(lab, who, args);
      case 'chown': case 'chgrp': return cmdChown(lab, who, args, name);
      case 'usermod': return cmdUsermod(lab, who, args);
      case 'gpasswd': {
        if (args[0] === '-a' && args[1] && args[2]) return addToGroup(lab, who, args[1], args[2], 'gpasswd');
        if (args[0] === '-d' && args[1] && args[2]) return removeFromGroup(lab, who, args[1], args[2], 'gpasswd');
        return err('Usage: gpasswd -a USER GROUP  (add)   gpasswd -d USER GROUP  (remove)');
      }
      case 'adduser': return args.length === 2 ? addToGroup(lab, who, args[0], args[1], 'adduser') : err('adduser: this lab supports  adduser USER GROUP  (add an existing user to a group)');
      case 'deluser': return args.length === 2 ? removeFromGroup(lab, who, args[0], args[1], 'deluser') : err('deluser: this lab supports  deluser USER GROUP  (remove a user from a group)');
      case 'useradd': case 'userdel': case 'passwd': return res([`${name}: not needed for these tickets, so this lab leaves it out. jsmith is removed on Monday; today’s job is limiting what it can reach.`], 1);
      case 'umask': return res([who === 'tom' || who === 'maria' ? '0002' : '0022']);
      case 'touch': return cmdTouch(lab, who, args);
      case 'mkdir': return cmdMkdir(lab, who, args);
      case 'rm': return cmdRm(lab, who, args);
      case 'echo': return res([args.join(' ')]);
      case 'history': return res(lab.history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`));
      case 'clear': return res([], 0, {clear: true});
      case 'hostname': return res([lab.host]);
      case 'date': return res([`Fri Dec  4 ${clock(lab.minute)}:12 UTC 2026`]);
      case 'ps': return res(['USER         PID  %CPU %MEM COMMAND', 'root           1   0.0  0.1 /sbin/init', 'root         838   0.0  0.4 nginx: master process /usr/sbin/nginx', 'www-data     839   0.1  0.6 nginx: worker process', 'root         901   0.0  0.5 php-fpm: master process (/etc/php/8.3/fpm/php-fpm.conf)', 'www-data     902   0.3  1.9 php-fpm: pool www', 'analyst     2214   0.0  0.1 -bash']);
      case 'systemctl': case 'service': return res([`${name}: no service needs restarting in this lab. Permission changes apply on the next file access.`]);
      case 'sleep': return res(['Use the “Watch the next hour” button to let time pass in this lab.']);
      case 'nano': case 'vi': case 'vim': return res([`${name}: there is no text editor in this lab. These tickets are fixed with chmod, chown, chgrp and usermod.`], 1);
      case 'reboot': case 'shutdown': return res(['Not needed: permission changes take effect immediately. (Group changes apply the next time that user logs in; the jobs in this lab log in fresh each time.)'], 1);
      default: return err(`${name}: command not found`, 127);
    }
  }

  function exec(lab, line) {
    const out = [], events = [], errorLines = [];
    const text = line.trim();
    if (!text) return {lines: [], events, errorLines};
    lab.history.push(text);
    if (lab.history.length > 200) lab.history = lab.history.slice(-100);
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
        let target = null, append = false, quietErr = false;
        if (redir >= 0) { target = argv[redir + 1] && argv[redir + 1].t; append = argv[redir].redir === '>>'; if (argv[redir - 1] && argv[redir - 1].t === '2' && !argv[redir - 1].q) { quietErr = true; argv.splice(redir - 1); } else argv.splice(redir); }
        r = run(lab, argv, 'analyst', input);
        if (quietErr) { r = res(r.out.filter(l => !/Permission denied|No such file/.test(l)), r.code); target = null; }
        if (target) {
          if (target === '/dev/null') { input = []; r = res([], r.code); continue; }
          const path = norm(lab.cwd, target), node = lab.fs[path];
          const okWrite = node ? can(lab, 'analyst', path, 'w') : canCreateIn(lab, 'analyst', parent(path));
          if (!okWrite) { r = err(`-bash: ${target}: Permission denied${argv[0] && argv[0].t === 'sudo' ? '  (sudo doesn’t apply to the > redirect, which your own shell opens)' : ''}`); input = []; continue; }
          if (node && node.type === 'dir') { r = err(`-bash: ${target}: Is a directory`); input = []; continue; }
          if (append && node) { node.content += '\n' + r.out.join('\n'); node.mtime = lab.minute; }
          else if (node) { node.content = r.out.join('\n'); node.mtime = lab.minute; }
          else lab.fs[path] = F(r.out.join('\n'), 'analyst', groupForNew(lab, 'analyst', parent(path)), 0o644, lab.minute, {test: true});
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

  function complete(lab, text) {
    const m = /(\S*)$/.exec(text);
    const word = m[1], head = text.slice(0, text.length - word.length);
    const isCmd = !head.trim() || /(\||;|&&|sudo)\s*$/.test(head) || /sudo -u \S+\s+$/.test(head);
    if (isCmd && !word.includes('/')) {
      const hits = COMMANDS.filter(c => c.startsWith(word));
      return hits.length === 1 ? head + hits[0] + ' ' : null;
    }
    const dirPart = word.includes('/') ? word.slice(0, word.lastIndexOf('/') + 1) : '';
    const dir = norm(lab.cwd, dirPart || '.');
    if (!lab.fs[dir] || lab.fs[dir].type !== 'dir') return null;
    const stem = word.slice(dirPart.length);
    const hits = children(lab, dir).filter(n => n.startsWith(stem) && (stem.startsWith('.') || !n.startsWith('.')));
    if (!hits.length) return null;
    let common = hits[0];
    for (const h of hits) while (!h.startsWith(common)) common = common.slice(0, -1);
    if (hits.length === 1) { const full = join(dir, hits[0]); return head + dirPart + hits[0] + (lab.fs[full]?.type === 'dir' ? '/' : ' '); }
    return common.length > stem.length ? head + dirPart + common : null;
  }

  function noteChange(lab, cmd, path, spec) {
    if (lab.firstChange === null) lab.firstChange = lab.minute;
    if (cmd === 'chmod' && /^0?777$|^a\+rwx$|^o\+w/.test(spec || '')) lab.warned.wide = path;
    if (cmd === 'chown' && /^www-data/.test(spec || '') && (path === '/var/www/html' || path === '/var/www')) lab.warned.webroot = true;
  }
  function checks(lab) {
    return lab.mission.checks(lab).filter(c => !c.hidden || !c.ok).map(({hidden, ...c}) => c);
  }
  function isComplete(lab) { return checks(lab).every(c => c.ok); }
  function insights(lab) {
    const out = [];
    if (lab.warned.wide) out.push({id: 'wide', text: `You opened ${lab.warned.wide} to every account (777 or o+w). That fixes the error for the app and for jsmith too. Find the one account that needs access.`});
    if (lab.warned.webroot) out.push({id: 'webroot', text: 'The app’s account now owns the whole website, not just uploads. If anyone ever gets code running as www-data, they can rewrite every page. Give it only the folder it writes to.'});
    if (lab.warned.replaced) out.push({id: 'replaced', text: `usermod -G replaced ${lab.warned.replaced.user}’s extra groups, so they lost: ${lab.warned.replaced.lost.join(', ')}. Use -aG to add a group and keep the others. To fix it: sudo usermod -aG ${lab.warned.replaced.lost.join(',')} ${lab.warned.replaced.user}`});
    if (lab.mission.id === 'shared' && ['sudo', 'adm'].some(g => groupsOf(lab, 'maria').includes(g))) out.push({id: 'admin', text: 'Maria is now in an admin group. She needed deploy, not the keys to the whole server. Remove it with: sudo gpasswd -d maria sudo'});
    return out;
  }
  /* The vitals shown in the case desk’s Activity panel. */
  function vitals(lab) {
    const id = lab.mission.id;
    if (id === 'uploads') {
      const affected = webDirs.filter(dir => shellIn(lab, dir));
      return [
        {k: 'Photo uploads', v: lab.uploadsOk ? 'working' : 'failing', bad: !lab.uploadsOk},
        {k: 'Uploads folder writable by', v: canCreateIn(lab, 'jsmith', UP) ? 'every account' : canCreateIn(lab, 'www-data', UP) ? 'the app (www-data)' : 'root only', bad: canCreateIn(lab, 'jsmith', UP) || !canCreateIn(lab, 'www-data', UP)},
        {k: 'Web shell locations', v: affected.join(', ') || 'none', bad: affected.length > 0},
        {k: 'Abuses / outages', v: `${lab.abuses} / ${lab.outages}`, bad: lab.abuses + lab.outages > 0}
      ];
    }
    if (id === 'secrets') return [
      {k: 'Shop', v: can(lab, 'www-data', ENV, 'r') ? 'online' : 'down (HTTP 500)', bad: !can(lab, 'www-data', ENV, 'r')},
      {k: 'Secrets jsmith can read', v: String([ENV, ENV_BAK, KEY].filter(p => lab.fs[p] && can(lab, 'jsmith', p, 'r')).length), bad: [ENV, ENV_BAK, KEY].some(p => lab.fs[p] && can(lab, 'jsmith', p, 'r'))},
      {k: 'Last backup', v: lab.flags.backupKey === 'ok' ? 'succeeded' : 'failed (key refused)', bad: lab.flags.backupKey !== 'ok'},
      {k: 'Abuses / outages', v: `${lab.abuses} / ${lab.outages}`, bad: lab.abuses + lab.outages > 0}
    ];
    return [
      {k: 'Maria’s groups', v: groupsOf(lab, 'maria').join(', '), bad: !groupsOf(lab, 'maria').includes('deploy') || !groupsOf(lab, 'maria').includes('developers')},
      {k: '/srv/releases', v: `${modeString(lab.fs['/srv/releases'])} ${lab.fs['/srv/releases'].group}`, bad: !sharedDirOk(lab)},
      {k: 'Latest build', v: `build-${lab.build}`, bad: false},
      {k: 'Abuses / outages', v: `${lab.abuses} / ${lab.outages}`, bad: lab.abuses + lab.outages > 0}
    ];
  }

  /* ---------------- saved progress ---------------- */
  const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isText = value => typeof value === 'string';
  function snapshot(lab) {
    const {mission, host, user: u, complete: c, ...data} = lab;
    return {...data, history: data.history.slice(-100)};
  }
  function restore(id, data) {
    const mission = missionById(id);
    if (!mission || !isRecord(data)) return null;
    const {cwd, minute, fs, groups, users, history, abuses, outages, quietSince, firstChange, worked, failing, flags: fl, warned, build, round, uploadsOk} = data;
    if (!isText(cwd) || !cwd.startsWith('/') || ![minute, abuses, outages, build].every(n => Number.isSafeInteger(n) && n >= 0)) return null;
    if (![quietSince, firstChange].every(v => v === null || Number.isSafeInteger(v))) return null;
    if (![worked, failing, fl, warned].every(isRecord) || !isRecord(groups) || !Object.values(groups).every(Number.isSafeInteger)) return null;
    if (!isRecord(fs) || !fs['/'] || !Object.entries(fs).every(([path, n]) => path.startsWith('/') && isRecord(n) &&
        (n.type === 'dir' || (n.type === 'file' && isText(n.content))) && isText(n.owner) && isText(n.group) &&
        Number.isSafeInteger(n.mode) && n.mode >= 0 && n.mode <= 0o7777 && Number.isSafeInteger(n.mtime))) return null;
    if (!Array.isArray(users) || !users.every(u => isRecord(u) && isText(u.name) && Number.isSafeInteger(u.uid) &&
        Array.isArray(u.groups) && u.groups.length && u.groups.every(g => isText(g) && Object.hasOwn(groups, g)) && isText(u.home) && isText(u.shell))) return null;
    if (!['www-data', 'jsmith', 'analyst'].every(n => users.some(u => u.name === n))) return null;
    if (!Array.isArray(history) || !history.every(isText)) return null;
    if (round !== null && !(isRecord(round) && isText(round.first) && isText(round.second) && isText(round.dir))) return null;
    return {mission, host: mission.host, user: 'analyst', complete: false, cwd, minute, fs, groups, users, history,
      abuses, outages, quietSince, firstChange, worked, failing, flags: fl, warned, build, round, uploadsOk: uploadsOk === true};
  }
  function recordProgress(raw, status) {
    const p = raw && raw.version === 1 && typeof raw === 'object' && !Array.isArray(raw) ? {...raw} : {version: 1};
    for (const key of ['completed', 'known', 'labs', 'quizzes']) if (!Array.isArray(p[key])) p[key] = [];
    const missions = p.missions && typeof p.missions === 'object' && !Array.isArray(p.missions) ? {...p.missions} : {};
    if (['started', 'complete'].includes(status)) missions['permission-denied'] = missions['permission-denied'] === 'complete' ? 'complete' : status;
    p.missions = missions;
    return p;
  }
  function cleanSave(raw) {
    const out = {version: 1, done: {}, best: {}};
    if (!raw || typeof raw !== 'object' || raw.version !== 1) return out;
    MISSIONS.forEach(m => {
      if (raw.done && raw.done[m.id] === true) out.done[m.id] = true;
      const b = raw.best && raw.best[m.id];
      if (b && typeof b === 'object') out.best[m.id] = {minutes: Math.max(0, Math.min(999, +b.minutes || 0)), abuses: Math.max(0, Math.min(99, +b.abuses || 0)), outages: Math.max(0, Math.min(99, +b.outages || 0))};
    });
    return out;
  }

  return {MISSIONS, missionById, createLab, exec, tick, watchHour, prompt, complete, checks, isComplete, insights, vitals, clock,
    recordProgress, cleanSave, snapshot, restore, tokenize, parseLine, can, canCreateIn, explain, modeString, applyMode, groupsOf};
});
