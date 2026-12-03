/* Firewall Lockout: a simulated IOS-style access-list console.
   Everything here is a fictional model. It never opens sockets or touches a real device. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FirewallCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------------- addresses and ports ---------------- */
  const ALL = 0xFFFFFFFF;
  function ipToInt(s) {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s));
    if (!m) return null;
    const p = m.slice(1).map(Number);
    if (p.some(n => n > 255)) return null;
    return (((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]) >>> 0;
  }
  function intToIp(n) { return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.'); }
  const ANY = () => ({addr: 0, wild: ALL});
  const HOST = ip => ({addr: ipToInt(ip), wild: 0});
  function net(ip, wild) { const w = ipToInt(wild); return {addr: (ipToInt(ip) & ~w) >>> 0, wild: w}; }
  const addrMatch = (a, ip) => ((ip & ~a.wild) >>> 0) === a.addr;
  function fmtAddr(a) { return a.wild === ALL ? 'any' : a.wild === 0 ? `host ${intToIp(a.addr)}` : `${intToIp(a.addr)} ${intToIp(a.wild)}`; }
  function fmtStdAddr(a) { return a.wild === ALL ? 'any' : a.wild === 0 ? intToIp(a.addr) : `${intToIp(a.addr)}, wildcard bits ${intToIp(a.wild)}`; }
  function looksLikeMask(w) { const n = ipToInt(w); if (n === null || n === 0 || n === ALL) return false; const inv = (~n) >>> 0; return n >>> 31 === 1 && ((inv + 1) & inv) === 0; }

  const PORTS = {
    tcp: {bgp:179, chargen:19, cmd:514, daytime:13, discard:9, domain:53, echo:7, exec:512, finger:79, ftp:21, 'ftp-data':20, gopher:70, hostname:101, ident:113, irc:194, klogin:543, kshell:544, login:513, lpd:515, nntp:119, pop2:109, pop3:110, smtp:25, sunrpc:111, tacacs:49, talk:517, telnet:23, time:37, uucp:540, whois:43, www:80},
    udp: {biff:512, bootpc:68, bootps:67, discard:9, dnsix:195, domain:53, echo:7, isakmp:500, nameserver:42, 'netbios-dgm':138, 'netbios-ns':137, ntp:123, rip:520, snmp:161, snmptrap:162, sunrpc:111, syslog:514, tacacs:49, talk:517, tftp:69, time:37, who:513, xdmcp:177}
  };
  function portName(proto, n) { const t = PORTS[proto] || {}; const k = Object.keys(t).find(x => t[x] === n); return k || String(n); }
  const PROTOS = {ip: 'Any Internet Protocol', icmp: 'Internet Control Message Protocol', tcp: 'Transmission Control Protocol', udp: 'User Datagram Protocol'};
  const OPS = {eq: 'Match only packets on a given port number', gt: 'Match only packets with a greater port number', lt: 'Match only packets with a lower port number', neq: 'Match only packets not on a given port number', range: 'Match only packets in the range of port numbers'};

  function portOk(spec, p) {
    if (!spec) return true;
    if (p === undefined || p === null) return false;
    const [a, b] = spec.ports;
    return spec.op === 'eq' ? p === a : spec.op === 'neq' ? p !== a : spec.op === 'gt' ? p > a : spec.op === 'lt' ? p < a : p >= a && p <= b;
  }
  function fmtPort(proto, spec) { return spec ? ` ${spec.op} ${spec.ports.map(p => portName(proto, p)).join(' ')}` : ''; }

  /* ---------------- tokens and keyword matching ---------------- */
  function tokenize(line) { const out = []; const re = /\S+/g; let m; while ((m = re.exec(line))) out.push({v: m[0], pos: m.index}); return out; }
  function kwMatch(word, list) {
    const w = word.toLowerCase();
    if (list.includes(w)) return {ok: w};
    const hits = list.filter(k => k.startsWith(w));
    return hits.length === 1 ? {ok: hits[0]} : hits.length ? {ambiguous: hits} : {none: true};
  }
  const isIp = v => ipToInt(v) !== null;
  const isNum = (v, lo, hi) => /^\d+$/.test(v) && +v >= lo && +v <= hi;

  /* ---------------- access-list entry parser ----------------
     Returns {entry} when complete, {error, at} when the input is wrong,
     and {expect} (the options for the next word) when the tokens run out. */
  function addrOptions(side) {
    return [['A.B.C.D', `${side} address`], ['any', `Any ${side.toLowerCase()} host`], ['host', `A single ${side.toLowerCase()} host`]];
  }
  function portOptions(proto) {
    const names = Object.keys(PORTS[proto] || {}).filter(k => ['telnet','www','smtp','domain','ftp','pop3','ntp','snmp','tftp','syslog','bootps'].includes(k));
    return [['<0-65535>', 'Port number']].concat(names.map(k => [k, `${k} (${PORTS[proto][k]})`]));
  }
  function parseAce(toks, i0, std) {
    let i = i0;
    const e = {action: null, proto: 'ip', src: null, srcPort: null, dst: ANY(), dstPort: null, log: false};
    const tok = () => toks[i];
    const need = list => ({expect: list, at: i});
    const err = () => ({error: 'invalid', at: i});

    function readAddr(side, target) {
      if (!tok()) return need(addrOptions(side));
      const v = tok().v;
      if (isIp(v)) {
        i++;
        if (!tok()) {
          if (std && side === 'Source') { e[target] = HOST(v); return null; }
          return need([['A.B.C.D', `${side} wildcard bits`]]);
        }
        if (!isIp(tok().v)) {
          if (std && side === 'Source') { e[target] = HOST(v); return null; }
          return err();
        }
        if (looksLikeMask(tok().v)) e.maskHint = `${v} ${tok().v}`;
        e[target] = net(v, tok().v); i++; return null;
      }
      const k = kwMatch(v, ['any', 'host']);
      if (k.ambiguous) return {error: 'ambiguous', at: i};
      if (!k.ok) return err();
      i++;
      if (k.ok === 'any') { e[target] = ANY(); return null; }
      if (!tok()) return need([['A.B.C.D', `${side} address`]]);
      if (!isIp(tok().v)) return err();
      e[target] = HOST(tok().v); i++; return null;
    }
    function readPort(target, sideOpts) {
      if (!['tcp', 'udp'].includes(e.proto)) return null;
      if (!tok()) return sideOpts ? need(sideOpts) : null;
      const k = kwMatch(tok().v, Object.keys(OPS));
      if (!k.ok) return null;
      i++;
      const ports = [], count = k.ok === 'range' ? 2 : 1;
      for (let n = 0; n < count; n++) {
        if (!tok()) return need(portOptions(e.proto));
        const v = tok().v.toLowerCase();
        if (isNum(v, 0, 65535)) ports.push(+v);
        else {
          const pk = kwMatch(v, Object.keys(PORTS[e.proto]));
          if (!pk.ok) { if (['ssh', 'https', 'http', 'rdp', 'dns'].includes(v)) e.portHint = v; return err(); }
          ports.push(PORTS[e.proto][pk.ok]);
        }
        i++;
      }
      e[target] = {op: k.ok, ports};
      return null;
    }

    if (!tok()) return need([['deny', 'Specify packets to reject'], ['permit', 'Specify packets to forward'], ['remark', 'Access list entry comment']]);
    const a = kwMatch(tok().v, ['deny', 'permit', 'remark']);
    if (a.ambiguous) return {error: 'ambiguous', at: i};
    if (!a.ok) return err();
    e.action = a.ok; i++;
    if (e.action === 'remark') {
      if (!tok()) return need([['LINE', 'Comment up to 100 characters long']]);
      return {entry: {action: 'remark', text: null}, remarkFrom: i};
    }
    if (std) {
      let r = readAddr('Source', 'src'); if (r) return r;
    } else {
      if (!tok()) return need(Object.entries(PROTOS).map(([k, h]) => [k, h]));
      const p = kwMatch(tok().v, Object.keys(PROTOS));
      if (p.ambiguous) return {error: 'ambiguous', at: i};
      if (!p.ok) return err();
      e.proto = p.ok; i++;
      let r = readAddr('Source', 'src'); if (r) return r;
      const dstOpts = addrOptions('Destination');
      r = readPort('srcPort', dstOpts.concat(Object.entries(OPS))); if (r) return r;
      if (e.srcPort && !tok()) return need(dstOpts);
      r = readAddr('Destination', 'dst'); if (r) return r;
      r = readPort('dstPort', null); if (r) return r;
    }
    const tail = [['log', 'Log matches against this entry'], ['<cr>', '']];
    if (!tok()) return {entry: e, expect: tail, at: i};
    if (kwMatch(tok().v, ['log']).ok) { e.log = true; i++; }
    else return err();
    if (tok()) return err();
    return {entry: e, expect: [['<cr>', '']], at: i};
  }

  function aceText(e, type) {
    if (e.action === 'remark') return `remark ${e.text}`;
    if (type === 'standard') return `${e.action} ${fmtAddr(e.src).replace(/^host /, '')}${e.log ? ' log' : ''}`;
    return `${e.action} ${e.proto} ${fmtAddr(e.src)}${fmtPort(e.proto, e.srcPort)} ${fmtAddr(e.dst)}${fmtPort(e.proto, e.dstPort)}${e.log ? ' log' : ''}`;
  }
  function aceShow(e, type) {
    if (type === 'standard') return `${e.action} ${fmtStdAddr(e.src)}${e.log ? ' log' : ''}`;
    return aceText(e, type);
  }
  const sameAce = (a, b, type) => aceText(a, type) === aceText(b, type);

  /* ---------------- device model ---------------- */
  const IFACES = ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'];
  const SHORT = n => n.replace('GigabitEthernet', 'Gi');
  function parseIface(toks, i) {
    if (!toks[i]) return {expect: [['GigabitEthernet', 'GigabitEthernet IEEE 802.3z']], at: i};
    const m = /^([a-z-]+)?([\d/]*)$/i.exec(toks[i].v);
    if (!m || !m[1] || !'gigabitethernet'.startsWith(m[1].toLowerCase())) return {error: 'invalid', at: i};
    let num = m[2], used = 1;
    if (!num) { if (!toks[i + 1]) return {expect: [['<0-0>', 'GigabitEthernet interface number']], at: i + 1}; num = toks[i + 1].v; used = 2; }
    const name = 'GigabitEthernet' + num;
    if (!IFACES.includes(name)) return {error: 'invalid', at: i + used - 1};
    return {iface: name, used};
  }

  function blankConfig(base) {
    const cfg = {hostname: 'FW1', acls: {}, order: [], ifaces: {}};
    IFACES.forEach(n => { cfg.ifaces[n] = {desc: base.ifaces[n].desc, ip: base.ifaces[n].ip, mask: base.ifaces[n].mask, in: null, out: null, shutdown: false}; });
    return cfg;
  }
  const clone = o => JSON.parse(JSON.stringify(o));
  function stripCounters(cfg) { const c = clone(cfg); Object.values(c.acls).forEach(a => a.entries.forEach(e => { e.matches = 0; })); return c; }
  function aclType(name) { if (/^\d+$/.test(name)) { const n = +name; return (n >= 1 && n <= 99) || (n >= 1300 && n <= 1999) ? 'standard' : 'extended'; } return null; }
  function ensureAcl(cfg, name, type) {
    if (!cfg.acls[name]) { cfg.acls[name] = {name, type, entries: []}; cfg.order.push(name); }
    return cfg.acls[name];
  }
  function addEntry(acl, entry, seq) {
    const last = acl.entries.length ? acl.entries[acl.entries.length - 1].seq : 0;
    const s = seq == null ? Math.floor(last / 10) * 10 + 10 : seq;
    if (acl.entries.some(x => x.seq === s)) return '% Duplicate sequence number';
    const clean = {seq: s, action: entry.action, proto: entry.proto, src: entry.src, srcPort: entry.srcPort, dst: entry.dst, dstPort: entry.dstPort, log: entry.log, text: entry.text, matches: 0};
    acl.entries.push(clean);
    acl.entries.sort((a, b) => a.seq - b.seq);
    return null;
  }

  /* ---------------- packet evaluation ---------------- */
  function aceHits(e, type, pkt) {
    if (e.action === 'remark') return false;
    if (!addrMatch(e.src, pkt.src)) return false;
    if (type === 'standard') return true;
    if (e.proto !== 'ip' && e.proto !== pkt.proto) return false;
    if (!addrMatch(e.dst, pkt.dst)) return false;
    if ((e.srcPort || e.dstPort) && !['tcp', 'udp'].includes(pkt.proto)) return false;
    return portOk(e.srcPort, pkt.sport) && portOk(e.dstPort, pkt.dport);
  }
  function checkAcl(cfg, name, pkt) {
    const acl = cfg.acls[name];
    if (!acl || !acl.entries.some(e => e.action !== 'remark')) return {permit: true, acl: name, rule: 'missing'};
    for (const e of acl.entries) if (aceHits(e, acl.type, pkt)) return {permit: e.action === 'permit', acl: name, rule: e.seq, entry: e, log: e.log};
    return {permit: false, acl: name, rule: 'implicit'};
  }
  function packetOf(f) { return {src: ipToInt(f.src), dst: ipToInt(f.dst), proto: f.proto, sport: f.sport || 51544, dport: f.dport}; }
  function evaluate(cfg, f) {
    const pkt = packetOf(f), steps = [];
    const inIf = cfg.ifaces[f.inIf], outIf = f.outIf ? cfg.ifaces[f.outIf] : null;
    if (inIf.shutdown) return {permit: false, down: f.inIf, steps};
    if (outIf && outIf.shutdown) return {permit: false, down: f.outIf, steps};
    if (inIf.in) { const r = checkAcl(cfg, inIf.in, pkt); steps.push({iface: f.inIf, dir: 'in', ...r}); if (!r.permit) return {permit: false, steps}; }
    if (outIf && outIf.out) { const r = checkAcl(cfg, outIf.out, pkt); steps.push({iface: f.outIf, dir: 'out', ...r}); if (!r.permit) return {permit: false, steps}; }
    return {permit: true, steps};
  }

  /* ---------------- missions ---------------- */
  const BASE = {ifaces: {
    'GigabitEthernet0/0': {desc: 'OUTSIDE - Internet uplink', ip: '203.0.113.2', mask: '255.255.255.252'},
    'GigabitEthernet0/1': {desc: 'STAFF - Clinic workstations', ip: '10.10.20.1', mask: '255.255.255.0'},
    'GigabitEthernet0/2': {desc: 'GUEST - Waiting room Wi-Fi', ip: '10.10.30.1', mask: '255.255.255.0'},
    'GigabitEthernet0/3': {desc: 'SERVERS - Records, web, mail', ip: '10.10.40.1', mask: '255.255.255.0'}
  }};

  const MISSIONS = [
    {
      id: 'after-hours', number: '01', title: 'The after-hours ticket', short: 'After hours',
      concept: 'Implicit deny',
      where: 'From home, over SSH to the outside interface',
      sshFrom: '198.51.100.7', sshTo: '203.0.113.2', vty: 'vty0 (198.51.100.7)',
      ticket: {from: 'Security alert · 9:47 PM', subject: 'Internet hosts are probing Telnet', body: 'Our IDS flagged hosts on the internet trying Telnet (TCP 23) against FW1 and the servers. Telnet is unencrypted and nothing here should accept it from outside. Please block inbound Telnet from the internet on GigabitEthernet0/0 tonight. Do not disrupt anything else: the clinic website, email and the lab-results transfer must keep working.'},
      intro: 'You are at home, connected to the clinic firewall over SSH. The clinic is closed, so nobody is on site.',
      console: {minutes: 45, label: 'Drive to the clinic and plug in the console cable', text: 'Forty-five minutes later you are in the server closet with a console cable. The console port does not pass through access lists, so you can get back in.'},
      setup: () => [],
      flows: [
        {id: 'ssh', label: 'Your SSH session to FW1', src: '198.51.100.7', dst: '203.0.113.2', proto: 'tcp', dport: 22, inIf: 'GigabitEthernet0/0', outIf: null, expect: 'permit', admin: true, rate: 4},
        {id: 'web', label: 'Patients reaching the clinic website', src: '192.0.2.44', dst: '10.10.40.10', proto: 'tcp', dport: 443, inIf: 'GigabitEthernet0/0', outIf: 'GigabitEthernet0/3', expect: 'permit', rate: 60},
        {id: 'mail', label: 'Inbound email to the mail server', src: '203.0.113.80', dst: '10.10.40.25', proto: 'tcp', dport: 25, inIf: 'GigabitEthernet0/0', outIf: 'GigabitEthernet0/3', expect: 'permit', rate: 14},
        {id: 'sftp', label: 'Lab vendor uploading results (SFTP)', src: '192.0.2.60', dst: '10.10.40.20', proto: 'tcp', dport: 22, inIf: 'GigabitEthernet0/0', outIf: 'GigabitEthernet0/3', expect: 'permit', rate: 9},
        {id: 'telnet-fw', label: 'Telnet probe against FW1', src: '192.0.2.99', dst: '203.0.113.2', proto: 'tcp', dport: 23, inIf: 'GigabitEthernet0/0', outIf: null, expect: 'deny', rate: 3},
        {id: 'telnet-srv', label: 'Telnet probe against the file server', src: '192.0.2.99', dst: '10.10.40.20', proto: 'tcp', dport: 23, inIf: 'GigabitEthernet0/0', outIf: 'GigabitEthernet0/3', expect: 'deny', rate: 3}
      ],
      hints: [
        'Get to configuration mode first: <code>enable</code>, then <code>configure terminal</code> (or <code>conf t</code>). Extended numbered lists use numbers 100–199, like <code>access-list 101 …</code>.',
        'The ticket asks you to block one thing. Ask yourself what the firewall will do with every packet your list does <em>not</em> mention. Typing <code>reload in 10</code> before a risky change is a classic safety net.',
        'One answer: <code>access-list 101 deny tcp any any eq telnet</code>, then <code>access-list 101 permit ip any any</code>, then <code>interface g0/0</code> and <code>ip access-group 101 in</code>. Finish with <code>end</code> and <code>write memory</code>.'
      ],
      solution: ['enable', 'configure terminal', 'access-list 101 deny tcp any any eq telnet', 'access-list 101 permit ip any any', 'interface g0/0', 'ip access-group 101 in', 'end', 'write memory'],
      lesson: 'Every IOS-style access list ends with an invisible line: deny everything. If you only write a deny, the list blocks the thing you named and then everything else too, including your own session.'
    },
    {
      id: 'rule-order', number: '02', title: 'The rule that never fires', short: 'Rule order',
      concept: 'Top-down, first match',
      where: 'On site, over SSH from the IT workstation',
      sshFrom: '10.10.20.25', sshTo: '10.10.20.1', vty: 'vty0 (10.10.20.25)',
      ticket: {from: 'Penetration test report · Finding 3', subject: 'Guest Wi-Fi can reach patient records', body: 'From a laptop on the waiting-room Wi-Fi, the tester opened the records server (10.10.40.30) and the staff printer. GUEST-IN on GigabitEthernet0/2 already has deny lines for the server and staff networks, so why did it work? Find out and fix the list. Guests must still get DNS and normal internet access.'},
      intro: 'You are at the IT desk, connected to FW1 over SSH from 10.10.20.25.',
      console: {minutes: 5, label: 'Walk to the server closet and use the console', text: 'You grab the blue console cable from the closet. The console port does not pass through access lists.'},
      setup: cfg => {
        cfg.ifaces['GigabitEthernet0/2'].in = 'GUEST-IN';
        const acl = ensureAcl(cfg, 'GUEST-IN', 'extended');
        acl.entries = [
          {seq: 10, action: 'permit', proto: 'udp', src: net('10.10.30.0', '0.0.0.255'), srcPort: null, dst: ANY(), dstPort: {op: 'eq', ports: [53]}, log: false, matches: 1284},
          {seq: 20, action: 'permit', proto: 'ip', src: net('10.10.30.0', '0.0.0.255'), srcPort: null, dst: ANY(), dstPort: null, log: false, matches: 48213},
          {seq: 30, action: 'deny', proto: 'ip', src: net('10.10.30.0', '0.0.0.255'), srcPort: null, dst: net('10.10.40.0', '0.0.0.255'), dstPort: null, log: false, matches: 0},
          {seq: 40, action: 'deny', proto: 'ip', src: net('10.10.30.0', '0.0.0.255'), srcPort: null, dst: net('10.10.20.0', '0.0.0.255'), dstPort: null, log: false, matches: 0}
        ];
      },
      flows: [
        {id: 'ssh', label: 'Your SSH session to FW1', src: '10.10.20.25', dst: '10.10.20.1', proto: 'tcp', dport: 22, inIf: 'GigabitEthernet0/1', outIf: null, expect: 'permit', admin: true, rate: 4},
        {id: 'guest-dns', label: 'Guest phone looking up a name (DNS)', src: '10.10.30.57', dst: '192.0.2.53', proto: 'udp', dport: 53, inIf: 'GigabitEthernet0/2', outIf: 'GigabitEthernet0/0', expect: 'permit', rate: 6},
        {id: 'guest-web', label: 'Guest phone browsing the web', src: '10.10.30.57', dst: '192.0.2.80', proto: 'tcp', dport: 443, inIf: 'GigabitEthernet0/2', outIf: 'GigabitEthernet0/0', expect: 'permit', rate: 40},
        {id: 'guest-records', label: 'Guest laptop opening the records server', src: '10.10.30.66', dst: '10.10.40.30', proto: 'tcp', dport: 443, inIf: 'GigabitEthernet0/2', outIf: 'GigabitEthernet0/3', expect: 'deny', rate: 5},
        {id: 'guest-printer', label: 'Guest laptop printing to the staff printer', src: '10.10.30.66', dst: '10.10.20.50', proto: 'tcp', dport: 9100, inIf: 'GigabitEthernet0/2', outIf: 'GigabitEthernet0/1', expect: 'deny', rate: 2},
        {id: 'staff-web', label: 'Front desk browsing the web', src: '10.10.20.31', dst: '192.0.2.80', proto: 'tcp', dport: 443, inIf: 'GigabitEthernet0/1', outIf: 'GigabitEthernet0/0', expect: 'permit', rate: 30}
      ],
      hints: [
        'Start with <code>show access-lists</code>. Look at the match counters: which lines are doing all the work, and which have never matched once?',
        'The firewall reads a list from the top and stops at the first line that matches. Named lists let you insert a line by giving it a sequence number: <code>ip access-list extended GUEST-IN</code>, then something like <code>15 deny …</code>.',
        'One answer: <code>ip access-list extended GUEST-IN</code>, <code>15 deny ip 10.10.30.0 0.0.0.255 10.10.40.0 0.0.0.255</code>, <code>16 deny ip 10.10.30.0 0.0.0.255 10.10.20.0 0.0.0.255</code>, then <code>no 30</code> and <code>no 40</code> to tidy up. <code>end</code>, <code>write memory</code>.'
      ],
      solution: ['enable', 'configure terminal', 'ip access-list extended GUEST-IN', '15 deny ip 10.10.30.0 0.0.0.255 10.10.40.0 0.0.0.255', '16 deny ip 10.10.30.0 0.0.0.255 10.10.20.0 0.0.0.255', 'no 30', 'no 40', 'end', 'write memory'],
      lesson: 'A deny below a broad permit is dead code. The permit catches the packet first, and the deny never gets a turn. Zero matches on a line is your clue.'
    },
    {
      id: 'explicit-deny', number: '03', title: 'Make the invisible visible', short: 'Explicit deny',
      concept: 'Explicit deny + log',
      where: 'On site, over SSH from the IT workstation',
      sshFrom: '10.10.20.25', sshTo: '10.10.20.1', vty: 'vty0 (10.10.20.25)',
      ticket: {from: 'Audit request · Compliance', subject: 'Prove unauthorized traffic to the servers is blocked', body: 'The auditor asked for evidence that connections to the server network that are not approved are being blocked, and how many. SERVERS-OUT (outbound on GigabitEthernet0/3) only allows the approved services, but the drop counts are nowhere to be found. Also, IT (10.10.20.25) needs SSH to every server and it is currently failing. Fix both. Keep the website, email and staff records access working.'},
      intro: 'You are at the IT desk, connected to FW1 over SSH from 10.10.20.25.',
      console: {minutes: 5, label: 'Walk to the server closet and use the console', text: 'You grab the blue console cable from the closet. The console port does not pass through access lists.'},
      setup: cfg => {
        cfg.ifaces['GigabitEthernet0/3'].out = 'SERVERS-OUT';
        const acl = ensureAcl(cfg, 'SERVERS-OUT', 'extended');
        acl.entries = [
          {seq: 10, action: 'permit', proto: 'tcp', src: ANY(), srcPort: null, dst: HOST('10.10.40.10'), dstPort: {op: 'eq', ports: [443]}, log: false, matches: 22870},
          {seq: 20, action: 'permit', proto: 'tcp', src: ANY(), srcPort: null, dst: HOST('10.10.40.25'), dstPort: {op: 'eq', ports: [25]}, log: false, matches: 3106},
          {seq: 30, action: 'permit', proto: 'tcp', src: net('10.10.20.0', '0.0.0.255'), srcPort: null, dst: HOST('10.10.40.30'), dstPort: {op: 'eq', ports: [443]}, log: false, matches: 9412}
        ];
      },
      flows: [
        {id: 'ssh', label: 'Your SSH session to FW1', src: '10.10.20.25', dst: '10.10.20.1', proto: 'tcp', dport: 22, inIf: 'GigabitEthernet0/1', outIf: null, expect: 'permit', admin: true, rate: 4},
        {id: 'it-ssh', label: 'IT workstation SSH to the file server', src: '10.10.20.25', dst: '10.10.40.20', proto: 'tcp', dport: 22, inIf: 'GigabitEthernet0/1', outIf: 'GigabitEthernet0/3', expect: 'permit', rate: 3},
        {id: 'web', label: 'Patients reaching the clinic website', src: '192.0.2.44', dst: '10.10.40.10', proto: 'tcp', dport: 443, inIf: 'GigabitEthernet0/0', outIf: 'GigabitEthernet0/3', expect: 'permit', rate: 60},
        {id: 'mail', label: 'Inbound email to the mail server', src: '203.0.113.80', dst: '10.10.40.25', proto: 'tcp', dport: 25, inIf: 'GigabitEthernet0/0', outIf: 'GigabitEthernet0/3', expect: 'permit', rate: 14},
        {id: 'records', label: 'Front desk opening patient records', src: '10.10.20.31', dst: '10.10.40.30', proto: 'tcp', dport: 443, inIf: 'GigabitEthernet0/1', outIf: 'GigabitEthernet0/3', expect: 'permit', rate: 25},
        {id: 'guest-records', label: 'Guest laptop trying the records server', src: '10.10.30.66', dst: '10.10.40.30', proto: 'tcp', dport: 443, inIf: 'GigabitEthernet0/2', outIf: 'GigabitEthernet0/3', expect: 'deny', rate: 2},
        {id: 'rdp-probe', label: 'Internet host probing remote desktop', src: '192.0.2.99', dst: '10.10.40.20', proto: 'tcp', dport: 3389, inIf: 'GigabitEthernet0/0', outIf: 'GigabitEthernet0/3', expect: 'deny', rate: 3},
        {id: 'staff-ssh', label: 'Front-desk PC trying SSH to the file server', src: '10.10.20.31', dst: '10.10.40.20', proto: 'tcp', dport: 22, inIf: 'GigabitEthernet0/1', outIf: 'GigabitEthernet0/3', expect: 'deny', rate: 1}
      ],
      extraChecks: lab => {
        const acl = lab.running.acls['SERVERS-OUT'];
        const real = acl ? acl.entries.filter(e => e.action !== 'remark') : [];
        const last = real[real.length - 1];
        const explicit = !!last && last.action === 'deny' && last.proto === 'ip' && last.src.wild === ALL && last.dst.wild === ALL;
        return [
          {id: 'explicit', label: 'SERVERS-OUT ends with an explicit deny ip any any', ok: explicit},
          {id: 'logged', label: 'That final deny logs, and has recorded matches', ok: explicit && last.log && last.matches > 0, pending: explicit && last.log && !last.matches}
        ];
      },
      hints: [
        'Run <code>show access-lists SERVERS-OUT</code>, then <code>show logging</code>. The blocked traffic is happening, so why is there no line, counter or log entry for it?',
        'Traffic that falls off the bottom hits the implicit deny, which has no counter and never logs. Write the deny yourself, add <code>log</code>, and make sure it is the <em>last</em> line. Watch the order: a permit added after a catch-all deny never fires.',
        'One answer: <code>ip access-list extended SERVERS-OUT</code>, <code>25 permit tcp host 10.10.20.25 10.10.40.0 0.0.0.255 eq 22</code>, <code>1000 deny ip any any log</code>. <code>end</code>, wait for traffic, <code>show access-lists</code>, <code>write memory</code>.'
      ],
      solution: ['enable', 'configure terminal', 'ip access-list extended SERVERS-OUT', '25 permit tcp host 10.10.20.25 10.10.40.0 0.0.0.255 eq 22', '1000 deny ip any any log', 'end', 'write memory'],
      lesson: 'An explicit deny blocks exactly what the implicit deny would have blocked. The difference is that you can see it: it has a line number, a match counter, and with log it writes evidence.'
    }
  ];
  const missionById = id => MISSIONS.find(m => m.id === id);

  /* ---------------- lab state ---------------- */
  function createLab(id) {
    const m = missionById(id) || MISSIONS[0];
    const cfg = blankConfig(BASE);
    m.setup(cfg);
    return {
      mission: m.id, running: cfg, startup: stripCounters(cfg),
      session: {kind: 'ssh', mode: 'user', ctx: null, monitor: false},
      reload: null, pending: null, minutes: 0, downtime: 0, lockouts: 0, safetyNet: false,
      implicit: {}, log: [], logSeen: {}, complete: false, history: [], locked: null
    };
  }
  const M = lab => missionById(lab.mission);
  function hostPrompt(lab) {
    const s = lab.session, h = lab.running.hostname;
    if (s.kind === 'none') return '';
    return {user: `${h}>`, priv: `${h}#`, config: `${h}(config)#`, acl: `${h}(config-${lab.running.acls[s.ctx]?.type === 'standard' ? 'std' : 'ext'}-nacl)#`, if: `${h}(config-if)#`}[s.mode];
  }
  function prompt(lab) { return lab.pending ? lab.pending.prompt : hostPrompt(lab); }

  /* ---------------- show output ---------------- */
  function showAcls(lab, name) {
    const out = [];
    const names = lab.running.order.filter(n => !name || n === name);
    if (name && !names.length) return [];
    for (const n of names) {
      const acl = lab.running.acls[n];
      const label = acl.type === 'standard' ? 'Standard' : 'Extended';
      out.push(/^\d+$/.test(n) ? `${label} IP access list ${n}` : `${label} IP access list ${n}`);
      acl.entries.filter(e => e.action !== 'remark').forEach(e => out.push(`    ${e.seq} ${aceShow(e, acl.type)}${e.matches ? ` (${e.matches} match${e.matches === 1 ? '' : 'es'})` : ''}`));
    }
    return out;
  }
  function configText(cfg, bytesLabel) {
    const L = ['!', 'version 15.9', 'service timestamps log datetime msec', `hostname ${cfg.hostname}`, '!', 'username admin privilege 15 secret 9 $9$••••••••••••', 'ip ssh version 2', '!'];
    IFACES.forEach(n => {
      const f = cfg.ifaces[n];
      L.push(`interface ${n}`, ` description ${f.desc}`, ` ip address ${f.ip} ${f.mask}`);
      if (f.in) L.push(` ip access-group ${f.in} in`);
      if (f.out) L.push(` ip access-group ${f.out} out`);
      if (f.shutdown) L.push(' shutdown');
      L.push('!');
    });
    const named = cfg.order.filter(n => !/^\d+$/.test(n)), numbered = cfg.order.filter(n => /^\d+$/.test(n));
    named.forEach(n => { const a = cfg.acls[n]; L.push(`ip access-list ${a.type} ${n}`); a.entries.forEach(e => L.push(` ${aceText(e, a.type)}`)); L.push('!'); });
    numbered.forEach(n => { const a = cfg.acls[n]; a.entries.forEach(e => L.push(`access-list ${n} ${aceText(e, a.type)}`)); });
    if (numbered.length) L.push('!');
    L.push('line con 0', ' logging synchronous', 'line vty 0 4', ' login local', ' transport input ssh', '!', 'end');
    const bytes = L.join('\n').length + 400;
    return (bytesLabel ? [`Building configuration...`, '', `${bytesLabel} : ${bytes} bytes`] : []).concat(L);
  }
  const savedText = lab => configText(lab.startup).join('\n');
  const unsaved = lab => configText(stripCounters(lab.running)).join('\n') !== savedText(lab);
  function sectionFilter(lines, mode, word) {
    if (!word) return lines;
    const w = word.toLowerCase();
    if (mode === 'include') return lines.filter(l => l.toLowerCase().includes(w));
    if (mode === 'exclude') return lines.filter(l => !l.toLowerCase().includes(w));
    if (mode === 'begin') { const i = lines.findIndex(l => l.toLowerCase().includes(w)); return i < 0 ? [] : lines.slice(i); }
    const out = []; let on = false;
    lines.forEach(l => { if (!l.startsWith(' ')) on = l.toLowerCase().includes(w); if (on) out.push(l); });
    return out;
  }
  function ipBrief(lab) {
    const out = ['Interface              IP-Address      OK? Method Status                Protocol'];
    IFACES.forEach(n => { const f = lab.running.ifaces[n]; const st = f.shutdown ? 'administratively down' : 'up'; out.push(`${n.padEnd(23)}${f.ip.padEnd(16)}YES NVRAM  ${st.padEnd(22)}${f.shutdown ? 'down' : 'up'}`); });
    return out;
  }
  function ipIface(lab, n) {
    const f = lab.running.ifaces[n], bits = intToIp(ipToInt(f.mask)).split('.').map(Number).reduce((a, o) => a + o.toString(2).split('1').length - 1, 0);
    return [`${n} is ${f.shutdown ? 'administratively down' : 'up'}, line protocol is ${f.shutdown ? 'down' : 'up'}`, `  Description: ${f.desc}`, `  Internet address is ${f.ip}/${bits}`, '  MTU is 1500 bytes', `  Outgoing access list is ${f.out || 'not set'}`, `  Inbound  access list is ${f.in || 'not set'}`, '  Proxy ARP is disabled', '  ICMP redirects are never sent'];
  }
  function stamp(lab) { const t = 22 * 60 + 14 + lab.minutes; const h = Math.floor(t / 60) % 24, m = t % 60; return `*Nov 28 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String((lab.log.length * 7) % 60).padStart(2, '0')}.${String(100 + (lab.log.length * 37) % 900)}`; }
  function syslog(lab, text) { const line = `${stamp(lab)}: ${text}`; lab.log.push(line); if (lab.log.length > 60) lab.log.shift(); return line; }

  /* ---------------- command grammar ---------------- */
  const K = (k, help, kids, run) => ({k, help, kids: kids || [], run});
  const A = (a, label, help, extra, kids, run) => ({a, label, help, ...extra, kids: kids || [], run});

  const showKids = () => [
    K('access-lists', 'List access lists', [A('word', 'WORD', 'ACL name or number', {name: 'acl'}, [], 'show-acl')], 'show-acl'),
    K('ip', 'IP information', [
      K('access-lists', 'List IP access lists', [A('word', 'WORD', 'ACL name or number', {name: 'acl'}, [], 'show-acl')], 'show-acl'),
      K('interface', 'IP interface status and configuration', [K('brief', 'Brief summary of IP status and configuration', [], 'show-brief'), A('iface', 'GigabitEthernet', 'GigabitEthernet IEEE 802.3z', {name: 'iface'}, [], 'show-ipif')], 'show-ipif-all')
    ]),
    K('logging', 'Show the contents of logging buffers', [], 'show-log'),
    K('reload', 'Scheduled reload information', [], 'show-reload'),
    K('running-config', 'Current operating configuration', [K('interface', 'Show interface configuration', [A('iface', 'GigabitEthernet', 'GigabitEthernet IEEE 802.3z', {name: 'iface'}, [], 'show-run-if')])], 'show-run'),
    K('startup-config', 'Contents of startup configuration', [], 'show-start'),
    K('history', 'Display the session command history', [], 'show-history')
  ];
  const PRIV = [
    K('clear', 'Reset functions', [K('access-list', 'Clear access list statistical information', [K('counters', 'Clear access list counters', [A('word', 'WORD', 'Access list name or number', {name: 'acl'}, [], 'clear-acl')], 'clear-acl')])]),
    K('configure', 'Enter configuration mode', [K('terminal', 'Configure from the terminal', [], 'conf-t')], 'conf-t'),
    K('copy', 'Copy from one file to another', [K('running-config', 'Copy from current system configuration', [K('startup-config', 'Copy to startup configuration', [], 'copy')])]),
    K('disable', 'Turn off privileged commands', [], 'disable'),
    K('enable', 'Turn on privileged commands', [], 'enable'),
    K('exit', 'Exit from the EXEC', [], 'logout'),
    K('logout', 'Exit from the EXEC', [], 'logout'),
    K('reload', 'Halt and perform a cold restart', [K('cancel', 'Cancel pending reload', [], 'reload-cancel'), K('in', 'Reload after a time interval', [A('num', '<1-999>', 'Delay before reload in minutes', {name: 'mins', lo: 1, hi: 999}, [], 'reload-in')])], 'reload-now'),
    K('show', 'Show running system information', showKids()),
    K('terminal', 'Set terminal line parameters', [K('monitor', 'Copy debug output to the current terminal line', [], 'term-mon'), K('no', 'Negate a command or set its defaults', [K('monitor', 'Copy debug output to the current terminal line', [], 'term-nomon')])]),
    K('write', 'Write running configuration to memory', [K('memory', 'Write to NV memory', [], 'write')], 'write')
  ];
  const USER = [
    K('enable', 'Turn on privileged commands', [], 'enable'),
    K('exit', 'Exit from the EXEC', [], 'logout'),
    K('logout', 'Exit from the EXEC', [], 'logout'),
    K('show', 'Show running system information', showKids().filter(k => ['access-lists', 'ip', 'history'].includes(k.k)))
  ];
  const ACE_STD = {a: 'ace', std: true, label: 'permit|deny', kids: [], run: 'add-ace'};
  const ACE_EXT = {a: 'ace', std: false, label: 'permit|deny', kids: [], run: 'add-ace'};
  const CONFIG = [
    K('access-list', 'Add an access list entry', [A('num', '<1-199>', 'IP access list number (1-99 standard, 100-199 extended)', {name: 'num', lo: 1, hi: 199}, [{a: 'ace', dyn: true, label: 'permit|deny', kids: [], run: 'numbered-ace'}])]),
    K('do', 'To run exec commands in config mode', [{a: 'line', name: 'line', label: 'LINE', help: 'Exec command', kids: [], run: 'do'}]),
    K('end', 'Exit from configure mode', [], 'end'),
    K('exit', 'Exit from configure mode', [], 'exit'),
    K('hostname', 'Set system\'s network name', [A('word', 'WORD', 'This system\'s network name', {name: 'host'}, [], 'hostname')]),
    K('interface', 'Select an interface to configure', [A('iface', 'GigabitEthernet', 'GigabitEthernet IEEE 802.3z', {name: 'iface'}, [], 'interface')]),
    K('ip', 'Global IP configuration subcommands', [K('access-list', 'Named access list', [
      K('extended', 'Extended Access List', [A('word', 'WORD', 'Access-list name or number', {name: 'acl'}, [], 'named-ext')]),
      K('resequence', 'Resequence Access List', [A('word', 'WORD', 'Access-list name or number', {name: 'acl'}, [A('num', '<1-2147483647>', 'Starting Sequence Number', {name: 'start', lo: 1, hi: 2147483647}, [A('num', '<1-2147483647>', 'Step to increment the sequence number', {name: 'step', lo: 1, hi: 2147483647}, [], 'reseq')])])]),
      K('standard', 'Standard Access List', [A('word', 'WORD', 'Access-list name or number', {name: 'acl'}, [], 'named-std')])
    ])]),
    K('no', 'Negate a command or set its defaults', [
      K('access-list', 'Add an access list entry', [A('num', '<1-199>', 'IP access list number', {name: 'num', lo: 1, hi: 199}, [], 'no-numbered')]),
      K('ip', 'Global IP configuration subcommands', [K('access-list', 'Named access list', [K('extended', 'Extended Access List', [A('word', 'WORD', 'Access-list name', {name: 'acl'}, [], 'no-named')]), K('standard', 'Standard Access List', [A('word', 'WORD', 'Access-list name', {name: 'acl'}, [], 'no-named')])])])
    ])
  ];
  const ACLMODE = [
    A('num', '<1-2147483647>', 'Sequence Number', {name: 'seq', lo: 1, hi: 2147483647}, [{a: 'ace', ctx: true, label: 'permit|deny', kids: [], run: 'add-ace'}]),
    {a: 'ace', ctx: true, label: '', kids: [], run: 'add-ace', silent: true},
    K('do', 'To run exec commands in config mode', [{a: 'line', name: 'line', label: 'LINE', help: 'Exec command', kids: [], run: 'do'}]),
    K('end', 'Exit from configure mode', [], 'end'),
    K('exit', 'Exit from access-list configuration mode', [], 'exit'),
    K('no', 'Negate a command or set its defaults', [A('num', '<1-2147483647>', 'Sequence Number', {name: 'seq', lo: 1, hi: 2147483647}, [], 'no-seq'), {a: 'ace', ctx: true, label: 'permit|deny', kids: [], run: 'no-ace', silent: true}])
  ];
  const IFMODE = [
    K('description', 'Interface specific description', [{a: 'line', name: 'line', label: 'LINE', help: 'Up to 240 characters describing this interface', kids: [], run: 'describe'}]),
    K('do', 'To run exec commands in config mode', [{a: 'line', name: 'line', label: 'LINE', help: 'Exec command', kids: [], run: 'do'}]),
    K('end', 'Exit from configure mode', [], 'end'),
    K('exit', 'Exit from interface configuration mode', [], 'exit'),
    K('ip', 'Interface Internet Protocol config commands', [K('access-group', 'Specify access control for packets', [A('word', 'WORD', 'Access-list name or number', {name: 'acl'}, [K('in', 'inbound packets', [], 'group'), K('out', 'outbound packets', [], 'group')])])]),
    K('no', 'Negate a command or set its defaults', [
      K('ip', 'Interface Internet Protocol config commands', [K('access-group', 'Specify access control for packets', [
        A('word', 'WORD', 'Access-list name or number', {name: 'acl'}, [K('in', 'inbound packets', [], 'no-group'), K('out', 'outbound packets', [], 'no-group')]),
        K('in', 'inbound packets', [], 'no-group'), K('out', 'outbound packets', [], 'no-group')
      ])]),
      K('shutdown', 'Shutdown the selected interface', [], 'no-shut')
    ]),
    K('shutdown', 'Shutdown the selected interface', [], 'shut')
  ];
  const TREES = {user: USER, priv: PRIV, config: CONFIG, acl: ACLMODE, if: IFMODE};

  /* Walk the grammar. Keywords win over arguments; an "ace" argument consumes the rest of the line. */
  function aceStd(lab, node, args) { if (node.dyn) return aclType(String(args.num)) === 'standard'; if (node.ctx) return lab.running.acls[lab.session.ctx]?.type === 'standard'; return !!node.std; }
  function walk(lab, tree, toks, forHelp) {
    let kids = tree, args = {}, run = null, i = 0, last = null;
    while (i < toks.length) {
      const t = toks[i];
      const kws = kids.filter(c => c.k);
      const aceWords = kids.some(c => c.a === 'ace') ? ['deny', 'permit', 'remark'] : [];
      const km = kwMatch(t.v, kws.map(c => c.k).concat(aceWords));
      if (km.ambiguous && !(forHelp && i === toks.length - 1)) return {error: 'ambiguous', at: i, word: t.v};
      if (km.ok && !aceWords.includes(km.ok)) { const n = kws.find(c => c.k === km.ok); if (n.k === 'in' || n.k === 'out') args.dir = n.k; last = n; run = n.run || null; kids = n.kids; i++; continue; }
      if (forHelp && i === toks.length - 1 && km.ambiguous) return {partial: true, at: i, kids};
      let matched = false;
      for (const c of kids.filter(c => c.a)) {
        if (c.a === 'num' && isNum(t.v, c.lo, c.hi)) { args[c.name] = +t.v; last = c; run = c.run || null; kids = c.kids; i++; matched = true; break; }
        if (c.a === 'word' && /^[\w.-]+$/.test(t.v) && !kids.some(x => x.k && x.k.startsWith(t.v.toLowerCase()))) { args[c.name] = t.v; last = c; run = c.run || null; kids = c.kids; i++; matched = true; break; }
        if (c.a === 'iface') { const r = parseIface(toks, i); if (r.expect) return {expect: r.expect, at: r.at, node: c}; if (r.error) continue; args[c.name] = r.iface; last = c; run = c.run || null; kids = c.kids; i += r.used; matched = true; break; }
        if (c.a === 'line') { args[c.name] = {from: t.pos}; return {run: c.run, args, done: true}; }
        if (c.a === 'ace') {
          if (!kwMatch(t.v, ['deny', 'permit', 'remark']).ok) continue;
          const r = parseAce(toks, i, aceStd(lab, c, args));
          if (r.error) return {error: r.error, at: r.at};
          if (r.remarkFrom !== undefined) { args.entry = r.entry; args.remarkFrom = toks[r.remarkFrom].pos; return {run: c.run, args, done: true}; }
          if (!r.entry) return {expect: r.expect, at: r.at, incomplete: true};
          args.entry = r.entry; args.aceHints = r.entry;
          return {run: c.run, args, done: true, expect: r.expect};
        }
      }
      if (!matched) return {error: 'invalid', at: i, first: i === 0};
    }
    return {run, args, kids, last};
  }
  function optionsFor(lab, kids, args) {
    const out = [];
    kids.forEach(c => {
      if (c.k) out.push([c.k, c.help]);
      else if (c.a === 'ace') parseAce([], 0, aceStd(lab, c, args)).expect.forEach(x => out.push(x));
      else if (c.a === 'iface') out.push(['GigabitEthernet', c.help]);
      else out.push([c.label, c.help]);
    });
    const seen = new Set();
    return out.filter(o => !seen.has(o[0]) && seen.add(o[0])).sort((a, b) => (a[0].startsWith('<') || a[0] === 'A.B.C.D' || a[0] === 'WORD' || a[0] === 'LINE' ? -1 : 0) - (b[0].startsWith('<') || b[0] === 'A.B.C.D' || b[0] === 'WORD' || b[0] === 'LINE' ? -1 : 0) || a[0].localeCompare(b[0]));
  }
  function fmtHelp(opts) { const w = Math.max(...opts.map(o => o[0].length), 8) + 2; return opts.map(o => `  ${o[0].padEnd(w)}${o[1]}`); }

  /* Context help for a line ending in "?". */
  function help(lab, line) {
    if (lab.pending || lab.session.kind === 'none') return [];
    const body = line.replace(/\?$/, '');
    const trailing = body === '' || /\s$/.test(body);
    const toks = tokenize(body);
    let tree = TREES[lab.session.mode];
    if (toks.length && kwMatch(toks[0].v, ['do']).ok && lab.session.mode !== 'user' && lab.session.mode !== 'priv') { toks.shift(); tree = PRIV; }
    if (!trailing) {
      const partial = toks.pop();
      const r = walk(lab, tree, toks, true);
      if (r.error) return ['% Unrecognized command'];
      const opts = r.expect || (r.done ? [] : optionsFor(lab, r.kids, r.args));
      const words = opts.map(o => o[0]).filter(w => wordLike(w) && w.toLowerCase().startsWith(partial.v.toLowerCase()));
      if (!words.length) return ['% Unrecognized command'];
      return [words.join('  ')];
    }
    const r = walk(lab, tree, toks, true);
    if (r.error === 'ambiguous') return [`% Ambiguous command: "${body.trim()}"`];
    if (r.error) return ['% Unrecognized command'];
    if (r.expect) return fmtHelp(r.expect);
    if (r.done) return fmtHelp([['<cr>', '']]);
    const opts = optionsFor(lab, r.kids, r.args);
    if (r.run && toks.length) opts.push(['<cr>', '']);
    return fmtHelp(opts.length ? opts : [['<cr>', '']]);
  }
  const wordLike = w => !w.startsWith('<') && !['A.B.C.D', 'WORD', 'LINE'].includes(w);

  /* Tab completion: finish the last word when only one keyword fits. */
  function complete(lab, line) {
    if (lab.pending || /\s$/.test(line) || !line.trim()) return null;
    let toks = tokenize(line), tree = TREES[lab.session.mode];
    const partial = toks.pop();
    let prefix = line.slice(0, partial.pos);
    let base = toks;
    if (base.length && kwMatch(base[0].v, ['do']).ok && !['user', 'priv'].includes(lab.session.mode)) { base = base.slice(1); tree = PRIV; }
    const r = walk(lab, tree, base, true);
    if (r.error) return null;
    const opts = r.expect || (r.done ? [] : optionsFor(lab, r.kids, r.args));
    const words = opts.map(o => o[0]).filter(w => wordLike(w) && w.toLowerCase().startsWith(partial.v.toLowerCase()));
    if (words.length !== 1) return null;
    return prefix + words[0] + (words[0] === 'GigabitEthernet' ? '' : ' ');
  }

  /* ---------------- execution ---------------- */
  function invalid(line, tok, promptLen) {
    const col = (tok ? tok.pos : line.length) + promptLen;
    return [' '.repeat(col) + '^', "% Invalid input detected at '^' marker.", ''];
  }
  function exec(lab, rawLine) {
    const res = {lines: [], events: []};
    const line = String(rawLine).replace(/\t/g, ' ').slice(0, 300);
    if (lab.session.kind === 'none') return res;
    if (lab.pending) { answerPending(lab, line.trim(), res); after(lab, res); return res; }
    if (line.trim()) { lab.history.push(line.trim()); if (lab.history.length > 50) lab.history.shift(); }
    if (!line.trim()) return res;
    const pLen = hostPrompt(lab).length;
    let cmd = line, filter = null;
    const pipe = line.indexOf('|');
    if (pipe >= 0) { cmd = line.slice(0, pipe); const f = tokenize(line.slice(pipe + 1)); const fm = f[0] ? kwMatch(f[0].v, ['begin', 'exclude', 'include', 'section']) : {}; if (!fm.ok || !f[1]) { res.lines.push(...invalid(line, f[0] ? {pos: pipe + 1 + f[0].pos} : {pos: line.length}, pLen)); return res; } filter = [fm.ok, line.slice(pipe + 1 + f[1].pos).trim()]; }
    runLine(lab, cmd, res, pLen, TREES[lab.session.mode], 0);
    if (filter) res.lines = sectionFilter(res.lines, filter[0], filter[1]);
    after(lab, res);
    return res;
  }
  function runLine(lab, line, res, pLen, tree, offset, fromSub) {
    const toks = tokenize(line);
    const r = walk(lab, tree, toks, false);
    const mode = lab.session.mode;
    if (r.error) {
      if (r.error === 'ambiguous') { res.lines.push(`% Ambiguous command:  "${line.trim()}"`); return; }
      if (['acl', 'if'].includes(mode) && !fromSub) {
        const g = walk(lab, CONFIG, toks, false);
        if (!g.error && g.run && !['end', 'exit', 'do'].includes(g.run)) { lab.session.mode = 'config'; lab.session.ctx = null; runLine(lab, line, res, pLen, CONFIG, offset, true); return; }
      }
      if (r.first && ['user', 'priv'].includes(mode) && toks.length === 1) { res.lines.push(`Translating "${toks[0].v}"...domain server (255.255.255.255)`, '% Unknown command or computer name, or unable to find computer address'); return; }
      res.lines.push(...invalid(line, toks[r.at], pLen + offset));
      return;
    }
    if (r.expect && !r.done) { res.lines.push('% Incomplete command.', ''); return; }
    if (!r.run) { res.lines.push('% Incomplete command.', ''); return; }
    if (r.args.aceHints) { const e = r.args.aceHints; if (e.maskHint) res.events.push({hint: 'mask', text: e.maskHint}); if (e.srcPort && !e.dstPort) res.events.push({hint: 'srcport'}); }
    doRun(lab, r.run, r.args, line, res, pLen, offset);
  }
  function doRun(lab, run, args, line, res, pLen, offset) {
    const s = lab.session, cfg = lab.running, m = M(lab);
    switch (run) {
      case 'enable': s.mode = 'priv'; break;
      case 'disable': s.mode = 'user'; break;
      case 'logout': lab.lastKind = s.kind; lab.session = {kind: 'none', mode: 'user', ctx: null, monitor: false}; lab.pending = null; res.events.push({type: 'logout', kind: lab.lastKind}); break;
      case 'conf-t': res.lines.push('Enter configuration commands, one per line.  End with CNTL/Z.'); s.mode = 'config'; break;
      case 'end': s.mode = 'priv'; s.ctx = null; res.lines.push(syslog(lab, `%SYS-5-CONFIG_I: Configured from console by admin on ${s.kind === 'console' ? 'console' : m.vty}`)); break;
      case 'exit': if (s.mode === 'config') { s.mode = 'priv'; res.lines.push(syslog(lab, `%SYS-5-CONFIG_I: Configured from console by admin on ${s.kind === 'console' ? 'console' : m.vty}`)); } else { s.mode = 'config'; s.ctx = null; } break;
      case 'do': {
        const sub = line.slice(args.line.from);
        const keep = {mode: s.mode, ctx: s.ctx};
        s.mode = 'priv';
        runLine(lab, sub, res, pLen, PRIV, offset + args.line.from, true);
        if (s.mode === 'priv') { s.mode = keep.mode; s.ctx = keep.ctx; }
        break;
      }
      case 'show-acl': {
        const name = args.acl;
        res.lines.push(...showAcls(lab, name));
        break;
      }
      case 'show-brief': res.lines.push(...ipBrief(lab)); break;
      case 'show-ipif': res.lines.push(...ipIface(lab, args.iface)); break;
      case 'show-ipif-all': IFACES.forEach(n => res.lines.push(...ipIface(lab, n))); break;
      case 'show-run': res.lines.push(...configText(stripCounters(cfg), 'Current configuration')); break;
      case 'show-run-if': { const lines = configText(stripCounters(cfg)); const i = lines.indexOf(`interface ${args.iface}`); let j = i + 1; while (j < lines.length && lines[j].startsWith(' ')) j++; res.lines.push('Building configuration...', '', `Current configuration : ${lines.slice(i, j).join('\n').length + 1} bytes`, '!', ...lines.slice(i, j), 'end'); break; }
      case 'show-start': res.lines.push(`Using ${savedText(lab).length + 400} out of 262136 bytes`, ...configText(lab.startup)); break;
      case 'show-log': res.lines.push('Syslog logging: enabled (0 messages dropped, 0 flushes, 0 overruns)', `    Console logging: level debugging, ${lab.log.length} messages logged`, `    Monitor logging: level debugging, ${s.monitor ? 'enabled' : 'disabled'}`, '    Buffer logging:  level debugging, 4096 bytes', '', `Log Buffer (4096 bytes):`, ...lab.log.slice(-20)); break;
      case 'show-reload': res.lines.push(lab.reload ? `Reload scheduled in ${lab.reload.minutes} minutes by admin on ${lab.reload.by}` : 'No reload is scheduled.'); break;
      case 'show-history': res.lines.push(...lab.history.slice(-15).map(h => `  ${h}`)); break;
      case 'clear-acl': {
        if (args.acl && !cfg.acls[args.acl]) { res.lines.push(`% Access list ${args.acl} does not exist`); break; }
        Object.values(cfg.acls).filter(a => !args.acl || a.name === args.acl).forEach(a => a.entries.forEach(e => { e.matches = 0; }));
        break;
      }
      case 'term-mon': s.monitor = true; break;
      case 'term-nomon': s.monitor = s.kind === 'console'; break;
      case 'write': save(lab, res); break;
      case 'copy': lab.pending = {kind: 'copy', prompt: 'Destination filename [startup-config]? '}; res.lines.push(); break;
      case 'reload-in':
      case 'reload-now':
        if (unsaved(lab)) lab.pending = {kind: 'save', prompt: 'System configuration has been modified. Save? [yes/no]: ', mins: args.mins || 0};
        else confirmReload(lab, args.mins || 0, res);
        break;
      case 'reload-cancel':
        if (!lab.reload) res.lines.push('%No reload is scheduled.');
        else { lab.reload = null; res.lines.push('', '', '***', '*** --- SHUTDOWN ABORTED ---', '***', ''); syslog(lab, '%SYS-5-SCHEDULED_RELOAD_CANCELLED: Scheduled reload cancelled at ' + stamp(lab).slice(1)); }
        break;
      case 'hostname': if (!/^[A-Za-z][\w-]{0,30}$/.test(args.host)) { res.lines.push('% Hostname contains one or more illegal characters.'); break; } cfg.hostname = args.host; break;
      case 'interface': s.mode = 'if'; s.ctx = args.iface; break;
      case 'named-ext':
      case 'named-std': {
        const type = run === 'named-ext' ? 'extended' : 'standard';
        const num = aclType(args.acl);
        if (num && num !== type) { res.lines.push(`% Invalid access list number for ${type} access list`); break; }
        if (cfg.acls[args.acl] && cfg.acls[args.acl].type !== type) { res.lines.push(`% A named ${cfg.acls[args.acl].type} IP access list with this name already exists`); break; }
        ensureAcl(cfg, args.acl, type); s.mode = 'acl'; s.ctx = args.acl; break;
      }
      case 'reseq': {
        const acl = cfg.acls[args.acl];
        if (!acl) { res.lines.push(`% Access list ${args.acl} does not exist`); break; }
        acl.entries.forEach((e, k) => { e.seq = args.start + k * args.step; });
        break;
      }
      case 'numbered-ace':
      case 'add-ace': {
        const name = run === 'numbered-ace' ? String(args.num) : s.ctx;
        const acl = ensureAcl(cfg, name, run === 'numbered-ace' ? aclType(name) : cfg.acls[name].type);
        const entry = args.entry;
        if (entry.action === 'remark') entry.text = line.slice(args.remarkFrom).trim().slice(0, 100);
        const err = addEntry(acl, entry, run === 'add-ace' ? args.seq : undefined);
        if (err) res.lines.push(err);
        else res.events.push({type: 'ace', acl: name});
        break;
      }
      case 'no-numbered': {
        const name = String(args.num);
        if (cfg.acls[name]) { delete cfg.acls[name]; cfg.order = cfg.order.filter(n => n !== name); res.events.push({type: 'acl-deleted', acl: name}); }
        break;
      }
      case 'no-named': {
        const name = args.acl;
        if (!cfg.acls[name]) { res.lines.push(`% Access list ${name} does not exist`); break; }
        delete cfg.acls[name]; cfg.order = cfg.order.filter(n => n !== name); res.events.push({type: 'acl-deleted', acl: name});
        break;
      }
      case 'no-seq': {
        const acl = cfg.acls[s.ctx]; const before = acl.entries.length;
        acl.entries = acl.entries.filter(e => e.seq !== args.seq);
        if (acl.entries.length === before) res.lines.push(`% Sequence number ${args.seq} does not exist`);
        break;
      }
      case 'no-ace': {
        const acl = cfg.acls[s.ctx]; const t = aceText(args.entry, acl.type);
        acl.entries = acl.entries.filter(e => e.action === 'remark' || aceText(e, acl.type) !== t);
        break;
      }
      case 'group': {
        const dir = args.dir || 'in';
        cfg.ifaces[s.ctx][dir] = args.acl; res.events.push({type: 'applied', iface: s.ctx, dir, acl: args.acl});
        break;
      }
      case 'no-group': {
        cfg.ifaces[s.ctx][args.dir || 'in'] = null; break;
      }
      case 'shut': if (!cfg.ifaces[s.ctx].shutdown) { cfg.ifaces[s.ctx].shutdown = true; res.lines.push(syslog(lab, `%LINK-5-CHANGED: Interface ${s.ctx}, changed state to administratively down`), syslog(lab, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${s.ctx}, changed state to down`)); } break;
      case 'no-shut': if (cfg.ifaces[s.ctx].shutdown) { cfg.ifaces[s.ctx].shutdown = false; res.lines.push(syslog(lab, `%LINK-3-UPDOWN: Interface ${s.ctx}, changed state to up`), syslog(lab, `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${s.ctx}, changed state to up`)); } break;
      case 'describe': cfg.ifaces[s.ctx].desc = line.slice(args.line.from).trim().slice(0, 240); break;
      default: res.lines.push('% Incomplete command.');
    }
  }
  function save(lab, res) { lab.startup = stripCounters(lab.running); res.lines.push('Building configuration...', '[OK]'); res.events.push({type: 'saved'}); }
  function confirmReload(lab, mins, res) {
    lab.pending = {kind: 'reload', prompt: mins ? '' : 'Proceed with reload? [confirm]', mins};
    if (mins) { res.lines.push(`Reload scheduled in ${mins} minutes by admin on ${lab.session.kind === 'console' ? 'console' : M(lab).vty}`); lab.pending.prompt = 'Proceed with reload? [confirm]'; }
  }
  function answerPending(lab, ans, res) {
    const p = lab.pending; lab.pending = null;
    const a = ans.toLowerCase();
    if (p.kind === 'copy') {
      if (ans && ans !== 'startup-config') { res.lines.push('%Error opening ' + ans + ' (Permission denied)'); return; }
      save(lab, res); return;
    }
    if (p.kind === 'save') {
      if (/^y(es?)?$/.test(a)) { save(lab, res); res.events.push({type: 'saved-before-reload'}); }
      else if (!/^no?$/.test(a)) { res.lines.push('% Please answer \'yes\' or \'no\'.'); lab.pending = p; return; }
      confirmReload(lab, p.mins, res); return;
    }
    if (p.kind === 'reload') {
      if (a && !/^y(es?)?$/.test(a)) { if (p.mins) res.lines.push('', '***', '*** --- SHUTDOWN ABORTED ---', '***'); return; }
      if (p.mins) {
        lab.reload = {minutes: p.mins, by: lab.session.kind === 'console' ? 'console' : M(lab).vty};
        lab.safetyNet = true;
        res.events.push({type: 'reload-scheduled', minutes: p.mins});
        syslog(lab, `%SYS-5-SCHEDULED_RELOAD: Reload requested for ${p.mins} minutes from now`);
      } else res.events.push({type: 'reboot', minutes: 3});
    }
  }
  function abortPending(lab) { const had = !!lab.pending; lab.pending = null; return had; }

  /* After each command: is the admin's own session still alive? */
  function after(lab, res) {
    const reboot = res.events.find(e => e.type === 'reboot');
    if (reboot) { lab.lastKind = lab.session.kind; reloadNow(lab, reboot.minutes, res); return; }
    if (lab.session.kind !== 'ssh') return;
    const adminFlow = M(lab).flows.find(f => f.admin);
    const v = evaluate(lab.running, adminFlow);
    if (!v.permit) {
      lab.locked = {cause: v.down ? 'shutdown' : (v.steps[v.steps.length - 1] || {}).rule === 'implicit' ? 'implicit' : 'explicit', verdict: v, at: lab.minutes, snapshot: snapshotBroken(lab)};
      lab.lockouts++;
      lab.session = {kind: 'none', mode: 'user', ctx: null, monitor: false};
      lab.pending = null;
      res.events.push({type: 'lockout', cause: lab.locked.cause});
    }
  }
  function snapshotBroken(lab) { return flowStatus(lab).filter(f => !f.ok && f.flow.expect === 'permit').map(f => f.flow.label); }
  function reloadNow(lab, minutes, res) {
    lab.running = clone(lab.startup);
    lab.reload = null; lab.minutes += minutes; lab.downtime += minutes;
    lab.implicit = {};
    lab.session = {kind: 'none', mode: 'user', ctx: null, monitor: false};
    if (res) res.events.push({type: 'rebooted'});
  }

  /* Recovery after a lockout. */
  function recover(lab, how) {
    const m = M(lab);
    if (how === 'reload' && lab.reload) {
      const mins = lab.reload.minutes;
      reloadNow(lab, mins);
      syslog(lab, '%SYS-5-RELOAD: Reload requested by admin. Reload Reason: Reload Command.');
      syslog(lab, '%SYS-5-RESTART: System restarted --');
      lab.locked = null;
      connect(lab, 'ssh');
      return {minutes: mins, how};
    }
    lab.minutes += m.console.minutes; lab.downtime += m.console.minutes;
    lab.locked = null;
    connect(lab, 'console');
    return {minutes: m.console.minutes, how: 'console'};
  }
  function connect(lab, kind) { lab.session = {kind, mode: 'user', ctx: null, monitor: kind === 'console'}; lab.pending = null; }
  function banner(lab, kind) {
    const m = M(lab);
    if (kind === 'console') return ['', 'Press RETURN to get started.', '', '', '*** Authorized access only. Harborview Clinic network equipment. ***', ''];
    return [`$ ssh admin@${m.sshTo}`, `Authenticated to ${m.sshTo} ([${m.sshTo}]:22) using "publickey".`, '', '*** Authorized access only. Harborview Clinic network equipment. ***', ''];
  }
  /* Recovering a session that was closed with exit (no outage). */
  function reconnect(lab) { if (lab.locked) return false; connect(lab, lab.lastKind === 'console' ? 'console' : 'ssh'); return true; }

  /* ---------------- simulated traffic ---------------- */
  function flowStatus(lab, cfg) {
    return M(lab).flows.map(f => { const v = evaluate(cfg || lab.running, f); return {flow: f, verdict: v, ok: (v.permit ? 'permit' : 'deny') === f.expect}; });
  }
  function tick(lab, scale) {
    const k = scale || 1, logs = [];
    lab.ticks = (lab.ticks || 0) + 1;
    M(lab).flows.forEach(f => {
      const v = evaluate(lab.running, f);
      const n = Math.max(1, Math.round(f.rate * k * (0.7 + ((lab.ticks * 7 + f.rate) % 7) / 10)));
      v.steps.forEach(st => {
        if (st.entry) {
          st.entry.matches += n;
          if (st.log && st.entry.action) {
            const key = f.id + ':' + st.acl + ':' + st.rule;
            const seen = lab.logSeen[key] || 0;
            if (!seen || lab.ticks - seen >= 5) {
              lab.logSeen[key] = lab.ticks;
              logs.push(syslog(lab, `%SEC-6-IPACCESSLOGP: list ${st.acl} ${st.entry.action === 'deny' ? 'denied' : 'permitted'} ${f.proto} ${f.src}(${f.sport || 51544}) -> ${f.dst}(${f.dport}), ${n} packet${n === 1 ? '' : 's'}`));
            }
          }
        } else if (st.rule === 'implicit') lab.implicit[st.acl] = (lab.implicit[st.acl] || 0) + n;
      });
    });
    return {logs: lab.session.monitor && lab.session.kind !== 'none' ? logs : [], all: logs};
  }

  /* ---------------- mission checks ---------------- */
  function checks(lab) {
    const m = M(lab), st = flowStatus(lab);
    const flowsOk = st.every(f => f.ok);
    const savedOk = flowStatus(lab, lab.startup).every(f => f.ok) && !unsaved(lab);
    const list = [{id: 'flows', label: `Traffic matches the ticket (${st.filter(f => f.ok).length}/${st.length})`, ok: flowsOk}];
    if (m.extraChecks) list.push(...m.extraChecks(lab));
    list.push({id: 'saved', label: 'Change saved to startup-config', ok: flowsOk && savedOk});
    list.push({id: 'reload', label: lab.reload ? `Scheduled reload cancelled (reload in ${lab.reload.minutes} is pending)` : 'No surprise reload pending', ok: !lab.reload, warn: !!lab.reload});
    list.push({id: 'session', label: 'You can still manage the firewall over SSH', ok: lab.session.kind === 'ssh' || (lab.session.kind === 'console' && evaluate(lab.running, m.flows.find(f => f.admin)).permit)});
    return list;
  }
  function isComplete(lab) { return checks(lab).every(c => c.ok); }

  /* Observations the coach can offer without giving away the lockout. */
  function insights(lab) {
    const out = [];
    Object.values(lab.running.acls).forEach(acl => {
      const real = acl.entries.filter(e => e.action !== 'remark');
      real.forEach((e, k) => {
        const catchAll = e.src.wild === ALL && (acl.type === 'standard' || (e.proto === 'ip' && e.dst.wild === ALL));
        if (catchAll && k < real.length - 1) out.push({id: `shadow-${acl.name}-${e.seq}`, text: `In ${acl.name}, line ${e.seq} matches every packet, so line ${real[k + 1].seq} and everything below it can never match. Order matters.`});
      });
    });
    return out;
  }

  /* ---------------- saved progress ---------------- */
  function recordProgress(raw, status) {
    const p = raw && raw.version === 1 && typeof raw === 'object' && !Array.isArray(raw) ? {...raw} : {version: 1};
    // A lab-first visit must create a record the site's progress view accepts.
    for (const key of ['completed', 'known', 'labs', 'quizzes']) {
      if (!Array.isArray(p[key])) p[key] = [];
    }
    const missions = p.missions && typeof p.missions === 'object' && !Array.isArray(p.missions) ? {...p.missions} : {};
    if (['started', 'complete'].includes(status)) missions['firewall-lockout'] = missions['firewall-lockout'] === 'complete' ? 'complete' : status;
    p.missions = missions;
    return p;
  }
  function cleanSave(raw) {
    const out = {version: 1, done: {}, best: {}};
    if (!raw || typeof raw !== 'object' || raw.version !== 1) return out;
    MISSIONS.forEach(m => {
      if (raw.done && raw.done[m.id] === true) out.done[m.id] = true;
      const b = raw.best && raw.best[m.id];
      if (b && typeof b === 'object') out.best[m.id] = {downtime: Math.max(0, Math.min(999, +b.downtime || 0)), lockouts: Math.max(0, Math.min(99, +b.lockouts || 0)), safetyNet: b.safetyNet === true};
    });
    return out;
  }

  return {MISSIONS, missionById, createLab, prompt, exec, help, complete, abortPending, recover, reconnect, connect, banner, tick, flowStatus, evaluate, checks, isComplete, insights, unsaved, showAcls, recordProgress, cleanSave, aceShow, fmtAddr, SHORT, ipToInt, intToIp, parseAce, tokenize};
});
