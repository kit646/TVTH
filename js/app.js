import { SECTIONS, renderIcon } from './sections.js';
import { normalizeVi, computeEssayStats, gradeCauSai, gradeLienKetCau, gradeNghiLuan } from './grader.js';
import {
  renderTabs,
  updateTabsSelection,
  renderFilterChips,
  renderNghiLuanRubricBanner,
  renderCard,
  createCardElement,
  syncCardViewedBadge,
  syncCardVerdictBadge,
  renderPracticeFeedback,
  renderEmptyState,
  renderLoadError,
} from './render.js';
import {
  animatePageIntro,
  moveTabPill,
  animateTabSwitch,
  animateAnswerToggle,
  animatePracticeToggle,
  animateFeedbackReveal,
  setHighlightsImmediate,
  animateProgress,
  animateListFlip,
  animateLockedTab,
} from './animations.js';

const THEME_STORAGE_KEY = 'tvth-theme';
const VIEWED_STORAGE_PREFIX = 'tvth-viewed-';
const PRACTICE_STORAGE_PREFIX = 'tvth-practice-';

const state = {
  activeSection: 'cau-sai',
  datasets: {},
  sectionState: {},
};

const dom = {
  themeToggle: document.getElementById('theme-toggle'),
  tabsTrack: document.querySelector('.tabs-track'),
  tabTooltip: document.getElementById('tab-tooltip'),
  sectionPanel: document.getElementById('section-panel'),
  progressLabel: document.getElementById('progress-label'),
  progressFill: document.getElementById('progress-fill'),
  resetProgressBtn: document.getElementById('reset-progress-btn'),
  toggleAllBtn: document.getElementById('toggle-all-btn'),
  shuffleBtn: document.getElementById('shuffle-btn'),
  restoreOrderBtn: document.getElementById('restore-order-btn'),
  searchInput: document.getElementById('search-input'),
  clearSearchBtn: document.getElementById('clear-search-btn'),
  filterChips: document.getElementById('filter-chips'),
  resultsStatus: document.getElementById('results-status'),
  rubricSlot: document.getElementById('rubric-slot'),
  cardsList: document.getElementById('cards-list'),
  modeStudyBtn: document.getElementById('mode-study-btn'),
  modePracticeBtn: document.getElementById('mode-practice-btn'),
  practiceSummary: document.getElementById('practice-summary'),
  summaryExact: document.getElementById('summary-exact'),
  summaryClose: document.getElementById('summary-close'),
  summaryWrong: document.getElementById('summary-wrong'),
  resetPracticeBtn: document.getElementById('reset-practice-btn'),
  datalistCauSai: document.getElementById('datalist-cau-sai'),
  datalistLienKetCau: document.getElementById('datalist-lien-ket-cau'),
};

function loadPracticeData(sectionId) {
  try {
    const raw = localStorage.getItem(`${PRACTICE_STORAGE_PREFIX}${sectionId}`);
    if (!raw) return new Map();
    const obj = JSON.parse(raw);
    const map = new Map();
    if (obj && typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) {
        map.set(Number(k), v);
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

function savePracticeData(sectionId, map) {
  try {
    const obj = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    localStorage.setItem(`${PRACTICE_STORAGE_PREFIX}${sectionId}`, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function loadViewedIds(sectionId) {
  try {
    const raw = localStorage.getItem(`${VIEWED_STORAGE_PREFIX}${sectionId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(Number)) : new Set();
  } catch {
    return new Set();
  }
}

function saveViewedIds(sectionId, set) {
  try {
    localStorage.setItem(`${VIEWED_STORAGE_PREFIX}${sectionId}`, JSON.stringify([...set]));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function getSectionConfig(sectionId) {
  return SECTIONS.find((s) => s.id === sectionId) || SECTIONS[0];
}

function getEnabledSections() {
  return SECTIONS.filter((s) => s.enabled);
}

function resolveSectionFromHash() {
  const hash = window.location.hash.replace(/^#/, '');
  const match = SECTIONS.find((s) => s.id === hash && s.enabled);
  return match ? match.id : SECTIONS.find((s) => s.enabled).id;
}

function applyTheme(theme, persist = false) {
  document.documentElement.dataset.theme = theme;
  const isDark = theme === 'dark';
  dom.themeToggle.setAttribute('aria-pressed', isDark ? 'true' : 'false');
  dom.themeToggle.setAttribute(
    'aria-label',
    isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'
  );
  dom.themeToggle.querySelector('.theme-toggle-icon').innerHTML = renderIcon(isDark ? 'sun' : 'moon', 18);
  dom.themeToggle.querySelector('.theme-toggle-text').textContent = isDark ? 'Chế độ sáng' : 'Chế độ tối';
  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }
}

function initStaticIcons() {
  document.querySelector('.search-icon').innerHTML = renderIcon('search', 18);
  dom.clearSearchBtn.innerHTML = renderIcon('close', 16);
  dom.shuffleBtn.querySelector('.btn-icon').innerHTML = renderIcon('shuffle', 16);
  dom.restoreOrderBtn.querySelector('.btn-icon').innerHTML = renderIcon('order', 16);
  dom.modeStudyBtn.querySelector('.btn-icon').innerHTML = renderIcon('eye', 15);
  dom.modePracticeBtn.querySelector('.btn-icon').innerHTML = renderIcon('edit', 15);
}

function initSectionStates() {
  for (const sec of SECTIONS) {
    if (!sec.enabled) continue;
    const data = state.datasets[sec.id];
    const items = data ? data.items : [];
    state.sectionState[sec.id] = {
      order: items.map((it) => it.id),
      isShuffled: false,
      query: '',
      filter: 'all',
      mode: 'study',
      openIds: new Set(),
      practiceOpenIds: new Set(),
      viewedIds: loadViewedIds(sec.id),
      practiceData: loadPracticeData(sec.id),
    };
  }
}

function populateDatalists() {
  if (state.datasets['cau-sai'] && dom.datalistCauSai) {
    const cats = getCategories('cau-sai').map((c) => c.name);
    dom.datalistCauSai.innerHTML = cats
      .map((c) => `<option value="${c.replaceAll('"', '&quot;')}"></option>`)
      .join('');
  }
  if (state.datasets['lien-ket-cau'] && dom.datalistLienKetCau) {
    const cats = getCategories('lien-ket-cau').map((c) => c.name);
    dom.datalistLienKetCau.innerHTML = cats
      .map((c) => `<option value="${c.replaceAll('"', '&quot;')}"></option>`)
      .join('');
  }
}

function updatePracticeSummaryUI(sectionId) {
  const secState = state.sectionState[sectionId];
  if (!secState || !dom.practiceSummary) return;

  let exact = 0;
  let close = 0;
  let wrong = 0;
  for (const entry of secState.practiceData.values()) {
    if (!entry?.result) continue;
    if (entry.result.verdict === 'exact') exact++;
    else if (entry.result.verdict === 'close') close++;
    else wrong++;
  }

  const totalChecked = exact + close + wrong;
  dom.practiceSummary.hidden = totalChecked === 0;
  if (sectionId === 'nghi-luan') {
    dom.summaryExact.textContent = `Tốt (≥7.5đ): ${exact}`;
    dom.summaryClose.textContent = `Khá/TB: ${close}`;
    dom.summaryWrong.textContent = `Cần thêm ý: ${wrong}`;
  } else {
    dom.summaryExact.textContent = `Đúng: ${exact}`;
    dom.summaryClose.textContent = `Gần đúng: ${close}`;
    dom.summaryWrong.textContent = `Chưa đúng: ${wrong}`;
  }
}

function updateModeSwitchUI(sectionId) {
  const secState = state.sectionState[sectionId];
  const mode = secState ? secState.mode : 'study';
  dom.modeStudyBtn.setAttribute('aria-pressed', mode === 'study' ? 'true' : 'false');
  dom.modePracticeBtn.setAttribute('aria-pressed', mode === 'practice' ? 'true' : 'false');

  const isEssay = sectionId === 'nghi-luan';
  dom.modeStudyBtn.querySelector('span:last-child').textContent = isEssay ? 'Xem dàn ý' : 'Xem đáp án';
  dom.modePracticeBtn.querySelector('span:last-child').textContent = isEssay ? 'Viết & chấm điểm' : 'Tự nhập đáp án';
}

function getCategories(sectionId) {
  const data = state.datasets[sectionId];
  if (!data) return [];
  const counts = new Map();
  for (const item of data.items) {
    const cats =
      sectionId === 'cau-sai'
        ? [item.errorType]
        : sectionId === 'lien-ket-cau'
          ? item.linkTypes || []
          : [item.category].filter(Boolean);
    for (const c of cats) {
      counts.set(c, (counts.get(c) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'vi'))
    .map(([name, count]) => ({ name, label: name, count }));
}

function getFilteredItems(sectionId) {
  const data = state.datasets[sectionId];
  const secState = state.sectionState[sectionId];
  if (!data || !secState) return [];

  const byId = new Map(data.items.map((it) => [it.id, it]));
  const ordered = secState.order.map((id) => byId.get(id)).filter(Boolean);
  const normQuery = normalizeVi(secState.query);

  return ordered.filter((item) => {
    if (secState.filter !== 'all') {
      if (sectionId === 'cau-sai') {
        if (item.errorType !== secState.filter) return false;
      } else if (sectionId === 'lien-ket-cau') {
        if (!(item.linkTypes || []).includes(secState.filter)) return false;
      } else {
        if (item.category !== secState.filter) return false;
      }
    }

    if (normQuery) {
      let searchableParts;
      if (sectionId === 'cau-sai') {
        searchableParts = [String(item.id), item.question, item.errorType, item.fix, item.note];
      } else if (sectionId === 'lien-ket-cau') {
        searchableParts = [
          String(item.id),
          item.passage,
          item.author,
          ...(item.linkTypes || []),
          ...(item.highlights || []),
          item.explanation,
        ];
      } else {
        searchableParts = [
          String(item.id),
          item.topic,
          item.category,
          item.sampleParagraph,
          ...(item.outline || []).flatMap((s) => [s.title, ...(s.points || [])]),
          ...(item.rubricItems || []).map((r) => r.label),
        ];
      }
      const haystack = normalizeVi(searchableParts.filter(Boolean).join(' '));
      if (!haystack.includes(normQuery)) return false;
    }

    return true;
  });
}

function updateProgressUI(sectionId) {
  const data = state.datasets[sectionId];
  const secState = state.sectionState[sectionId];
  if (!data || !secState) return;
  const total = data.items.length;
  const viewed = secState.viewedIds.size;
  dom.progressLabel.textContent = `Đã xem ${viewed}/${total} câu`;
  dom.resetProgressBtn.hidden = viewed === 0;
  animateProgress(dom.progressFill, total ? viewed / total : 0);
}

function updateToolbarButtons(sectionId, visibleItems) {
  const secState = state.sectionState[sectionId];
  if (!secState) return;

  const allVisibleOpen =
    visibleItems.length > 0 && visibleItems.every((it) => secState.openIds.has(it.id));

  dom.toggleAllBtn.setAttribute('aria-pressed', allVisibleOpen ? 'true' : 'false');
  dom.toggleAllBtn.disabled = visibleItems.length === 0;
  dom.toggleAllBtn.querySelector('.btn-icon').innerHTML = renderIcon(
    allVisibleOpen ? 'eyeOff' : 'eye',
    16
  );
  const isEssay = sectionId === 'nghi-luan';
  dom.toggleAllBtn.querySelector('.btn-label').textContent = allVisibleOpen
    ? isEssay
      ? 'Ẩn tất cả dàn ý'
      : 'Ẩn tất cả đáp án'
    : isEssay
      ? 'Hiện tất cả dàn ý'
      : 'Hiện tất cả đáp án';

  dom.restoreOrderBtn.hidden = !secState.isShuffled;
}

function syncCardOpenDOM(cardEl, isOpen) {
  cardEl.classList.toggle('is-open', isOpen);
  const toggleBtn = cardEl.querySelector('[data-action="toggle-answer"]');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    const isEssay = state.activeSection === 'nghi-luan';
    toggleBtn.querySelector('span').textContent = isOpen
      ? isEssay
        ? 'Ẩn dàn ý & mẫu'
        : 'Ẩn đáp án'
      : isEssay
        ? 'Xem dàn ý & đoạn mẫu'
        : 'Xem đáp án';
  }
}

function syncCardPracticeDOM(cardEl, isPracticeOpen) {
  cardEl.classList.toggle('is-practice-open', isPracticeOpen);
  const toggleBtn = cardEl.querySelector('[data-action="toggle-practice"]');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', isPracticeOpen ? 'true' : 'false');
    const labelSpan = toggleBtn.querySelector('span:last-child');
    const isEssay = state.activeSection === 'nghi-luan';
    if (labelSpan) {
      labelSpan.textContent = isPracticeOpen
        ? isEssay
          ? 'Ẩn khung viết'
          : 'Ẩn khung nhập'
        : isEssay
          ? 'Viết & chấm điểm'
          : 'Tự nhập đáp án';
    }
  }
}

function renderCardsOnly(sectionId) {
  const secState = state.sectionState[sectionId];
  const visibleItems = getFilteredItems(sectionId);
  const total = state.datasets[sectionId]?.items.length || 0;

  if (!visibleItems.length) {
    dom.cardsList.dataset.section = '';
    renderEmptyState(dom.cardsList, secState.query, secState.filter);
    dom.resultsStatus.textContent = `Hiển thị 0/${total} câu`;
  } else {
    const canReconcile =
      dom.cardsList.dataset.section === sectionId &&
      dom.cardsList.querySelector('.exercise-card') !== null;

    if (canReconcile) {
      const existingById = new Map();
      dom.cardsList.querySelectorAll('.exercise-card').forEach((el) => {
        existingById.set(Number(el.dataset.id), el);
      });

      const fragment = document.createDocumentFragment();
      for (const item of visibleItems) {
        const isOpen = secState.openIds.has(item.id);
        const isViewed = secState.viewedIds.has(item.id);
        const isPracticeOpen = secState.practiceOpenIds.has(item.id);
        const practiceEntry = secState.practiceData.get(item.id) || null;

        let cardEl = existingById.get(item.id);
        if (cardEl) {
          syncCardViewedBadge(cardEl, isViewed);
          syncCardVerdictBadge(cardEl, practiceEntry?.result || null);

          const wasOpen = cardEl.classList.contains('is-open');
          if (wasOpen !== isOpen) {
            syncCardOpenDOM(cardEl, isOpen);
            const ansEl = cardEl.querySelector('.card-answer');
            if (ansEl) ansEl.hidden = !isOpen;
            setHighlightsImmediate(cardEl, isOpen);
          }

          const wasPracticeOpen = cardEl.classList.contains('is-practice-open');
          if (wasPracticeOpen !== isPracticeOpen) {
            syncCardPracticeDOM(cardEl, isPracticeOpen);
            const pracEl = cardEl.querySelector('.card-practice');
            if (pracEl) pracEl.hidden = !isPracticeOpen;
          }
        } else {
          cardEl = createCardElement(sectionId, item, {
            isOpen,
            isViewed,
            isPracticeOpen,
            practiceEntry,
          });
          if (isOpen) setHighlightsImmediate(cardEl, true);
        }
        fragment.appendChild(cardEl);
      }
      dom.cardsList.replaceChildren(fragment);
    } else {
      dom.cardsList.dataset.section = sectionId;
      dom.cardsList.innerHTML = visibleItems
        .map((item) =>
          renderCard(sectionId, item, {
            isOpen: secState.openIds.has(item.id),
            isViewed: secState.viewedIds.has(item.id),
            isPracticeOpen: secState.practiceOpenIds.has(item.id),
            practiceEntry: secState.practiceData.get(item.id) || null,
          })
        )
        .join('');

      dom.cardsList.querySelectorAll('.exercise-card').forEach((cardEl) => {
        const id = Number(cardEl.dataset.id);
        if (secState.openIds.has(id)) {
          setHighlightsImmediate(cardEl, true);
        }
      });
    }

    dom.resultsStatus.textContent =
      visibleItems.length === total
        ? `Hiển thị tất cả ${total} câu`
        : `Hiển thị ${visibleItems.length}/${total} câu phù hợp`;
  }

  updateToolbarButtons(sectionId, visibleItems);
}

function renderActiveSectionFull() {
  const sectionId = state.activeSection;
  const config = getSectionConfig(sectionId);
  const data = state.datasets[sectionId];
  const secState = state.sectionState[sectionId];

  dom.sectionPanel.setAttribute('aria-labelledby', `tab-${sectionId}`);
  dom.searchInput.placeholder = config.searchPlaceholder || 'Tìm kiếm bài tập…';
  dom.searchInput.value = secState ? secState.query : '';
  dom.clearSearchBtn.hidden = !(secState && secState.query);

  if (!data || !secState) return;

  const categories = getCategories(sectionId);
  renderFilterChips(dom.filterChips, categories, secState.filter, data.items.length);
  if (dom.rubricSlot) {
    dom.rubricSlot.innerHTML =
      sectionId === 'nghi-luan' ? renderNghiLuanRubricBanner(data.rubric) : '';
  }
  updateModeSwitchUI(sectionId);
  updatePracticeSummaryUI(sectionId);
  updateProgressUI(sectionId);
  renderCardsOnly(sectionId);
}

function syncTabsUI(immediatePill = false) {
  const counts = {};
  for (const sec of SECTIONS) {
    if (sec.enabled && state.datasets[sec.id]) {
      counts[sec.id] = state.datasets[sec.id].items.length;
    }
  }
  if (dom.tabsTrack.querySelectorAll('.tab-btn').length === 0) {
    renderTabs(dom.tabsTrack, SECTIONS, state.activeSection, counts);
  } else {
    updateTabsSelection(dom.tabsTrack, state.activeSection, counts);
  }

  const activeTab = dom.tabsTrack.querySelector(`[data-section="${state.activeSection}"]`);
  const pillEl = dom.tabsTrack.querySelector('.tab-pill');
  if (activeTab && pillEl) {
    moveTabPill(pillEl, activeTab, immediatePill);
  }
}

function switchSection(targetId, { updateHash = true } = {}) {
  const target = getSectionConfig(targetId);
  if (!target.enabled || target.id === state.activeSection) return;

  state.activeSection = target.id;
  if (updateHash && window.location.hash !== `#${target.id}`) {
    history.pushState(null, '', `#${target.id}`);
  }

  syncTabsUI(false);
  animateTabSwitch(dom.sectionPanel, dom.cardsList, () => {
    renderActiveSectionFull();
  });
}

function toggleSingleCardAnswer(cardEl) {
  const id = Number(cardEl.dataset.id);
  const sectionId = state.activeSection;
  const secState = state.sectionState[sectionId];
  if (!secState) return;

  const willOpen = !secState.openIds.has(id);

  if (willOpen) {
    secState.openIds.add(id);
    if (!secState.viewedIds.has(id)) {
      secState.viewedIds.add(id);
      saveViewedIds(sectionId, secState.viewedIds);
      syncCardViewedBadge(cardEl, true);
      updateProgressUI(sectionId);
    }
  } else {
    secState.openIds.delete(id);
  }

  syncCardOpenDOM(cardEl, willOpen);
  animateAnswerToggle(cardEl, willOpen);
  updateToolbarButtons(sectionId, getFilteredItems(sectionId));
}

function toggleSingleCardPractice(cardEl) {
  const id = Number(cardEl.dataset.id);
  const sectionId = state.activeSection;
  const secState = state.sectionState[sectionId];
  if (!secState) return;

  const willOpen = !secState.practiceOpenIds.has(id);
  if (willOpen) secState.practiceOpenIds.add(id);
  else secState.practiceOpenIds.delete(id);

  syncCardPracticeDOM(cardEl, willOpen);
  animatePracticeToggle(cardEl, willOpen);

  if (willOpen) {
    const firstInput = cardEl.querySelector('[data-field="field1"]');
    if (firstInput) window.setTimeout(() => firstInput.focus({ preventScroll: true }), 80);
  }
}

function checkCardAnswer(cardEl) {
  const id = Number(cardEl.dataset.id);
  const sectionId = state.activeSection;
  const data = state.datasets[sectionId];
  const secState = state.sectionState[sectionId];
  if (!data || !secState) return;

  const item = data.items.find((it) => it.id === id);
  if (!item) return;

  const f1El = cardEl.querySelector('[data-field="field1"]');
  const f2El = cardEl.querySelector('[data-field="field2"]');
  const field1 = f1El ? f1El.value : '';
  const field2 = f2El ? f2El.value : '';

  const allCats = getCategories(sectionId).map((c) => c.name);
  let result;
  if (sectionId === 'cau-sai') {
    result = gradeCauSai(item, { errorTypeInput: field1, fixInput: field2 }, allCats);
  } else if (sectionId === 'lien-ket-cau') {
    result = gradeLienKetCau(item, { linkTypeInput: field1, highlightsInput: field2 }, allCats);
  } else {
    result = gradeNghiLuan(item, field1);
  }

  secState.practiceData.set(id, { field1, field2, result });
  savePracticeData(sectionId, secState.practiceData);

  const feedbackEl = cardEl.querySelector('.practice-feedback');
  if (feedbackEl) {
    feedbackEl.innerHTML = renderPracticeFeedback(sectionId, result);
    feedbackEl.hidden = false;
    animateFeedbackReveal(feedbackEl);
  }

  syncCardVerdictBadge(cardEl, result);
  updatePracticeSummaryUI(sectionId);

  if (!secState.viewedIds.has(id)) {
    secState.viewedIds.add(id);
    saveViewedIds(sectionId, secState.viewedIds);
    syncCardViewedBadge(cardEl, true);
    updateProgressUI(sectionId);
  }

  if (sectionId !== 'nghi-luan' && !secState.openIds.has(id)) {
    secState.openIds.add(id);
    syncCardOpenDOM(cardEl, true);
    animateAnswerToggle(cardEl, true);
    updateToolbarButtons(sectionId, getFilteredItems(sectionId));
  }
}

function clearCardPractice(cardEl) {
  const id = Number(cardEl.dataset.id);
  const sectionId = state.activeSection;
  const secState = state.sectionState[sectionId];
  if (!secState) return;

  secState.practiceData.delete(id);
  savePracticeData(sectionId, secState.practiceData);

  const f1El = cardEl.querySelector('[data-field="field1"]');
  const f2El = cardEl.querySelector('[data-field="field2"]');
  if (f1El) f1El.value = '';
  if (f2El) f2El.value = '';

  const metricsEl = cardEl.querySelector('[data-essay-metrics]');
  if (metricsEl) metricsEl.textContent = '0 từ · ~0 dòng · 0 đoạn';

  const feedbackEl = cardEl.querySelector('.practice-feedback');
  if (feedbackEl) {
    feedbackEl.innerHTML = '';
    feedbackEl.hidden = true;
  }

  syncCardVerdictBadge(cardEl, null);
  updatePracticeSummaryUI(sectionId);
  if (f1El) f1El.focus();
}

function handleModeChange(nextMode) {
  const sectionId = state.activeSection;
  const data = state.datasets[sectionId];
  const secState = state.sectionState[sectionId];
  if (!data || !secState || secState.mode === nextMode) return;

  secState.mode = nextMode;
  updateModeSwitchUI(sectionId);

  const willOpen = nextMode === 'practice';
  if (willOpen) {
    for (const it of data.items) secState.practiceOpenIds.add(it.id);
  } else {
    secState.practiceOpenIds.clear();
  }

  const vh = window.innerHeight || 800;
  dom.cardsList.querySelectorAll('.exercise-card').forEach((cardEl) => {
    const wasOpen = cardEl.classList.contains('is-practice-open');
    syncCardPracticeDOM(cardEl, willOpen);
    if (wasOpen !== willOpen) {
      const rect = cardEl.getBoundingClientRect();
      if (rect.bottom >= -200 && rect.top <= vh + 300) {
        animatePracticeToggle(cardEl, willOpen);
      } else {
        const pracEl = cardEl.querySelector('.card-practice');
        if (pracEl) pracEl.hidden = !willOpen;
      }
    }
  });
}

function handleToggleAllAnswers() {
  const sectionId = state.activeSection;
  const secState = state.sectionState[sectionId];
  const visibleItems = getFilteredItems(sectionId);
  if (!secState || !visibleItems.length) return;

  const willOpen = !visibleItems.every((it) => secState.openIds.has(it.id));
  let viewedChanged = false;

  for (const it of visibleItems) {
    if (willOpen) {
      secState.openIds.add(it.id);
      if (!secState.viewedIds.has(it.id)) {
        secState.viewedIds.add(it.id);
        viewedChanged = true;
      }
    } else {
      secState.openIds.delete(it.id);
    }
  }

  if (viewedChanged) {
    saveViewedIds(sectionId, secState.viewedIds);
    updateProgressUI(sectionId);
  }

  const vh = window.innerHeight || 800;
  dom.cardsList.querySelectorAll('.exercise-card').forEach((cardEl) => {
    const id = Number(cardEl.dataset.id);
    if (willOpen) {
      syncCardViewedBadge(cardEl, secState.viewedIds.has(id));
    }
    const wasOpen = cardEl.classList.contains('is-open');
    syncCardOpenDOM(cardEl, willOpen);
    if (wasOpen !== willOpen) {
      const rect = cardEl.getBoundingClientRect();
      if (rect.bottom >= -200 && rect.top <= vh + 300) {
        animateAnswerToggle(cardEl, willOpen);
      } else {
        const ansEl = cardEl.querySelector('.card-answer');
        if (ansEl) ansEl.hidden = !willOpen;
        setHighlightsImmediate(cardEl, willOpen);
      }
    }
  });

  updateToolbarButtons(sectionId, visibleItems);
}

function handleShuffle(restore = false) {
  const sectionId = state.activeSection;
  const data = state.datasets[sectionId];
  const secState = state.sectionState[sectionId];
  if (!data || !secState) return;

  if (restore) {
    secState.order = data.items.map((it) => it.id);
    secState.isShuffled = false;
  } else {
    const arr = [...secState.order];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    secState.order = arr;
    secState.isShuffled = true;
  }

  animateListFlip(dom.cardsList, () => {
    renderCardsOnly(sectionId);
  });
}

function handleClearFilters() {
  const sectionId = state.activeSection;
  const secState = state.sectionState[sectionId];
  if (!secState) return;
  secState.query = '';
  secState.filter = 'all';
  dom.searchInput.value = '';
  dom.clearSearchBtn.hidden = true;

  const categories = getCategories(sectionId);
  renderFilterChips(dom.filterChips, categories, 'all', state.datasets[sectionId].items.length);
  animateListFlip(dom.cardsList, () => {
    renderCardsOnly(sectionId);
  });
}

function bindEvents() {
  dom.themeToggle.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    applyTheme(current === 'dark' ? 'light' : 'dark', true);
  });

  dom.tabsTrack.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.tab-btn');
    if (!tabBtn) return;
    const secId = tabBtn.dataset.section;
    const sec = getSectionConfig(secId);
    if (!sec.enabled) {
      animateLockedTab(tabBtn, dom.tabTooltip);
      return;
    }
    switchSection(secId, { updateHash: true });
  });

  dom.tabsTrack.addEventListener('keydown', (e) => {
    const tabBtn = e.target.closest('.tab-btn');
    if (!tabBtn) return;

    const allTabs = [...dom.tabsTrack.querySelectorAll('.tab-btn')];
    const enabledTabs = allTabs.filter((btn) => btn.getAttribute('aria-disabled') !== 'true');
    const currentIndex = allTabs.indexOf(tabBtn);

    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const nextTab = allTabs[(currentIndex + dir + allTabs.length) % allTabs.length];
      if (nextTab) {
        nextTab.focus();
        if (nextTab.getAttribute('aria-disabled') !== 'true') {
          switchSection(nextTab.dataset.section, { updateHash: true });
        }
      }
    } else if ((e.key === 'Enter' || e.key === ' ') && tabBtn.getAttribute('aria-disabled') === 'true') {
      e.preventDefault();
      animateLockedTab(tabBtn, dom.tabTooltip);
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (enabledTabs[0]) {
        enabledTabs[0].focus();
        switchSection(enabledTabs[0].dataset.section, { updateHash: true });
      }
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = enabledTabs[enabledTabs.length - 1];
      if (last) {
        last.focus();
        switchSection(last.dataset.section, { updateHash: true });
      }
    }
  });

  const handleRouteChange = () => {
    const targetId = resolveSectionFromHash();
    if (targetId !== state.activeSection) {
      switchSection(targetId, { updateHash: false });
    }
  };

  window.addEventListener('hashchange', handleRouteChange);
  window.addEventListener('popstate', handleRouteChange);

  let searchTimer = null;
  dom.searchInput.addEventListener('input', () => {
    const sectionId = state.activeSection;
    const secState = state.sectionState[sectionId];
    if (!secState) return;

    const value = dom.searchInput.value;
    secState.query = value;
    dom.clearSearchBtn.hidden = !value;

    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      animateListFlip(dom.cardsList, () => {
        renderCardsOnly(sectionId);
      });
    }, 120);
  });

  dom.searchInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !dom.searchInput.value) return;
    e.preventDefault();
    const sectionId = state.activeSection;
    const secState = state.sectionState[sectionId];
    if (!secState) return;
    window.clearTimeout(searchTimer);
    secState.query = '';
    dom.searchInput.value = '';
    dom.clearSearchBtn.hidden = true;
    animateListFlip(dom.cardsList, () => {
      renderCardsOnly(sectionId);
    });
  });

  dom.clearSearchBtn.addEventListener('click', () => {
    const sectionId = state.activeSection;
    const secState = state.sectionState[sectionId];
    if (!secState) return;
    secState.query = '';
    dom.searchInput.value = '';
    dom.clearSearchBtn.hidden = true;
    dom.searchInput.focus();
    animateListFlip(dom.cardsList, () => {
      renderCardsOnly(sectionId);
    });
  });

  dom.filterChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip-btn');
    if (!chip) return;
    const sectionId = state.activeSection;
    const secState = state.sectionState[sectionId];
    if (!secState) return;

    const nextFilter = chip.dataset.filter;
    if (nextFilter === secState.filter) return;
    secState.filter = nextFilter;

    dom.filterChips.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.filter === nextFilter ? 'true' : 'false');
    });

    animateListFlip(dom.cardsList, () => {
      renderCardsOnly(sectionId);
    });
  });

  dom.toggleAllBtn.addEventListener('click', handleToggleAllAnswers);
  dom.shuffleBtn.addEventListener('click', () => handleShuffle(false));
  dom.restoreOrderBtn.addEventListener('click', () => handleShuffle(true));

  dom.modeStudyBtn.addEventListener('click', () => handleModeChange('study'));
  dom.modePracticeBtn.addEventListener('click', () => handleModeChange('practice'));

  dom.resetPracticeBtn.addEventListener('click', () => {
    const sectionId = state.activeSection;
    const secState = state.sectionState[sectionId];
    if (!secState) return;
    secState.practiceData.clear();
    savePracticeData(sectionId, secState.practiceData);
    updatePracticeSummaryUI(sectionId);
    dom.cardsList.querySelectorAll('.exercise-card').forEach((cardEl) => {
      const f1El = cardEl.querySelector('[data-field="field1"]');
      const f2El = cardEl.querySelector('[data-field="field2"]');
      if (f1El) f1El.value = '';
      if (f2El) f2El.value = '';
      const metricsEl = cardEl.querySelector('[data-essay-metrics]');
      if (metricsEl) metricsEl.textContent = '0 từ · ~0 dòng · 0 đoạn';
      const feedbackEl = cardEl.querySelector('.practice-feedback');
      if (feedbackEl) {
        feedbackEl.innerHTML = '';
        feedbackEl.hidden = true;
      }
      syncCardVerdictBadge(cardEl, null);
    });
  });

  dom.resetProgressBtn.addEventListener('click', () => {
    const sectionId = state.activeSection;
    const secState = state.sectionState[sectionId];
    if (!secState) return;
    secState.viewedIds.clear();
    saveViewedIds(sectionId, secState.viewedIds);
    updateProgressUI(sectionId);
    renderCardsOnly(sectionId);
  });

  dom.cardsList.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-action="toggle-answer"]');
    if (toggleBtn) {
      const cardEl = toggleBtn.closest('.exercise-card');
      if (cardEl) toggleSingleCardAnswer(cardEl);
      return;
    }

    const practiceBtn = e.target.closest('[data-action="toggle-practice"]');
    if (practiceBtn) {
      const cardEl = practiceBtn.closest('.exercise-card');
      if (cardEl) toggleSingleCardPractice(cardEl);
      return;
    }

    const checkBtn = e.target.closest('[data-action="check-answer"]');
    if (checkBtn) {
      const cardEl = checkBtn.closest('.exercise-card');
      if (cardEl) checkCardAnswer(cardEl);
      return;
    }

    const clearPracticeBtn = e.target.closest('[data-action="clear-practice"]');
    if (clearPracticeBtn) {
      const cardEl = clearPracticeBtn.closest('.exercise-card');
      if (cardEl) clearCardPractice(cardEl);
      return;
    }

    if (e.target.closest('#clear-filters-btn')) {
      handleClearFilters();
      return;
    }

    if (e.target.closest('#retry-load-btn')) {
      loadAllData();
    }
  });

  dom.cardsList.addEventListener('input', (e) => {
    const fieldEl = e.target.closest('.practice-input, .practice-textarea');
    if (!fieldEl) return;
    const cardEl = fieldEl.closest('.exercise-card');
    if (!cardEl) return;
    const id = Number(cardEl.dataset.id);
    const sectionId = state.activeSection;
    const secState = state.sectionState[sectionId];
    if (!secState) return;

    const prev = secState.practiceData.get(id) || { field1: '', field2: '', result: null };
    const next = { ...prev, [fieldEl.dataset.field]: fieldEl.value };
    secState.practiceData.set(id, next);
    savePracticeData(sectionId, secState.practiceData);

    if (sectionId === 'nghi-luan' && fieldEl.dataset.field === 'field1') {
      const metricsEl = cardEl.querySelector('[data-essay-metrics]');
      if (metricsEl) {
        const s = computeEssayStats(fieldEl.value);
        metricsEl.textContent = `${s.wordCount} từ · ~${s.estimatedLines} dòng · ${s.paragraphCount} đoạn`;
      }
    }
  });

  dom.cardsList.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const inputEl = e.target.closest('.practice-input, .practice-textarea');
    if (!inputEl) return;
    if (inputEl.tagName === 'TEXTAREA' && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const cardEl = inputEl.closest('.exercise-card');
    if (cardEl) checkCardAnswer(cardEl);
  });

  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      const activeTab = dom.tabsTrack.querySelector(`[data-section="${state.activeSection}"]`);
      const pillEl = dom.tabsTrack.querySelector('.tab-pill');
      if (activeTab && pillEl) moveTabPill(pillEl, activeTab, true);
    });
    ro.observe(dom.tabsTrack);
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const activeTab = dom.tabsTrack.querySelector(`[data-section="${state.activeSection}"]`);
      const pillEl = dom.tabsTrack.querySelector('.tab-pill');
      if (activeTab && pillEl) moveTabPill(pillEl, activeTab, true);
    });
  }
}

async function loadAllData() {
  try {
    dom.cardsList.dataset.section = '';
    const enabled = getEnabledSections();
    const responses = await Promise.all(
      enabled.map(async (sec) => {
        const res = await fetch(sec.data);
        if (!res.ok) throw new Error(`HTTP ${res.status} khi tải ${sec.data}`);
        return [sec.id, await res.json()];
      })
    );

    for (const [id, json] of responses) {
      state.datasets[id] = json;
    }

    initSectionStates();
    populateDatalists();
    state.activeSection = resolveSectionFromHash();
    if (!window.location.hash) {
      history.replaceState(null, '', `#${state.activeSection}`);
    }

    syncTabsUI(true);
    renderActiveSectionFull();
  } catch (err) {
    renderLoadError(dom.cardsList, err.message);
  }
}

function init() {
  const initialTheme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  applyTheme(initialTheme, false);
  initStaticIcons();
  syncTabsUI(true);
  bindEvents();
  animatePageIntro();
  loadAllData();
}

init();
