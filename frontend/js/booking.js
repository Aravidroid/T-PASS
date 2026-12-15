(function (global) {
  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '—';
    const [year, month, day] = isoDate.split('-').map(Number);
    if (!year || !month || !day) return isoDate;
    return new Date(year, month - 1, day).toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
  }

  function createPassCard(booking, options = {}) {
    const variant = options.variant || 'compact';

    const card = createElement('article', `pass-card pass-card--${variant}`);

    const top = createElement('div', 'pass-card-top');
    top.append(
      createElement('span', 'mono-tag', booking.passCode),
      createElement('span', 'pass-status-pill', booking.status || 'CONFIRMED')
    );

    const route = createElement('div', 'pass-route-block');
    const dest = createElement('div', 'pass-endpoint');
    dest.append(
      createElement('span', 'mono-tag', 'DESTINATION'),
      createElement('strong', '', booking.destination)
    );
    route.append(dest);

    const contact = createElement('div', 'pass-contact-grid');
    const nameCol = createElement('div');
    nameCol.append(
      createElement('span', 'mono-tag', 'NAME'),
      createElement('strong', '', booking.name || '—')
    );
    const whatsappCol = createElement('div');
    whatsappCol.append(
      createElement('span', 'mono-tag', 'WHATSAPP'),
      createElement('strong', '', booking.whatsapp || '—')
    );
    contact.append(nameCol, whatsappCol);

    const perf = createElement('div', 'pass-perforation');
    perf.setAttribute('aria-hidden', 'true');

    const details = createElement('div', 'pass-meta-grid');

    const dateCol = createElement('div');
    dateCol.append(
      createElement('span', 'mono-tag', 'DATE'),
      createElement('strong', '', formatDisplayDate(booking.date))
    );

    const timeCol = createElement('div');
    timeCol.append(
      createElement('span', 'mono-tag', 'TIME'),
      createElement('strong', '', booking.time)
    );

    const optionCol = createElement('div');
    optionCol.append(
      createElement('span', 'mono-tag', 'OPTION'),
      createElement('strong', '', booking.passOption || '1')
    );

    details.append(dateCol, timeCol, optionCol);
    card.append(top, route, contact, perf, details);
    return card;
  }

  async function fetchBookings() {
    const response = await fetch('/api/bookings');
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || 'Failed to load bookings.');
    }
    return payload.bookings || [];
  }

  async function submitBooking(data) {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || 'Unable to confirm booking.');
    }
    return payload.booking;
  }

  global.TPassBooking = {
    formatDisplayDate,
    createPassCard,
    fetchBookings,
    submitBooking,
  };
})(window);
