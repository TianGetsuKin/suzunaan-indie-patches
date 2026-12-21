'use strict';

const search = document.querySelector('#search');
const statusFilter = document.querySelector('#status');
const timeFilter = document.querySelector('#timing');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const reset = document.querySelector('#reset');
const picks = document.querySelector('#picks');
const expand = document.querySelector('#expand');
const more = document.querySelector('#more-picks');
const selection = document.querySelector('.selected-author');
const removePick = document.querySelector('#remove-pick');
const authorHome = document.querySelector('#author-home');
const buttons = [...picks.querySelectorAll('[data-pick]')];
const normalize = value => value.normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu, '');
const shortcuts = new Map();
for (const button of buttons) {
  const keys = [button.dataset.pick, button.textContent, ...(button.dataset.aliases || '').split(' ')];
  for (const key of keys.filter(Boolean)) shortcuts.set(normalize(key), button.dataset.pick);
}
const homepages = new Map([...document.querySelectorAll('footer li a')].map(a => [a.dataset.author || a.textContent, a.href]));
const entries = Array.from(document.querySelectorAll('.entry'), element => ({
  element,
  projects: Array.from(element.querySelectorAll('.project'), project => ({
    project,
    search: normalize(element.dataset.search + ' ' + project.dataset.search),
    status: project.dataset.status,
    timing: project.dataset.timing,
    match: project.dataset.match,
    target: project.hasAttribute('data-target'),
    source: project.dataset.index,
    publishers: JSON.parse(project.dataset.publishers || '[]'),
  })),
}));
function hashPick() {
  try {
    return shortcuts.get(normalize(decodeURIComponent(location.hash.slice(1)))) || '';
  } catch { return ''; }
}
let picked = '';

function credited(item, key) {
  return key === 'feel' ? item.source === key : item.publishers.includes(key);
}

function togglePanel(open) {
  more.hidden = !open;
  expand.setAttribute('aria-expanded', String(open));
  expand.textContent = open ? '收起' : '更多作者';
}

// A store URL or a complete identifier selects a specific edition. Do not
// match another edition just because it mentions the same ID in a note.
const editions = new Set(entries.map(entry => entry.element.id));
function editionKey(query) {
  const value = query.trim().normalize('NFKC');
  const match = value.match(/^(?:(?:https?:\/\/)?(?:store\.steampowered\.com|steamcommunity\.com)\/(?:news\/)?app\/|steam:\/\/(?:run|rungameid)\/)(\d+)(?:[/?#]|$)/i)
    || value.match(/^(?:steam\s*[:#]\s*|(?:steam\s*)?app\s*id\s*[:#]?\s*)(\d+)$/i);
  if (match) return 'steam:' + match[1];
  if (/^\d+$/.test(value) && editions.has('steam:' + value)) return 'steam:' + value;
  const epic = value.match(/^(?:https?:\/\/)?store\.epicgames\.com\/(?:[a-z-]+\/)?p\/([a-z0-9-]+)(?:[/?#]|$)/i);
  return epic ? 'epic:' + epic[1].toLowerCase() : '';
}

function matchesTime(item, value) {
  if (value === 'target') return item.target;
  if (value === 'match') return item.match === 'true';
  if (value === 'mismatch') return item.match === 'false';
  return !value || item.timing === value;
}

function filter() {
  const edition = editionKey(search.value);
  const words = search.value.trim().split(/\s+/).map(normalize).filter(Boolean);
  // Exact author names behave like the shortcuts. Longer free text also searches notes.
  const named = shortcuts.get(normalize(search.value));
  let shown = 0, resources = 0;
  for (const entry of entries) {
    let matches = 0;
    for (const item of entry.projects) {
      const selected = !picked || credited(item, picked);
      const visible = selected && matchesTime(item, timeFilter.value)
        && (!statusFilter.value || item.status === statusFilter.value)
        && (edition ? entry.element.id === edition : named ? credited(item, named)
          : words.every(word => item.search.includes(word)));
      item.project.hidden = !visible;
      if (visible) matches++;
    }
    entry.element.hidden = !matches;
    if (matches) shown++;
    resources += matches;
  }
  count.textContent = shown + ' / ' + entries.length + ' 款 · ' + resources + ' 条记录';
  empty.hidden = shown > 0;
  reset.hidden = !(picked || statusFilter.value || timeFilter.value || search.value);
  const active = buttons.find(b => b.dataset.pick === picked);
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === active));
  const label = active?.textContent || '';
  const homepage = homepages.get(label);
  removePick.hidden = !active || !more.contains(active);
  removePick.textContent = label + ' ×';
  removePick.setAttribute('aria-label', '取消筛选 ' + label);
  authorHome.hidden = !homepage;
  if (homepage) {
    authorHome.href = homepage;
    authorHome.textContent = removePick.hidden ? label + ' 的更多作品 ↗' : '更多作品 ↗';
  }
  selection.hidden = removePick.hidden && authorHome.hidden;
}

function selectPick(key) {
  const previous = hashPick();
  picked = key;
  togglePanel(false);
  filter();
  // Store only the author, never a pasted search URL or other free text.
  if (picked || previous || location.hash === '#authors') {
    const link = new URL(location.href);
    link.hash = picked || '';
    history.replaceState(history.state, '', link);
  }
}

function closePanel() {
  if (location.hash === '#authors') selectPick('');
  else togglePanel(false);
  expand.focus({preventScroll:true});
}
expand.addEventListener('click', () => more.hidden ? togglePanel(true) : closePanel());
more.addEventListener('keydown', event => {
  if (event.key === 'Escape') closePanel();
});
for (const button of buttons) {
  button.addEventListener('click', () => {
    const nested = more.contains(button);
    selectPick(picked === button.dataset.pick ? '' : button.dataset.pick);
    if (nested) expand.focus({preventScroll:true});
  });
}
removePick.addEventListener('click', () => {
  selectPick('');
  expand.focus({preventScroll:true});
});
reset.addEventListener('click', () => {
  search.value = statusFilter.value = timeFilter.value = '';
  selectPick('');
});
function readLocation() {
  picked = hashPick();
  togglePanel(location.hash === '#authors');
  filter();
}
window.addEventListener('hashchange', readLocation);
picks.hidden = false;
search.addEventListener('input', filter);
statusFilter.addEventListener('change', filter);
timeFilter.addEventListener('change', filter);
readLocation();
