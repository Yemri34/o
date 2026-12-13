(() => {
  'use strict';

  const paths = {
    pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
    loadout: '<path d="M3 8h18v12H3zM8 8V5h8v3M3 12h18m-11-1v3h4v-3"/>',
    distance: '<path d="m12 2 7 10-7 10-7-10z"/><circle cx="12" cy="12" r="2"/>',
    wallet: '<path d="M4 7h16v12H4zM4 7l13-4v4m3 4h-5v4h5"/>',
    star: '<path d="m12 2.8 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9z"/>',
    north: '<path d="m12 3 7 17-7-4-7 4z"/>',
    up: '<path d="m5 15 7-7 7 7"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    wave: '<path d="M2 12h4l3-6 4 12 3-8 2 2h4"/>',
    dots: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    pin: '<path d="M18.4 9.5C18.4 14 12 21 12 21s-6.4-7-6.4-11.5a6.4 6.4 0 1 1 12.8 0z"/><circle cx="12" cy="9" r="2"/>',
    bolt: '<path d="M14 2 4 14h7l-1 8L21 9h-8z"/>',
    shield: '<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/>',
    route: '<path d="M4 18h3l2-7h6l2-5h3"/>'
  };
  function icon(name) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>';
  }
  function holdButton(key, label, content, extra = '') {
    return '<button type="button" data-hold="' + key + '" class="mv-input ' + extra + '" aria-label="' + label + '">' + content + '</button>';
  }
  function actionButton(action, label, content, extra = '') {
    return '<button type="button" data-action="' + action + '" class="mv-input ' + extra + '" aria-label="' + label + '">' + content + '</button>';
  }

  function create(container, callbacks = {}) {
    const el = document.createElement('div');
    el.className = 'mv-hud';
    el.hidden = true;
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Game instruments');
    container.appendChild(el);
    const stars = Array.from({length: 5}, () => icon('star')).join('');
    el.innerHTML = `
      <div class="mv-objective mv-glass">
        <div class="mv-metadata mv-chapter"></div>
        <div class="mv-mission-title"></div>
        <div class="mv-mission-desc"></div>
        <div class="mv-objective-bottom"><div class="mv-mission-dist">${icon('distance')}<span></span></div><span class="mv-race-time" hidden></span></div>
      </div>
      <div class="mv-top-right">
        <div class="mv-status mv-glass">
          <span class="mv-cash">${icon('wallet')}<b></b></span>
          <span class="mv-heat" role="img">${stars}</span>
        </div>
        <div class="mv-menu-buttons">
          ${actionButton('inventory','Open loadout',icon('loadout'),'mv-mini')}
          ${actionButton('pause','Pause game',icon('pause'),'mv-mini')}
          ${actionButton('tools','More actions',icon('dots'),'mv-mini mv-touch-only')}
        </div>
        <div class="mv-tools mv-glass" hidden>
          ${actionButton('interact','Interact','Interact')}
          ${actionButton('enter','Enter or exit vehicle','Enter / exit')}
          ${actionButton('horn','Sound horn','Horn')}
          ${actionButton('recover','Recover vehicle','Recover')}
        </div>
      </div>
      <button type="button" class="mv-map mv-glass" data-action="map" aria-label="Open city map (M)" title="Open city map (M)">
        <span class="mv-map-grid"><canvas width="420" height="250" aria-label="Route map"></canvas><span class="mv-map-north">N</span></span>
        <span class="mv-map-strip">${icon('pin')}<span></span><kbd>M</kbd></span>
      </button>
      <div class="mv-telemetry mv-glass">
        <div class="mv-speed-row"><span class="mv-speed-mark" aria-hidden="true"></span><div class="mv-speed"><span></span><b></b></div><small class="mv-unit">KM/H</small></div>
        <div class="mv-foot-label" hidden>ON FOOT</div>
        <div class="mv-equipment" hidden><span></span><b hidden>Hit</b></div>
        <div class="mv-meter mv-boost">${icon('bolt')}<span>BOOST</span><i><b></b></i></div>
        <div class="mv-meter mv-health">${icon('shield')}<span>INTEGRITY</span><i><b></b></i></div>
      </div>
      <div class="mv-context"><span></span><button type="button" class="mv-input mv-context-action" hidden></button></div>
      <div class="mv-notice" role="status" aria-live="polite" hidden>${icon('wave')}<span></span></div>
      <div class="mv-touch mv-touch-only">
        <div class="mv-pad">
          <div class="mv-stick" role="group" aria-label="Steering joystick" data-stick>
            <span class="mv-stick-ring" aria-hidden="true"></span>
            <span class="mv-stick-knob" aria-hidden="true"></span>
          </div>
        </div>
        <div class="mv-pedals">
          ${holdButton('q','Fire pulse from car','Fire','mv-drive mv-car-fire')}
          ${holdButton('shift','Boost or run','Boost','mv-boost-key')}
          ${holdButton('space','Handbrake','Drift','mv-drive')}
          ${actionButton('enter','Exit vehicle','Exit','mv-drive mv-exit')}
          ${holdButton('s','Brake or reverse','Brake','mv-drive')}
          ${holdButton('w','Accelerate','Gas','mv-drive mv-gas')}
          ${holdButton('q','Fire pulse on foot','Fire','mv-foot')}
          ${actionButton('interact','Interact','Use','mv-foot')}
          ${actionButton('enter','Enter vehicle','Ride','mv-foot mv-gas')}
        </div>
      </div>`;
    const find = selector => el.querySelector(selector);
    const refs = {
      stick: find('.mv-stick'), chapter: find('.mv-chapter'), title: find('.mv-mission-title'), desc: find('.mv-mission-desc'),
      raceTime: find('.mv-race-time'), dist: find('.mv-mission-dist'), distText: find('.mv-mission-dist span'), cash: find('.mv-cash b'),
      heat: find('.mv-heat'), tools: find('.mv-tools'), toolsButton: find('[data-action="tools"]'),
      map: find('canvas'), district: find('.mv-map-strip span'), speed: find('.mv-speed b'),
      speedPad: find('.mv-speed span'), speedRow: find('.mv-speed-row'), foot: find('.mv-foot-label'),
      boost: find('.mv-boost'), boostValue: find('.mv-boost i b'), health: find('.mv-health i b'),
      equipment: find('.mv-equipment'), equipmentName: find('.mv-equipment span'), hit: find('.mv-equipment b'),
      fireButtons: el.querySelectorAll('[data-hold="q"]'), context: find('.mv-context'), hint: find('.mv-context span'), touchHint: find('.mv-context-action'),
      notice: find('.mv-notice'), noticeText: find('.mv-notice span'), runButton: find('.mv-boost-key')
    };
    const held = new Map();
    let noticeTimer = 0;
    let stickPointer = null;
    let stickCenterX = 0, stickCenterY = 0, stickTravel = 1;
    let touchPreference = 'auto', seenTouch = false;
    let lastRideMode = null;
    const coarsePointer = window.matchMedia?.('(any-pointer: coarse)');
    const touchActions = new Map();
    let handledAction = null;

    refs.toolsButton.setAttribute('aria-expanded','false');

    function release(pointerId) {
      touchActions.delete(pointerId);
      if (pointerId === stickPointer) {
        stickPointer = null;
        refs.stick.classList.remove('is-pressed');
        refs.stick.style.setProperty('--stick-x','0px');
        refs.stick.style.setProperty('--stick-y','0px');
        callbacks.stick?.(0, 0);
      }
      const entry = held.get(pointerId);
      if (!entry) return;
      held.delete(pointerId);
      if (![...held.values()].some(item => item.key === entry.key)) callbacks.key?.(entry.key, false);
      if (![...held.values()].some(item => item.button === entry.button)) entry.button.classList.remove('is-pressed');
    }
    function closeTools() {
      refs.tools.hidden = true;
      refs.toolsButton.setAttribute('aria-expanded','false');
    }
    el.addEventListener('click', event => {
      const button = event.target.closest('button[data-action]');
      if (!button || el.hidden) return;
      // A touch action was already delivered on release. A browser may follow it with a click.
      if (event.detail > 0 && handledAction?.button === button && performance.now() < handledAction.until) return;
      activate(button);
    });
    function activate(button) {
      const action = button.dataset.action;
      if (action === 'tools') {
        refs.tools.hidden = !refs.tools.hidden;
        refs.toolsButton.setAttribute('aria-expanded', String(!refs.tools.hidden));
        return;
      }
      closeTools();
      if (action === 'pause' || action === 'inventory' || action === 'map') callbacks[action]?.();
      else callbacks.action?.(action);
    }
    function moveStick(event) {
      const dx = event.clientX - stickCenterX;
      const dy = event.clientY - stickCenterY;
      const length = Math.hypot(dx, dy);
      const distance = Math.min(length / stickTravel, 1);
      const ux = length ? dx / length : 0, uy = length ? dy / length : 0;
      const strength = Math.max(0, (distance - .12) / .88);
      const onFoot = el.classList.contains('mv-on-foot');
      const steer = Math.max(-1, Math.min(1, dx / stickTravel));
      const steeringStrength = Math.sign(steer) * Math.max(0, (Math.abs(steer) - .12) / .88);
      const horizontal = onFoot ? ux * distance : steer;
      const vertical = onFoot ? uy * distance : 0;
      refs.stick.style.setProperty('--stick-x', (horizontal * stickTravel) + 'px');
      refs.stick.style.setProperty('--stick-y', (vertical * stickTravel) + 'px');
      callbacks.stick?.(onFoot ? ux * strength : steeringStrength, onFoot ? -uy * strength : 0);
    }
    el.addEventListener('pointerdown', event => {
      if (el.hidden || event.button !== 0) return;
      const stick = event.target.closest('.mv-stick');
      if (stick) {
        if (stickPointer !== null) return;
        event.preventDefault();
        closeTools();
        const box = stick.getBoundingClientRect();
        stickCenterX = box.left + box.width / 2;
        stickCenterY = box.top + box.height / 2;
        stickTravel = Math.max(1, Math.min(box.width, box.height) * .3);
        stickPointer = event.pointerId;
        stick.setPointerCapture?.(stickPointer);
        stick.classList.add('is-pressed');
        moveStick(event);
        return;
      }
      const button = event.target.closest('button');
      if (!button || button.hidden) return;
      if (button.dataset.action && event.pointerType === 'touch') {
        // Secondary fingers can operate Exit, Use or Pause while the first holds the stick.
        event.preventDefault();
        touchActions.set(event.pointerId, button);
        button.setPointerCapture?.(event.pointerId);
        return;
      }
      if (!button.dataset.hold) return;
      event.preventDefault();
      closeTools();
      const key = button.dataset.hold === 'space' ? ' ' : button.dataset.hold;
      button.setPointerCapture?.(event.pointerId);
      if (![...held.values()].some(item => item.key === key)) callbacks.key?.(key, true);
      held.set(event.pointerId, {key, button});
      button.classList.add('is-pressed');
    });
    el.addEventListener('pointermove', event => {
      if (event.pointerId === stickPointer) {
        event.preventDefault();
        moveStick(event);
      }
    });
    el.addEventListener('pointerup', event => {
      const button = touchActions.get(event.pointerId);
      release(event.pointerId);
      if (button && !el.hidden) {
        const box = button.getBoundingClientRect();
        if (event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom) {
          handledAction = {button, until:performance.now() + 650};
          activate(button);
        }
      }
    });
    for (const ev of ['pointercancel','lostpointercapture']) el.addEventListener(ev, event => release(event.pointerId));
    function releaseAll() {
      if (stickPointer !== null) release(stickPointer);
      for (const id of [...held.keys()]) release(id);
      touchActions.clear();
    }
    function applyTouchControls() {
      const automatic = seenTouch || (window.navigator.maxTouchPoints || 0) > 0 || Boolean(coarsePointer?.matches);
      const enabled = touchPreference === 'on' || (touchPreference === 'auto' && automatic);
      el.classList.toggle('mv-touch-enabled', enabled);
      if (!enabled) { releaseAll(); closeTools(); }
    }
    function setTouchControls(mode) {
      touchPreference = mode === 'on' || mode === 'off' ? mode : 'auto';
      applyTouchControls();
    }
    function noteTouch(event) {
      if (event.pointerType !== 'touch') return;
      seenTouch = true;
      if (touchPreference === 'auto') applyTouchControls();
      window.removeEventListener('pointerdown', noteTouch, true);
    }
    window.addEventListener('pointerdown', noteTouch, true);
    coarsePointer?.addEventListener?.('change', applyTouchControls);
    window.addEventListener('blur', releaseAll);
    window.addEventListener('resize', releaseAll);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
    applyTouchControls();
    const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
    const moneyFormat = new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0});
    const pct = value => Math.max(0, Math.min(100, Number(value) || 0));
    let latest = null;

    function update(state) {
      if (!state) return;
      latest = state;
      if (el.hidden) return;
      const riding = Boolean(state.driving);
      if (riding !== lastRideMode) {
        releaseAll();
        closeTools();
        el.classList.toggle('mv-on-foot', !riding);
        refs.stick.setAttribute('aria-label', riding ? 'Steering joystick' : 'Movement joystick');
        lastRideMode = riding;
      }
      setText(refs.chapter, state.chapter ? 'STORY  /  CHAPTER ' + String(state.chapter).padStart(2, '0') : 'FREE ROAM');
      setText(refs.title, state.title || state.district || 'Empire City');
      setText(refs.desc, state.objective || '');
      refs.dist.hidden = !state.goal || !Number.isFinite(state.distance);
      setText(refs.distText, Math.round(state.distance || 0) + ' M');
      refs.raceTime.hidden = !(state.raceTime > 0);
      if (!refs.raceTime.hidden) {
        const seconds = state.raceTime % 60;
        setText(refs.raceTime, Math.floor(state.raceTime / 60) + ':' + seconds.toFixed(1).padStart(4, '0'));
      }
      setText(refs.cash, moneyFormat.format(state.cash || 0));
      const heat = Math.max(0, Math.min(5, Math.round(state.heat || 0)));
      if (refs.heat.dataset.level !== String(heat)) {
        refs.heat.dataset.level = String(heat);
        refs.heat.setAttribute('aria-label', 'Wanted level ' + heat + ' of 5');
        [...refs.heat.children].forEach((star, index) => star.classList.toggle('is-hot', index < heat));
      }
      const digits = String(Math.min(999, Math.abs(Math.round(state.speed || 0))));
      setText(refs.speed, digits);
      setText(refs.speedPad, '0'.repeat(Math.max(0, 3 - digits.length)));
      refs.speedRow.hidden = !riding;
      refs.foot.hidden = riding;
      refs.equipment.hidden = riding && !state.canFire;
      refs.boost.hidden = !riding;
      setText(refs.equipmentName, state.equipment || 'Unarmed');
      refs.hit.hidden = !state.hitConfirm;
      for (const button of refs.fireButtons) button.hidden = !state.canFire;
      setText(refs.runButton, riding ? 'Boost' : 'Run');
      refs.boostValue.style.width = pct(state.boost) + '%';
      refs.health.style.width = pct(state.health) + '%';
      refs.health.parentElement.classList.toggle('is-low', state.health < 30);
      setText(refs.district, state.district || 'Empire City');
      const hint = state.hint || '';
      const controls = [riding ? 'WASD · Drive' : 'WASD · Move', hint];
      if (state.canFire && !hint.startsWith('Q ·')) controls.push('Q · Fire');
      setText(refs.hint, controls.filter(Boolean).join('   /   '));
      const keyHint = hint.match(/^([EGQ])\s*·\s*(.+)$/i);
      refs.context.classList.toggle('mv-can-act', Boolean(keyHint));
      refs.touchHint.hidden = !keyHint;
      if (keyHint) {
        refs.touchHint.dataset.action = {e:'enter',g:'interact',q:'fire'}[keyHint[1].toLowerCase()];
        setText(refs.touchHint, keyHint[2]);
      }
      window.MetroAtlas.draw(refs.map, state);
    }

    function notice(message) {
      clearTimeout(noticeTimer);
      refs.noticeText.textContent = message || '';
      refs.notice.hidden = !message;
      if (message) noticeTimer = setTimeout(() => { refs.notice.hidden = true; }, 4200);
    }
    function show(visible) {
      el.hidden = !visible;
      if (visible && latest) update(latest);
      if (!visible) {
        releaseAll(); closeTools(); notice('');
      }
    }
    return {update, notice, show, setTouchControls};
  }

  window.MetroHUD = {create};
})();
