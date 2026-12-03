const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {test} = require('node:test');
const vm = require('node:vm');

const dist = join(__dirname, '..', 'dist');
const read = path => readFileSync(join(dist, path), 'utf8');

function lessonList() {
  return {
    children: [],
    append(node) {
      const previous = node.parentElement;
      if (previous) previous.children.splice(previous.children.indexOf(node), 1);
      this.children.push(node);
      node.parentElement = this;
    },
    replaceChildren(...nodes) {
      for (const node of this.children) node.parentElement = null;
      this.children = [];
      for (const node of nodes) this.append(node);
    },
  };
}

test('catalog ranks lessons for everyday search terms and restores browsing when cleared', () => {
  const window = new EventTarget();
  window.location = new URL('https://mycybertutor.test/lessons/?q=passkey');
  window.history = {state: null, replaceState(_state, _title, url) { window.location = new URL(url); }};
  const context = vm.createContext({window, URL, localStorage: {getItem: () => null}});
  vm.runInContext(read('assets/content.js'), context);
  const {lessons, paths} = window.MYCT_DATA;
  const html = read('lessons/index.html');
  const groups = paths.map(path => ({heading: {textContent: path.name}, list: lessonList(), querySelector() { return this.heading; }}));
  const groupByPath = new Map(paths.map((path, index) => [path.id, groups[index]]));
  const lessonByUrl = new Map(lessons.map(lesson => [lesson.url, lesson]));

  // Read search aliases from the generated page and title and group text from its curriculum.
  const decode = text => text.replaceAll('&#x27;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&');
  const items = [...html.matchAll(/<a\b[^>]*\bdata-directory-item\b[^>]*>/g)].map(([tag]) => {
    const href = tag.match(/\bhref="([^"]+)"/)[1];
    const lesson = lessonByUrl.get(href);
    const group = groupByPath.get(lesson.path);
    const nodes = {
      strong: {textContent: lesson.title},
      '[data-done]': {dataset: {done: lesson.id}},
      '.directory-summary': {},
    };
    const node = {
      href: new URL(href, 'https://mycybertutor.test').href,
      dataset: {directoryAliases: decode(tag.match(/\bdata-directory-aliases="([^"]+)"/)?.[1] || '')},
      querySelector: selector => nodes[selector],
      closest: () => group,
      setAttribute() {},
      removeAttribute() {},
    };
    group.list.append(node);
    return node;
  });
  assert.equal(items.length, lessons.length);
  const originalGroups = groups.map(group => [...group.list.children]);
  const search = Object.assign(new EventTarget(), {value: '', maxLength: 150, focus() {}});
  const results = lessonList();
  const count = {};
  const suggestions = {};
  const controls = {
    '[data-directory-search]': search,
    '[data-directory-results]': results,
    '[data-directory-count]': count,
    '[data-directory-suggestions]': suggestions,
    '[data-directory-topics]': {},
    '[data-directory-clear]': new EventTarget(),
    '[data-directory-tools]': {},
  };
  for (const selector of Object.keys(controls)) assert.ok(html.includes(selector.slice(1, -1)), selector);
  const lists = {'[data-directory-group]': groups, '[data-directory-item]': items, '[data-done]': []};
  context.document = {querySelector: selector => controls[selector], querySelectorAll: selector => lists[selector]};
  vm.runInContext(read('assets/catalog-navigation.js'), context);

  const enter = value => {
    search.value = value;
    search.dispatchEvent(new Event('input'));
  };
  assert.equal(search.value, 'passkey');
  assert.equal(new URL(results.children[0].href).pathname, '/lessons/passkeys-and-phishing-resistance/');
  const topics = controls['[data-directory-topics]'];
  assert.equal(topics.hidden, true);
  for (const [query, slug] of [
    ['phishing', 'recognize-and-avoid-phishing'],
    ['suspicious email', 'recognize-and-avoid-phishing'],
    ['wrong number', 'wrong-number-and-investment-scams'],
    ['locked out', 'protecting-recovery-codes'],
  ]) {
    enter(query);
    assert.equal(new URL(results.children[0]?.href).pathname, `/lessons/${slug}/`, query);
    assert.equal(results.hidden, false);
  }
  for (const {title, url} of lessons) {
    enter(title);
    assert.equal(new URL(results.children[0].href).pathname, url, title);
  }
  for (const node of items) {
    for (const alias of node.dataset.directoryAliases.split('|').filter(Boolean)) {
      enter(alias);
      assert.equal(results.children[0].href, node.href, alias);
    }
  }
  for (const short of JSON.parse(read('shorts/catalog.json'))) {
    enter(short.title);
    assert.equal(new URL(results.children[0].href).pathname, short.lessonUrl.split('#')[0], short.title);
  }
  enter('I got a phishing email');
  assert.equal(new URL(results.children[0].href).pathname, '/lessons/recognize-and-avoid-phishing/');
  assert.equal(window.location.searchParams.get('q'), 'I got a phishing email');
  window.location = new URL('https://mycybertutor.test/lessons/?q=wrong+number');
  window.dispatchEvent(new Event('popstate'));
  assert.equal(search.value, 'wrong number');
  enter('日本語');
  assert.equal(results.children.length, 0);
  enter('blueberry pancakes');
  assert.equal(results.hidden, true);
  assert.equal(results.children.length, 0);
  assert.equal(suggestions.hidden, false);
  assert.match(count.textContent, /No matching lessons/);

  controls['[data-directory-clear]'].dispatchEvent(new Event('click'));
  assert.equal(window.location.search, '');
  assert.equal(topics.hidden, false);
  assert.equal(count.textContent, `${lessons.length} lessons`);
  assert.equal(suggestions.hidden, true);
  assert.ok(groups.every(group => !group.hidden));
  assert.deepEqual(groups.map(group => group.list.children), originalGroups);
});
