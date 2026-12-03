/* A deterministic, fictional network. This module never makes network requests. */
export const ID = 'packet-journey';
export const PROGRESS_KEY = 'mycybertutor.progress.v1';
export const SAVE_KEY = 'mycybertutor.packet-journey.v1';
export const NODES = ['laptop', 'router', 'internet', 'dns', 'website'];
export const LESSONS = [
  { title: 'How DNS works', url: '/lessons/how-dns-works/' },
  { title: 'HTTPS and TLS', url: '/lessons/https-and-tls/' },
  { title: 'Understanding firewall rules', url: '/lessons/understanding-firewall-rules/' }
];
export const LEARN = [
  { title: 'One click. A whole conversation.', label: 'Ready to explore', node: 'laptop', path: [], text: 'Leo wants to open fieldnotes.example. Send a request, then follow four steps from a name to a page.', detail: 'A packet is a small unit of data traveling across a network. The glowing parcel stands for several packets, not just one.' },
  { title: 'First, find the address.', label: '01 / Resolve the name', node: 'dns', path: ['laptop','router','internet','dns','internet','router','laptop'], text: 'The Domain Name System (DNS) resolver looks up fieldnotes.example and returns an Internet Protocol (IP) address: 203.0.113.20.', detail: 'Think of the name as a contact and the IP address as where to reach it. A DNS answer helps locate a server; it does not prove the site is trustworthy.' },
  { title: 'Knock on the right door.', label: '02 / Make a connection', node: 'router', path: ['laptop','router','internet','website','internet','router','laptop'], text: 'The laptop starts a Transmission Control Protocol (TCP) connection to the website’s port 443. Our firewall allows this specific connection.', detail: 'An IP address identifies the destination; a port identifies a service there. A firewall checks traffic against rules. It is not automatically a sign that traffic is good or bad.' },
  { title: 'Protect the conversation.', label: '03 / Agree on protection', node: 'website', path: ['laptop','router','internet','website','internet','router','laptop'], text: 'Transport Layer Security (TLS) checks the server’s certificate for the requested name and establishes keys to protect the connection.', detail: 'HTTPS protects the content in transit against reading and undetected changes. It does not make a dishonest website honest. The devices still need addresses to deliver the packets.' },
  { title: 'The page makes it home.', label: '04 / Request and reply', node: 'laptop', path: ['laptop','router','internet','website','internet','router','laptop'], text: 'The browser sends an encrypted HTTPS request. The server replies with page data, and the browser puts it together.', detail: 'Name → address → connection → protected content. Now it’s your turn to find where a request gets stuck.' }
];
export const CASES = [
  {
    title: 'The silent laptop',
    brief: 'Leo opens Field Notes, but nothing loads on his laptop.',
    confirmation: 'The request left the laptop and the website replied.'
  },
  {
    title: 'The wrong door',
    brief: 'The cable is connected. Leo still cannot open the secure website.',
    confirmation: 'The website replied over HTTPS with access limited to the requested service.'
  },
  {
    title: 'A name with nowhere to go',
    brief: 'Leo can reach the network gateway, but his browser cannot find Field Notes by name.',
    confirmation: 'The resolver found the website’s address and the page loaded.'
  },
  {
    title: 'The wrong tunnel',
    brief: 'Public websites work. The private team portal will not open on Leo’s laptop.',
    confirmation: 'The work tunnel and company DNS brought the private portal within reach.'
  },
  {
    title: 'Connected is not the same as reachable',
    brief: 'The work VPN is connected and the portal name resolves. Leo still cannot load the portal.',
    confirmation: 'The portal is reachable through the work tunnel with a rule limited to its HTTPS service.'
  }
];
export function fresh() {
  return { version: 3, dns: 'auto', vpn: 'off', route: 'work', mode: 'learn', learn: 0, level: 0, solved: [], link: false, port: '443', scope: 'website', inspected: [], selectedNode: 'laptop', inspectedSinceTest: false, lastTest: null, trace: null, attempts: 0 };
}
const settingOptions = {
  link: [false, true],
  port: ['80', '443', 'all'],
  scope: ['website', 'any'],
  dns: ['auto', 'unavailable', 'company'],
  vpn: ['off', 'personal', 'work'],
  route: ['public', 'work']
};
const settingKeys = Object.keys(settingOptions);
const testSnapshot = ({level, link, port, scope, dns, vpn, route}) => ({level, link, port, scope, dns, vpn, route});
function validSnapshot(value, level) {
  return value && value.level === level && settingKeys.every(key => settingOptions[key].includes(value[key]));
}

const repairTarget = {
  link: {node: 'laptop', setting: 'link'},
  port: {node: 'router', setting: 'rule'},
  broad: {node: 'router', setting: 'rule'},
  dns: {node: 'dns', setting: 'dns'},
  vpn: {node: 'laptop', setting: 'vpn'},
  route: {node: 'router', setting: 'route'}
};
export function guideStep(s) {
  const target = repairTarget[s.trace?.outcome] || {node: null, setting: null};
  if (!s.lastTest) return {phase: 'test', ...target};
  if (settingKeys.some(key => s[key] !== s.lastTest[key])) return {phase: 'retest', ...target};
  if (s.trace.outcome === 'success') return {phase: s.solved.includes(s.level) ? 'verified' : 'test', ...target};
  const inspectedTarget = s.inspectedSinceTest && s.selectedNode === target.node;
  return {phase: inspectedTarget ? 'edit' : 'inspect', ...target};
}
export function normalize(raw) {
  const s = fresh();
  if (!raw || ![1,2,3].includes(raw.version) || typeof raw !== 'object' || Array.isArray(raw)) return s;
  s.solved = [];
  for(let i=0;i<CASES.length;i++){if(Array.isArray(raw.solved)&&raw.solved.includes(i))s.solved.push(i);else break;}
  s.level = Number.isInteger(raw.level) ? Math.max(0,Math.min(CASES.length-1,s.solved.length,raw.level)) : 0;
  s.mode = raw.mode==='recap' && s.solved.length===CASES.length ? 'recap' : raw.mode==='try'?'try':'learn';
  s.dns=['auto','unavailable','company'].includes(raw.dns)?raw.dns:'auto';
  s.vpn=['off','personal','work'].includes(raw.vpn)?raw.vpn:'off';
  s.route=raw.route==='public'?'public':'work';
  // Previous two-level completion remains earned; resume at the new DNS case.
  const enteringNewCase = raw.version === 1 && s.solved.length === 2;
  if(enteringNewCase){s.level=2;s.mode='try';s.dns='unavailable';}
  s.learn = Number.isInteger(raw.learn) ? Math.max(0, Math.min(4, raw.learn)) : 0;
  s.link = raw.link === true;
  s.port = ['80','443','all'].includes(raw.port) ? raw.port : (s.level ? '80' : '443');
  s.scope = raw.scope === 'any' ? 'any' : 'website';
  s.inspected = Array.isArray(raw.inspected) ? NODES.filter(id => raw.inspected.includes(id)) : [];
  s.attempts = Number.isInteger(raw.attempts) ? Math.max(0, Math.min(999, raw.attempts)) : 0;
  if (raw.version === 3) {
    s.selectedNode = NODES.includes(raw.selectedNode) ? raw.selectedNode : 'laptop';
    if (validSnapshot(raw.lastTest, s.level)) {
      s.lastTest = testSnapshot(raw.lastTest);
      s.inspectedSinceTest = raw.inspectedSinceTest === true && s.inspected.includes(s.selectedNode);
    }
  } else if (!enteringNewCase && raw.trace && s.mode !== 'learn') {
    // Older saves cleared the trace whenever settings changed.
    s.lastTest = testSnapshot(s);
  }
  // Derive every displayed observation anew from the settings used for that request.
  if (s.lastTest) s.trace = diagnose(s.lastTest);
  return s;
}
export function diagnose(s) {
  const rows = [];
  const add = (node, title, detail, tone = 'ok') => rows.push({node,title,detail,tone});
  if (!s.link) {
    add('laptop','Link down','The Ethernet cable is disconnected. No request left the laptop.','blocked');
    return {outcome:'link', title:'Stopped before the first hop.', rows, path: ['laptop']};
  }
  add('laptop','Local link up','Laptop → router. The wired connection is available.');
  const privateSite=s.level>=3;
  const stop=(outcome,title,node,detail,path)=>{add(node,title,detail,'blocked');return {outcome,title,rows,path};};
  if(privateSite){
    add('internet','Public connectivity available','The gateway and a separately permitted public control website respond. This is a private-access investigation.');
    if(s.vpn!=='work')return stop('vpn','No work tunnel','laptop',s.vpn==='personal'?'Personal VPN connected, but it has no route into the company network. Use the approved Work profile.':'Work VPN disconnected. The portal is reachable only through the approved work tunnel.',['laptop','router','internet']);
    add('internet','Work VPN established','The approved profile authenticated successfully in this simulation. A Virtual Private Network (VPN) protects traffic between this laptop and the work gateway.');
  }
  if(s.dns==='unavailable')return stop('dns','DNS resolver timed out','dns','The retired manual resolver 192.0.2.53 does not respond. '+(privateSite?'The work network supplies company DNS for private names.':'Network handoff: use automatic DNS on this public network.'),['laptop','router','internet','dns']);
  if(privateSite&&s.dns!=='company')return stop('dns','Private name not found','dns','The public resolver cannot resolve portal.team.example. The Work profile supplies company DNS for private names.',['laptop','router','internet','dns']);
  if(!privateSite&&s.dns==='company')return stop('dns','Company DNS unreachable','dns','Company DNS requires the work tunnel. This public-network task uses automatic DNS.',['laptop','router','internet','dns']);
  add('dns','DNS answer received',privateSite?'portal.team.example → 10.20.0.20. Company DNS resolved the private name.':'fieldnotes.example → 203.0.113.20. Name resolution worked.');
  if(privateSite&&s.route!=='work')return stop('route','Private traffic took the public route','router','10.20.0.20 is a private company destination. Send this destination through the approved work tunnel; leave unrelated public traffic on its existing route.',['laptop','router','internet']);
  if(privateSite)add('router','Private route through Work VPN','Traffic for 10.20.0.20 follows the tunnel to the company network.');
  if (s.port !== '443' && s.port !== 'all') {
    add('router','TCP 443 blocked','The website rule allows TCP 80. This request needs destination port 443.','blocked');
    return {outcome:'port', title:'The name resolves. The connection stops.', rows, path:['laptop','router','internet','dns','internet','router','laptop','router']};
  }
  add('router','TCP 443 allowed','An outbound connection to the website can pass. Reply traffic is allowed for this established connection.');
  add('website','TLS established','The certificate matches the requested name. The connection is protected.');
  add('laptop','HTTPS response: 200 OK','Page data received. The requested site is reachable.');
  const wide = s.port === 'all' || s.scope === 'any';
  if (wide) add('router','Rule is broader than needed','The page loads, but this task only needs TCP 443 to the requested website. Narrow the rule, then test again.','caution');
  return {outcome:wide?'broad':'success', title:wide?'Connected. Now narrow the access.':'Delivered. A working, scoped connection.', rows, path:['laptop','router','internet','dns','internet','router','laptop','router','internet','website','internet','router','laptop']};
}
export function step(s, action, value) {
  if (action === 'learn') return {...s,mode:'learn'};
  if (action === 'learn-next') return {...s,learn:Math.min(4,s.learn+1)};
  if (action === 'try') return {...s,mode:'try'};
  if (action === 'recap') return s.solved.length === CASES.length ? {...s,mode:'recap'} : s;
  if (action === 'inspect' && NODES.includes(value)) {
    const inspected = [...new Set([...s.inspected, value])];
    return s.mode === 'try' ? {...s, inspected, selectedNode: value, inspectedSinceTest: Boolean(s.lastTest)} : {...s, inspected};
  }
  if (s.mode !== 'try') return s;
  if (action === 'network' || action === 'rule' || action === 'link') {
    const keys = action === 'network' ? ['dns','vpn','route'] : action === 'rule' ? ['port','scope'] : ['link'];
    const changes = action === 'link' ? {link: value} : value;
    if (!changes || !keys.every(key => settingOptions[key].includes(changes[key]))) return s;
    if (keys.every(key => changes[key] === s[key])) return s;
    return {...s, ...Object.fromEntries(keys.map(key => [key, changes[key]]))};
  }
  if (action === 'test') {
    const trace=diagnose(s);
    const solved=trace.outcome==='success' ? [...new Set([...s.solved,s.level])].sort() : s.solved;
    return {...s,trace,solved,lastTest:testSnapshot(s),inspectedSinceTest:false,attempts:Math.min(999,s.attempts+1)};
  }
  if (action === 'next' && guideStep(s).phase === 'verified') {
    if(s.level===CASES.length-1)return {...s,mode:'recap'};
    const level=s.level+1;return {...s,level,link:true,port:level===1||level===4?'80':'443',scope:level===4?'any':'website',dns:level===2?'unavailable':level===4?'company':'auto',vpn:level===3?'personal':level===4?'work':'off',route:level===4?'public':'work',inspected:[],selectedNode:'laptop',inspectedSinceTest:false,lastTest:null,trace:null};
  }
  return s;
}
export function recordProgress(raw,status) {
  if (raw && raw.version !== 1) return null; // Preserve unknown future formats.
  const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? {...raw} : {version:1,completed:[],knownCards:[],scenarios:{},quizzes:[]};
  p.missions = p.missions && typeof p.missions === 'object' && !Array.isArray(p.missions) ? {...p.missions} : {};
  if (['started','complete'].includes(status)) p.missions[ID] = p.missions[ID] === 'complete' ? 'complete' : status;
  return p;
}
