const toc = document.querySelector('.toc');
const mobileToc = window.matchMedia('(max-width: 680px)');

function syncTocLayout() {
  toc.open = !mobileToc.matches;
}

mobileToc.addEventListener('change', syncTocLayout);
syncTocLayout();


toc.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-target]');
  if (!button) return;

  const target = document.getElementById(button.dataset.target);
  if (!target || target.closest('[hidden]')) return;

  if (mobileToc.matches) toc.open = false;
  const heading = target.matches('h2, h3, h4') ? target : target.querySelector('h2, h3, h4');
  const focusTarget = heading ?? target;
  focusTarget.tabIndex = -1;
  focusTarget.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
});

function syncReportView() {
  const priority = new URLSearchParams(location.search).get('view') === 'priority';

  const hiddenTargets = [
    'training-data-terms', 'model-estimates', 'horizon-series', 'olmo-series', 'rufus-series',
    'qwen-series', 'kimi-series', 'deepseek-series', 'glm-series', 'minimax-series',
    'stepfun-series', 'ripple-series',
  ];
  for (const id of hiddenTargets) {
    const target = document.getElementById(id);
    const section = target?.closest('section');
    if (section) section.hidden = priority;
    const item = toc.querySelector(`button[data-target="${id}"]`)?.closest('li');
    if (item) item.hidden = priority;
  }
}

window.addEventListener('popstate', syncReportView);
syncReportView();

const volumeNotesToggle = document.querySelector('.volume-notes-toggle');
if (volumeNotesToggle) {
  volumeNotesToggle.hidden = false;
  volumeNotesToggle.closest(".report-volumes").classList.add("volume-notes-ready");
  volumeNotesToggle.addEventListener('click', () => {
    const expanded = volumeNotesToggle.getAttribute('aria-expanded') === 'true';
    volumeNotesToggle.setAttribute('aria-expanded', String(!expanded));
    volumeNotesToggle.textContent = expanded ? '展开备注' : '收起备注';
    volumeNotesToggle.closest('.report-volumes').classList.toggle('volume-notes-open', !expanded);
  });
}

function initReportHighlights() {
  const main = document.getElementById('main-content');
  if (!main || !window.Highlight || !window.CSS?.highlights) return;

  const storageKey = `report-highlights:${location.pathname.replace(/\/index\.html$/, '/')}`;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'report-highlight-button';
  button.textContent = '高亮';
  button.hidden = true;
  document.body.append(button);

  const marked = new Highlight();
  CSS.highlights.set('report-saved-text', marked);
  let records = [];
  const activeRanges = new Map();
  let pending;
  let restoreFocus;
  let dragging = false;
  let dismissed;
  let pointerEnd;
  let refreshFrame;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (Array.isArray(saved)) records = saved.filter(record =>
      typeof record?.anchor === 'string' && Number.isInteger(record.offset) && record.offset >= 0 &&
      typeof record.text === 'string' && record.text.trim() &&
      typeof record.before === 'string' && typeof record.after === 'string');
  } catch {
    // Highlighting can still work for this page when storage is unavailable.
  }

  function findScope(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    for (let scope = element; scope && scope !== main; scope = scope.parentElement) {
      if (!scope.matches('section, article')) continue;
      if (scope.id) return scope;
      const headingId = scope.getAttribute('aria-labelledby');
      if (headingId && scope.contains(document.getElementById(headingId))) return scope;
    }
    return main;
  }

  function boundaryVisible(node) {
    const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
    return !element.closest('[hidden], script, style, button, input, textarea, select') &&
      element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible';
  }

  function rangeRects(range) {
    return [...range.getClientRects()].filter(rect => rect.width > 0 && rect.height > 0);
  }

  function describeRange(range) {
    const startScope = findScope(range.startContainer);
    const endScope = findScope(range.endContainer);
    const scope = startScope === endScope ? startScope : main;
    const prefix = document.createRange();
    prefix.selectNodeContents(scope);
    prefix.setEnd(range.startContainer, range.startOffset);
    const offset = prefix.toString().length;
    const text = range.toString();
    const source = scope.textContent;
    return {
      anchor: scope.id || scope.getAttribute('aria-labelledby'), offset, text,
      before: source.slice(Math.max(0, offset - 32), offset),
      after: source.slice(offset + text.length, offset + text.length + 32),
    };
  }

  function restoreRange(record) {
    const target = document.getElementById(record.anchor);
    if (!target || !main.contains(target)) return;
    const section = target.matches('section, article') ? null : target.closest('section, article');
    const scope = section?.getAttribute('aria-labelledby') === record.anchor ? section : target;
    const source = scope.textContent;
    const expected = record.before + record.text + record.after;
    let start = record.offset;
    if (start < record.before.length || !source.startsWith(expected, start - record.before.length)) {
      const match = source.indexOf(expected);
      if (match < 0 || source.indexOf(expected, match + 1) >= 0) return;
      start = match + record.before.length;
    }
    const end = start + record.text.length;
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let position = 0;
    let started = false;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const next = position + node.length;
      if (!started && next > start) {
        range.setStart(node, start - position);
        started = true;
      }
      if (started && next >= end) {
        range.setEnd(node, end - position);
        return range;
      }
      position = next;
    }
  }

  function rebuildHighlights() {
    marked.clear();
    activeRanges.clear();
    for (const record of records) {
      const range = restoreRange(record);
      if (!range) continue;
      marked.add(range);
      activeRanges.set(record, range);
    }
  }

  function overlap(a, b) {
    const aStart = a.cloneRange();
    const aEnd = a.cloneRange();
    const bStart = b.cloneRange();
    const bEnd = b.cloneRange();
    aStart.collapse(true);
    bStart.collapse(true);
    aEnd.collapse(false);
    bEnd.collapse(false);
    return aStart.compareBoundaryPoints(Range.START_TO_START, bEnd) < 0 &&
      bStart.compareBoundaryPoints(Range.START_TO_START, aEnd) < 0;
  }

  function currentSelection() {
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !main.contains(range.startContainer) || !main.contains(range.endContainer) ||
        !range.toString().trim() || !boundaryVisible(range.startContainer) || !boundaryVisible(range.endContainer)) return;
    const rects = rangeRects(range).filter(rect => rect.bottom > 0 && rect.top < window.innerHeight &&
      rect.right > 0 && rect.left < window.innerWidth);
    if (rects.length) return { range, rects };
  }

  function hideMenu(returnFocus = false) {
    const previous = restoreFocus;
    restoreFocus = null;
    pending = null;
    button.hidden = true;
    if (returnFocus && previous?.isConnected) previous.focus({ preventScroll: true });
  }

  function showMenu(range, x, y) {
    const matches = [...activeRanges].filter(([, markedRange]) => overlap(range, markedRange)).map(([record]) => record);
    pending = { range: range.cloneRange(), matches };
    button.textContent = matches.length ? '取消高亮' : '高亮';
    button.hidden = false;
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0;
    const top = viewport?.offsetTop ?? 0;
    const right = left + (viewport?.width ?? document.documentElement.clientWidth);
    const bottom = top + (viewport?.height ?? window.innerHeight);
    button.style.left = `${Math.max(left + 4, Math.min(x, right - button.offsetWidth - 4))}px`;
    button.style.top = `${Math.max(top + 4, Math.min(y, bottom - button.offsetHeight - 4))}px`;
  }

  function sameRange(a, b) {
    return a && b && a.compareBoundaryPoints(Range.START_TO_START, b) === 0 &&
      a.compareBoundaryPoints(Range.END_TO_END, b) === 0;
  }

  function dismissMenu() {
    if (pending) dismissed = pending.range;
    hideMenu(document.activeElement === button);
  }

  function queueSelectionRefresh() {
    if (refreshFrame) return;
    refreshFrame = requestAnimationFrame(() => {
      refreshFrame = null;
      if (dragging) return;
      const pointer = pointerEnd;
      pointerEnd = null;
      const selection = currentSelection();
      if (!selection) {
        dismissed = null;
        hideMenu();
        return;
      }
      if (sameRange(selection.range, dismissed) || sameRange(selection.range, pending?.range)) return;
      dismissed = null;
      const caret = window.getSelection();
      const endpoint = document.createRange();
      endpoint.setStart(caret.focusNode, caret.focusOffset);
      endpoint.collapse(true);
      const end = endpoint.getBoundingClientRect();
      const rect = end.height && end.bottom > 0 && end.top < window.innerHeight ? end : selection.rects.at(-1);
      showMenu(selection.range, pointer?.x ?? rect.right, pointer?.y ?? rect.bottom + 4);
    });
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && pending) {
      event.preventDefault();
      dismissMenu();
      return;
    }
    if (event.defaultPrevented || event.key !== 'Tab' || event.shiftKey || event.altKey || event.ctrlKey ||
        event.metaKey || !pending || document.activeElement === button ||
        !(document.activeElement === document.body || main.contains(document.activeElement))) return;
    event.preventDefault();
    restoreFocus = document.activeElement;
    if (restoreFocus === document.body) {
      restoreFocus = findScope(pending.range.startContainer);
      restoreFocus.tabIndex = -1;
    }
    button.focus({ preventScroll: true });
  });

  button.addEventListener('pointerdown', event => event.preventDefault());
  document.addEventListener('pointerdown', event => {
    if (button.contains(event.target) || event.button !== 0 || !event.isPrimary) return;
    dismissMenu();
    dragging = event.pointerType === 'mouse' && main.contains(event.target);
    pointerEnd = null;
  });
  document.addEventListener('pointerup', event => {
    if (!dragging || !event.isPrimary) return;
    dragging = false;
    dismissed = null;
    pointerEnd = { x: event.clientX, y: event.clientY + 6 };
    queueSelectionRefresh();
  });
  document.addEventListener('pointercancel', () => {
    dragging = false;
    pointerEnd = null;
  });
  window.addEventListener('blur', () => {
    dragging = false;
    dismissMenu();
  });
  button.addEventListener('blur', dismissMenu);
  button.addEventListener('click', () => {
    if (!pending) return;
    const { matches, range } = pending;
    if (matches.length) {
      const removed = new Set(matches);
      records = records.filter(record => !removed.has(record));
      for (const record of matches) {
        marked.delete(activeRanges.get(record));
        activeRanges.delete(record);
      }
    } else {
      const record = describeRange(range);
      records.push(record);
      activeRanges.set(record, range);
      marked.add(range);
    }
    try {
      localStorage.setItem(storageKey, JSON.stringify(records));
    } catch {
      // Keep the visible change even if persistence fails.
    }
    dismissMenu();
  });

  document.addEventListener('selectionchange', queueSelectionRefresh);
  window.addEventListener('resize', dismissMenu);
  window.addEventListener('scroll', dismissMenu, { passive: true, capture: true });
  window.visualViewport?.addEventListener('resize', dismissMenu);
  window.visualViewport?.addEventListener('scroll', dismissMenu);
  window.addEventListener('popstate', () => {
    hideMenu();
    rebuildHighlights();
  });
  rebuildHighlights();
}

initReportHighlights();

function initTrainingDataExamples() {
  const section = document.getElementById('training-data-terms');
  if (!section) return;

  const tabList = section.querySelector('[role="tablist"]');
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  function selectTab(newIndex) {
    tabs.forEach((tab, index) => {
      const selected = index === newIndex;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[index].hidden = !selected;
    });
  }

  tabList.addEventListener('click', event => {
    const index = tabs.indexOf(event.target.closest('[role="tab"]'));
    if (index >= 0) selectTab(index);
  });
  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;

    let nextIndex;
    switch (event.key) {
      case 'ArrowLeft': nextIndex = (index - 1 + tabs.length) % tabs.length; break;
      case 'ArrowRight': nextIndex = (index + 1) % tabs.length; break;
      case 'Home': nextIndex = 0; break;
      case 'End': nextIndex = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    selectTab(nextIndex);
    tabs[nextIndex].focus();
  });
}

initTrainingDataExamples();
