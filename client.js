/**
 * Whole-interface zoom.
 *
 * DSH sizes its chrome in fixed px, so the built-in font-size setting only
 * changes conversation text. This bundle scales the document root with CSS
 * zoom (Chromium applies it to layout and paint). Gestures:
 *   - Ctrl + wheel: zoom in/out (60%-180%, remembered across sessions)
 *   - Ctrl + middle-click (press the wheel): reset to 100%
 *   - Ctrl + 0: reset to 100%
 *   - sidebar footer touch controls: minus / percentage reset / plus
 * The factor is stored in localStorage and applied before the first render.
 *
 * Root zoom also displaces the host frame's resize handles: DSH 0.3.0-rc.1's
 * AppFrame measures its viewport with getBoundingClientRect().width (visual px
 * under CSS zoom) but spends it as layout px (grid tracks, handle left), so the
 * rightbar handle lands frameWidth*(zoom-1) px off the panel seam and drags run
 * zoom times too fast. This bundle applies scoped, reversible corrections
 * (see apply below): the frame element's own getBoundingClientRect reports
 * layout px, and pointer clientX is rescaled during host handle drags only.
 *
 * The plugin manager has the same visual-px/layout-px mismatch in its header
 * scroll measurement: it snapshots getBoundingClientRect() and writes those
 * values back as CSS widths/offsets. A conditional rect wrapper returns layout
 * px only for the plugin bar, its measured parts, and the inert measuring copy;
 * every other element (including portaled tooltips/menus) keeps native geometry.
 * dsh-rewind's popover has the same mismatch in its anchor/clamp math. A scoped
 * observer converts its visual anchor rect back to layout px and rewrites only
 * that popover's fixed left/top, leaving its scale and content untouched.
 *
 * The sidebar's wheel hand-off has a related end-detection problem: Chromium
 * quantizes scrollTop under root zoom, so scrollHeight-clientHeight-scrollTop
 * can remain >= 1 even at the physical end (1.75px at 80%). The host then keeps
 * the nested session list clipped and declines the native hand-off. A scoped
 * 2px end tolerance restores wheel/touch scrolling only for that sidebar list.
 */
window.__ModuleLoader__.load({
  id: '@tomcatnull/dsh-ui-zoom',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /** Storage key for the remembered factor. */
    const STORAGE_KEY = 'dsh-ui-zoom:v1';
    /** Offered factors, 60%-180% in 10% steps; 1 shows no zoom at all. */
    const STEPS = [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8];
    /** Desktop first-run factor: the interface the user asked to enlarge. */
    const DESKTOP_FIRST_RUN = 1.1;
    const MIN_INDEX = 0;
    const MAX_INDEX = STEPS.length - 1;
    const RESET_INDEX = STEPS.indexOf(1);
    /** Minimum ms between two wheel steps, so trackpads do not fly. */
    const WHEEL_THROTTLE_MS = 80;

    /** Mobile/narrow first run stays at 100% so the host's responsive layout is intact. */
    const firstRunFactor = () => {
      const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      return coarse || window.innerWidth < 768 ? 1 : DESKTOP_FIRST_RUN;
    };

    /** Read the remembered factor; missing/invalid records use the first-run policy. */
    function readFactor() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw === null) return firstRunFactor();
        const value = Number(raw);
        return STEPS.includes(value) ? value : firstRunFactor();
      } catch (error) {
        return firstRunFactor();
      }
    }

    /** Apply one factor to the document root. */
    function applyFactor(value) {
      const root = document.documentElement;
      if (value === 1) {
        root.style.removeProperty('zoom');
        root.removeAttribute('data-duz-zoom');
      } else {
        root.style.zoom = String(value);
        root.setAttribute('data-duz-zoom', String(value));
      }
    }

    let factor = readFactor();
    applyFactor(factor);

    const subscribers = new Set();

    /** Store, apply, and broadcast one factor. */
    function setFactor(value) {
      factor = value;
      try { localStorage.setItem(STORAGE_KEY, String(value)); } catch (error) { /* private mode */ }
      applyFactor(value);
      for (const listener of subscribers) listener(value);
    }

    /** Move one step from the current factor, clamped to the offered range. */
    function stepBy(delta) {
      const index = STEPS.indexOf(factor);
      const base = index === -1 ? RESET_INDEX : index;
      const next = Math.min(MAX_INDEX, Math.max(MIN_INDEX, base + delta));
      if (STEPS[next] !== factor) setFactor(STEPS[next]);
    }

    /** Reset to 100%. */
    function resetFactor() {
      if (factor !== 1) setFactor(1);
    }

    /** Styles for the footer control, once per page. */
    function ensureStyle() {
      const style = document.getElementById('dsh-ui-zoom-style') || document.createElement('style');
      style.id = 'dsh-ui-zoom-style';
      style.textContent = [
        '.duz-button {',
        '  display: flex; align-items: center; justify-content: center; gap: 6px;',
        '  min-width: 32px; min-height: 32px; padding: 0 8px; border: 0; border-radius: 8px;',
        '  background: transparent; color: var(--dsw-alias-label-secondary);',
        '  font: inherit; font-size: 12px; line-height: 1; cursor: pointer;',
        '  touch-action: manipulation; user-select: none;',
        '}',
        '.duz-button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }',
        '.duz-value { font-variant-numeric: tabular-nums; }',
        '.duz-control { width: 100%; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; }',
        '.duz-button:disabled { opacity: 0.4; cursor: default; }',
        '.duz-button:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }',
        '.duz-step { flex: 0 0 32px; width: 32px; padding: 0; font-size: 16px; }',
        '.duz-reset { flex: 0 0 auto; min-width: 48px; padding: 0 6px; }',
        '@media (pointer: coarse), (max-width: 767px) {',
        '  .duz-button { min-width: 44px; min-height: 44px; }',
        '  .duz-step { flex-basis: 44px; width: 44px; }',
        '  .duz-reset { min-width: 48px; }',
        '}',
        // SessionPanel's 1px dock probe is quantized to 0.984375 by Chromium
        // under root zoom, failing the host's >=1 room test. Keep its width
        // formula, but give a positive result 2px of headroom. The registered
        // custom property is a length, so the multiplier is dimensionless.
        '[data-session-panel-probe] {',
        '  max-width: 2px !important;',
        '  min-width: calc(var(--dsh-session-panel-reserve-room, 0px) * 2) !important;',
        '}',
        // Only while the sidebar viewport is physically at its end: the host's
        // scroll-state query can still report `scrollable: bottom` because its
        // <1px test does not tolerate Chromium's zoom-quantized scrollTop.
        'html[data-duz-zoom] [data-sidebar-scrollport][data-duz-sidebar-at-end] [data-sidebar-list-area] {',
        '  overflow-y: auto !important;',
        '}',
      ].join('\n');
      if (!style.isConnected) document.head.appendChild(style);
    }

    /** Footer control: explicit touch-friendly minus, reset, and plus actions. */
    function ZoomControl() {
      const [value, setValue] = React.useState(factor);
      React.useEffect(() => {
        ensureStyle();
        const listener = next => setValue(next);
        subscribers.add(listener);
        return () => { subscribers.delete(listener); };
      }, []);
      const percent = Math.round(value * 100) + '%';
      return h('div', { className: 'duz-control', role: 'group', 'aria-label': '界面缩放' },
        h('button', {
          type: 'button',
          className: 'duz-button duz-step',
          'data-duz-action': 'zoom-out',
          disabled: value <= STEPS[MIN_INDEX],
          title: '缩小界面（当前 ' + percent + '）',
          'aria-label': '缩小界面',
          onClick: () => { stepBy(-1); },
        }, '−'),
        h('button', {
          type: 'button',
          className: 'duz-button duz-reset',
          'data-duz-action': 'reset',
          title: '恢复到100%（当前 ' + percent + '）',
          'aria-label': '恢复到100%，当前 ' + percent,
          onClick: resetFactor,
        }, h('span', { className: 'duz-value' }, percent)),
        h('button', {
          type: 'button',
          className: 'duz-button duz-step',
          'data-duz-action': 'zoom-in',
          disabled: value >= STEPS[MAX_INDEX],
          title: '放大界面（当前 ' + percent + '）',
          'aria-label': '放大界面',
          onClick: () => { stepBy(1); },
        }, '+'));
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ensureStyle();
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'ui-zoom',
          order: 10,
        }, ZoomControl));

        // Ctrl+wheel zooms; non-passive + capture so preventDefault stops the
        // browser's native ctrl-wheel zoom before anything else sees it.
        let lastWheel = 0;
        const onWheel = event => {
          if (!event.ctrlKey) return;
          event.preventDefault();
          const now = Date.now();
          if (now - lastWheel < WHEEL_THROTTLE_MS) return;
          lastWheel = now;
          stepBy(event.deltaY < 0 ? 1 : -1);
        };
        // Ctrl+middle-click (press the wheel) resets; preventDefault stops the
        // browser autoscroll icon.
        const onMouseDown = event => {
          if (event.button === 1 && event.ctrlKey) {
            event.preventDefault();
            resetFactor();
          }
        };
        // Ctrl+0 resets to 100%.
        const onKeyDown = event => {
          if (event.ctrlKey && !event.altKey && !event.metaKey &&
              (event.key === '0' || event.code === 'Digit0' || event.code === 'Numpad0')) {
            event.preventDefault();
            resetFactor();
          }
        };
        window.addEventListener('wheel', onWheel, { passive: false, capture: true });
        window.addEventListener('mousedown', onMouseDown, { capture: true });
        window.addEventListener('keydown', onKeyDown, { capture: true });

        // ---- Zoom-aware repair for the host frame's resize gestures ----
        // AppFrame (dsh-client-ui-layout) reads its viewport from the frame's
        // getBoundingClientRect().width — visual px under root zoom — then use
        // it as CSS layout px for the grid tracks and the handle `left`. Paint
        // scales layout px by zoom again, so the rightbar handle's visual
        // center sits at (W - r) * z while the panel seam is at W - r * z:
        // W * (z - 1) px off the seam, and a grabbed handle moves the edge z px
        // per pointer px (clientX is visual). Two scoped corrections restore
        // one coordinate space; both are identity at zoom 1 and undone on
        // disposal. Dockkit's inner divider drags already mix matching spaces
        // (clientX and gBCR both visual) and are left untouched.
        const HANDLE_SELECTOR = '[data-side="sidebar"], [data-side="rightbar"]';
        let patchedFrame = null;
        let nudge = null;
        let handleDrag = null;

        /** Effective CSS zoom of the document root (this bundle owns it). */
        const effectiveZoom = () => {
          const z = Number(getComputedStyle(document.documentElement).zoom);
          return Number.isFinite(z) && z > 0 ? z : 1;
        };

        // ---- Zoom-aware repair for the sidebar scroll hand-off ----
        // ui-sidebar/scroll-handoff.ts treats a remaining distance <1px as the
        // end. Under root zoom Chromium may stop at a quantized scrollTop that
        // leaves 1-2 layout px reported (1.75px at 80%), so the host both keeps
        // listArea overflow hidden and skips its native hand-off. Correct only
        // this ambiguous end band; every other gesture stays with the host.
        const SIDEBAR_SCROLLPORT_SELECTOR = '[data-sidebar-scrollport]';
        const SIDEBAR_LIST_SELECTOR = '[data-sidebar-list-area]';
        const SIDEBAR_END_ATTRIBUTE = 'data-duz-sidebar-at-end';
        const SIDEBAR_END_TOLERANCE_PX = 2;
        let observedSidebarViewport = null;
        let observedSidebarList = null;

        const sidebarAtEnd = viewport => {
          if (effectiveZoom() === 1) return false;
          const remaining = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
          return Number.isFinite(remaining) && remaining <= SIDEBAR_END_TOLERANCE_PX;
        };
        const syncSidebarEndState = () => {
          const viewport = document.querySelector(SIDEBAR_SCROLLPORT_SELECTOR);
          const list = viewport instanceof HTMLElement
            ? viewport.querySelector(SIDEBAR_LIST_SELECTOR)
            : null;
          if (viewport !== observedSidebarViewport || list !== observedSidebarList) {
            sidebarResizeObserver.disconnect();
            if (observedSidebarViewport instanceof HTMLElement && observedSidebarViewport !== viewport) {
              observedSidebarViewport.removeAttribute(SIDEBAR_END_ATTRIBUTE);
            }
            observedSidebarViewport = viewport;
            observedSidebarList = list;
            if (viewport instanceof HTMLElement) sidebarResizeObserver.observe(viewport);
            if (list instanceof HTMLElement) sidebarResizeObserver.observe(list);
          }
          if (!(viewport instanceof HTMLElement)) return;
          if (sidebarAtEnd(viewport)) viewport.setAttribute(SIDEBAR_END_ATTRIBUTE, '');
          else viewport.removeAttribute(SIDEBAR_END_ATTRIBUTE);
        };
        const sidebarResizeObserver = new ResizeObserver(syncSidebarEndState);
        const sidebarMarkerObserver = new MutationObserver(syncSidebarEndState);
        sidebarMarkerObserver.observe(document.documentElement, {
          subtree: true,
          attributes: true,
          attributeFilter: ['data-sidebar-scrollport'],
        });

        /** Scroll one element and return the distance it actually accepted. */
        const scrollSidebarBy = (element, delta) => {
          const before = element.scrollTop;
          element.scrollTop = before + delta;
          return element.scrollTop - before;
        };
        /** Finish a wheel gesture that the host's <1px end test misclassifies. */
        const onSidebarWheel = event => {
          if (event.defaultPrevented || event.ctrlKey || !event.cancelable) return;
          if (!(event.target instanceof Element)) return;
          const viewport = event.target.closest(SIDEBAR_SCROLLPORT_SELECTOR);
          if (!(viewport instanceof HTMLElement)) return;
          const list = viewport.querySelector(SIDEBAR_LIST_SELECTOR);
          if (!(list instanceof HTMLElement)) return;
          if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
          let delta = event.deltaY;
          if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) delta *= 16;
          else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) delta *= viewport.clientHeight;
          if (!Number.isFinite(delta) || delta === 0) return;
          const remaining = viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop;
          // Below 1px the host already hands off correctly. Above 2px it is not
          // at the end. Only the quantization gap needs plugin-owned scrolling.
          if (remaining < 1 || remaining > SIDEBAR_END_TOLERANCE_PX) return;
          event.preventDefault();
          event.stopPropagation();
          if (delta > 0) {
            const moved = scrollSidebarBy(viewport, delta);
            if (moved < delta) scrollSidebarBy(list, delta - moved);
          } else {
            const moved = scrollSidebarBy(list, delta);
            if (moved > delta) scrollSidebarBy(viewport, delta - moved);
          }
          syncSidebarEndState();
        };
        const onSidebarGeometryChange = () => { syncSidebarEndState(); };
        const onSidebarScroll = event => {
          if (event.target instanceof Element && event.target.closest(SIDEBAR_SCROLLPORT_SELECTOR) !== null) {
            syncSidebarEndState();
          }
        };
        window.addEventListener('wheel', onSidebarWheel, { passive: false, capture: true });
        window.addEventListener('resize', onSidebarGeometryChange);
        window.addEventListener('scroll', onSidebarScroll, true);
        subscribers.add(onSidebarGeometryChange);
        syncSidebarEndState();

        // ---- Zoom-aware repair for context-menu coordinates ----
        // trigger.ts spends event.clientX/clientY as fixed CSS left/top. Native
        // pointer coordinates are visual px under root zoom, so shadow only the
        // two coordinates with layout px before React/host handlers see them.
        const onContextMenu = event => {
          const z = effectiveZoom();
          if (z === 1) return;
          Object.defineProperty(event, 'clientX', { value: event.clientX / z, configurable: true });
          Object.defineProperty(event, 'clientY', { value: event.clientY / z, configurable: true });
        };
        window.addEventListener('contextmenu', onContextMenu, { capture: true });

        // ---- Zoom-aware repair for measured host geometry ----
        // header-scroll.ts treats gBCR as CSS layout px. Under root zoom it is
        // visual px, so the toolbar is measured z times too wide and then painted
        // z times again. Correct only the elements that host code measures for
        // this header; the [data-measuring] branch also catches the synchronous
        // clone/header snapshot before a MutationObserver could ever see it.
        // ContextMenuButton likewise spends its trigger rect as CSS left/top.
        const nativeElementRect = Element.prototype.getBoundingClientRect;
        const pluginMeasureRect = function () {
          const rect = nativeElementRect.call(this);
          if (!(this instanceof Element)) return rect;
          const contextTrigger = this.matches('[data-context-menu-trigger]');
          if (!contextTrigger) {
            const panel = this.closest('[data-plugin-panel]');
            if (panel === null) return rect;
            if (!this.matches('[data-plugin-bar], [data-plugin-header-part]') &&
                this.closest('[data-measuring]') === null) return rect;
          }
          const z = effectiveZoom();
          if (z === 1) return rect;
          return new DOMRect(rect.x / z, rect.y / z, rect.width / z, rect.height / z);
        };
        Element.prototype.getBoundingClientRect = pluginMeasureRect;

        let pluginNudge = null;
        /** Restore the transient width used to force a host re-measure. */
        const restorePluginNudge = () => {
          if (pluginNudge === null) return;
          pluginNudge.body.style.width = pluginNudge.previous;
          pluginNudge = null;
        };
        /** Re-measure an already-mounted plugin header through the corrected rect. */
        const nudgePluginMeasure = () => {
          if (effectiveZoom() === 1) return;
          const body = document.querySelector('[data-plugin-body]');
          if (!(body instanceof HTMLElement)) return;
          restorePluginNudge();
          pluginNudge = { body, previous: body.style.width };
          body.style.width = 'calc(100% - 1px)';
          requestAnimationFrame(() => {
            if (pluginNudge !== null && pluginNudge.body === body) restorePluginNudge();
          });
        };
        /** Remove only our own prototype wrapper (safe if another patch followed). */
        const unpatchPluginRects = () => {
          if (Element.prototype.getBoundingClientRect === pluginMeasureRect) {
            Element.prototype.getBoundingClientRect = nativeElementRect;
          }
        };
        nudgePluginMeasure();
        const pluginMeasureListener = () => { nudgePluginMeasure(); };
        subscribers.add(pluginMeasureListener);

        // ---- Zoom-aware repair for dsh-rewind's fixed popover ----
        // mountShell() spends visual anchor coordinates and visual innerWidth as
        // CSS layout px. Correct only the live body-level popover, after the
        // plugin writes left/top. The style observer runs in the same microtask
        // checkpoint before paint, so it does not fight the host's rAF writer.
        const POPOVER_SELECTOR = '.dsh-rewind-popover';
        const POPOVER_ANCHOR_SELECTOR = '.dsh-rewind-action[aria-expanded="true"]';
        let popover = null;
        let popoverStyleObserver = null;
        let popoverResizeObserver = null;
        let popoverFrame = 0;

        const correctPopoverPosition = () => {
          if (!(popover instanceof HTMLElement) || !popover.isConnected) return;
          const anchor = document.querySelector(POPOVER_ANCHOR_SELECTOR);
          if (!(anchor instanceof HTMLElement) || !anchor.isConnected) return;
          const z = effectiveZoom();
          const rect = anchor.getBoundingClientRect();
          const popW = popover.offsetWidth;
          const popH = popover.offsetHeight;
          if (popW <= 0 || popH <= 0) return;
          const anchorLeft = rect.left / z;
          const anchorTop = rect.top / z;
          const anchorBottom = rect.bottom / z;
          const viewportW = window.innerWidth / z;
          const viewportH = window.innerHeight / z;
          const margin = 12;
          const gap = 4;
          const fitsAbove = anchorTop - gap - popH >= margin;
          const fitsBelow = anchorBottom + gap + popH <= viewportH - margin;
          const side = fitsAbove || !fitsBelow ? 'above' : 'below';
          const maxLeft = Math.max(margin, viewportW - margin - popW);
          const left = Math.round(Math.min(Math.max(anchorLeft, margin), maxLeft));
          const top = Math.round(side === 'below' ? anchorBottom + gap : anchorTop - gap - popH);
          const currentLeft = Number.parseFloat(popover.style.left);
          if (!Number.isFinite(currentLeft) || Math.abs(currentLeft - left) > 0.5) {
            popover.style.left = `${left}px`;
          }
          const liveTop = Number.parseFloat(popover.style.top);
          if (!Number.isFinite(liveTop) || Math.abs(liveTop - top) > 0.5) {
            popover.style.top = `${top}px`;
          }
        };
        const schedulePopoverCorrection = () => {
          if (popoverFrame !== 0) return;
          popoverFrame = requestAnimationFrame(() => {
            popoverFrame = 0;
            correctPopoverPosition();
          });
        };
        const detachPopover = () => {
          popoverStyleObserver?.disconnect();
          popoverResizeObserver?.disconnect();
          popoverStyleObserver = null;
          popoverResizeObserver = null;
          popover = null;
          if (popoverFrame !== 0) cancelAnimationFrame(popoverFrame);
          popoverFrame = 0;
        };
        const attachPopover = next => {
          if (next === popover) return;
          detachPopover();
          if (!(next instanceof HTMLElement)) return;
          popover = next;
          popoverStyleObserver = new MutationObserver(correctPopoverPosition);
          popoverStyleObserver.observe(popover, { attributes: true, attributeFilter: ['style'] });
          popoverResizeObserver = new ResizeObserver(schedulePopoverCorrection);
          popoverResizeObserver.observe(popover);
          correctPopoverPosition();
        };
        const syncPopover = () => {
          attachPopover(document.body.querySelector(POPOVER_SELECTOR));
        };
        const popoverBodyObserver = new MutationObserver(() => {
          syncPopover();
          syncSidebarEndState();
        });
        popoverBodyObserver.observe(document.body, { childList: true });
        window.addEventListener('resize', schedulePopoverCorrection);
        window.addEventListener('scroll', schedulePopoverCorrection, true);
        const popoverZoomListener = () => { schedulePopoverCorrection(); };
        subscribers.add(popoverZoomListener);
        syncPopover();

        /** The host AppFrame div: parent of the always-rendered overlay layer. */
        const findFrame = () => {
          const overlay = document.querySelector('[data-shell-overlay]');
          const frame = overlay === null ? null : overlay.parentElement;
          return frame instanceof HTMLElement ? frame : null;
        };
        /** A drag handle of the patched frame, not any lookalike elsewhere. */
        const isHostHandle = target =>
          target instanceof HTMLElement && target.matches(HANDLE_SELECTOR) &&
          patchedFrame !== null && target.parentElement === patchedFrame;

        /** Restore the transient width used to force a host re-measure. */
        const restoreNudge = () => {
          if (nudge === null) return;
          nudge.frame.style.width = nudge.previous;
          nudge = null;
        };
        /** Restore the prototype getBoundingClientRect on the patched frame. */
        const unpatchFrame = () => {
          if (patchedFrame === null) return;
          delete patchedFrame.getBoundingClientRect;
          patchedFrame = null;
        };
        /** Give the frame a layout-px getBoundingClientRect while zoomed. */
        const patchFrame = frame => {
          if (patchedFrame === frame) return;
          restoreNudge();
          unpatchFrame();
          const original = frame.getBoundingClientRect;
          frame.getBoundingClientRect = function () {
            const rect = original.call(this);
            const z = effectiveZoom();
            if (z === 1) return rect;
            return new DOMRect(rect.x / z, rect.y / z, rect.width / z, rect.height / z);
          };
          patchedFrame = frame;
          // Force the host's ResizeObserver measure to re-read the corrected
          // width when the patch lands after the mount measure (e.g. HMR).
          nudge = { frame, previous: frame.style.width };
          frame.style.width = 'calc(100% - 1px)';
          requestAnimationFrame(() => {
            if (nudge !== null && nudge.frame === frame) restoreNudge();
          });
        };
        /** Re-check the frame identity (root-slot remount safety). */
        const ensureFramePatched = () => {
          const frame = findFrame();
          if (frame !== null && frame !== patchedFrame) patchFrame(frame);
        };

        // Poll until the app frame exists. The host's initial ResizeObserver
        // delivery re-measures one frame after observe(), so a patch applied
        // here is read by that first delivery. Bounded; later mounts are
        // covered by the lazy re-checks on pointerdown and zoom change.
        let framePoll = 0;
        let pollTicks = 0;
        const pollFrame = () => {
          const frame = findFrame();
          if (frame !== null) { patchFrame(frame); return; }
          if (++pollTicks >= 600) return;
          framePoll = requestAnimationFrame(pollFrame);
        };
        framePoll = requestAnimationFrame(pollFrame);

        // A zoom change fires the host's ResizeObserver, which re-measures
        // through the patched rect; re-check the frame identity as well.
        const frameListener = () => { ensureFramePatched(); };
        subscribers.add(frameListener);

        /** Active host-handle drag: pointer id and raw press origin (visual). */
        const onHandlePointerDown = event => {
          ensureFramePatched();
          if (event.button === 0 && isHostHandle(event.target)) {
            handleDrag = { pointerId: event.pointerId, originX: event.clientX };
          }
        };
        /** Shadow clientX with the layout-px travel around the press origin. */
        const rescaleClientX = event => {
          if (handleDrag === null || event.pointerId !== handleDrag.pointerId) return;
          if (!isHostHandle(event.target)) return;
          const z = effectiveZoom();
          if (z === 1) return;
          const adjusted = handleDrag.originX + (event.clientX - handleDrag.originX) / z;
          Object.defineProperty(event, 'clientX', { value: adjusted, configurable: true });
        };
        const onHandlePointerMove = event => { rescaleClientX(event); };
        const onHandlePointerUp = event => {
          rescaleClientX(event);
          if (handleDrag !== null && event.pointerId === handleDrag.pointerId) handleDrag = null;
        };
        const onHandlePointerEnd = event => {
          if (handleDrag !== null && event.pointerId === handleDrag.pointerId) handleDrag = null;
        };
        window.addEventListener('pointerdown', onHandlePointerDown, { capture: true });
        window.addEventListener('pointermove', onHandlePointerMove, { capture: true });
        window.addEventListener('pointerup', onHandlePointerUp, { capture: true });
        window.addEventListener('pointercancel', onHandlePointerEnd, { capture: true });
        window.addEventListener('lostpointercapture', onHandlePointerEnd, { capture: true });

        ctx.effect(() => () => {
          window.removeEventListener('wheel', onWheel, { capture: true });
          window.removeEventListener('mousedown', onMouseDown, { capture: true });
          window.removeEventListener('keydown', onKeyDown, { capture: true });
          window.removeEventListener('contextmenu', onContextMenu, { capture: true });
          window.removeEventListener('wheel', onSidebarWheel, { capture: true });
          window.removeEventListener('resize', onSidebarGeometryChange);
          window.removeEventListener('scroll', onSidebarScroll, true);
          subscribers.delete(onSidebarGeometryChange);
          sidebarMarkerObserver.disconnect();
          sidebarResizeObserver.disconnect();
          if (observedSidebarViewport instanceof HTMLElement) {
            observedSidebarViewport.removeAttribute(SIDEBAR_END_ATTRIBUTE);
          }
          observedSidebarViewport = null;
          observedSidebarList = null;
          cancelAnimationFrame(framePoll);
          subscribers.delete(frameListener);
          subscribers.delete(pluginMeasureListener);
          subscribers.delete(popoverZoomListener);
          window.removeEventListener('pointerdown', onHandlePointerDown, { capture: true });
          window.removeEventListener('pointermove', onHandlePointerMove, { capture: true });
          window.removeEventListener('pointerup', onHandlePointerUp, { capture: true });
          window.removeEventListener('pointercancel', onHandlePointerEnd, { capture: true });
          window.removeEventListener('lostpointercapture', onHandlePointerEnd, { capture: true });
          popoverBodyObserver.disconnect();
          detachPopover();
          window.removeEventListener('resize', schedulePopoverCorrection);
          window.removeEventListener('scroll', schedulePopoverCorrection, true);
          handleDrag = null;
          restoreNudge();
          unpatchFrame();
          restorePluginNudge();
          unpatchPluginRects();
          applyFactor(1);
        }, 'ui-zoom: restore scale, gestures, sidebar scroll, frame, plugin, popover and menu geometry');
      },
    };
  },
});
