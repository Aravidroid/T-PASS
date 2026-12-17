(function () {
  const {
    formatDisplayDate,
    createPassCard,
    fetchBookings,
    submitBooking,
  } = window.TPassBooking;

  const {
    initAnimations,
    playConfirmationReveal,
    animateLedgerCards,
  } = window.TPassAnimations;

  const state = {
    selectedDestination: '',
    bookings: [],
    isSubmitting: false,
    todayISO: '',
    viewYear: 2026,
    viewMonth: 0,
  };

  const dom = {
    nameInput: document.getElementById('passenger-name'),
    whatsappInput: document.getElementById('whatsapp-number'),
    destinationInput: document.getElementById('destination-input'),
    dateInput: document.getElementById('travel-date'),
    dateTrigger: document.getElementById('date-picker-trigger'),
    dateDisplay: document.getElementById('date-picker-display'),
    datePopover: document.getElementById('date-popover'),
    calMonthLabel: document.getElementById('cal-month-label'),
    calDaysGrid: document.getElementById('cal-days-grid'),
    calPrevBtn: document.getElementById('cal-prev-btn'),
    calNextBtn: document.getElementById('cal-next-btn'),
    calTodayBtn: document.getElementById('cal-today-btn'),
    calCloseBtn: document.getElementById('cal-close-btn'),
    fromTimeInput: document.getElementById('from-time'),
    fromTimeTrigger: document.getElementById('from-time-trigger'),
    fromTimeDisplay: document.getElementById('from-time-display'),
    fromTimePopover: document.getElementById('from-time-popover'),
    fromTimeReadout: document.getElementById('from-time-readout'),
    fromHoursList: document.getElementById('from-hours-list'),
    fromMinutesList: document.getElementById('from-minutes-list'),
    fromTimeCloseBtn: document.getElementById('from-time-close-btn'),
    toTimeInput: document.getElementById('to-time'),
    toTimeTrigger: document.getElementById('to-time-trigger'),
    toTimeDisplay: document.getElementById('to-time-display'),
    toTimePopover: document.getElementById('to-time-popover'),
    toTimeReadout: document.getElementById('to-time-readout'),
    toHoursList: document.getElementById('to-hours-list'),
    toMinutesList: document.getElementById('to-minutes-list'),
    toTimeCloseBtn: document.getElementById('to-time-close-btn'),
    passOptionInput: document.getElementById('pass-option'),
    optionPills: document.querySelectorAll('.option-pill'),
    form: document.getElementById('booking-form'),
    feedback: document.getElementById('form-feedback'),
    submitBtn: document.getElementById('submit-booking-btn'),
    previewDestination: document.getElementById('preview-destination'),
    previewName: document.getElementById('preview-name'),
    previewWhatsapp: document.getElementById('preview-whatsapp'),
    previewDate: document.getElementById('preview-date'),
    previewTime: document.getElementById('preview-time'),
    previewOption: document.getElementById('preview-option'),
    draftPanel: document.getElementById('pass-draft-panel'),
    confirmationResult: document.getElementById('confirmation-result'),
    confirmationCardSlot: document.getElementById('confirmation-card-slot'),
    bookAnotherBtn: document.getElementById('book-another-btn'),
    recentPassesGrid: document.getElementById('recent-passes-grid'),
    refreshPassesBtn: document.getElementById('refresh-passes-btn'),
  };

  const pickerBindings = [
    { popover: dom.datePopover, trigger: dom.dateTrigger },
    { popover: dom.fromTimePopover, trigger: dom.fromTimeTrigger },
    { popover: dom.toTimePopover, trigger: dom.toTimeTrigger },
  ];

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function toISODate(year, monthIndex, day) {
    const mm = String(monthIndex + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  }

  function getTodayISO() {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offsetMs).toISOString().split('T')[0];
  }

  function setFeedback(message) {
    dom.feedback.textContent = message;
  }

  function closePopovers() {
    pickerBindings.forEach(({ popover, trigger }) => {
      popover.classList.add('hidden');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.closest('.form-field--picker')?.classList.remove('is-open');
    });
  }

  function togglePopover(popover, trigger) {
    const isHidden = popover.classList.contains('hidden');
    closePopovers();
    if (isHidden) {
      popover.classList.remove('hidden');
      trigger.setAttribute('aria-expanded', 'true');
      trigger.closest('.form-field--picker')?.classList.add('is-open');
    }
  }

  function setDateValue(isoDate) {
    dom.dateInput.value = isoDate;
    dom.dateDisplay.textContent = formatDisplayDate(isoDate);
    const [year, month] = isoDate.split('-').map(Number);
    if (year && month) {
      state.viewYear = year;
      state.viewMonth = month - 1;
    }
    renderCalendar();
    updateLivePreview();
  }

  function renderCalendar() {
    const monthDate = new Date(state.viewYear, state.viewMonth, 1);
    dom.calMonthLabel.textContent = monthDate.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });

    const firstWeekday = monthDate.getDay();
    const daysInMonth = new Date(state.viewYear, state.viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(state.viewYear, state.viewMonth, 0).getDate();
    const selectedISO = dom.dateInput.value;

    dom.calDaysGrid.innerHTML = '';

    for (let i = firstWeekday - 1; i >= 0; i -= 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day is-outside';
      btn.textContent = String(daysInPrevMonth - i);
      btn.disabled = true;
      dom.calDaysGrid.appendChild(btn);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = toISODate(state.viewYear, state.viewMonth, day);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day';
      btn.textContent = String(day);

      if (iso === state.todayISO) btn.classList.add('is-today');
      if (iso === selectedISO) btn.classList.add('is-selected');
      if (iso < state.todayISO) {
        btn.disabled = true;
      } else {
        btn.addEventListener('click', () => {
          setDateValue(iso);
          closePopovers();
        });
      }

      dom.calDaysGrid.appendChild(btn);
    }

    const totalCells = firstWeekday + daysInMonth;
    const trailing = (7 - (totalCells % 7)) % 7;
    for (let d = 1; d <= trailing; d += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cal-day is-outside';
      btn.textContent = String(d);
      btn.disabled = true;
      dom.calDaysGrid.appendChild(btn);
    }
  }

  function createTimePicker({ input, trigger, display, popover, readout, hoursList, minutesList, closeBtn }) {
    function renderLists() {
      const [curHour, curMinute] = (input.value || '14:30').split(':');

      hoursList.innerHTML = '';
      for (let h = 0; h < 24; h += 1) {
        const hh = String(h).padStart(2, '0');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `time-option${hh === curHour ? ' is-selected' : ''}`;
        btn.textContent = hh;
        btn.addEventListener('click', () => setValue(`${hh}:${curMinute}`));
        hoursList.appendChild(btn);
      }

      minutesList.innerHTML = '';
      for (let m = 0; m < 60; m += 5) {
        const mm = String(m).padStart(2, '0');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `time-option${mm === curMinute ? ' is-selected' : ''}`;
        btn.textContent = mm;
        btn.addEventListener('click', () => setValue(`${curHour}:${mm}`));
        minutesList.appendChild(btn);
      }
    }

    function setValue(hhmm) {
      input.value = hhmm;
      display.textContent = hhmm;
      readout.textContent = hhmm;
      renderLists();
      updateLivePreview();
    }

    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      togglePopover(popover, trigger);
    });
    popover.addEventListener('click', (event) => event.stopPropagation());
    closeBtn.addEventListener('click', closePopovers);

    return { setValue };
  }

  function updateLivePreview() {
    const cleanDest = state.selectedDestination.trim();
    const from = dom.fromTimeInput.value;
    const to = dom.toTimeInput.value;

    dom.previewDestination.textContent = cleanDest || '—';
    dom.previewName.textContent = dom.nameInput.value.trim() || '—';
    dom.previewWhatsapp.textContent = dom.whatsappInput.value.trim() || '—';
    dom.previewDate.textContent = formatDisplayDate(dom.dateInput.value);
    dom.previewTime.textContent = from && to ? `${from} – ${to}` : '—';
    dom.previewOption.textContent = dom.passOptionInput.value || '1';
  }

  function renderRecentPasses() {
    dom.recentPassesGrid.innerHTML = '';

    if (!state.bookings.length) {
      const empty = document.createElement('div');
      empty.className = 'ledger-empty';
      empty.textContent = 'No passes issued yet. Reserve your first T-Pass above.';
      dom.recentPassesGrid.appendChild(empty);
      return;
    }

    state.bookings.forEach((booking) => {
      const card = createPassCard(booking, { variant: 'compact' });
      dom.recentPassesGrid.appendChild(card);
    });

    refreshIcons();
    animateLedgerCards(dom.recentPassesGrid);
  }

  function showConfirmation(booking) {
    dom.confirmationCardSlot.innerHTML = '';
    const card = createPassCard(booking, { variant: 'confirmation' });
    dom.confirmationCardSlot.appendChild(card);

    dom.draftPanel.classList.add('hidden');
    dom.confirmationResult.classList.remove('hidden');
    refreshIcons();
    playConfirmationReveal(dom.confirmationResult);
  }

  function resetConfirmationView() {
    dom.confirmationResult.classList.add('hidden');
    dom.draftPanel.classList.remove('hidden');
  }

  async function loadBookings() {
    try {
      state.bookings = await fetchBookings();
      renderRecentPasses();
    } catch (error) {
      dom.recentPassesGrid.innerHTML = `<div class="ledger-empty">${error.message}</div>`;
    }
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (state.isSubmitting) return;

    const name = dom.nameInput.value.trim();
    const whatsapp = dom.whatsappInput.value.trim();
    const date = dom.dateInput.value.trim();
    const fromTime = dom.fromTimeInput.value.trim();
    const toTime = dom.toTimeInput.value.trim();
    const passOption = dom.passOptionInput.value.trim();
    const destination = dom.destinationInput.value.trim();

    if (name.length < 2) {
      setFeedback('Please enter your name (at least 2 characters).');
      return;
    }
    if (!/^\+?\d{7,15}$/.test(whatsapp.replace(/[\s()-]/g, ''))) {
      setFeedback('Please enter a valid WhatsApp number.');
      return;
    }
    if (destination.length < 2) {
      setFeedback('Please enter a valid destination (at least 2 characters).');
      return;
    }
    if (!date) {
      setFeedback('Please select a travel date.');
      return;
    }
    if (!fromTime || !toTime) {
      setFeedback('Please select both From and To times.');
      return;
    }
    if (toTime <= fromTime) {
      setFeedback('To time must be later than From time.');
      return;
    }

    setFeedback('');
    closePopovers();
    state.isSubmitting = true;
    dom.submitBtn.disabled = true;
    dom.submitBtn.querySelector('.btn-label').textContent = 'Issuing T-Pass...';

    try {
      const booking = await submitBooking({
        name,
        whatsapp,
        date,
        fromTime,
        toTime,
        destination,
        passOption,
      });
      state.bookings = [
        booking,
        ...state.bookings.filter((item) => item.id !== booking.id),
      ].slice(0, 12);
      showConfirmation(booking);
      renderRecentPasses();
    } catch (error) {
      setFeedback(error.message);
    } finally {
      state.isSubmitting = false;
      dom.submitBtn.disabled = false;
      dom.submitBtn.querySelector('.btn-label').textContent = 'Confirm Book T-Pass';
    }
  }

  function bindEvents() {
    dom.nameInput.addEventListener('input', updateLivePreview);
    dom.whatsappInput.addEventListener('input', updateLivePreview);
    dom.destinationInput.addEventListener('input', (event) => {
      state.selectedDestination = event.target.value;
      updateLivePreview();
    });

    dom.dateTrigger.addEventListener('click', (event) => {
      event.stopPropagation();
      togglePopover(dom.datePopover, dom.dateTrigger);
    });

    dom.datePopover.addEventListener('click', (event) => event.stopPropagation());

    dom.calPrevBtn.addEventListener('click', () => {
      state.viewMonth -= 1;
      if (state.viewMonth < 0) {
        state.viewMonth = 11;
        state.viewYear -= 1;
      }
      renderCalendar();
    });

    dom.calNextBtn.addEventListener('click', () => {
      state.viewMonth += 1;
      if (state.viewMonth > 11) {
        state.viewMonth = 0;
        state.viewYear += 1;
      }
      renderCalendar();
    });

    dom.calTodayBtn.addEventListener('click', () => {
      setDateValue(state.todayISO);
      closePopovers();
    });

    dom.calCloseBtn.addEventListener('click', closePopovers);

    document.addEventListener('click', closePopovers);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closePopovers();
    });

    dom.optionPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const val = pill.dataset.option;
        dom.passOptionInput.value = val;
        dom.optionPills.forEach((btn) => {
          const active = btn === pill;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        updateLivePreview();
      });
    });

    dom.form.addEventListener('submit', handleFormSubmit);
    dom.bookAnotherBtn.addEventListener('click', resetConfirmationView);
    dom.refreshPassesBtn.addEventListener('click', loadBookings);
  }

  function initVantaClouds() {
    if (!window.VANTA || !window.VANTA.CLOUDS) return;
    const el = document.getElementById('vanta-clouds');
    if (!el) return;

    window.VANTA.CLOUDS({
      el,
      mouseControls: true,
      touchControls: true,
      gyroControls: false,
      minHeight: 200.0,
      minWidth: 200.0,
      backgroundColor: 0x1e1b18,
      skyColor: 0x2c2824,
      cloudColor: 0xa89474,
      cloudShadowColor: 0x1e1b18,
      sunColor: 0xc6b79e,
      sunGlareColor: 0xa89474,
      sunlightColor: 0xfaf8f4,
      speed: 0.75,
    });
  }

  function init() {
    state.todayISO = getTodayISO();
    setDateValue(state.todayISO);

    const fromPicker = createTimePicker({
      input: dom.fromTimeInput,
      trigger: dom.fromTimeTrigger,
      display: dom.fromTimeDisplay,
      popover: dom.fromTimePopover,
      readout: dom.fromTimeReadout,
      hoursList: dom.fromHoursList,
      minutesList: dom.fromMinutesList,
      closeBtn: dom.fromTimeCloseBtn,
    });

    const toPicker = createTimePicker({
      input: dom.toTimeInput,
      trigger: dom.toTimeTrigger,
      display: dom.toTimeDisplay,
      popover: dom.toTimePopover,
      readout: dom.toTimeReadout,
      hoursList: dom.toHoursList,
      minutesList: dom.toMinutesList,
      closeBtn: dom.toTimeCloseBtn,
    });

    fromPicker.setValue('14:30');
    toPicker.setValue('16:30');

    bindEvents();
    refreshIcons();
    initVantaClouds();
    initAnimations();
    loadBookings();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
