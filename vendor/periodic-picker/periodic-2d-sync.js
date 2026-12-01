// Obsidian Prism - Standard 2D Periodic Picker DOM, Hold-Ring & Live-Badge Sync Helpers
// Adapted from RMvdesi/prism-periodic-console (GPL-3.0)
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && typeof module.exports === 'object') module.exports = api;
  var hs = [root, typeof globalThis === 'object' ? globalThis : null, typeof window === 'object' ? window : null];
  for (var i = 0; i < hs.length; i += 1) {
    if (hs[i] && typeof hs[i] === 'object' && hs[i].__agPeriodic2dView && typeof hs[i].__agPeriodic2dView === 'object') {
      hs[i].__agPeriodic2dView.__sync = api;
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  var MENU_SEL = '[data-testid="model-selector-panel"],[role="menu"],[data-radix-popper-content-wrapper],[data-radix-menu-content]';

  function isFn(v) { return typeof v === 'function'; }
  function normTarget(n) { return n && n.nodeType === 3 ? n.parentNode : n; }
  function stopEv(ev) {
    if (!ev) return;
    if (isFn(ev.preventDefault)) ev.preventDefault();
    if (isFn(ev.stopPropagation)) ev.stopPropagation();
    if (isFn(ev.stopImmediatePropagation)) ev.stopImmediatePropagation();
  }

  function isConn(docRef, n) {
    if (!n || typeof n !== 'object' || n.isConnected === false) return false;
    if (n.parentNode) {
      for (var c = n, g = 0; c && g < 64; c = c.parentNode, g += 1) {
        if (c.isConnected === false) return false;
        if (docRef && (c === docRef || c === docRef.body || c === docRef.documentElement)) return true;
      }
      return false;
    }
    return n.isConnected === true || Boolean(docRef && (n === docRef || n === docRef.body || n === docRef.documentElement));
  }

  function isIn(node, target) {
    if (!node || !target) return false;
    try { return node === target || (isFn(node.contains) && Boolean(node.contains(target))); } catch (e) { return false; }
  }

  function isEditable(ev, docRef, ownRoot) {
    var chk = function (n) {
      if (!n || typeof n !== 'object' || (ownRoot && isIn(ownRoot, n))) return false;
      var tag = typeof n.tagName === 'string' ? n.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || n.isContentEditable === true) return true;
      if (isFn(n.getAttribute)) {
        var ce = n.getAttribute('contenteditable'), r = n.getAttribute('role');
        if (ce === '' || ce === 'true' || ce === 'plaintext-only' || r === 'textbox' || r === 'searchbox' || r === 'combobox') return true;
      }
      var anc = isFn(n.closest) && n.closest('input,textarea,select,[contenteditable="true"],[contenteditable=""],[role="textbox"]');
      return Boolean(anc && (!ownRoot || !isIn(ownRoot, anc)));
    };
    return chk(ev && ev.target) || Boolean(docRef && chk(docRef.activeElement));
  }

  function mkSynthEvent(doc, rt, kind, type, init) {
    var w = (doc && doc.defaultView) || rt || (typeof globalThis !== 'undefined' ? globalThis : null);
    var Ctor = (kind === 'pointer' && w && isFn(w.PointerEvent) && w.PointerEvent) || (w && isFn(w.MouseEvent) && w.MouseEvent) || (w && isFn(w.Event) && w.Event) || null;
    if (Ctor) { try { return new Ctor(type, init); } catch (e) {} }
    return Object.assign({
      type: type, bubbles: true, cancelable: true, composed: true, defaultPrevented: false, propagationStopped: false, immediatePropagationStopped: false,
      preventDefault: function () { this.defaultPrevented = true; },
      stopPropagation: function () { this.propagationStopped = true; },
      stopImmediatePropagation: function () { this.immediatePropagationStopped = true; this.propagationStopped = true; },
    }, init);
  }

  function isNativeMenuOpen(docRef, btn, ownRoot) {
    try {
      if (btn && isFn(btn.getAttribute)) {
        if (btn.getAttribute('aria-expanded') === 'true' || btn.getAttribute('data-state') === 'open') return true;
        var pop = btn.getAttribute('data-popup-open');
        if (pop !== null && pop !== 'false') return true;
      }
      if (docRef && isFn(docRef.querySelectorAll)) {
        var ms = docRef.querySelectorAll(MENU_SEL);
        for (var i = 0; i < ms.length; i += 1) {
          var m = ms[i];
          if (!m || (ownRoot && isIn(ownRoot, m))) continue;
          if (isFn(m.getAttribute) && (m.getAttribute('data-state') === 'closed' || m.getAttribute('aria-hidden') === 'true' || (m.hasAttribute && m.hasAttribute('hidden')))) continue;
          if (isFn(m.getBoundingClientRect)) {
            var r = m.getBoundingClientRect();
            if (r && r.width === 0 && r.height === 0 && !(m.textContent && String(m.textContent).trim())) continue;
          }
          return true;
        }
      }
    } catch (e) {}
    return false;
  }

  function resolveHost(doc, br, trig) {
    try {
      var eff = (trig && isConn(doc, trig) ? trig : null) || br.findFallbackModelTrigger(doc, trig);
      var conv = (eff && eff.closest && eff.closest('[data-testid="conversation-view"]')) || (doc && doc.querySelector && doc.querySelector('[data-testid="conversation-view"]'));
      if (conv && isFn(conv.appendChild)) return { host: conv, inFlow: true };
    } catch (e) {}
    return { host: doc ? doc.body : null, inFlow: false };
  }

  function resolveHoldRingStops(p) {
    if (p.accent === 'cobalt') return { track: p.isLight ? 'rgba(63,102,133,0.20)' : 'rgba(81,125,159,0.24)', stops: [['0%', '#3F6685'], ['100%', '#7DA4C4']] };
    if (p.accent === 'iris') return { track: p.isLight ? 'rgba(66,86,139,0.20)' : 'rgba(130,148,204,0.24)', stops: [['0%', '#42568B'], ['100%', '#8B9FD4']] };
    if (p.accent === 'amber') return { track: p.isLight ? 'rgba(180,108,42,0.22)' : 'rgba(214,162,84,0.24)', stops: [['0%', '#B46928'], ['100%', '#E0B06A']] };
    if (p.accent === 'mono') return { track: p.isLight ? 'rgba(35,38,44,0.18)' : 'rgba(212,215,224,0.20)', stops: p.isLight ? [['0%', '#23262C'], ['100%', '#525866']] : [['0%', '#F2F4F8'], ['100%', '#8E96A4']] };
    return { track: p.isLight ? 'rgba(51,65,85,0.18)' : 'rgba(226,232,240,0.22)', stops: [['0%', '#7DD3FC'], ['48%', '#3B82F6'], ['100%', '#8B5CF6']] };
  }

  function spawnHoldRing(doc, rt, sty, btn, reqRaf, holdOpenDelayMs, holdRingDelayMs) {
    if (!doc || !doc.body || !btn || !isFn(btn.getBoundingClientRect)) return null;
    var rect = btn.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    var prof = sty.resolvePrismThemeProfile(doc, rt);
    var isCb = isChuanbanPaperOn(doc);
    var spec = isCb
      ? { track: prof.isLight ? 'rgba(54,49,43,0.14)' : 'rgba(243,240,228,0.14)', solid: prof.isLight ? 'var(--primary,#3F6E7A)' : 'var(--primary,#D97757)' }
      : resolveHoldRingStops(prof);
    var pad = 3, w = Math.round(rect.width + pad * 2), h = Math.round(rect.height + pad * 2), r = Math.min(Math.round(h / 2), 10);
    var wrap = sty.markPeriodicOwnedRoot(sty.mkEl(doc, 'div', 'ag-pp-hold-ring'));
    sty.setStyleVar(wrap, 'left', Math.round(rect.left - pad) + 'px'); sty.setStyleVar(wrap, 'top', Math.round(rect.top - pad) + 'px');
    sty.setStyleVar(wrap, 'width', w + 'px'); sty.setStyleVar(wrap, 'height', h + 'px');
    var perim = Math.max(40, Math.round(2 * (w + h)));
    var svg = sty.mkSvg(doc, 'svg', { viewBox: '0 0 ' + w + ' ' + h, fill: 'none' });
    if (!isCb) {
      var defs = sty.mkSvg(doc, 'defs');
      var grad = sty.mkSvg(doc, 'linearGradient', { id: 'ag-pp-ring-grad', x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
      for (var i = 0; i < spec.stops.length; i += 1) grad.appendChild(sty.mkSvg(doc, 'stop', { offset: spec.stops[i][0], 'stop-color': spec.stops[i][1] }));
      defs.appendChild(grad); svg.appendChild(defs);
    }
    svg.appendChild(sty.mkSvg(doc, 'rect', { x: '1', y: '1', width: String(Math.max(2, w - 2)), height: String(Math.max(2, h - 2)), rx: String(r), ry: String(r), stroke: spec.track, 'stroke-width': '2' }));
    var prog = sty.mkSvg(doc, 'rect', { x: '1', y: '1', width: String(Math.max(2, w - 2)), height: String(Math.max(2, h - 2)), rx: String(r), ry: String(r), stroke: isCb ? spec.solid : 'url(#ag-pp-ring-grad)', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-dasharray': String(perim), 'stroke-dashoffset': String(perim) });
    svg.appendChild(prog); wrap.appendChild(svg); doc.body.appendChild(wrap);
    var remainMs = Math.max(80, (Number(holdOpenDelayMs) || 420) - (Number(holdRingDelayMs) || 110));
    var raf = reqRaf ? reqRaf(function () { sty.setStyleVar(prog, 'transition', 'stroke-dashoffset ' + remainMs + 'ms linear'); prog.setAttribute('stroke-dashoffset', '0'); }) : 0;
    return { el: wrap, raf: raf };
  }

  function inferOrchBadge(ctx, rawLbl, cat, br, slotByZ, comZ) {
    var cs = [];
    if (ctx && ctx.orchestratorPick && ctx.orchestratorPick.model) cs.push(ctx.orchestratorPick.model);
    var pm = rawLbl ? /\(([^)]+)\)/.exec(String(rawLbl)) : null;
    if (pm && pm[1]) { cs.push('Gemini 4 ' + pm[1].trim()); cs.push(pm[1].trim()); }
    if (ctx && ctx.orchestratorDefaultPlanner) cs.push(ctx.orchestratorDefaultPlanner);
    for (var i = 0; i < cs.length; i += 1) {
      var p = cat.parseElementModelLabel(cs[i]);
      if (p) return br.formatOrchElementCompactBadge(p.slotZ, slotByZ.get(p.slotZ));
      var rs = typeof cs[i] === 'string' ? cs[i] : String(cs[i].label || cs[i].modelId || '');
      if (/\b(?:opus|sonnet|haiku|claude|flash|gpt|codex)\b/i.test(rs)) return br.formatOrchAuxCompactBadge(rs, rs);
    }
    return comZ !== null ? br.formatOrchElementCompactBadge(comZ, slotByZ.get(comZ)) : '0\u00b76C';
  }

  function resolveBadge(btn, env) {
    if (!btn) return null;
    var rt = env.rt, doc = env.doc, cat = env.cat, br = env.br, vw = env.vw, olb = env.olb;
    var slotByZ = env.slotByZ, exclRe = env.exclRe;
    var ctx = br.readHostModelContext(btn, rt, doc), sel = ctx && ctx.selectedModel;
    var cln = br.readCleanButtonLabel(btn, false), cLbl = sel && typeof sel.label === 'string' ? sel.label.trim() : '';
    var getLive = function () {
      return olb && isFn(olb.resolveLiveOrchBadge)
        ? olb.resolveLiveOrchBadge(btn, { doc: doc, root: rt, catalog: cat, hostBridge: br, slotByZ: slotByZ })
        : null;
    };
    var comAux = env.getComAux ? env.getComAux() : null;
    if (comAux) {
      var mBtn = cln && cln === comAux.label;
      var mCtx = (!cln || cln === cLbl) && cLbl && cLbl === comAux.label;
      if (mBtn || mCtx) {
        var lv0 = comAux.id === 'orchestrator' ? getLive() : null;
        return {
          kind: 'aux', auxId: comAux.id,
          shortLabel: lv0 ? lv0.shortLabel : comAux.shortLabel,
          miniKey: lv0 ? lv0.miniKey : comAux.miniKey || 'fallback',
          liveModel: lv0 ? lv0.liveModel : '',
        };
      }
      if (!env.isOpen() && (cln || cLbl) && env.clearComAux) env.clearComAux();
    }
    var mkAux = function (raw, mid) {
      var ah = vw.classifyDirectAuxBadge(raw, mid, function () {
        return inferOrchBadge(ctx, raw, cat, br, slotByZ, env.getComZ ? env.getComZ() : null);
      });
      if (ah && ah.auxId === 'orchestrator') {
        var lv = getLive();
        if (lv) { ah.shortLabel = lv.shortLabel; ah.miniKey = lv.miniKey; ah.liveModel = lv.liveModel || ''; }
        else ah.liveModel = '';
      }
      return ah;
    };
    if (cln) {
      if (!exclRe.test(cln)) {
        var dir = cat.parseElementModelLabel(cln) || (sel && sel.modelId ? cat.parseElementModelLabel({ label: cln, modelId: sel.modelId }) : null);
        if (dir) return { kind: 'element', slotZ: dir.slotZ, symbol: dir.symbol };
      }
      var ah = mkAux(cln, sel && typeof sel.modelId === 'string' && (!cLbl || cLbl === cln) ? sel.modelId : '');
      return ah || null;
    }
    if (sel) {
      var fp = cat.parseElementModelLabel(sel);
      return fp ? { kind: 'element', slotZ: fp.slotZ, symbol: fp.symbol } : mkAux(sel.label, sel.modelId);
    }
    return null;
  }

  function syncMiniKeycapOnButton(btn, prof, env) {
    if (!btn || !env.doc) return;
    var doc = env.doc, sty = env.sty, vw = env.vw, cat = env.cat;
    var ex = btn.querySelector ? btn.querySelector('.ag-pp-mini-keycap') : null;
    var d = resolveBadge(btn, env);
    if (!d) { if (ex) sty.safeRemove(ex); return; }
    var isA = d.kind === 'aux', zT = isA ? '' : String(d.slotZ), sT = isA ? d.shortLabel : d.symbol;
    var lm = isA && d.liveModel ? String(d.liveModel) : '';
    var col = cat.resolveThemeNativeMiniBadgeColors(isA ? d.miniKey : d.slotZ, prof);
    var sig = (isA ? 'aux:' + d.auxId + ':' + sT + ':' + (d.miniKey || '') + ':' + lm : d.slotZ + ':' + d.symbol) + ':' + prof.id + ':' + prof.accent + ':' + (prof.isMono ? '1' : '0');
    var b = ex || sty.markPeriodicOwnedRoot(sty.mkEl(doc, 'span', 'ag-pp-mini-keycap'));
    if (!ex) {
      b.setAttribute('aria-hidden', 'true');
      b.appendChild(sty.mkEl(doc, 'span', 'ag-pp-mk-z', zT));
      b.appendChild(sty.mkEl(doc, 'span', 'ag-pp-mk-sym', sT));
    }
    vw.placeMiniBadge(btn, b);
    if (b.getAttribute('data-sig') !== sig) {
      b.setAttribute('data-sig', sig);
      var zn = b.querySelector ? b.querySelector('.ag-pp-mk-z') : b.firstChild;
      var sn = b.querySelector ? b.querySelector('.ag-pp-mk-sym') : b.children && b.children[1];
      if (zn) zn.textContent = zT;
      if (sn) sn.textContent = sT;
      if (isA) {
        b.removeAttribute('data-z');
        b.setAttribute('data-aux-id', d.auxId);
        if (lm) b.setAttribute('data-live-model', lm); else b.removeAttribute('data-live-model');
      } else {
        b.removeAttribute('data-aux-id');
        b.removeAttribute('data-live-model');
        b.setAttribute('data-z', String(d.slotZ));
      }
      b.setAttribute('data-symbol', sT);
      sty.setStyleVar(b, '--mk-bg', col.bg);
      sty.setStyleVar(b, '--mk-fg', col.fg);
      sty.setStyleVar(b, '--mk-border', col.border);
    }
  }

  function buildOrchestratorRegistry(ctx, cat) {
    var az = new Set(), aa = new Set(), pz = new Map(), pa = new Map(), lbs = (cat && cat.EFFORT_LABELS) || {};
    var rec = function (raw, fe) {
      if (!raw) return;
      var o = typeof raw === 'string' ? { label: raw, value: raw } : raw;
      if (!o || typeof o.label !== 'string' || !o.label.trim()) return;
      var pe = cat.parseElementModelLabel(o);
      if (pe) {
        az.add(pe.slotZ);
        var ec = fe ? cat.normalizeEnEffortWord(fe) : pe.effort || 'high';
        if (!lbs[ec]) ec = 'high';
        var zm = pz.get(pe.slotZ) || new Map(); pz.set(pe.slotZ, zm);
        if (!zm.has(ec)) zm.set(ec, o);
        return;
      }
      var c = cat.classifyNonElementOption(o, fe);
      if (c && c.groupKey && c.groupKey !== 'orchestrator') {
        aa.add(c.groupKey);
        var am = pa.get(c.groupKey) || new Map(); pa.set(c.groupKey, am);
        if (!am.has(c.variantEffort || 'high')) am.set(c.variantEffort || 'high', o);
      }
    };
    if (ctx && Array.isArray(ctx.orchestratorPlanners)) for (var i = 0; i < ctx.orchestratorPlanners.length; i += 1) rec(ctx.orchestratorPlanners[i], '');
    if (ctx && ctx.orchestratorPlannerIndex instanceof Map) ctx.orchestratorPlannerIndex.forEach(function (m) { if (m instanceof Map) m.forEach(function (o, k) { rec(o, String(k || '')); }); });
    if (!az.size && !aa.size) { az.add(6); az.add(10); az.add(18); aa.add('claude-opus'); }
    return { allowedZSet: az, allowedAuxIdSet: aa, plannerByZ: pz, plannerByAuxId: pa };
  }

  function mergeOrderedLevels(base, pMap, cat) {
    var ord = (cat && cat.EFFORT_ORDER) || ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'];
    var lbs = (cat && cat.EFFORT_LABELS) || {}, byE = new Map(), out = [];
    for (var i = 0; Array.isArray(base) && i < base.length; i += 1) if (base[i] && base[i].effort) byE.set(base[i].effort, Object.assign({}, base[i]));
    if (pMap instanceof Map) pMap.forEach(function (o, e) { if (!byE.has(e)) byE.set(e, { effort: e, label: lbs[e] || e, option: o, modelOption: o }); });
    for (var k = 0; k < ord.length; k += 1) if (byE.has(ord[k])) out.push(byE.get(ord[k]));
    byE.forEach(function (lv, k) { if (ord.indexOf(k) === -1) out.push(lv); });
    return out;
  }

  function isChuanbanPaperOn(doc) {
    var de = doc && doc.documentElement;
    return Boolean(de && typeof de.getAttribute === 'function' && de.getAttribute('data-ag-cs-chuanban') === 'on');
  }

  function createChuanbanFlat2dView(opts) {
    var doc = opts.doc, rt = opts.root || (doc && doc.defaultView) || null;
    var cat = opts.catalog, sty = opts.styleApi, vw = opts.viewApi || {}, cb = opts.callbacks || {};
    var mkEl = sty.mkEl, mkSvg = sty.mkSvg;
    var setT = rt && isFn(rt.setTimeout) ? rt.setTimeout.bind(rt) : setTimeout;
    var clrT = rt && isFn(rt.clearTimeout) ? rt.clearTimeout.bind(rt) : clearTimeout;
    var sa = function (el, k, v) { var s = String(v); if (el.getAttribute(k) !== s) el.setAttribute(k, s); };
    var clrC = function (n) { if (n) while (n.firstChild) n.removeChild(n.firstChild); };
    var toTw = isFn(vw.toZhTwElement) ? vw.toZhTwElement : function (s) { return s; };
    var getPk = isFn(vw.getI18nPack) ? vw.getI18nPack : function () { return { pickerAria: 'Periodic Table', closeAria: 'Close', groups: {}, effLabels: {} }; };
    var ELEMENTS_90 = (cat && cat.ELEMENTS_90) || [];
    var SLOT_BY_Z = (cat && cat.SLOT_BY_Z) || new Map();

    var rootEl = sty.markPeriodicOwnedRoot(mkEl(doc, 'div', 'ag-pp2d-root'));
    rootEl.id = sty.ROOT_ID; sa(rootEl, 'id', sty.ROOT_ID); sa(rootEl, 'role', 'region');
    sa(rootEl, 'aria-modal', 'false'); sa(rootEl, 'data-picker-variant', 'standard');
    sa(rootEl, 'data-stage-mode', 'drawer'); sa(rootEl, 'data-in-flow', '0');
    sa(rootEl, 'data-flat-2d', '1'); sa(rootEl, 'data-open', '0');

    var wrap = mkEl(doc, 'div', 'ag-pp-flat2d-root');
    wrap.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    wrap.addEventListener('click', function (ev) { ev.stopPropagation(); });

    var head = mkEl(doc, 'div', 'ag-pp-flat2d-head');
    var meta = mkEl(doc, 'div', 'ag-pp-flat2d-meta');
    var badge = mkEl(doc, 'span', 'ag-pp-flat2d-badge', '');
    var title = mkEl(doc, 'span', 'ag-pp-flat2d-title', '');
    var sub = mkEl(doc, 'span', 'ag-pp-flat2d-sub', '');
    meta.appendChild(badge); meta.appendChild(title); meta.appendChild(sub);

    var right = mkEl(doc, 'div', 'ag-pp-flat2d-right');
    var efforts = mkEl(doc, 'div', 'ag-pp-flat2d-efforts');
    var chemNote = mkEl(doc, 'span', 'ag-pp-flat2d-chem-note', '');
    chemNote.style.display = 'none';
    var closeBtn = mkEl(doc, 'button', 'ag-pp-flat2d-close', '×');
    closeBtn.type = 'button'; sa(closeBtn, 'aria-label', 'Close');
    closeBtn.addEventListener('click', function (ev) { ev.stopPropagation(); if (cb.onClose) cb.onClose(); });
    right.appendChild(efforts); right.appendChild(chemNote); right.appendChild(closeBtn);
    head.appendChild(meta); head.appendChild(right);

    var grid = mkEl(doc, 'div', 'ag-pp-flat2d-grid');
    sa(grid, 'role', 'grid');
    var cellMap = new Map(), rippleTimers = [];
    var hoveredChemZ = null, pinnedChemZ = null, lastState = null;
    var lastAuxSig = '', lastEffSig = '', lastSwapKey = '';

    function clearRipples() {
      for (var i = 0; i < rippleTimers.length; i += 1) clrT(rippleTimers[i]);
      rippleTimers.length = 0;
    }

    function triggerRipple(centerSlot) {
      if (!centerSlot) return;
      clearRipples();
      cellMap.forEach(function (cell, z) {
        var s = SLOT_BY_Z.get(z);
        if (!s) return;
        cell.classList.remove('is-rippling', 'is-pulse-origin');
        var dist = Math.hypot((s.col || 1) - (centerSlot.col || 1), (s.row || 1) - (centerSlot.row || 1));
        if (dist <= 6.2) {
          var delayMs = Math.round(dist * 26);
          cell.style.setProperty('--ag-f2-delay', delayMs + 'ms');
          if (z === centerSlot.z) cell.classList.add('is-pulse-origin');
          cell.classList.add('is-rippling');
          rippleTimers.push(setT(function () { cell.classList.remove('is-rippling', 'is-pulse-origin'); }, delayMs + 460));
        }
      });
    }

    function animateHeaderSwap(nextKey) {
      if (!nextKey || lastSwapKey === nextKey) return;
      lastSwapKey = nextKey;
      meta.classList.remove('is-swapping'); right.classList.remove('is-swapping');
      meta.classList.add('is-swapping'); right.classList.add('is-swapping');
    }

    function positionPopover(anchorHint) {
      var winW = (rt && Number(rt.innerWidth)) || 1280, winH = (rt && Number(rt.innerHeight)) || 800;
      var trig = (isConn(doc, anchorHint) ? anchorHint : null) || (doc && isFn(doc.querySelector) ? doc.querySelector('[data-testid="model-selector-trigger"]') : null);
      var comp = (trig && isFn(trig.closest) ? trig.closest('.surface-composer-card, #antigravity\\.agentSidePanelInputBox, [data-testid="agent-input-box"]') : null) ||
        (doc && isFn(doc.querySelector) ? doc.querySelector('.surface-composer-card, #antigravity\\.agentSidePanelInputBox') : null) || trig;
      var popW = Math.min(688, Math.max(320, winW - 32)), cx = Math.round(winW / 2), bottomPx = 112;
      if (comp && isFn(comp.getBoundingClientRect)) {
        var cr = comp.getBoundingClientRect();
        if (cr && cr.width > 0 && cr.height > 0) {
          cx = Math.round(cr.left + cr.width / 2);
          bottomPx = Math.round(Math.max(16, Math.min(winH - 310, winH - cr.top + 10)));
        }
      }
      var halfW = Math.round(popW / 2);
      cx = Math.max(halfW + 16, Math.min(winW - halfW - 16, cx));
      rootEl.style.setProperty('--ag-pp-pop-left', cx + 'px');
      rootEl.style.setProperty('--ag-pp-pop-bottom', bottomPx + 'px');
      rootEl.style.setProperty('--ag-pp-pop-width', popW + 'px');
    }

    for (var gi = 0; gi < ELEMENTS_90.length; gi += 1) {
      (function (slot) {
        var cell = mkEl(doc, 'button', 'ag-pp-f2-cell');
        cell.type = 'button'; cell.style.gridRow = String(slot.row); cell.style.gridColumn = String(slot.col);
        sa(cell, 'data-z', slot.z); sa(cell, 'data-symbol', slot.symbol); sa(cell, 'data-group', slot.group || 'transition');
        cell.appendChild(mkEl(doc, 'span', 'ag-pp-f2-num', slot.numLabel));
        cell.appendChild(mkEl(doc, 'span', 'ag-pp-f2-sym', slot.symbol));
        cell.addEventListener('pointerenter', function () {
          if (lastState && lastState.availableByZ && lastState.availableByZ.has(slot.z)) {
            hoveredChemZ = null; if (cb.onElementHover) cb.onElementHover(slot.z);
          } else {
            hoveredChemZ = slot.z; if (cb.onHoverClear) cb.onHoverClear(); if (lastState) sync(lastState);
          }
        });
        cell.addEventListener('pointerleave', function () {
          var chg = hoveredChemZ === slot.z; if (chg) hoveredChemZ = null;
          if (lastState && lastState.hoveredZ === slot.z && cb.onHoverClear) cb.onHoverClear();
          else if (chg && lastState) sync(lastState);
        });
        cell.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (lastState && lastState.availableByZ && lastState.availableByZ.has(slot.z)) {
            pinnedChemZ = null; hoveredChemZ = null; triggerRipple(slot);
            if (cb.onElementClick) cb.onElementClick(slot.z);
          } else {
            pinnedChemZ = pinnedChemZ === slot.z ? null : slot.z; triggerRipple(slot);
            if (lastState) sync(lastState);
          }
        });
        cellMap.set(slot.z, cell); grid.appendChild(cell);
      })(ELEMENTS_90[gi]);
    }

    var auxBar = mkEl(doc, 'div', 'ag-pp-flat2d-aux');
    wrap.appendChild(head); wrap.appendChild(grid); wrap.appendChild(auxBar);
    rootEl.appendChild(wrap);

    function sync(st) {
      if (!st) return;
      lastState = st;
      var pk = getPk(st.lang);
      var pf = st.profile || { id: 'obsidian-dark', theme: 'dark', accent: 'follow', corners: 'balanced', isMono: false };
      var isZhTw = st.lang === 'zh-TW', isZh = isZhTw || st.lang === 'zh-CN';
      sa(rootEl, 'aria-label', pk.pickerAria); sa(rootEl, 'data-motion', st.motionTier || 'standard');
      sa(rootEl, 'data-kit', pf.id); sa(rootEl, 'data-theme', pf.theme);
      sa(rootEl, 'data-accent', pf.accent || 'follow'); sa(rootEl, 'data-corners', pf.corners || 'balanced');
      sa(rootEl, 'data-mono', pf.isMono ? '1' : '0'); sa(rootEl, 'data-orch-latched', st.orchLatched ? '1' : '0');
      sa(closeBtn, 'aria-label', pk.closeAria); closeBtn.title = pk.closeAria;

      var availByZ = st.availableByZ || new Map(), effAux = st.effectiveAuxAll || [];
      var activeChemZ = st.hoveredAuxIndex === null && st.hoveredZ === null ? (hoveredChemZ !== null ? hoveredChemZ : pinnedChemZ) : null;
      var chemSlot = activeChemZ !== null && !availByZ.has(activeChemZ) ? SLOT_BY_Z.get(activeChemZ) : null;

      if (chemSlot) {
        var elName = isZhTw ? toTw(chemSlot.zh || chemSlot.name) : (isZh ? (chemSlot.zh || chemSlot.name) : chemSlot.name);
        var grpName = (pk.groups && pk.groups[chemSlot.group]) || chemSlot.group || '';
        animateHeaderSwap('chem:' + chemSlot.z);
        sa(badge, 'data-kind', 'chem');
        badge.textContent = chemSlot.numLabel + ' ' + chemSlot.symbol; badge.style.display = '';
        title.textContent = isZh ? (elName + ' · ' + chemSlot.name) : chemSlot.name;
        sub.textContent = grpName + ' · ' + chemSlot.mass + ' u'; sub.style.display = '';
        efforts.style.display = 'none';
        chemNote.textContent = isZh ? ('第 ' + chemSlot.row + ' 週期 · 第 ' + chemSlot.col + ' 族') : ('Period ' + chemSlot.row + ' · Group ' + chemSlot.col);
        chemNote.style.display = '';
      } else {
        badge.removeAttribute('data-kind'); chemNote.style.display = 'none';
        var hovAux = st.hoveredAuxIndex !== null && effAux[st.hoveredAuxIndex] ? effAux[st.hoveredAuxIndex] : null;
        var selAuxSlot = !hovAux && st.selectedAuxIndex !== null && effAux[st.selectedAuxIndex] ? effAux[st.selectedAuxIndex] : null;
        var displayAux = hovAux || (st.hoveredZ === null ? selAuxSlot : null);
        var displayZ = displayAux ? null : (st.hoveredZ !== null && availByZ.has(st.hoveredZ) ? st.hoveredZ : (st.selectedAuxIndex === null && st.selectedZ !== null && availByZ.has(st.selectedZ) ? st.selectedZ : null));
        var badgeText = '', titleText = '', subText = '', swapKey = '', effLevels = [], actEff = '', effOwnerKey = '';
        if (displayAux) {
          var isOrchD = displayAux.id === 'orchestrator';
          badgeText = isOrchD ? '#0' : (isFn(st.resolveAuxCode) ? st.resolveAuxCode(displayAux.id, displayAux.title || displayAux.shortLabel) : String(displayAux.badgeCode || 'AX').slice(0, 2).toUpperCase());
          titleText = displayAux.title || displayAux.shortLabel || '';
          subText = isOrchD ? (st.orchLatched ? '雙模型編排已啟用' : '點擊啟用雙模型編排') : '';
          swapKey = 'aux:' + displayAux.id + ':' + (st.orchLatched ? '1' : '0');
          if (!isOrchD && Array.isArray(displayAux.levels) && displayAux.levels.length > 0) {
            var auxIdx = st.hoveredAuxIndex !== null ? st.hoveredAuxIndex : st.selectedAuxIndex;
            actEff = st.getEffortForAux ? st.getEffortForAux(auxIdx, displayAux) : '';
            effLevels = displayAux.levels; effOwnerKey = 'a:' + auxIdx;
          }
        } else if (displayZ !== null) {
          var slotMeta = SLOT_BY_Z.get(displayZ), entry = availByZ.get(displayZ);
          var zhEl = slotMeta ? (isZhTw ? toTw(slotMeta.zh || '') : (isZh ? (slotMeta.zh || '') : '')) : '';
          badgeText = slotMeta ? (slotMeta.numLabel + ' ' + slotMeta.symbol) : '';
          titleText = (entry && (entry.title || entry.baseName || entry.name)) || (slotMeta ? slotMeta.name : '');
          subText = st.orchLatched ? 'Orchestrator 編排中' : (slotMeta && zhEl ? (zhEl + ' · ' + ((pk.groups && pk.groups[slotMeta.group]) || slotMeta.group) + ' · ' + slotMeta.mass + ' u') : '');
          swapKey = 'el:' + displayZ + ':' + (st.orchLatched ? '1' : '0');
          if (entry && Array.isArray(entry.levels) && entry.levels.length > 0) {
            actEff = st.getEffortForZ ? st.getEffortForZ(displayZ, entry) : '';
            effLevels = entry.levels; effOwnerKey = 'z:' + displayZ;
          }
        }
        if (swapKey) animateHeaderSwap(swapKey);
        if (badge.textContent !== badgeText) badge.textContent = badgeText;
        badge.style.display = badgeText ? '' : 'none';
        if (title.textContent !== titleText) title.textContent = titleText;
        if (sub.textContent !== subText) sub.textContent = subText;
        sub.style.display = subText ? '' : 'none';

        var effSig = effOwnerKey + '|' + effLevels.map(function (lv) { return lv.effort + ':' + (lv.effort === actEff ? '1' : '0'); }).join(',');
        if (lastEffSig !== effSig) {
          lastEffSig = effSig; clrC(efforts);
          for (var ei = 0; ei < effLevels.length; ei += 1) {
            (function (lv) {
              var eb = mkEl(doc, 'button', 'ag-pp-f2-eff-btn', (pk.effLabels && pk.effLabels[lv.effort]) || lv.label || lv.effort);
              eb.type = 'button'; sa(eb, 'data-active', lv.effort === actEff ? '1' : '0');
              eb.addEventListener('click', function (ev) { ev.stopPropagation(); if (cb.onEffortClick) cb.onEffortClick(lv.effort); });
              efforts.appendChild(eb);
            })(effLevels[ei]);
          }
        }
        efforts.style.display = effLevels.length > 0 ? '' : 'none';
      }

      cellMap.forEach(function (cell, z) {
        var isAvail = availByZ.has(z);
        sa(cell, 'data-avail', isAvail ? '1' : '0');
        sa(cell, 'data-selected', st.selectedAuxIndex === null && st.selectedZ === z ? '1' : '0');
        sa(cell, 'data-pinned', !isAvail && pinnedChemZ === z ? '1' : '0');
      });

      var auxItems = [];
      for (var ai = 0; ai < effAux.length; ai += 1) {
        var as = effAux[ai];
        if (!as || !as.available || as.orchLocked) continue;
        auxItems.push({ idx: ai, slot: as });
      }
      var auxSig = (st.orchLatched ? 'O1' : 'O0') + '|S' + String(st.selectedAuxIndex) + '|' + auxItems.map(function (it) { return it.idx + ':' + it.slot.title; }).join(',');
      if (lastAuxSig !== auxSig) {
        lastAuxSig = auxSig; clrC(auxBar);
        for (var k = 0; k < auxItems.length; k += 1) {
          (function (item) {
            var as = item.slot, isOrch = as.id === 'orchestrator';
            var pill = mkEl(doc, 'button', 'ag-pp-f2-aux-pill');
            pill.type = 'button'; sa(pill, 'data-selected', !isOrch && st.selectedAuxIndex === item.idx ? '1' : '0');
            if (isOrch) sa(pill, 'data-latched', st.orchLatched ? '1' : '0');
            var iconSpan = mkEl(doc, 'span', 'ag-pp-f2-aux-icon'); sa(iconSpan, 'aria-hidden', 'true');
            var rawKey = ((as.id || '') + ' ' + (as.title || '')).toLowerCase();
            var svgEl = mkSvg(doc, 'svg', { viewBox: '0 0 16 16', fill: 'none' });
            if (isOrch || rawKey.indexOf('orch') !== -1) {
              svgEl.appendChild(mkSvg(doc, 'circle', { cx: '6.2', cy: '8', r: '3.6', stroke: 'currentColor', 'stroke-width': '1.45' }));
              svgEl.appendChild(mkSvg(doc, 'circle', { cx: '9.8', cy: '8', r: '3.6', stroke: 'currentColor', 'stroke-width': '1.45', 'stroke-opacity': '.72' }));
            } else if (rawKey.indexOf('claude') !== -1 || rawKey.indexOf('opus') !== -1 || rawKey.indexOf('sonnet') !== -1) {
              svgEl.appendChild(mkSvg(doc, 'path', { d: 'M8 1.8v12.4M1.8 8h12.4M3.6 3.6l8.8 8.8M12.4 3.6l-8.8 8.8', stroke: 'currentColor', 'stroke-width': '1.45', 'stroke-linecap': 'round' }));
            } else if (rawKey.indexOf('gpt') !== -1 || rawKey.indexOf('openai') !== -1 || rawKey.indexOf('codex') !== -1) {
              svgEl.appendChild(mkSvg(doc, 'polygon', { points: '8,1.8 13.4,4.9 13.4,11.1 8,14.2 2.6,11.1 2.6,4.9', stroke: 'currentColor', 'stroke-width': '1.4', 'stroke-linejoin': 'round' }));
              svgEl.appendChild(mkSvg(doc, 'circle', { cx: '8', cy: '8', r: '1.7', fill: 'currentColor' }));
            } else {
              svgEl.appendChild(mkSvg(doc, 'path', { d: 'M8 1.2C8.25 5.4 10.6 7.75 14.8 8C10.6 8.25 8.25 10.6 8 14.8C7.75 10.6 5.4 8.25 1.2 8C5.4 7.75 7.75 5.4 8 1.2Z', fill: 'currentColor' }));
            }
            iconSpan.appendChild(svgEl); pill.appendChild(iconSpan);
            pill.appendChild(mkEl(doc, 'span', 'ag-pp-f2-aux-name', as.title || as.shortLabel || ''));
            pill.addEventListener('pointerenter', function () { hoveredChemZ = null; if (cb.onAuxHover) cb.onAuxHover(item.idx); });
            pill.addEventListener('pointerleave', function () { if (lastState && lastState.hoveredAuxIndex === item.idx && cb.onHoverClear) cb.onHoverClear(); });
            pill.addEventListener('click', function (ev) { ev.stopPropagation(); pinnedChemZ = null; hoveredChemZ = null; if (cb.onAuxClick) cb.onAuxClick(item.idx); });
            auxBar.appendChild(pill);
          })(auxItems[k]);
        }
        auxBar.style.display = auxItems.length > 0 ? '' : 'none';
      }
    }

    return {
      rootEl: rootEl, isFlat2d: true, cellByZ: cellMap, sync: sync, positionPopover: positionPopover,
      setPrismReflect: function () {}, triggerEnterFx: function () {},
      triggerSelectFx: function (kind, id) { if (kind === 'cell') { var s = SLOT_BY_Z.get(id); if (s) triggerRipple(s); } },
      stopFx: clearRipples, refreshCursor: function () {},
      destroy: function () { clearRipples(); sty.safeRemove(rootEl); cellMap.clear(); lastState = null; lastAuxSig = ''; lastEffSig = ''; lastSwapKey = ''; },
    };
  }

  return {
    isFn: isFn, normTarget: normTarget, stopEv: stopEv, isConn: isConn, isIn: isIn,
    isEditable: isEditable, mkSynthEvent: mkSynthEvent, isNativeMenuOpen: isNativeMenuOpen,
    resolveHost: resolveHost, resolveHoldRingStops: resolveHoldRingStops, spawnHoldRing: spawnHoldRing,
    inferOrchBadge: inferOrchBadge, resolveBadge: resolveBadge, syncMiniKeycapOnButton: syncMiniKeycapOnButton,
    buildOrchestratorRegistry: buildOrchestratorRegistry, mergeOrderedLevels: mergeOrderedLevels,
    isChuanbanPaperOn: isChuanbanPaperOn, createChuanbanFlat2dView: createChuanbanFlat2dView,
  };
});
