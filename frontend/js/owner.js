(function () {
  const STORAGE_KEY = 'tpass_owner_key';
  const { createPassCard, fetchBookings } = window.TPassBooking;

  const dom = {
    unlockForm: document.getElementById('owner-unlock-form'),
    keyInput: document.getElementById('owner-key-input'),
    unlockBtn: document.getElementById('owner-unlock-btn'),
    authFeedback: document.getElementById('owner-auth-feedback'),
    toolbar: document.getElementById('owner-toolbar'),
    refreshBtn: document.getElementById('owner-refresh-btn'),
    lockBtn: document.getElementById('owner-lock-btn'),
    ledgerPanel: document.getElementById('owner-ledger-panel'),
    actionFeedback: document.getElementById('owner-action-feedback'),
    passesGrid: document.getElementById('owner-passes-grid'),
  };

  let ownerKey = '';
  let pendingConfirmId = null;

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  async function parseJson(response, fallbackMessage) {
    const raw = await response.text();
    let payload = null;
    try {
      payload = raw ? JSON.parse(raw) : {};
    } catch {
      payload = null;
    }

    if (!response.ok) {
      throw new Error((payload && payload.error) || fallbackMessage);
    }

    return payload || {};
  }

  async function verifyKey(candidateKey) {
    const response = await fetch('/api/bookings/owner/verify', {
      method: 'POST',
      headers: { 'x-owner-key': candidateKey },
    });
    await parseJson(response, 'Unable to verify owner key.');
  }

  async function deleteBooking(bookingId) {
    const response = await fetch(`/api/bookings/${bookingId}`, {
      method: 'DELETE',
      headers: { 'x-owner-key': ownerKey },
    });
    return parseJson(response, 'Unable to delete booking.');
  }

  function showLocked(message) {
    ownerKey = '';
    pendingConfirmId = null;
    sessionStorage.removeItem(STORAGE_KEY);
    dom.unlockForm.classList.remove('hidden');
    dom.toolbar.classList.add('hidden');
    dom.ledgerPanel.classList.add('hidden');
    dom.passesGrid.innerHTML = '';
    dom.actionFeedback.textContent = '';
    dom.authFeedback.textContent = message || '';
    refreshIcons();
  }

  function renderEntries(bookings) {
    dom.passesGrid.innerHTML = '';

    if (!bookings.length) {
      const empty = document.createElement('div');
      empty.className = 'ledger-empty';
      empty.textContent = 'No issued passes in the ledger.';
      dom.passesGrid.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();

    bookings.forEach((booking) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'owner-pass-item';

      const card = createPassCard(booking, { variant: 'compact' });

      const actions = document.createElement('div');
      actions.className = 'owner-pass-actions';

      const idLabel = document.createElement('span');
      idLabel.className = 'mono-tag';
      idLabel.textContent = `ID #${booking.id}`;

      const btnGroup = document.createElement('div');
      btnGroup.className = 'owner-pass-btns';

      if (pendingConfirmId === booking.id) {
        const confirmBtn = document.createElement('button');
        confirmBtn.type = 'button';
        confirmBtn.className = 'owner-btn owner-btn--danger';
        confirmBtn.textContent = 'Confirm Delete';
        confirmBtn.addEventListener('click', async () => {
          confirmBtn.disabled = true;
          dom.actionFeedback.textContent = '';
          try {
            await deleteBooking(booking.id);
            pendingConfirmId = null;
            await loadBookings();
          } catch (error) {
            dom.actionFeedback.textContent = error.message;
            confirmBtn.disabled = false;
          }
        });

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'owner-btn';
        cancelBtn.textContent = 'Cancel';
        cancelBtn.addEventListener('click', () => {
          pendingConfirmId = null;
          renderEntries(bookings);
        });

        btnGroup.append(cancelBtn, confirmBtn);
      } else {
        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'owner-btn owner-btn--danger-outline';
        deleteBtn.textContent = 'Delete';
        deleteBtn.addEventListener('click', () => {
          pendingConfirmId = booking.id;
          renderEntries(bookings);
        });
        btnGroup.append(deleteBtn);
      }

      actions.append(idLabel, btnGroup);
      wrapper.append(card, actions);
      fragment.appendChild(wrapper);
    });

    dom.passesGrid.appendChild(fragment);
  }

  async function loadBookings() {
    dom.actionFeedback.textContent = '';
    try {
      const bookings = await fetchBookings();
      renderEntries(bookings);
    } catch (error) {
      dom.actionFeedback.textContent = error.message;
    }
  }

  async function unlockWithKey(candidateKey) {
    dom.unlockBtn.disabled = true;
    dom.authFeedback.textContent = '';
    try {
      await verifyKey(candidateKey);
      ownerKey = candidateKey;
      sessionStorage.setItem(STORAGE_KEY, candidateKey);
      dom.keyInput.value = '';
      dom.unlockForm.classList.add('hidden');
      dom.toolbar.classList.remove('hidden');
      dom.ledgerPanel.classList.remove('hidden');
      refreshIcons();
      await loadBookings();
    } catch (error) {
      showLocked(error.message);
    } finally {
      dom.unlockBtn.disabled = false;
    }
  }

  dom.unlockForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const candidate = dom.keyInput.value.trim();
    if (!candidate) return;
    unlockWithKey(candidate);
  });

  dom.refreshBtn.addEventListener('click', () => {
    pendingConfirmId = null;
    loadBookings();
  });

  dom.lockBtn.addEventListener('click', () => {
    showLocked('Owner console locked.');
  });

  const savedKey = sessionStorage.getItem(STORAGE_KEY);
  if (savedKey) {
    unlockWithKey(savedKey);
  } else {
    refreshIcons();
  }
})();
