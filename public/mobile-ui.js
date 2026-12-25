/* Shared navigation and the non-modal, draggable route sheet. */
(() => {
  'use strict';
  const icons = [
    '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
    '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    '<path d="m17 21-5-6-4 4 1 2-2 1-4-4 1-2 2 1 4-4-6-5 2-2 8 3 4-4c2-2 4 0 2 2l-4 4 3 8z"/>',
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4m8-4v4M3 10h18m-13 5h.01m4 0h.01m4 0h.01"/>',
    '<path d="M19 8V6H5a2 2 0 0 0 0 4h15v9H5a2 2 0 0 1-2-2V8m17 5h-5v3h5"/>'
  ];
  const captions = ['מפה', 'מסלול', 'מעברים', 'משימות', 'הוצאות'];
  document.querySelectorAll('.topinner nav .navbtn').forEach((item, index) => {
    if (!icons[index]) return;
    const label = item.textContent.trim();
    item.setAttribute('aria-label', label);
    const symbol = document.createElement('span');
    symbol.className = 'nav-icon';
    symbol.setAttribute('aria-hidden', 'true');
    symbol.innerHTML = '<svg class="icon" viewBox="0 0 24 24">' + icons[index] + '</svg>';
    const full = document.createElement('span');
    full.className = 'nav-label';
    full.textContent = label;
    const short = document.createElement('span');
    short.className = 'nav-short-label';
    short.setAttribute('aria-hidden', 'true');
    short.textContent = captions[index];
    item.replaceChildren(symbol, full, short);
  });

  const legend = document.getElementById('mapLegend');
  const legendButton = document.getElementById('toggleLegend');
  if (legend && legendButton) {
    function positionLegend() {
      const rect = legendButton.getBoundingClientRect();
      legend.style.setProperty('--legend-left', rect.right + 12 + 'px');
      legend.style.setProperty('--legend-bottom', Math.max(12, innerHeight - rect.bottom - 6) + 'px');
    }
    legend.addEventListener('beforetoggle', event => {
      const open = event.newState === 'open';
      legendButton.setAttribute('aria-expanded', String(open));
      legendButton.setAttribute('aria-label', open ? 'הסתרת מקרא אמצעי תחבורה' : 'הצגת מקרא אמצעי תחבורה');
      if (open) positionLegend();
    });
    window.addEventListener('resize', () => {
      if (legend.matches(':popover-open')) positionLegend();
    });
    new MutationObserver(() => {
      if (document.body.dataset.view !== 'map' && legend.matches(':popover-open')) legend.hidePopover();
    }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  }

  const sheet = document.getElementById('routeSheet');
  const handle = document.getElementById('sheetHandle');
  if (!sheet || !handle) return;
  const mobile = matchMedia('(max-width: 900px)');
  let offsets = [0, 0, 0], snap = 0, offset = 0, drag = null;
  let suppressClick = false;
  const clamp = value => Math.max(0, Math.min(offsets[0], value));
  function paint(value) {
    offset = clamp(value);
    sheet.style.setProperty('--sheet-offset', offset + 'px');
  }
  function settle(index) {
    snap = index;
    paint(offsets[snap]);
    sheet.dataset.snap = ['peek', 'half', 'full'][snap];
    handle.setAttribute('aria-expanded', String(snap > 0));
    handle.setAttribute('aria-label', snap === 2 ? 'כיווץ רשימת התחנות' : 'הרחבת רשימת התחנות');
    window.dispatchEvent(new Event('trip:sheetchange'));
  }
  function measure() {
    if (!mobile.matches) {
      sheet.style.removeProperty('--sheet-offset');
      window.dispatchEvent(new Event('trip:sheetresize'));
      return;
    }
    const height = sheet.offsetHeight;
    if (!height) return;
    const viewport = document.documentElement.clientHeight;
    const peek = Math.min(height, viewport <= 530 ? 96 : Math.min(320, Math.max(150, viewport * .28)));
    const half = Math.min(height, Math.max(peek, viewport * .54));
    offsets = [height - peek, height - half, 0];
    if (drag) drag = null;
    sheet.classList.remove('is-dragging');
    sheet.classList.add('is-measuring');
    settle(snap);
    // Apply the new viewport geometry without animating from desktop bounds.
    sheet.getBoundingClientRect();
    sheet.classList.remove('is-measuring');
    window.dispatchEvent(new Event('trip:sheetresize'));
  }
  handle.addEventListener('click', event => {
    if (!mobile.matches) return;
    if (suppressClick && event.detail !== 0) {
      suppressClick = false;
      return;
    }
    settle((snap + 1) % offsets.length);
  });
  sheet.addEventListener('pointerdown', event => {
    const fromList = snap < 2 && event.pointerType === 'touch' && event.target.closest('.side-body');
    if (!mobile.matches || !event.isPrimary || event.button !== 0 ||
        (!fromList && !event.target.closest('.sheet-handle, .side-head'))) return;
    suppressClick = false;
    // Read the rendered position so grabbing an in-flight snap has no jump.
    const transform = getComputedStyle(sheet).transform;
    const current = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
    sheet.classList.add('is-dragging');
    paint(current);
    const capture = event.target.closest('.sheet-handle') || sheet;
    drag = { id: event.pointerId, capture, fromList, startY: event.clientY, startOffset: offset,
      lastY: event.clientY, lastTime: event.timeStamp, velocity: 0, moved: false };
    if (!fromList) capture.setPointerCapture(event.pointerId);
  });
  sheet.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const delta = event.clientY - drag.startY;
    drag.moved ||= Math.abs(delta) > 6;
    if (drag.fromList && drag.moved && !drag.capture.hasPointerCapture(event.pointerId)) {
      drag.capture.setPointerCapture(event.pointerId);
    }
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;
    paint(drag.startOffset + delta);
  });
  function endDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const previous = drag;
    drag = null;
    sheet.classList.remove('is-dragging');
    if (previous.capture.hasPointerCapture(event.pointerId)) previous.capture.releasePointerCapture(event.pointerId);
    suppressClick = previous.moved;
    if (!previous.moved || event.type === 'pointercancel') return settle(snap);
    const velocity = event.timeStamp - previous.lastTime < 100 ? previous.velocity : 0;
    let nearest = offsets.reduce((best, value, index) =>
      Math.abs(value - offset) < Math.abs(offsets[best] - offset) ? index : best, 0);
    if (Math.abs(velocity) > .45) nearest = Math.max(0, Math.min(2, snap + (velocity < 0 ? 1 : -1)));
    settle(nearest);
  }
  sheet.addEventListener('pointerup', endDrag);
  sheet.addEventListener('pointercancel', endDrag);
  sheet.addEventListener('lostpointercapture', event => {
    if (drag && event.target === drag.capture) endDrag(event);
  });
  sheet.addEventListener('transitionend', event => {
    if (event.propertyName === 'transform') window.dispatchEvent(new Event('trip:sheetchange'));
  });
  new ResizeObserver(measure).observe(sheet);
  mobile.addEventListener('change', measure);
  measure();
})();
