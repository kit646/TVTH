import { renderIcon } from './sections.js?v=20261211d';
import { computeEssayStats } from './grader.js?v=20261211d';

const LETTER_RE = /\p{L}/u;

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function isLetter(ch) {
  return Boolean(ch && LETTER_RE.test(ch));
}

/**
 * Highlight exact substrings from `highlights` inside `passage`,
 * sorting longer phrases first and preferring word-boundary matches
 * with a fallback to plain exact substring matching if needed.
 */
export function buildHighlightedPassage(passage, highlights = []) {
  const text = String(passage ?? '');
  const terms = [...new Set(highlights.filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!terms.length) return escapeHtml(text);

  const occupied = new Array(text.length).fill(false);
  const ranges = [];

  for (const term of terms) {
    let matchedWithBoundary = false;
    let searchFrom = 0;

    while (searchFrom <= text.length - term.length) {
      const idx = text.indexOf(term, searchFrom);
      if (idx === -1) break;
      const end = idx + term.length;
      const prevOk = !isLetter(text[idx - 1]);
      const nextOk = !isLetter(text[end]);
      const free = !occupied.slice(idx, end).some(Boolean);

      if (prevOk && nextOk && free) {
        for (let k = idx; k < end; k++) occupied[k] = true;
        ranges.push({ start: idx, end });
        matchedWithBoundary = true;
      }
      searchFrom = idx + term.length;
    }

    if (!matchedWithBoundary) {
      let fallbackFrom = 0;
      while (fallbackFrom <= text.length - term.length) {
        const idx = text.indexOf(term, fallbackFrom);
        if (idx === -1) break;
        const end = idx + term.length;
        const free = !occupied.slice(idx, end).some(Boolean);
        if (free) {
          for (let k = idx; k < end; k++) occupied[k] = true;
          ranges.push({ start: idx, end });
        }
        fallbackFrom = idx + term.length;
      }
    }
  }

  ranges.sort((a, b) => a.start - b.start);

  let html = '';
  let cursor = 0;
  for (const { start, end } of ranges) {
    if (start > cursor) {
      html += escapeHtml(text.slice(cursor, start));
    }
    html += `<mark class="lk-mark">${escapeHtml(text.slice(start, end))}</mark>`;
    cursor = end;
  }
  if (cursor < text.length) {
    html += escapeHtml(text.slice(cursor));
  }
  return html;
}

export function renderTabs(trackEl, sections, activeId, counts = {}) {
  const pill = trackEl.querySelector('.tab-pill');
  const buttonsHtml = sections
    .map((sec) => {
      const isSelected = sec.id === activeId;
      const isDisabled = !sec.enabled;
      const count = counts[sec.id];
      const badgeHtml = isDisabled
        ? `<span class="tab-badge-soon">${renderIcon('lock', 12)}<span>${escapeHtml(sec.badge || 'Sắp ra mắt')}</span></span>`
        : `<span class="tab-count">${typeof count === 'number' ? count : '—'}</span>`;

      return `
        <button
          id="tab-${escapeHtml(sec.id)}"
          class="tab-btn"
          type="button"
          role="tab"
          data-section="${escapeHtml(sec.id)}"
          aria-selected="${isSelected ? 'true' : 'false'}"
          aria-controls="section-panel"
          ${isDisabled ? 'aria-disabled="true"' : ''}
          tabindex="${isSelected ? '0' : '-1'}"
        >
          <span class="tab-btn-icon">${renderIcon(sec.icon, 16)}</span>
          <span class="tab-label-full">${escapeHtml(sec.label)}</span>
          <span class="tab-label-short">${escapeHtml(sec.shortLabel || sec.label)}</span>
          ${badgeHtml}
        </button>
      `;
    })
    .join('');

  trackEl.innerHTML = '';
  if (pill) trackEl.appendChild(pill);
  else {
    const newPill = document.createElement('div');
    newPill.className = 'tab-pill';
    newPill.setAttribute('aria-hidden', 'true');
    trackEl.appendChild(newPill);
  }
  trackEl.insertAdjacentHTML('beforeend', buttonsHtml);
}

export function updateTabsSelection(trackEl, activeId, counts = {}) {
  const buttons = trackEl.querySelectorAll('.tab-btn');
  buttons.forEach((btn) => {
    const secId = btn.dataset.section;
    const isSelected = secId === activeId;
    btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    btn.setAttribute('tabindex', isSelected ? '0' : '-1');
    const countEl = btn.querySelector('.tab-count');
    if (countEl && typeof counts[secId] === 'number') {
      const nextText = String(counts[secId]);
      if (countEl.textContent !== nextText) {
        countEl.textContent = nextText;
      }
    }
  });
}

export function createCardElement(sectionId, item, opts) {
  const tpl = document.createElement('template');
  tpl.innerHTML = renderCard(sectionId, item, opts).trim();
  return tpl.content.firstElementChild;
}

export function syncCardViewedBadge(cardEl, isViewed) {
  cardEl.classList.toggle('is-viewed', isViewed);
  const metaLeft = cardEl.querySelector('.card-meta-left');
  if (!metaLeft) return;
  const existing = metaLeft.querySelector('.badge-viewed');
  if (isViewed && !existing) {
    const numberBadge = metaLeft.querySelector('.card-number');
    if (numberBadge) {
      numberBadge.insertAdjacentHTML(
        'afterend',
        `<span class="badge-viewed">${renderIcon('check', 13)}<span>Đã xem</span></span>`
      );
    }
  } else if (!isViewed && existing) {
    existing.remove();
  }
}

export function renderFilterChips(container, categories, activeFilter, totalCount) {
  const chips = [
    { name: 'all', label: 'Tất cả', count: totalCount },
    ...categories,
  ];

  container.innerHTML = chips
    .map((chip) => {
      const isPressed = chip.name === activeFilter;
      return `
        <button
          class="chip-btn"
          type="button"
          data-filter="${escapeHtml(chip.name)}"
          aria-pressed="${isPressed ? 'true' : 'false'}"
        >
          <span>${escapeHtml(chip.label)}</span>
          <span class="chip-count">${chip.count}</span>
        </button>
      `;
    })
    .join('');
}

const VERDICT_META = {
  exact: { label: 'Đúng hoàn toàn', shortLabel: 'Đúng', icon: 'check' },
  close: { label: 'Gần đúng', shortLabel: 'Gần đúng', icon: 'alertTriangle' },
  wrong: { label: 'Chưa đúng', shortLabel: 'Chưa đúng', icon: 'xCircle' },
};

const FIELD_STATUS_LABEL = {
  exact: 'Đúng',
  close: 'Gần đúng',
  wrong: 'Chưa đúng',
  empty: 'Chưa nhập',
};

export function renderPracticeBadge(result) {
  if (!result) return '';
  const meta = VERDICT_META[result.verdict] || VERDICT_META.wrong;
  if (typeof result.totalScore === 'number') {
    return `<span class="badge-verdict badge-verdict--${escapeHtml(result.verdict)}">${renderIcon(meta.icon, 13)}<span>${result.totalScore}/10đ · ${escapeHtml(result.rankLabel)}</span></span>`;
  }
  const suffix = result.verdict === 'close' ? ` · ${result.score}%` : '';
  return `<span class="badge-verdict badge-verdict--${escapeHtml(result.verdict)}">${renderIcon(meta.icon, 13)}<span>${meta.shortLabel}${suffix}</span></span>`;
}

export function hasPracticeContent(sectionId, entry, item = null) {
  if (!entry) return false;
  if (entry.result) return true;
  if (sectionId === 'nghi-luan') {
    return Boolean((entry.field1 || '').trim());
  }
  if (sectionId === 'cau-sai') {
    const f1 = (entry.field1 || '').trim();
    const f2 = (entry.field2 || '').trim();
    const defaultQ = (item?.question || '').trim();
    const f2Changed = Boolean(f2) && f2 !== defaultQ;
    return Boolean(f1 || f2Changed);
  }
  return Boolean((entry.field1 || '').trim() || (entry.field2 || '').trim());
}

export function syncCardClearBtn(cardEl, hasSaved) {
  const clearBtn = cardEl.querySelector('.quick-clear-btn');
  if (!clearBtn) return;
  clearBtn.hidden = !hasSaved;
}

export function syncCardVerdictBadge(cardEl, result) {
  const rightMeta = cardEl.querySelector('.card-meta-right');
  if (!rightMeta) return;
  rightMeta.innerHTML = renderPracticeBadge(result);
}

export function renderNghiLuanRubricBanner(rubric) {
  if (!rubric) return '';
  const criteriaHtml = (rubric.criteria || [])
    .map(
      (c) => `
        <div class="rubric-crit">
          <div class="rubric-crit-head">
            <span class="rubric-crit-title">${escapeHtml(c.label)}</span>
            <span class="rubric-crit-pts">${c.maxScore} điểm</span>
          </div>
          <ul class="rubric-crit-list">
            ${(c.items || []).map((it) => `<li>${escapeHtml(it)}</li>`).join('')}
          </ul>
        </div>
      `
    )
    .join('');

  return `
    <aside class="rubric-banner" aria-label="Thang điểm chấm đoạn văn nghị luận">
      <div class="rubric-banner-head">
        <span class="rubric-banner-title">${renderIcon('listChecks', 17)}<span>Thang chấm điểm đoạn văn nghị luận (10 điểm)</span></span>
        <span class="rubric-banner-tag">1 đoạn liền mạch · 10–15 dòng</span>
      </div>
      <div class="rubric-grid">${criteriaHtml}</div>
    </aside>
  `;
}

export function renderNghiLuanFeedback(result) {
  if (!result) return '';
  const meta = VERDICT_META[result.verdict] || VERDICT_META.wrong;
  const { scores, stats, checklist = [], missingItems = [], presentationNotes = [] } = result;

  const missingHtml = missingItems.length
    ? `
      <div class="missing-box">
        <div class="missing-box-head">
          ${renderIcon('alertTriangle', 16)}
          <span>Các ý còn thiếu / cần bổ sung (${missingItems.length})</span>
        </div>
        <ul class="missing-list">
          ${missingItems
            .map(
              (m) => `
                <li>
                  <span class="missing-group">${escapeHtml(m.group)}</span>
                  <strong>${escapeHtml(m.label)}:</strong>
                  <span>${escapeHtml(m.advice)}</span>
                </li>
              `
            )
            .join('')}
        </ul>
      </div>
    `
    : `
      <div class="missing-box missing-box--ok">
        <div class="missing-box-head">
          ${renderIcon('check', 16)}
          <span>Bài viết đã bám sát đủ cả 3 phần cấu trúc, 8 ý dàn bài và chuẩn trình bày!</span>
        </div>
      </div>
    `;

  const checklistHtml = checklist
    .map((c) => {
      const iconName = c.status === 'present' ? 'check' : c.status === 'partial' ? 'alertTriangle' : 'xCircle';
      const statusLabel = c.status === 'present' ? 'Đủ ý' : c.status === 'partial' ? 'Còn sơ sài' : 'Thiếu ý';
      return `
        <div class="check-item check-item--${escapeHtml(c.status)}">
          <div class="check-item-head">
            <span class="check-item-title">${renderIcon(iconName, 14)}<span>${escapeHtml(c.label)}</span></span>
            <span class="check-item-pts">${c.earned}/${c.weight}đ · ${statusLabel}</span>
          </div>
          ${c.status !== 'present' ? `<p class="check-item-advice">${escapeHtml(c.missingAdvice)}</p>` : ''}
        </div>
      `;
    })
    .join('');

  const notesHtml = presentationNotes.map((n) => `<li>${escapeHtml(n)}</li>`).join('');

  return `
    <div class="feedback-banner feedback-banner--${escapeHtml(result.verdict)}">
      <span class="feedback-banner-title">${renderIcon(meta.icon, 16)}<span>Điểm dự kiến: ${result.totalScore}/10 điểm — ${escapeHtml(result.rankLabel)}</span></span>
    </div>

    <div class="score-breakdown">
      <div class="score-cell">
        <span class="score-cell-label">1. Cấu trúc</span>
        <strong class="score-cell-val">${scores.structure} / 3đ</strong>
      </div>
      <div class="score-cell">
        <span class="score-cell-label">2. Nội dung</span>
        <strong class="score-cell-val">${scores.content} / 4đ</strong>
      </div>
      <div class="score-cell">
        <span class="score-cell-label">3. Trình bày</span>
        <strong class="score-cell-val">${scores.presentation} / 3đ</strong>
      </div>
    </div>

    <div class="essay-audit-stats">
      <span>${stats.wordCount} từ</span>
      <span>~${stats.estimatedLines} dòng</span>
      <span>${stats.paragraphCount} đoạn</span>
      <span>${(stats.connectorsUsed || []).length} từ nối liên kết</span>
    </div>

    ${missingHtml}

    <div class="feedback-row">
      <div class="feedback-row-head">
        <span class="feedback-field-name">Bảng kiểm 8 ý nội dung theo dàn bài</span>
      </div>
      <div class="checklist-grid">${checklistHtml}</div>
    </div>

    <div class="feedback-row">
      <div class="feedback-row-head">
        <span class="feedback-field-name">Đánh giá hình thức &amp; diễn đạt</span>
      </div>
      <ul class="presentation-notes">${notesHtml}</ul>
    </div>
  `;
}

export function renderPracticeFeedback(sectionId, result) {
  if (!result) return '';
  if (sectionId === 'nghi-luan') {
    return renderNghiLuanFeedback(result);
  }
  const meta = VERDICT_META[result.verdict] || VERDICT_META.wrong;
  const rows =
    sectionId === 'cau-sai'
      ? [
          { label: 'Lỗi sai', data: result.fields.errorType },
          { label: 'Câu đã sửa', data: result.fields.fix },
        ]
      : [
          { label: 'Phép liên kết', data: result.fields.linkType },
          { label: 'Từ ngữ liên kết', data: result.fields.highlights },
        ];

  const rowsHtml = rows
    .map(({ label, data }) => {
      const status = data.status || 'wrong';
      const statusText = FIELD_STATUS_LABEL[status] || 'Chưa đúng';
      let extraHtml = '';
      if (data.matched && data.matched.length) {
        extraHtml += `<div class="feedback-tokens">${data.matched
          .map((t) => `<span class="feedback-token feedback-token--hit">${escapeHtml(t)}</span>`)
          .join('')}${(data.missing || [])
          .map((t) => `<span class="feedback-token feedback-token--miss">Thiếu: ${escapeHtml(t)}</span>`)
          .join('')}</div>`;
      }
      return `
        <div class="feedback-row">
          <div class="feedback-row-head">
            <span class="feedback-field-name">${escapeHtml(label)}</span>
            <span class="feedback-status feedback-status--${escapeHtml(status)}">${statusText}</span>
          </div>
          <p class="feedback-hint">${escapeHtml(data.hint)}</p>
          ${extraHtml}
        </div>
      `;
    })
    .join('');

  return `
    <div class="feedback-banner feedback-banner--${escapeHtml(result.verdict)}">
      <span class="feedback-banner-title">${renderIcon(meta.icon, 16)}<span>Dự đoán: ${meta.label} (${result.score}%)</span></span>
    </div>
    <div class="feedback-rows">${rowsHtml}</div>
  `;
}

export function renderCard(
  sectionId,
  item,
  { isOpen, isViewed, isPracticeOpen = false, practiceEntry = null }
) {
  const answerId = `answer-${sectionId}-${item.id}`;
  const practiceId = `practice-${sectionId}-${item.id}`;
  const flipId = `card-${sectionId}-${item.id}`;
  const viewedBadge = isViewed
    ? `<span class="badge-viewed">${renderIcon('check', 13)}<span>Đã xem</span></span>`
    : '';
  const aiBadge =
    item.source === 'ai' ? '<span class="badge-ai">AI gợi ý</span>' : '';
  const verdictBadge = renderPracticeBadge(practiceEntry?.result);

  let bodyHtml = '';
  let answerInnerHtml = '';
  let practiceFieldsHtml = '';

  const isNghiLuan = sectionId === 'nghi-luan';
  const f1Val = escapeHtml(practiceEntry?.field1 || '');
  const rawF2 =
    sectionId === 'cau-sai'
      ? (practiceEntry?.field2 ?? item.question ?? '')
      : (practiceEntry?.field2 || '');
  const f2Val = escapeHtml(rawF2);

  let numberLabel = `Câu ${item.id}`;
  let extraMetaHtml = '';
  let practiceToggleLabel = isPracticeOpen ? 'Ẩn khung nhập' : 'Tự nhập đáp án';
  let answerToggleLabel = isOpen ? 'Ẩn đáp án' : 'Xem đáp án';
  let submitLabel = 'Kiểm tra &amp; dự đoán';
  let resetLabel = 'Xoá đáp án câu này';

  if (sectionId === 'cau-sai') {
    bodyHtml = `<p class="card-prompt">${escapeHtml(item.question)}</p>`;
    const noteHtml = item.note
      ? `<div class="answer-row"><span class="answer-label">Ghi chú</span><p class="answer-note">${escapeHtml(item.note)}</p></div>`
      : '';
    answerInnerHtml = `
      <div class="answer-row">
        <span class="answer-label">Loại lỗi</span>
        <div class="chips-inline">
          <span class="chip-error">${escapeHtml(item.errorType)}</span>
        </div>
      </div>
      <div class="answer-row">
        <span class="answer-label">Câu đã sửa</span>
        <p class="answer-fix">${escapeHtml(item.fix)}</p>
      </div>
      ${noteHtml}
    `;
    practiceFieldsHtml = `
      <div class="practice-field">
        <label class="practice-label" for="p-${sectionId}-${item.id}-f1">Lỗi sai là gì?</label>
        <input
          id="p-${sectionId}-${item.id}-f1"
          class="practice-input"
          type="text"
          list="datalist-cau-sai"
          data-field="field1"
          value="${f1Val}"
          autocomplete="off"
          placeholder="VD: Thiếu chủ ngữ, Chập cấu trúc, Sai logic…"
        />
      </div>
      <div class="practice-field">
        <label class="practice-label" for="p-${sectionId}-${item.id}-f2">Câu đã sửa như thế nào?</label>
        <textarea
          id="p-${sectionId}-${item.id}-f2"
          class="practice-textarea"
          rows="3"
          data-field="field2"
          placeholder="Sửa trực tiếp câu gốc ở trên cho đúng… (Enter để xác nhận, Shift+Enter xuống dòng)"
        >${f2Val}</textarea>
      </div>
    `;
  } else if (sectionId === 'lien-ket-cau') {
    const highlighted = buildHighlightedPassage(item.passage, item.highlights);
    const authorHtml = item.author
      ? `<p class="card-author">— ${escapeHtml(item.author)}</p>`
      : '';
    const linkChips = (item.linkTypes || [])
      .map((lt) => `<span class="chip-link-type">${escapeHtml(lt)}</span>`)
      .join('');
    const highlightTokens = (item.highlights || [])
      .map((hl) => `<span class="highlight-token">${escapeHtml(hl)}</span>`)
      .join('');
    const expHtml = item.explanation
      ? `<div class="answer-row"><span class="answer-label">Giải thích</span><p class="answer-note">${escapeHtml(item.explanation)}</p></div>`
      : '';

    bodyHtml = `
      <p class="card-passage">${highlighted}</p>
      ${authorHtml}
    `;
    answerInnerHtml = `
      <div class="answer-row">
        <span class="answer-label">Phép liên kết</span>
        <div class="chips-inline">${linkChips}</div>
      </div>
      <div class="answer-row">
        <span class="answer-label">Từ ngữ liên kết</span>
        <div class="answer-highlights-list">${highlightTokens}</div>
      </div>
      ${expHtml}
    `;
    practiceFieldsHtml = `
      <div class="practice-field">
        <label class="practice-label" for="p-${sectionId}-${item.id}-f1">Phép liên kết là gì?</label>
        <input
          id="p-${sectionId}-${item.id}-f1"
          class="practice-input"
          type="text"
          list="datalist-lien-ket-cau"
          data-field="field1"
          value="${f1Val}"
          autocomplete="off"
          placeholder="VD: Thế đồng nghĩa, Liên tưởng định vị, Nối kết từ…"
        />
      </div>
      <div class="practice-field">
        <label class="practice-label" for="p-${sectionId}-${item.id}-f2">Từ ngữ liên kết là gì?</label>
        <input
          id="p-${sectionId}-${item.id}-f2"
          class="practice-input"
          type="text"
          data-field="field2"
          value="${f2Val}"
          autocomplete="off"
          placeholder="VD: Trong vườn, trăng, Ánh sáng (cách nhau bằng dấu phẩy)"
        />
      </div>
    `;
  } else {
    numberLabel = `Đề ${item.id}`;
    extraMetaHtml = item.category
      ? `<span class="badge-topic-cat">${escapeHtml(item.category)}</span>`
      : '';
    practiceToggleLabel = isPracticeOpen ? 'Ẩn khung viết' : 'Viết & chấm điểm';
    answerToggleLabel = isOpen ? 'Ẩn dàn ý & mẫu' : 'Xem dàn ý & đoạn mẫu';
    submitLabel = 'Chấm điểm đoạn văn';
    resetLabel = 'Xoá bài viết này';

    const draftStats = computeEssayStats(practiceEntry?.field1 || '');
    const sampleWords = computeEssayStats(item.sampleParagraph).wordCount;

    bodyHtml = `
      <h2 class="card-topic-title">${escapeHtml(item.topic)}</h2>
      <div class="outline-preview" aria-label="Bố cục 3 phần">
        <span>1. Nêu vấn đề</span>
        <span class="outline-sep" aria-hidden="true">→</span>
        <span>2. Triển khai</span>
        <span class="outline-sep" aria-hidden="true">→</span>
        <span>3. Kết luận</span>
      </div>
    `;

    const outlineHtml = (item.outline || [])
      .map(
        (step) => `
          <div class="outline-step">
            <div class="outline-step-badge" aria-hidden="true">${step.step}</div>
            <div class="outline-step-body">
              <h3 class="outline-step-title">${escapeHtml(step.title)}</h3>
              <ul class="outline-step-points">
                ${(step.points || []).map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}
              </ul>
            </div>
          </div>
        `
      )
      .join('');

    answerInnerHtml = `
      <div class="answer-row">
        <span class="answer-label">Dàn ý chi tiết theo cấu trúc chấm</span>
        <div class="outline-timeline">${outlineHtml}</div>
      </div>
      <div class="answer-row">
        <span class="answer-label">Đoạn văn mẫu tham khảo (${sampleWords} từ)</span>
        <p class="sample-paragraph">${escapeHtml(item.sampleParagraph)}</p>
      </div>
    `;

    practiceFieldsHtml = `
      <div class="practice-field">
        <div class="essay-label-row">
          <label class="practice-label" for="p-${sectionId}-${item.id}-f1">Bài viết của bạn (1 đoạn liền mạch, 10–15 dòng)</label>
          <span class="essay-metrics" data-essay-metrics>${draftStats.wordCount} từ · ~${draftStats.estimatedLines} dòng · ${draftStats.paragraphCount} đoạn</span>
        </div>
        <textarea
          id="p-${sectionId}-${item.id}-f1"
          class="practice-textarea practice-textarea--essay"
          rows="8"
          data-field="field1"
          placeholder="Viết 1 đoạn văn nghị luận hoàn chỉnh gồm: (1) Nêu vấn đề, (2) Triển khai (giải thích, thực trạng, giải pháp), (3) Kết luận. Dùng Enter để chấm điểm (Shift+Enter xuống dòng)…"
        >${f1Val}</textarea>
      </div>
    `;
  }

  const hasResult = Boolean(practiceEntry?.result);
  const hasSaved = hasPracticeContent(sectionId, practiceEntry, item);
  const quickClearLabel = isNghiLuan ? 'Xoá bài' : 'Xoá đáp án';
  const feedbackHtml = hasResult ? renderPracticeFeedback(sectionId, practiceEntry.result) : '';

  return `
    <article
      class="exercise-card${isOpen ? ' is-open' : ''}${isViewed ? ' is-viewed' : ''}${isPracticeOpen ? ' is-practice-open' : ''}${isNghiLuan ? ' exercise-card--essay' : ''}"
      data-id="${item.id}"
      data-flip-id="${escapeHtml(flipId)}"
      tabindex="-1"
    >
      <div class="card-head">
        <div class="card-meta-left">
          <span class="card-number">${numberLabel}</span>
          ${extraMetaHtml}
          ${viewedBadge}
          ${aiBadge}
        </div>
        <div class="card-meta-right">
          ${verdictBadge}
        </div>
      </div>

      <div class="card-body">
        ${bodyHtml}
      </div>

      <div class="card-footer">
        <button
          class="toggle-practice-btn"
          type="button"
          data-action="toggle-practice"
          aria-expanded="${isPracticeOpen ? 'true' : 'false'}"
          aria-controls="${escapeHtml(practiceId)}"
        >
          <span class="btn-icon">${renderIcon('edit', 15)}</span>
          <span>${practiceToggleLabel}</span>
        </button>

        <button
          class="toggle-answer-btn"
          type="button"
          data-action="toggle-answer"
          aria-expanded="${isOpen ? 'true' : 'false'}"
          aria-controls="${escapeHtml(answerId)}"
        >
          <span>${answerToggleLabel}</span>
          <span class="toggle-chevron">${renderIcon('chevronDown', 16)}</span>
        </button>

        <button
          class="quick-clear-btn"
          type="button"
          data-action="clear-practice"
          aria-label="${escapeHtml(resetLabel)}"
          ${hasSaved ? '' : 'hidden'}
        >
          <span class="btn-icon">${renderIcon('trash', 15)}</span>
          <span>${quickClearLabel}</span>
        </button>
      </div>

      <div id="${escapeHtml(practiceId)}" class="card-practice" ${isPracticeOpen ? '' : 'hidden'}>
        <div class="card-practice-inner">
          <div class="practice-grid">
            ${practiceFieldsHtml}
          </div>
          <div class="practice-actions">
            <button class="practice-submit-btn" type="button" data-action="check-answer">
              ${renderIcon('target', 16)}
              <span>${submitLabel}</span>
            </button>
            <button class="practice-reset-btn" type="button" data-action="clear-practice">
              ${renderIcon('trash', 15)}
              <span>${resetLabel}</span>
            </button>
          </div>
          <div class="practice-feedback" ${hasResult ? '' : 'hidden'}>
            ${feedbackHtml}
          </div>
        </div>
      </div>

      <div id="${escapeHtml(answerId)}" class="card-answer" ${isOpen ? '' : 'hidden'}>
        <div class="card-answer-inner">
          ${answerInnerHtml}
        </div>
      </div>
    </article>
  `;
}

export function renderEmptyState(container, query, activeFilter) {
  const hasFilter = activeFilter !== 'all';
  const hasQuery = Boolean(query && query.trim());
  let desc = 'Không tìm thấy bài tập phù hợp.';
  if (hasQuery && hasFilter) {
    desc = `Không có câu nào khớp với “${escapeHtml(query.trim())}” trong mục “${escapeHtml(activeFilter)}”.`;
  } else if (hasQuery) {
    desc = `Không có câu nào khớp với từ khoá “${escapeHtml(query.trim())}”.`;
  } else if (hasFilter) {
    desc = `Không có câu nào thuộc phân loại “${escapeHtml(activeFilter)}”.`;
  }

  container.innerHTML = `
    <div class="state-panel">
      <div class="state-icon">${renderIcon('empty', 24)}</div>
      <h2 class="state-title">Không tìm thấy bài tập nào</h2>
      <p class="state-desc">${desc}</p>
      <button id="clear-filters-btn" class="primary-btn" type="button">Xoá bộ lọc</button>
    </div>
  `;
}

export function renderLoadError(container, message) {
  container.innerHTML = `
    <div class="state-panel">
      <div class="state-icon">${renderIcon('empty', 24)}</div>
      <h2 class="state-title">Không thể tải dữ liệu bài tập</h2>
      <p class="state-desc">${escapeHtml(message)} Hãy kiểm tra kết nối hoặc mở trang qua máy chủ tĩnh (ví dụ: python -m http.server 5500).</p>
      <button id="retry-load-btn" class="primary-btn" type="button">Thử tải lại</button>
    </div>
  `;
}
