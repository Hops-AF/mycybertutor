import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const {css, html} = JSON.parse(input);
const criticalMarkup = html.split('<section id="continue-learning"', 1)[0];
const classes = new Set(['open', 'is-seen', ...Array.from(criticalMarkup.matchAll(/\bclass="([^"]+)"/g))
  .flatMap(match => match[1].split(/\s+/))]);
const ids = new Set(Array.from(criticalMarkup.matchAll(/\bid="([^"]+)"/g), match => match[1]));
const otherSurfaces = new Set(['field-shorts', 'field-activity', 'career-page', 'career-masthead']);

function matches(selector, includesToken) {
  return selector.nodes.every(node => {
    if (node.type === 'class' || node.type === 'id') return includesToken(node);
    if (node.type === 'pseudo' && [':is', ':where', ':has'].includes(node.value)) {
      return node.nodes.some(branch => matches(branch, includesToken));
    }
    return true;
  });
}

function filterRules(sheet, includesToken) {
  sheet.walkRules(rule => {
    if (rule.parent.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return;
    const group = selectorParser().astSync(rule.selector);
    for (const selector of [...group.nodes]) {
      if (!matches(selector, includesToken)) selector.remove();
    }
    if (group.nodes.length) rule.selector = group.toString();
    else rule.remove();
  });
  sheet.walkAtRules(rule => {
    if (rule.nodes?.length === 0) rule.remove();
  });
}

const full = postcss.parse(css);
filterRules(full, token => token.type !== 'class' || !otherSurfaces.has(token.value));

const critical = full.clone();
filterRules(critical, token => (token.type === 'class' ? classes : ids).has(token.value));
const keyframes = [];
critical.walkAtRules(/keyframes$/i, rule => {
  keyframes.push({rule:rule.clone(), parent:rule.parent});
  rule.remove();
});
const criticalDeclarations = critical.toString();
for (const {rule, parent} of keyframes) {
  if (criticalDeclarations.includes(rule.params)) parent.append(rule);
}

process.stdout.write(JSON.stringify({full:full.toString(), critical:critical.toString()}));
