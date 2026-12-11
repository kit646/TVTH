const gsap = window.gsap;
const Flip = window.Flip;

if (gsap && Flip) {
  gsap.registerPlugin(Flip);
}

let isReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let tabTimeline = null;
let tabCardsTween = null;
let pillTween = null;
let activeFlipAnim = null;
let lockedTimeline = null;
let isSwappingOut = false;
const cardTimelines = new WeakMap();
const practiceTimelines = new WeakMap();

if (gsap && typeof gsap.matchMedia === 'function') {
  const mm = gsap.matchMedia();
  mm.add(
    {
      reduceMotion: '(prefers-reduced-motion: reduce)',
      allowMotion: '(prefers-reduced-motion: no-preference)',
    },
    (context) => {
      isReducedMotion = Boolean(context.conditions.reduceMotion);
      return () => {};
    }
  );
}

function getNearViewportCards(cards, minCount = 18) {
  const vh = window.innerHeight || 800;
  const near = [];
  const offscreen = [];
  cards.forEach((card, idx) => {
    if (idx < minCount) {
      near.push(card);
      return;
    }
    const rect = card.getBoundingClientRect();
    if (rect.bottom >= -200 && rect.top <= vh + 300) {
      near.push(card);
    } else {
      offscreen.push(card);
    }
  });
  return { near, offscreen };
}

function cancelActiveTabAnimations(panelEl, cardsListEl) {
  if (tabTimeline) {
    tabTimeline.kill();
    tabTimeline = null;
  }
  if (tabCardsTween) {
    tabCardsTween.kill();
    tabCardsTween = null;
  }
  if (activeFlipAnim) {
    activeFlipAnim.progress(1).kill();
    activeFlipAnim = null;
  }
  isSwappingOut = false;

  if (cardsListEl) {
    cardsListEl.classList.remove('is-animating');
    cardsListEl.style.minHeight = '';
    if (gsap) {
      const cards = cardsListEl.querySelectorAll('.exercise-card');
      if (cards.length) {
        gsap.killTweensOf(cards);
        gsap.set(cards, { clearProps: 'transform,opacity,visibility' });
      }
    }
  }

  if (panelEl && gsap) {
    gsap.killTweensOf(panelEl);
    gsap.set(panelEl, { clearProps: 'transform,opacity,visibility' });
  }
}

export function animatePageIntro() {
  if (!gsap) return;
  const targets = document.querySelectorAll('.site-header, .tabs-shell');
  if (!targets.length) return;

  if (isReducedMotion) {
    gsap.fromTo(
      targets,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.2, clearProps: 'opacity,visibility' }
    );
    return;
  }

  gsap.fromTo(
    targets,
    { autoAlpha: 0, y: 16 },
    {
      autoAlpha: 1,
      y: 0,
      duration: 0.55,
      stagger: 0.08,
      ease: 'power3.out',
      force3D: true,
      clearProps: 'transform,opacity,visibility',
    }
  );
}

export function moveTabPill(pillEl, targetTabEl, immediate = false) {
  if (!pillEl || !targetTabEl) return;
  const x = targetTabEl.offsetLeft;
  const width = targetTabEl.offsetWidth;

  if (pillTween) {
    pillTween.kill();
    pillTween = null;
  }

  if (!gsap || immediate || isReducedMotion) {
    if (gsap) {
      gsap.set(pillEl, { x, width, overwrite: true });
    } else {
      pillEl.style.transform = `translateX(${x}px)`;
      pillEl.style.width = `${width}px`;
    }
    return;
  }

  pillTween = gsap.to(pillEl, {
    x,
    width,
    duration: 0.42,
    ease: 'expo.out',
    overwrite: true,
    force3D: true,
    onComplete: () => {
      pillTween = null;
    },
  });
}

export function animateTabSwitch(panelEl, cardsListEl, onSwapContent) {
  const wasMidFadeOut = isSwappingOut;
  cancelActiveTabAnimations(panelEl, cardsListEl);

  if (!gsap || !panelEl) {
    onSwapContent();
    return;
  }

  const STAGGER_LIMIT = 12;

  const runCardsEntrance = () => {
    const cards = cardsListEl
      ? gsap.utils.toArray(cardsListEl.querySelectorAll('.exercise-card'))
      : [];
    if (!cards.length) {
      if (cardsListEl) {
        cardsListEl.classList.remove('is-animating');
        cardsListEl.style.minHeight = '';
      }
      return null;
    }

    const animated = cards.slice(0, STAGGER_LIMIT);
    const rest = cards.slice(STAGGER_LIMIT);

    if (rest.length) {
      gsap.set(rest, { autoAlpha: 1, y: 0, clearProps: 'transform,opacity,visibility' });
    }

    cardsListEl.classList.add('is-animating');
    tabCardsTween = gsap.fromTo(
      animated,
      { autoAlpha: 0, y: 24 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.48,
        stagger: 0.038,
        ease: 'power3.out',
        force3D: true,
        overwrite: 'auto',
        clearProps: 'transform,opacity,visibility',
        onComplete: () => {
          tabCardsTween = null;
          if (cardsListEl) {
            cardsListEl.classList.remove('is-animating');
            cardsListEl.style.minHeight = '';
          }
        },
      }
    );
    return tabCardsTween;
  };

  if (isReducedMotion) {
    tabTimeline = gsap.timeline({
      onComplete: () => {
        tabTimeline = null;
      },
    });
    if (wasMidFadeOut) {
      onSwapContent();
      tabTimeline.fromTo(
        panelEl,
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.16, ease: 'power1.out', clearProps: 'opacity,visibility' }
      );
    } else {
      isSwappingOut = true;
      tabTimeline
        .to(panelEl, { autoAlpha: 0, duration: 0.12, ease: 'power1.out' })
        .add(() => {
          isSwappingOut = false;
          onSwapContent();
        })
        .to(panelEl, {
          autoAlpha: 1,
          duration: 0.16,
          ease: 'power1.out',
          clearProps: 'opacity,visibility',
        });
    }
    return;
  }

  if (wasMidFadeOut) {
    // Already mid-fade-out from a rapid previous click: swap immediately without restarting fade-out
    onSwapContent();
    gsap.set(panelEl, { autoAlpha: 1, y: 0, clearProps: 'transform,opacity,visibility' });
    runCardsEntrance();
    return;
  }

  if (cardsListEl && cardsListEl.offsetHeight > 0) {
    cardsListEl.style.minHeight = `${cardsListEl.offsetHeight}px`;
  }
  isSwappingOut = true;

  tabTimeline = gsap.timeline({
    onComplete: () => {
      tabTimeline = null;
      isSwappingOut = false;
      onSwapContent();
      if (cardsListEl) {
        cardsListEl.style.minHeight = '';
      }
      gsap.set(panelEl, { autoAlpha: 1, y: 0, clearProps: 'transform,opacity,visibility' });
      runCardsEntrance();
    },
  });

  tabTimeline.to(panelEl, {
    autoAlpha: 0,
    y: -12,
    duration: 0.22,
    ease: 'power2.in',
    force3D: true,
  });
}

export function setHighlightsImmediate(cardEl, open) {
  const marks = cardEl.querySelectorAll('.lk-mark');
  if (!marks.length) return;
  marks.forEach((mark) => mark.classList.toggle('is-revealed', open));
  if (gsap) {
    gsap.killTweensOf(marks);
    gsap.set(marks, {
      backgroundSize: open ? '100% 100%' : '0% 100%',
      overwrite: true,
    });
  } else {
    marks.forEach((mark) => {
      mark.style.backgroundSize = open ? '100% 100%' : '0% 100%';
    });
  }
}

function toggleCardSection(
  cardEl,
  panelEl,
  innerEl,
  open,
  timelineMap,
  { onBeforeOpen, onOpenTimeline, onCloseTimeline, onReduced } = {}
) {
  if (!cardEl || !panelEl) return;

  const prev = timelineMap.get(cardEl);
  if (prev) {
    prev.kill();
    timelineMap.delete(cardEl);
  }
  if (gsap) {
    gsap.killTweensOf(panelEl);
    if (innerEl) gsap.killTweensOf(innerEl);
  }

  if (!gsap || isReducedMotion) {
    panelEl.hidden = !open;
    if (gsap) {
      gsap.set(panelEl, { clearProps: 'height,opacity,visibility' });
      if (innerEl) gsap.set(innerEl, { clearProps: 'transform,opacity,visibility' });
    }
    if (onReduced) onReduced();
    return;
  }

  const tl = gsap.timeline({
    onComplete: () => {
      timelineMap.delete(cardEl);
    },
  });
  timelineMap.set(cardEl, tl);

  if (open) {
    const wasHidden = panelEl.hidden;
    const startH = wasHidden ? 0 : panelEl.offsetHeight;
    const startAlpha = wasHidden
      ? 0
      : parseFloat(window.getComputedStyle(panelEl).opacity) || 0;

    panelEl.hidden = false;
    panelEl.style.height = 'auto';
    const targetH = panelEl.offsetHeight;

    if (onBeforeOpen) onBeforeOpen();

    tl.fromTo(
      panelEl,
      { height: startH, autoAlpha: startAlpha },
      {
        height: targetH,
        autoAlpha: 1,
        duration: 0.38,
        ease: 'power2.out',
        clearProps: 'height,opacity,visibility',
      },
      0
    );

    if (innerEl) {
      tl.fromTo(
        innerEl,
        { autoAlpha: wasHidden ? 0 : 0.7, y: wasHidden ? 8 : 0 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.3,
          ease: 'power2.out',
          force3D: true,
          clearProps: 'transform,opacity,visibility',
        },
        0.05
      );
    }

    if (onOpenTimeline) onOpenTimeline(tl);
  } else {
    const currentH = panelEl.hidden ? 0 : panelEl.offsetHeight;
    if (onCloseTimeline) onCloseTimeline(tl);

    tl.fromTo(
      panelEl,
      { height: currentH },
      {
        height: 0,
        autoAlpha: 0,
        duration: 0.26,
        ease: 'power2.inOut',
        onComplete: () => {
          panelEl.hidden = true;
          gsap.set(panelEl, { clearProps: 'height,opacity,visibility' });
          if (innerEl) gsap.set(innerEl, { clearProps: 'transform,opacity,visibility' });
        },
      },
      0
    );
  }
}

export function animateAnswerToggle(cardEl, open) {
  if (!cardEl) return;
  const answerEl = cardEl.querySelector('.card-answer');
  const innerEl = cardEl.querySelector('.card-answer-inner');
  const marks = cardEl.querySelectorAll('.lk-mark');
  if (gsap && marks.length) gsap.killTweensOf(marks);

  toggleCardSection(cardEl, answerEl, innerEl, open, cardTimelines, {
    onBeforeOpen: () => {
      marks.forEach((mark) => mark.classList.add('is-revealed'));
    },
    onOpenTimeline: (tl) => {
      if (marks.length) {
        tl.to(
          marks,
          {
            backgroundSize: '100% 100%',
            duration: 0.35,
            stagger: 0.08,
            ease: 'power2.out',
          },
          0.08
        );
      }
    },
    onCloseTimeline: (tl) => {
      marks.forEach((mark) => mark.classList.remove('is-revealed'));
      if (marks.length) {
        tl.to(
          marks,
          {
            backgroundSize: '0% 100%',
            duration: 0.2,
            stagger: { each: 0.03, from: 'end' },
            ease: 'power2.out',
          },
          0
        );
      }
    },
    onReduced: () => setHighlightsImmediate(cardEl, open),
  });
}

export function animatePracticeToggle(cardEl, open) {
  if (!cardEl) return;
  const practiceEl = cardEl.querySelector('.card-practice');
  const innerEl = cardEl.querySelector('.card-practice-inner');
  toggleCardSection(cardEl, practiceEl, innerEl, open, practiceTimelines);
}

export function animateFeedbackReveal(feedbackEl) {
  if (!feedbackEl || !gsap) return;
  gsap.killTweensOf(feedbackEl);
  if (isReducedMotion) {
    gsap.fromTo(feedbackEl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.16, clearProps: 'opacity,visibility' });
    return;
  }
  gsap.fromTo(
    feedbackEl,
    { autoAlpha: 0, y: 6 },
    {
      autoAlpha: 1,
      y: 0,
      duration: 0.28,
      ease: 'power2.out',
      force3D: true,
      clearProps: 'transform,opacity,visibility',
    }
  );
}

export function animateProgress(fillEl, ratio) {
  if (!fillEl) return;
  const clamped = Math.max(0, Math.min(1, ratio));
  if (!gsap || isReducedMotion) {
    if (gsap) gsap.set(fillEl, { scaleX: clamped, overwrite: true });
    else fillEl.style.transform = `scaleX(${clamped})`;
    return;
  }

  gsap.to(fillEl, {
    scaleX: clamped,
    duration: 0.45,
    ease: 'power2.out',
    overwrite: true,
    force3D: true,
  });
}

export function animateListFlip(containerEl, updateDomFn) {
  if (!containerEl) {
    updateDomFn();
    return;
  }

  if (activeFlipAnim) {
    activeFlipAnim.progress(1).kill();
    activeFlipAnim = null;
  }
  containerEl.classList.remove('is-animating');

  if (!gsap || !Flip || isReducedMotion) {
    updateDomFn();
    return;
  }

  const existing = containerEl.querySelectorAll('.exercise-card');
  if (!existing.length) {
    updateDomFn();
    const next = gsap.utils.toArray(containerEl.querySelectorAll('.exercise-card'));
    const { near, offscreen } = getNearViewportCards(next, 12);
    if (offscreen.length) {
      gsap.set(offscreen, { clearProps: 'transform,opacity,visibility' });
    }
    if (near.length) {
      containerEl.classList.add('is-animating');
      gsap.fromTo(
        near,
        { autoAlpha: 0, y: 16 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.36,
          stagger: 0.03,
          ease: 'power2.out',
          force3D: true,
          clearProps: 'transform,opacity,visibility',
          onComplete: () => containerEl.classList.remove('is-animating'),
        }
      );
    }
    return;
  }

  const state = Flip.getState(existing);
  updateDomFn();

  const nextCards = gsap.utils.toArray(containerEl.querySelectorAll('.exercise-card'));
  if (!nextCards.length) return;

  const { near, offscreen } = getNearViewportCards(nextCards, 18);
  if (offscreen.length) {
    gsap.set(offscreen, { clearProps: 'transform,opacity,visibility' });
  }

  containerEl.classList.add('is-animating');
  activeFlipAnim = Flip.from(state, {
    targets: near.length ? near : nextCards.slice(0, 18),
    duration: 0.48,
    ease: 'power2.inOut',
    simple: true,
    stagger: 0.012,
    prune: true,
    onEnter: (elements) =>
      gsap.fromTo(
        elements.slice(0, 16),
        { autoAlpha: 0, y: 12 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.32,
          ease: 'power2.out',
          force3D: true,
          clearProps: 'transform,opacity,visibility',
        }
      ),
    onComplete: () => {
      activeFlipAnim = null;
      containerEl.classList.remove('is-animating');
      gsap.set(nextCards, { clearProps: 'transform,opacity,visibility' });
    },
  });
}

export function animateLockedTab(tabEl, tooltipEl) {
  if (!tabEl) return;

  if (lockedTimeline) {
    lockedTimeline.kill();
    lockedTimeline = null;
  }

  if (tooltipEl) {
    tooltipEl.hidden = false;
  }

  if (!gsap) {
    if (tooltipEl) {
      window.setTimeout(() => {
        tooltipEl.hidden = true;
      }, 2200);
    }
    return;
  }

  lockedTimeline = gsap.timeline({
    onComplete: () => {
      if (tooltipEl) tooltipEl.hidden = true;
      lockedTimeline = null;
    },
  });

  if (!isReducedMotion) {
    lockedTimeline.fromTo(
      tabEl,
      { x: 0 },
      {
        keyframes: [
          { x: -5, duration: 0.06 },
          { x: 5, duration: 0.06 },
          { x: -4, duration: 0.06 },
          { x: 4, duration: 0.06 },
          { x: -2, duration: 0.05 },
          { x: 0, duration: 0.05 },
        ],
        ease: 'power1.inOut',
        force3D: true,
        clearProps: 'transform',
      },
      0
    );
  }

  if (tooltipEl) {
    lockedTimeline
      .fromTo(
        tooltipEl,
        { autoAlpha: 0, y: isReducedMotion ? 0 : -6 },
        { autoAlpha: 1, y: 0, duration: 0.2, ease: 'power2.out', force3D: true },
        0
      )
      .to(
        tooltipEl,
        { autoAlpha: 0, y: isReducedMotion ? 0 : -4, duration: 0.25, ease: 'power2.in' },
        '+=1.8'
      );
  }
}

export function animateToastShow(toastEl) {
  if (!toastEl) return;
  toastEl.hidden = false;
  if (!gsap) return;
  gsap.killTweensOf(toastEl);
  gsap.fromTo(
    toastEl,
    { autoAlpha: 0, y: isReducedMotion ? 0 : 14 },
    {
      autoAlpha: 1,
      y: 0,
      duration: isReducedMotion ? 0.14 : 0.24,
      ease: 'power2.out',
      force3D: true,
      clearProps: 'transform',
    }
  );
}

export function animateToastHide(toastEl) {
  if (!toastEl || toastEl.hidden) return;
  if (!gsap) {
    toastEl.hidden = true;
    return;
  }
  gsap.killTweensOf(toastEl);
  gsap.to(toastEl, {
    autoAlpha: 0,
    y: isReducedMotion ? 0 : 10,
    duration: isReducedMotion ? 0.12 : 0.18,
    ease: 'power2.in',
    onComplete: () => {
      toastEl.hidden = true;
      gsap.set(toastEl, { clearProps: 'transform,opacity,visibility' });
    },
  });
}
