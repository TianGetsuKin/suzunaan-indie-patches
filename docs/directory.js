'use strict';

const search = document.querySelector('#search');
const statusFilter = document.querySelector('#status');
const timeFilter = document.querySelector('#timing');
const count = document.querySelector('#count');
const empty = document.querySelector('#empty');
const reset = document.querySelector('#reset');
const picks = document.querySelector('#picks');
const buttons = [...picks.querySelectorAll('[data-pick]')];
const publishers = new Set(buttons.filter(b => b.hasAttribute('data-publisher')).map(b => b.dataset.pick));
const normalize = value => value.normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu, '');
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
let picked = buttons.find(b => encodeURIComponent(b.dataset.pick) === location.hash.slice(1))?.dataset.pick || '';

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
  const wanted = normalize(picked);
  let shown = 0, resources = 0;
  for (const entry of entries) {
    let matches = 0;
    for (const item of entry.projects) {
      const selected = !picked || (picked === 'feel' ? item.source === picked
        : publishers.has(picked) ? item.publishers.includes(picked) : item.search.includes(wanted));
      const visible = selected && matchesTime(item, timeFilter.value)
        && (!statusFilter.value || item.status === statusFilter.value)
        && (edition ? entry.element.id === edition : words.every(word => item.search.includes(word)));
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
  for (const button of buttons) {
    button.setAttribute('aria-pressed', String(button.dataset.pick === picked));
  }
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    picked = picked === button.dataset.pick ? '' : button.dataset.pick;
    filter();
  });
}
reset.addEventListener('click', () => {
  picked = search.value = statusFilter.value = timeFilter.value = '';
  filter();
});
picks.hidden = false;
search.addEventListener('input', filter);
statusFilter.addEventListener('change', filter);
timeFilter.addEventListener('change', filter);
filter();
