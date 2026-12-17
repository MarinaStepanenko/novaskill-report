/* =========================================================
   NovaSkill — логика интерактива
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Общие помощники ---------- */
  const nf0 = new Intl.NumberFormat('ru-RU');
  const nf1 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const motionOK = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const plural = (n, forms) => {
    const n10 = n % 10;
    const n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
    return forms[2];
  };
  const MANAGER = ['менеджер', 'менеджера', 'менеджеров'];
  const DAY = ['день', 'дня', 'дней'];

  const byId = (id) => document.getElementById(id);

  function animateNumber(el, to, format, duration = 420) {
    if (!el) return;
    const hasPrev = el.dataset.value !== undefined;
    const from = hasPrev ? Number(el.dataset.value) : to;
    el.dataset.value = String(to);
    if (el._raf) cancelAnimationFrame(el._raf);
    if (!motionOK() || !hasPrev || !Number.isFinite(from) || from === to) {
      el.textContent = format(to);
      return;
    }
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = format(from + (to - from) * eased);
      if (p < 1) el._raf = requestAnimationFrame(tick);
    };
    el._raf = requestAnimationFrame(tick);
  }

  /* =========================================================
     1. ПЕРИОД: ИЮНЬ / ИЮЛЬ / АВГУСТ
     ========================================================= */
  const MONTH_ORDER = ['june', 'july', 'august'];
  const MONTHS = {
    june:   { label: 'Июнь',   days: 30, warm: 92,  hot: 9 },
    july:   { label: 'Июль',   days: 31, warm: 127, hot: 14 },
    august: { label: 'Август', days: 31, warm: 176, hot: 18 }
  };
  const CHART_MAX = 200;

  const periodButtons = Array.from(document.querySelectorAll('[data-period]'));
  const warmVal = byId('warmVal');
  const hotVal = byId('hotVal');
  const ratioVal = byId('ratioVal');
  const monthlyWarmVal = byId('monthlyWarmVal');
  const monthlySub = byId('monthlySub');
  const warmDelta = byId('warmDelta');
  const hotDelta = byId('hotDelta');
  const chartPlot = byId('chartPlot');
  const chartMonths = byId('chartMonths');
  const chartDetail = byId('chartDetail');
  const flowChart = byId('flowChart');
  const periodAnnounce = byId('periodAnnounce');

  let currentPeriod = 'august';

  function buildChart() {
    if (!chartPlot || !chartMonths) return;
    MONTH_ORDER.forEach((key) => {
      const m = MONTHS[key];
      const group = document.createElement('div');
      group.className = 'bar-group';
      group.dataset.month = key;
      group.innerHTML =
        '<div class="bar-pair" aria-hidden="true">' +
          '<div class="bar bar--warm" style="--h:' + (m.warm / CHART_MAX * 100).toFixed(2) + '%"><span class="bar__value">' + m.warm + '</span></div>' +
          '<div class="bar bar--hot" style="--h:' + (m.hot / CHART_MAX * 100).toFixed(2) + '%"><span class="bar__value">' + m.hot + '</span></div>' +
        '</div>';
      chartPlot.appendChild(group);

      const month = document.createElement('span');
      month.dataset.month = key;
      month.textContent = m.label;
      chartMonths.appendChild(month);
    });
  }

  function selectPeriod(key) {
    const m = MONTHS[key];
    if (!m) return;
    const base = MONTHS.june;
    currentPeriod = key;

    periodButtons.forEach((btn) => {
      const on = btn.dataset.period === key;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    animateNumber(warmVal, m.warm, (v) => nf0.format(Math.round(v)));
    animateNumber(hotVal, m.hot, (v) => nf0.format(Math.round(v)));
    animateNumber(ratioVal, m.warm / m.hot, (v) => nf1.format(v));
    animateNumber(monthlyWarmVal, m.warm * m.days, (v) => nf0.format(Math.round(v)));

    if (monthlySub) {
      monthlySub.innerHTML = 'за ' + m.days + ' ' + plural(m.days, DAY) + ' · <b>' + nf0.format(m.hot * m.days) + '</b> горячих';
    }

    const dw = Math.round((m.warm / base.warm - 1) * 100);
    const dh = Math.round((m.hot / base.hot - 1) * 100);
    if (warmDelta) {
      warmDelta.classList.toggle('delta--flat', dw === 0);
      warmDelta.textContent = dw === 0 ? 'июнь — база сравнения' : '↑ +' + dw + '% к июню';
    }
    if (hotDelta) {
      hotDelta.classList.toggle('delta--flat', dh === 0);
      hotDelta.textContent = dh === 0 ? 'июнь — база сравнения' : '↑ +' + dh + '% к июню';
    }

    if (chartPlot) {
      Array.from(chartPlot.children).forEach((group) => {
        group.classList.toggle('is-active', group.dataset.month === key);
      });
    }
    if (chartMonths) {
      Array.from(chartMonths.children).forEach((label) => {
        label.classList.toggle('is-active', label.dataset.month === key);
      });
    }

    const ratioText = nf1.format(m.warm / m.hot);
    if (chartDetail) {
      chartDetail.innerHTML =
        m.label + ' · <b>' + m.warm + '</b> тёплых и <b>' + m.hot + '</b> горячих в день · 1 горячая заявка на ' + ratioText + ' тёплого контакта';
    }
    if (flowChart) {
      flowChart.setAttribute(
        'aria-label',
        'График контактов в день по месяцам: ' +
          MONTH_ORDER.map((k) => MONTHS[k].label + ' — ' + MONTHS[k].warm + ' тёплых и ' + MONTHS[k].hot + ' горячих').join('; ') +
          '. Выбран месяц — ' + m.label + '.'
      );
    }
    if (periodAnnounce) {
      periodAnnounce.textContent = 'Выбран ' + m.label.toLowerCase() + ': ' + m.warm + ' тёплых контактов и ' + m.hot + ' горячих заявок в день.';
    }
  }

  buildChart();
  periodButtons.forEach((btn) => btn.addEventListener('click', () => selectPeriod(btn.dataset.period)));
  selectPeriod(currentPeriod);

  /* =========================================================
     2. ВОРОНКА: ТЁПЛЫЕ / ГОРЯЧИЕ
     ========================================================= */
  const FUNNEL = {
    warm: {
      label: 'Тёплые контакты',
      stages: [
        { name: 'Начали диалог', value: 64 },
        { name: 'Оформили заказ или внесли деньги', value: 18 },
        { name: 'Полностью оплатили за 14 дней', value: 7 }
      ],
      insight: 'Из 100 тёплых контактов до оплаты доходят только 7. Главная потеря — переход от диалога к заказу: его проходит 28% начавших разговор.'
    },
    hot: {
      label: 'Горячие заявки',
      stages: [
        { name: 'Начали диалог', value: 82 },
        { name: 'Оформили заказ или внесли деньги', value: 61 },
        { name: 'Полностью оплатили за 14 дней', value: 43 }
      ],
      insight: 'Из 100 горячих заявок до оплаты доходят 43 — в 6 раз чаще, чем в тёплом потоке. Быстрый ответ на горячие заявки в вечерней смене — самая денежная точка роста.'
    }
  };

  const funnelButtons = Array.from(document.querySelectorAll('[data-funnel]'));
  const funnelCard = byId('funnelCard');
  const funnelSide = byId('funnelSide');
  const funnelTotal = byId('funnelTotal');
  const funnelInsight = byId('funnelInsight');
  const compareRows = Array.from(document.querySelectorAll('[data-compare]'));

  const funnelNameEls = [0, 1, 2].map((i) => byId('funnelName' + i));
  const funnelValueEls = [0, 1, 2].map((i) => byId('funnelValue' + i));
  const funnelFillEls = [0, 1, 2].map((i) => byId('funnelFill' + i));
  const conv1Val = byId('conv1Val');
  const conv2Val = byId('conv2Val');

  function selectFunnel(type) {
    const f = FUNNEL[type];
    if (!f) return;

    funnelButtons.forEach((btn) => {
      const on = btn.dataset.funnel === type;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    if (funnelCard) funnelCard.dataset.type = type;
    if (funnelSide) funnelSide.dataset.type = type;

    f.stages.forEach((stage, i) => {
      if (funnelNameEls[i]) funnelNameEls[i].textContent = stage.name;
      if (funnelValueEls[i]) funnelValueEls[i].textContent = String(stage.value);
      if (funnelFillEls[i]) funnelFillEls[i].style.width = stage.value + '%';
    });

    const c1 = Math.round(f.stages[1].value / f.stages[0].value * 100);
    const c2 = Math.round(f.stages[2].value / f.stages[1].value * 100);
    if (conv1Val) conv1Val.textContent = c1 + '%';
    if (conv2Val) conv2Val.textContent = c2 + '%';

    if (funnelTotal) {
      funnelTotal.innerHTML = 'До оплаты доходят <b>' + f.stages[2].value + ' из 100</b>';
    }
    if (funnelInsight) funnelInsight.textContent = f.insight;

    compareRows.forEach((row) => {
      row.classList.toggle('is-active', row.dataset.compare === type);
    });
  }

  funnelButtons.forEach((btn) => btn.addEventListener('click', () => selectFunnel(btn.dataset.funnel)));
  selectFunnel('warm');

  /* =========================================================
     3. КАЛЬКУЛЯТОР ШТАТА
     ========================================================= */
  const calcCard = byId('calcCard');
  const rangeEl = byId('shiftRange');
  const minusBtn = byId('minusBtn');
  const plusBtn = byId('plusBtn');
  const shiftCount = byId('shiftCount');
  const statusBadgeText = byId('statusBadgeText');
  const workloadVal = byId('workloadVal');
  const capacityVal = byId('capacityVal');
  const gapLabel = byId('gapLabel');
  const gapVal = byId('gapVal');
  const gapSub = byId('gapSub');
  const loadPctEl = byId('loadPct');
  const loadFill = byId('loadFill');
  const calcMessage = byId('calcMessage');

  const MIN_SHIFT = 3;
  const MAX_SHIFT = 12;
  const NEED_HOURS = 48;
  const HOURS_PER_MANAGER = 7;
  const REQUIRED_IN_SHIFT = NEED_HOURS / HOURS_PER_MANAGER; // 6,857 → 7
  const STATUS_LABEL = { deficit: 'Дефицит', balance: 'Баланс', reserve: 'Резерв' };

  function updateCalculator() {
    const n = Number(rangeEl.value);
    const workload = NEED_HOURS / n;
    const capacity = n * HOURS_PER_MANAGER;
    const gap = capacity - NEED_HOURS;
    const loadPct = workload / HOURS_PER_MANAGER * 100;
    const status = n < REQUIRED_IN_SHIFT ? 'deficit' : (n === Math.ceil(REQUIRED_IN_SHIFT) ? 'balance' : 'reserve');
    const word = plural(n, MANAGER);

    calcCard.dataset.status = status;
    shiftCount.textContent = String(n);
    statusBadgeText.textContent = STATUS_LABEL[status];

    workloadVal.textContent = nf1.format(workload) + ' ч';
    capacityVal.textContent = capacity + ' ч';

    if (gap >= 0) {
      gapLabel.textContent = 'Запас смены';
      gapVal.textContent = '+' + gap + ' ч';
      gapSub.textContent = Math.round(gap / NEED_HOURS * 100) + '% к потоку';
    } else {
      gapLabel.textContent = 'Дефицит ёмкости';
      gapVal.textContent = '−' + Math.abs(gap) + ' ч';
      gapSub.textContent = '−' + Math.round(-gap / NEED_HOURS * 100) + '% к потоку';
    }

    loadPctEl.textContent = Math.round(loadPct) + '% нормы';
    loadFill.style.width = Math.min(loadPct, 100).toFixed(1) + '%';
    rangeEl.style.setProperty('--fill', ((n - MIN_SHIFT) / (MAX_SHIFT - MIN_SHIFT) * 100).toFixed(2) + '%');

    let message;
    if (status === 'deficit') {
      const missing = Math.ceil(REQUIRED_IN_SHIFT) - n;
      const overload = Math.round((workload - HOURS_PER_MANAGER) / HOURS_PER_MANAGER * 100);
      message = 'В смене ' + n + ' ' + word + ': 48 ч ÷ ' + n + ' = ' + nf1.format(workload) +
        ' ч на человека при норме 7 ч. Перегрузка ' + overload + '% — не хватает ' + missing + ' ' +
        (missing === 1 ? 'менеджера' : 'менеджеров') + ' до баланса, поток не помещается в смену.';
    } else if (status === 'balance') {
      message = 'В смене ' + n + ' ' + word + ': 48 ч ÷ ' + n + ' ≈ ' + nf1.format(workload) +
        ' ч на человека при норме 7 ч. Поток закрывается без перегрузки — это и есть расчётная потребность.';
    } else {
      message = 'В смене ' + n + ' ' + word + ': 48 ч ÷ ' + n + ' = ' + nf1.format(workload) +
        ' ч на человека. Ёмкость смены ' + capacity + ' ч — запас ' + gap + ' ч (' +
        Math.round(gap / NEED_HOURS * 100) + '%) на вечерний пик, отпуска и болезни.';
    }
    calcMessage.textContent = message;

    minusBtn.disabled = n <= MIN_SHIFT;
    plusBtn.disabled = n >= MAX_SHIFT;
    rangeEl.setAttribute(
      'aria-valuetext',
      n + ' ' + word + ' в смене — ' + STATUS_LABEL[status].toLowerCase() + ', нагрузка ' + nf1.format(workload) + ' ч из 7'
    );
  }

  function stepShift(delta) {
    const next = Math.min(MAX_SHIFT, Math.max(MIN_SHIFT, Number(rangeEl.value) + delta));
    if (next === Number(rangeEl.value)) return;
    rangeEl.value = String(next);
    updateCalculator();
  }

  rangeEl.addEventListener('input', updateCalculator);
  minusBtn.addEventListener('click', () => stepShift(-1));
  plusBtn.addEventListener('click', () => stepShift(1));
  updateCalculator();

  /* =========================================================
     4. МОДАЛЬНОЕ ОКНО «ПОКАЗАТЬ РЕКОМЕНДАЦИЮ»
     ========================================================= */
  const modal = byId('recommendationModal');
  const modalDialog = modal ? modal.querySelector('.modal__dialog') : null;
  const modalCloseBtn = modal ? modal.querySelector('.modal__close') : null;
  const openers = Array.from(document.querySelectorAll('[data-open-recommendation]'));
  let lastFocused = null;

  function openModal(opener) {
    if (!modal) return;
    lastFocused = opener || document.activeElement;
    modal.removeAttribute('inert');
    modal.setAttribute('aria-hidden', 'false');
    modal.classList.add('is-open');
    document.body.classList.add('modal-open');
    window.setTimeout(() => {
      const firstFocusable = modalDialog ? modalDialog.querySelector('.modal__close') : null;
      if (modal.classList.contains('is-open') && firstFocusable) firstFocusable.focus({ preventScroll: true });
    }, 40);
  }

  function closeModal(restoreFocus = true) {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    modal.setAttribute('inert', '');
    document.body.classList.remove('modal-open');
    if (restoreFocus && lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus({ preventScroll: true });
    }
  }

  function isModalOpen() {
    return modal && modal.classList.contains('is-open');
  }

  openers.forEach((btn) => btn.addEventListener('click', (event) => openModal(event.currentTarget)));

  if (modal) {
    modal.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', (event) => {
        if (el.hasAttribute('data-scroll-to')) {
          event.preventDefault();
          const selector = el.getAttribute('data-scroll-to');
          const target = document.querySelector(selector);
          closeModal(false);
          if (target) {
            target.scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'start' });
            try { history.replaceState(null, '', selector); } catch (err) { /* ignore */ }
            target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
          }
          return;
        }
        closeModal();
      });
    });

    modal.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
        return;
      }
      if (event.key !== 'Tab' || !modalDialog) return;
      const focusables = Array.from(
        modalDialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter((node) => node.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !modalDialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !modalDialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isModalOpen()) closeModal();
    });
  }

  /* =========================================================
     5. ПОЯВЛЕНИЕ БЛОКОВ ПРИ ПРОКРУТКЕ
     ========================================================= */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  if ('IntersectionObserver' in window && motionOK()) {
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));

    // Страховка от быстрых прыжков по якорям и прокрутке колесом/скроллбаром:
    // раскрываем всё, что уже находится выше нижней границы экрана.
    let revealTick = false;
    const revealAbove = () => {
      revealTick = false;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      revealEls.forEach((el) => {
        if (el.classList.contains('is-visible')) return;
        if (el.getBoundingClientRect().top < vh * 0.96) el.classList.add('is-visible');
      });
    };
    const requestRevealCheck = () => {
      if (revealTick) return;
      revealTick = true;
      window.requestAnimationFrame(revealAbove);
    };
    window.addEventListener('scroll', requestRevealCheck, { passive: true });
    window.addEventListener('resize', requestRevealCheck);
    requestRevealCheck();
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* =========================================================
     6. ПОДСВЕТКА АКТИВНОГО РАЗДЕЛА В МЕНЮ
     ========================================================= */
  const spyLinks = Array.from(document.querySelectorAll('[data-spy-link]'));
  const spySections = ['flow', 'funnel', 'staff', 'decision'].map(byId).filter(Boolean);
  if ('IntersectionObserver' in window && spyLinks.length && spySections.length) {
    const spyObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        spyLinks.forEach((link) => {
          link.classList.toggle('is-current', link.dataset.spyLink === entry.target.id);
        });
      });
    }, { rootMargin: '-42% 0px -52% 0px', threshold: 0 });
    spySections.forEach((section) => spyObserver.observe(section));
  }
})();
