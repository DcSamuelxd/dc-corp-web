// ==================== ESTUDIO MULTIMEDIA DC CORP (PDF.js + LIGHTBOX PRO + LÁPIZ ROJO DOCENTE + VISTA COMPARATIVA) ====================
(function () {
  const PDFJS_CDN_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDFJS_WORKER_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  let pdfJsLoadPromise = null;

  function ensurePdfJsLoaded() {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
      return Promise.resolve(window.pdfjsLib);
    }
    if (pdfJsLoadPromise) return pdfJsLoadPromise;

    pdfJsLoadPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PDFJS_CDN_SRC;
      s.async = true;
      s.onload = () => {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_SRC;
          resolve(window.pdfjsLib);
        } else {
          reject(new Error('PDF.js no disponible'));
        }
      };
      s.onerror = () => {
        pdfJsLoadPromise = null;
        reject(new Error('No se pudo cargar PDF.js'));
      };
      document.head.appendChild(s);
    });
    return pdfJsLoadPromise;
  }

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function buildDownloadHref(rawUrl, titleName) {
    if (!rawUrl) return '#';
    const cleanName = String(titleName || 'archivo').replace(/[\\/:*?"<>|]+/g, '_').trim();
    const sep = rawUrl.includes('?') ? '&' : '?';
    return `${rawUrl}${sep}download=1&name=${encodeURIComponent(cleanName)}`;
  }

  function detectMediaType(url, explicitType, title) {
    if (explicitType === 'pdf' || explicitType === 'image') return explicitType;
    const sample = `${url || ''} ${title || ''}`.toLowerCase();
    if (sample.includes('.pdf') || sample.includes('pdf')) return 'pdf';
    return 'image';
  }

  function extractFileKeyFromUrl(url, explicitKey) {
    if (explicitKey) return String(explicitKey);
    const str = String(url || '').split('?')[0];
    const parts = str.split('/');
    return parts[parts.length - 1] || 'default';
  }

  function parseAnnotationsMap(raw) {
    if (!raw) return {};
    try {
      const obj = typeof raw === 'string' ? JSON.parse(raw) : JSON.parse(JSON.stringify(raw));
      return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
    } catch {
      return {};
    }
  }

  function computeGradeInfo(rawScore) {
    const n = parseFloat(rawScore);
    if (isNaN(n) || n < 0 || n > 20) {
      return { valid: false, letter: '—', label: '0 – 20', cls: 'bg-white/10 text-slate-300 border-white/15' };
    }
    if (n >= 18) return { valid: true, letter: 'AD', label: 'Logro destacado', cls: 'bg-emerald-600 text-white border-emerald-400' };
    if (n >= 14) return { valid: true, letter: 'A', label: 'Logro esperado', cls: 'bg-emerald-500 text-white border-emerald-400' };
    if (n >= 11) return { valid: true, letter: 'B', label: 'En proceso', cls: 'bg-amber-400 text-amber-950 border-amber-300' };
    return { valid: true, letter: 'C', label: 'En inicio', cls: 'bg-rose-600 text-white border-rose-400' };
  }

  function createPaneState() {
    return {
      items: [],
      index: 0,
      imgZoom: 1,
      imgRotate: 0,
      imgPanX: 0,
      imgPanY: 0,
      imgFilter: 'normal', // 'normal' | 'enhance' | 'scan'
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      pinchStartDist: 0,
      pinchStartZoom: 1,
      pdfDoc: null,
      pdfPageCount: 0,
      pdfCurrentPage: 1,
      pdfScaleMode: 'fit-width',
      pdfZoom: 1.2,
      pdfRotate: 0,
      pdfObserver: null,
      pdfRenderToken: 0,
      renderedPages: new Set()
    };
  }

  const studio = {
    isOpen: false,
    isFullscreen: false,
    splitActive: false,
    mobileActiveSide: 'main',
    headerTitle: '',
    main: createPaneState(),
    ref: createPaneState(),
    grading: null,
    // Estado de Anotaciones / Corrección Visual
    annotationsMap: {}, // { [targetKey]: { rotation?: number, shapes: [...] } }
    canAnnotate: false,
    showAnnotations: true,
    annTool: 'pan', // 'pan' | 'ellipse' | 'arrow' | 'pen' | 'stamp-x' | 'stamp-ok' | 'text'
    annColor: '#ef4444',
    annDirty: false,
    spacePressed: false,
    stageResizeObs: null,
    activeDraw: null // { svgEl, wrapEl, targetKey, shape, scaleFn, rotFn }
  };

  function getEntryForTarget(targetKey, createIfMissing = false) {
    let entry = studio.annotationsMap[targetKey];
    if (Array.isArray(entry)) {
      entry = { rotation: 0, shapes: entry };
      studio.annotationsMap[targetKey] = entry;
    }
    if (!entry && createIfMissing) {
      entry = { rotation: 0, shapes: [] };
      studio.annotationsMap[targetKey] = entry;
    }
    return entry || { rotation: 0, shapes: [] };
  }

  function countShapesForFileKey(fileKey) {
    let total = 0;
    Object.keys(studio.annotationsMap || {}).forEach(k => {
      if (k === fileKey || k.startsWith(`${fileKey}::p`)) {
        const e = getEntryForTarget(k, false);
        total += (e.shapes || []).length;
      }
    });
    return total;
  }

  function countAllShapesInMap(mapObj) {
    let total = 0;
    Object.values(mapObj || {}).forEach(entry => {
      if (Array.isArray(entry)) total += entry.length;
      else if (entry && Array.isArray(entry.shapes)) total += entry.shapes.length;
    });
    return total;
  }

  function buildSvgMarkupForShapes(shapes) {
    if (!studio.showAnnotations || !Array.isArray(shapes) || !shapes.length) return '';

    return shapes.map((sh) => {
      const col = escHtml(sh.color || '#ef4444');
      if (sh.type === 'ellipse') {
        const cx = ((sh.x1 + sh.x2) / 2).toFixed(1);
        const cy = ((sh.y1 + sh.y2) / 2).toFixed(1);
        const rx = Math.max(8, Math.abs(sh.x2 - sh.x1) / 2).toFixed(1);
        const ry = Math.max(8, Math.abs(sh.y2 - sh.y1) / 2).toFixed(1);
        return `
          <g>
            <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${col}" fill-opacity="0.10" stroke="#ffffff" stroke-width="9" stroke-opacity="0.75"/>
            <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${col}" stroke-width="5.5"/>
          </g>
        `;
      }
      if (sh.type === 'arrow') {
        const dx = sh.x2 - sh.x1;
        const dy = sh.y2 - sh.y1;
        const len = Math.hypot(dx, dy) || 1;
        const head = Math.min(34, Math.max(18, len * 0.28));
        const angle = Math.atan2(dy, dx);
        const p1x = (sh.x2 - head * Math.cos(angle - Math.PI / 6)).toFixed(1);
        const p1y = (sh.y2 - head * Math.sin(angle - Math.PI / 6)).toFixed(1);
        const p2x = (sh.x2 - head * Math.cos(angle + Math.PI / 6)).toFixed(1);
        const p2y = (sh.y2 - head * Math.sin(angle + Math.PI / 6)).toFixed(1);
        return `
          <g stroke-linecap="round" stroke-linejoin="round">
            <line x1="${sh.x1.toFixed(1)}" y1="${sh.y1.toFixed(1)}" x2="${sh.x2.toFixed(1)}" y2="${sh.y2.toFixed(1)}" stroke="#ffffff" stroke-width="9.5" stroke-opacity="0.8"/>
            <line x1="${sh.x1.toFixed(1)}" y1="${sh.y1.toFixed(1)}" x2="${sh.x2.toFixed(1)}" y2="${sh.y2.toFixed(1)}" stroke="${col}" stroke-width="5.5"/>
            <polygon points="${sh.x2.toFixed(1)},${sh.y2.toFixed(1)} ${p1x},${p1y} ${p2x},${p2y}" fill="${col}" stroke="#ffffff" stroke-width="2"/>
          </g>
        `;
      }
      if (sh.type === 'pen' && Array.isArray(sh.pts) && sh.pts.length > 1) {
        const ptsAttr = sh.pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
        return `
          <g fill="none" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="${ptsAttr}" stroke="#ffffff" stroke-width="8.5" stroke-opacity="0.72"/>
            <polyline points="${ptsAttr}" stroke="${col}" stroke-width="4.8"/>
          </g>
        `;
      }
      if (sh.type === 'stamp-x' || sh.type === 'stamp-ok') {
        const isOk = sh.type === 'stamp-ok';
        const sCol = isOk ? '#10b981' : '#ef4444';
        const rot = -(Number(sh.rot) || 0);
        return `
          <g transform="translate(${sh.x.toFixed(1)}, ${sh.y.toFixed(1)}) rotate(${rot})">
            <circle cx="0" cy="0" r="24" fill="${sCol}" stroke="#ffffff" stroke-width="4"/>
            ${isOk
              ? `<path d="M -10 1 L -3 9 L 11 -8" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
              : `<path d="M -9 -9 L 9 9 M 9 -9 L -9 9" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>`}
          </g>
        `;
      }
      if (sh.type === 'text' && sh.text) {
        const txt = String(sh.text);
        const rot = -(Number(sh.rot) || 0);
        const approxW = Math.min(540, Math.max(90, txt.length * 12 + 28));
        return `
          <g transform="translate(${sh.x.toFixed(1)}, ${sh.y.toFixed(1)}) rotate(${rot})">
            <rect x="0" y="-22" width="${approxW}" height="34" rx="10" fill="${col}" stroke="#ffffff" stroke-width="3"/>
            <text x="14" y="1" fill="#ffffff" font-size="19" font-weight="700" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif">${escHtml(txt)}</text>
          </g>
        `;
      }
      return '';
    }).join('');
  }

  function refreshSvgOverlay(svgEl) {
    if (!svgEl) return;
    const tKey = svgEl.getAttribute('data-ann-key');
    if (!tKey) return;
    const entry = getEntryForTarget(tKey, false);
    const list = [...(entry.shapes || [])];
    if (studio.activeDraw && studio.activeDraw.targetKey === tKey && studio.activeDraw.shape) {
      list.push(studio.activeDraw.shape);
    }
    svgEl.innerHTML = buildSvgMarkupForShapes(list);
  }

  function refreshAllVisibleSvgs() {
    const root = document.getElementById('dcMediaStudioModal');
    if (!root) return;
    root.querySelectorAll('.mv-ann-svg').forEach(refreshSvgOverlay);
  }

  // Conversión trigonométrica exacta 1:1 (libre del bug de getScreenCTM en fotos verticales 9:16 / 3:4)
  function clientPointToNormalizedCoords(wrapEl, clientX, clientY, zoomScale = 1, rotDeg = 0) {
    if (!wrapEl) return { x: 500, y: 500 };
    const rect = wrapEl.getBoundingClientRect();
    const w = wrapEl.offsetWidth || rect.width || 1;
    const h = wrapEl.offsetHeight || rect.height || 1;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = clientX - cx;
    const dy = clientY - cy;
    const s = zoomScale || 1;
    const rad = -(rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const lx = (dx * cos - dy * sin) / s;
    const ly = (dx * sin + dy * cos) / s;

    const nx = ((lx + w / 2) / w) * 1000;
    const ny = ((ly + h / 2) / h) * 1000;

    return {
      x: Math.max(0, Math.min(1000, nx)),
      y: Math.max(0, Math.min(1000, ny))
    };
  }

  function openNoteInputPopover(paneContainer, svgEl, targetKey, coords, currentRot) {
    const existing = paneContainer.querySelector('.mv-note-popover');
    if (existing) existing.remove();

    const pop = document.createElement('div');
    pop.className = 'mv-note-popover modal-panel-anim';
    pop.innerHTML = `
      <p class="text-xs font-bold text-white mb-2"><i class="fa-solid fa-comment-dots text-sky-400 mr-1.5"></i>Nota sobre este punto de la hoja</p>
      <input type="text" id="mvInlineNoteInput" maxlength="70" placeholder="Ej: Aquí era signo negativo (-)"
        class="w-full bg-white/10 border border-white/20 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-sky-400 mb-2.5">
      <div class="flex justify-end gap-1.5">
        <button type="button" id="mvCancelNoteBtn" class="mv-btn">Cancelar</button>
        <button type="button" id="mvConfirmNoteBtn" class="mv-btn mv-btn-active">Colocar nota</button>
      </div>
    `;
    paneContainer.appendChild(pop);
    const inp = pop.querySelector('#mvInlineNoteInput');
    inp.focus();

    const confirmAdd = () => {
      const val = inp.value.trim();
      if (val) {
        const entry = getEntryForTarget(targetKey, true);
        entry.shapes.push({
          type: 'text',
          x: coords.x,
          y: coords.y,
          text: val,
          color: studio.annColor,
          rot: currentRot || 0
        });
        studio.annDirty = true;
        refreshSvgOverlay(svgEl);
        updateThumbsBadges();
      }
      pop.remove();
    };

    pop.querySelector('#mvCancelNoteBtn').onclick = () => pop.remove();
    pop.querySelector('#mvConfirmNoteBtn').onclick = confirmAdd;
    inp.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        confirmAdd();
      } else if (ev.key === 'Escape') {
        ev.stopPropagation();
        pop.remove();
      }
    });
  }

  function bindSvgDrawingEvents(svgEl, wrapEl, paneContainer, getZoomFn, getRotationFn) {
    if (!svgEl || !wrapEl || !studio.canAnnotate) return;
    const targetKey = svgEl.getAttribute('data-ann-key');

    const startPointer = (clientX, clientY) => {
      if (!studio.canAnnotate || studio.annTool === 'pan' || studio.spacePressed) return false;
      studio.showAnnotations = true;
      const curZoom = getZoomFn ? getZoomFn() : 1;
      const curRot = getRotationFn ? getRotationFn() : 0;
      const pt = clientPointToNormalizedCoords(wrapEl, clientX, clientY, curZoom, curRot);

      const hint = document.getElementById('mvImgHint-main');
      if (hint) hint.classList.add('hidden');

      if (studio.annTool === 'stamp-x' || studio.annTool === 'stamp-ok') {
        const entry = getEntryForTarget(targetKey, true);
        entry.rotation = curRot;
        entry.shapes.push({
          type: studio.annTool,
          x: pt.x,
          y: pt.y,
          color: studio.annTool === 'stamp-ok' ? '#10b981' : '#ef4444',
          rot: curRot
        });
        studio.annDirty = true;
        refreshSvgOverlay(svgEl);
        updateThumbsBadges();
        return true;
      }

      if (studio.annTool === 'text') {
        openNoteInputPopover(paneContainer, svgEl, targetKey, pt, curRot);
        return true;
      }

      let shape = null;
      if (studio.annTool === 'ellipse' || studio.annTool === 'arrow') {
        shape = { type: studio.annTool, x1: pt.x, y1: pt.y, x2: pt.x + 2, y2: pt.y + 2, color: studio.annColor };
      } else if (studio.annTool === 'pen') {
        shape = { type: 'pen', pts: [[pt.x, pt.y]], color: studio.annColor };
      }
      if (!shape) return false;

      studio.activeDraw = { svgEl, wrapEl, targetKey, shape, rot: curRot, getZoomFn, getRotationFn };
      refreshSvgOverlay(svgEl);
      return true;
    };

    svgEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || studio.annTool === 'pan' || studio.spacePressed) return;
      e.stopPropagation();
      e.preventDefault();
      startPointer(e.clientX, e.clientY);
    });

    svgEl.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || studio.annTool === 'pan') return;
      e.stopPropagation();
      e.preventDefault();
      startPointer(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: false });

    svgEl.addEventListener('touchmove', (e) => {
      if (!studio.activeDraw || studio.activeDraw.svgEl !== svgEl || e.touches.length !== 1) return;
      e.stopPropagation();
      e.preventDefault();
      const curZoom = studio.activeDraw.getZoomFn ? studio.activeDraw.getZoomFn() : 1;
      const curRot = studio.activeDraw.getRotationFn ? studio.activeDraw.getRotationFn() : 0;
      const pt = clientPointToNormalizedCoords(wrapEl, e.touches[0].clientX, e.touches[0].clientY, curZoom, curRot);
      const sh = studio.activeDraw.shape;
      if (sh.type === 'ellipse' || sh.type === 'arrow') {
        sh.x2 = pt.x;
        sh.y2 = pt.y;
      } else if (sh.type === 'pen') {
        const last = sh.pts[sh.pts.length - 1];
        if (!last || Math.hypot(pt.x - last[0], pt.y - last[1]) >= 3.5) {
          sh.pts.push([pt.x, pt.y]);
        }
      }
      refreshSvgOverlay(svgEl);
    }, { passive: false });

    svgEl.addEventListener('touchend', () => {
      if (!studio.activeDraw || studio.activeDraw.svgEl !== svgEl) return;
      const { shape, rot } = studio.activeDraw;
      studio.activeDraw = null;
      let valid = true;
      if (shape.type === 'ellipse' || shape.type === 'arrow') {
        if (Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1) < 6) valid = false;
      } else if (shape.type === 'pen' && shape.pts.length < 2) {
        valid = false;
      }
      if (valid) {
        const entry = getEntryForTarget(targetKey, true);
        entry.rotation = rot || 0;
        entry.shapes.push(shape);
        studio.annDirty = true;
        updateThumbsBadges();
      }
      refreshSvgOverlay(svgEl);
    });
  }

  async function downloadAnnotatedImage(currentItem, pane) {
    const imgEl = document.getElementById('mvImgEl-main');
    if (!imgEl || !imgEl.naturalWidth) return;

    const targetKey = currentItem.fileKey;
    const entry = getEntryForTarget(targetKey, false);
    const shapes = entry.shapes || [];
    const rotDeg = ((pane.imgRotate % 360) + 360) % 360;

    const nw = imgEl.naturalWidth;
    const nh = imgEl.naturalHeight;
    const swapDims = rotDeg === 90 || rotDeg === 270;
    const canvas = document.createElement('canvas');
    canvas.width = swapDims ? nh : nw;
    canvas.height = swapDims ? nw : nh;
    const ctx = canvas.getContext('2d');

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotDeg * Math.PI) / 180);
    ctx.drawImage(imgEl, -nw / 2, -nh / 2, nw, nh);

    // Dibujar el SVG vectorial encima en la misma orientación de la imagen
    if (shapes.length > 0) {
      const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="${nw}" height="${nh}" viewBox="0 0 1000 1000" preserveAspectRatio="none">${buildSvgMarkupForShapes(shapes)}</svg>`;
      const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      await new Promise((resolve) => {
        const overlayImg = new Image();
        overlayImg.onload = () => {
          ctx.drawImage(overlayImg, -nw / 2, -nh / 2, nw, nh);
          URL.revokeObjectURL(svgUrl);
          resolve();
        };
        overlayImg.onerror = () => {
          URL.revokeObjectURL(svgUrl);
          resolve();
        };
        overlayImg.src = svgUrl;
      });
    }
    ctx.restore();

    const link = document.createElement('a');
    const baseName = String(currentItem.downloadName || 'tarea').replace(/\.[^.]+$/, '');
    link.download = `${baseName}_corregido.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function destroyPanePdf(pane) {
    pane.pdfRenderToken++;
    if (pane.pdfObserver) {
      pane.pdfObserver.disconnect();
      pane.pdfObserver = null;
    }
    if (pane.pdfDoc && typeof pane.pdfDoc.destroy === 'function') {
      pane.pdfDoc.destroy().catch(() => {});
    }
    pane.pdfDoc = null;
    pane.pdfPageCount = 0;
    pane.pdfCurrentPage = 1;
    pane.renderedPages.clear();
  }

  function ensureModalRoot() {
    let root = document.getElementById('dcMediaStudioModal');
    if (root) return root;

    root = document.createElement('div');
    root.id = 'dcMediaStudioModal';
    root.className = 'mv-backdrop hidden';
    root.addEventListener('click', (e) => {
      if (e.target === root) closeMediaStudio();
    });

    root.innerHTML = `
      <div class="mv-shell modal-panel-anim" role="dialog" aria-modal="true">
        <div id="mvTopbar" class="mv-topbar"></div>
        <div id="mvWorkspace" class="mv-workspace">
          <div id="mvPaneRef" class="mv-pane hidden"></div>
          <div id="mvPaneMain" class="mv-pane"></div>
        </div>
        <div id="mvGradeDock" class="mv-grade-dock hidden"></div>
      </div>
    `;
    document.body.appendChild(root);
    return root;
  }

  function isDesktopSplitCapable() {
    return window.innerWidth >= 1024;
  }

  function openMediaStudio(opts = {}) {
    ensureModalRoot();
    destroyPanePdf(studio.main);
    destroyPanePdf(studio.ref);

    const rawItems = Array.isArray(opts.items) && opts.items.length ? opts.items : [];
    const rawRefs = Array.isArray(opts.referenceItems) ? opts.referenceItems : [];

    studio.annotationsMap = parseAnnotationsMap(opts.annotationsMap || opts.grading?.annotationsJson || '{}');
    studio.canAnnotate = Boolean(opts.grading && opts.grading.submissionId);
    studio.showAnnotations = true;
    studio.annTool = studio.canAnnotate ? 'ellipse' : 'pan';
    studio.annColor = '#ef4444';
    studio.annDirty = false;
    studio.activeDraw = null;

    studio.main = createPaneState();
    studio.main.items = rawItems.map((it, idx) => ({
      url: it.url,
      fileKey: extractFileKeyFromUrl(it.url, it.fileKey),
      downloadName: it.downloadName || it.title || `Archivo_${idx + 1}`,
      title: it.title || `Archivo ${idx + 1}`,
      type: detectMediaType(it.url, it.type, it.title),
      badge: it.badge || ''
    }));
    studio.main.index = Math.max(0, Math.min(studio.main.items.length - 1, Number(opts.startIndex) || 0));

    // Restaurar rotación guardada en la foto inicial si el docente la enderezó al corregir
    const firstItem = studio.main.items[studio.main.index];
    if (firstItem && firstItem.type === 'image') {
      const savedEntry = getEntryForTarget(firstItem.fileKey, false);
      if (savedEntry && typeof savedEntry.rotation === 'number') {
        studio.main.imgRotate = savedEntry.rotation;
      }
    }

    studio.ref = createPaneState();
    studio.ref.items = rawRefs.map((it, idx) => ({
      url: it.url,
      fileKey: extractFileKeyFromUrl(it.url, it.fileKey),
      downloadName: it.downloadName || it.title || `Material_${idx + 1}`,
      title: it.title || `Material ${idx + 1}`,
      type: detectMediaType(it.url, it.type, it.title),
      badge: it.badge || 'Material Docente'
    }));
    studio.ref.index = 0;

    studio.headerTitle = opts.headerTitle || (studio.main.items[studio.main.index]?.title || 'Visor de Documentos');
    studio.grading = opts.grading || null;
    studio.mobileActiveSide = opts.startSide === 'ref' && studio.ref.items.length ? 'ref' : 'main';
    studio.splitActive = Boolean(opts.splitDefault && studio.ref.items.length && isDesktopSplitCapable());
    studio.isOpen = true;

    const root = document.getElementById('dcMediaStudioModal');
    root.classList.remove('hidden');
    root.classList.toggle('mv-is-fullscreen', studio.isFullscreen);
    document.body.style.overflow = 'hidden';

    renderStudioLayout();
  }

  function closeMediaStudio() {
    studio.isOpen = false;
    studio.isFullscreen = false;
    studio.spacePressed = false;
    studio.activeDraw = null;
    destroyPanePdf(studio.main);
    destroyPanePdf(studio.ref);
    const root = document.getElementById('dcMediaStudioModal');
    if (root) {
      root.classList.add('hidden');
      root.classList.remove('mv-is-fullscreen');
    }
    const oldPdf = document.getElementById('pdfViewerModal');
    if (oldPdf) oldPdf.classList.add('hidden');
    const oldImg = document.getElementById('imageViewerModal');
    if (oldImg) oldImg.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function toggleStudioFullscreen() {
    studio.isFullscreen = !studio.isFullscreen;
    const root = document.getElementById('dcMediaStudioModal');
    if (root) root.classList.toggle('mv-is-fullscreen', studio.isFullscreen);
    renderTopbar();
    setTimeout(() => {
      if (studio.main.items[studio.main.index]?.type === 'pdf' && studio.main.pdfScaleMode === 'fit-width') {
        rerenderPdfPages('main');
      }
      if (studio.splitActive && studio.ref.items[studio.ref.index]?.type === 'pdf' && studio.ref.pdfScaleMode === 'fit-width') {
        rerenderPdfPages('ref');
      }
    }, 80);
  }

  function toggleSplitCompare() {
    if (!studio.ref.items.length) return;
    if (isDesktopSplitCapable()) {
      studio.splitActive = !studio.splitActive;
      renderStudioLayout();
    } else {
      studio.mobileActiveSide = studio.mobileActiveSide === 'main' ? 'ref' : 'main';
      renderStudioLayout();
    }
  }

  function switchMobileSide(side) {
    if (side === 'ref' && !studio.ref.items.length) return;
    studio.mobileActiveSide = side;
    renderStudioLayout();
  }

  function renderTopbar() {
    const bar = document.getElementById('mvTopbar');
    if (!bar) return;

    const hasRef = studio.ref.items.length > 0;
    const hasMain = studio.main.items.length > 0;
    const desktop = isDesktopSplitCapable();

    let compareControlsHtml = '';
    if (hasRef && hasMain) {
      if (desktop) {
        compareControlsHtml = `
          <button type="button" id="mvBtnToggleSplit" class="mv-btn ${studio.splitActive ? 'mv-btn-active' : 'mv-btn-emerald'}">
            <i class="fa-solid fa-table-columns"></i>
            <span>${studio.splitActive ? 'Vista dividida activa (Mi PDF + Entrega)' : 'Comparar con mi PDF enviado'}</span>
          </button>
        `;
      } else {
        compareControlsHtml = `
          <div class="inline-flex rounded-xl bg-white/10 p-0.5 border border-white/10">
            <button type="button" data-mv-side="ref" class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${studio.mobileActiveSide === 'ref' ? 'bg-sky-500 text-white' : 'text-slate-300'}">
              <i class="fa-solid fa-file-pdf mr-1"></i>Mi PDF
            </button>
            <button type="button" data-mv-side="main" class="px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${studio.mobileActiveSide === 'main' ? 'bg-emerald-500 text-white' : 'text-slate-300'}">
              <i class="fa-solid fa-clipboard-check mr-1"></i>Entrega
            </button>
          </div>
        `;
      }
    }

    let siblingNavHtml = '';
    if (studio.grading && Array.isArray(studio.grading.siblings) && studio.grading.siblings.length > 1) {
      const idx = studio.grading.siblingIndex || 0;
      const total = studio.grading.siblings.length;
      siblingNavHtml = `
        <div class="inline-flex items-center gap-1 bg-white/[0.07] px-2 py-1 rounded-xl border border-white/10">
          <button type="button" id="mvPrevStudentBtn" class="mv-btn !px-2 !py-1" title="Alumno anterior">
            <i class="fa-solid fa-chevron-left text-[10px]"></i>
          </button>
          <span class="text-[11px] font-semibold text-sky-200 px-1.5">Alumno ${idx + 1} de ${total}</span>
          <button type="button" id="mvNextStudentBtn" class="mv-btn !px-2 !py-1" title="Siguiente alumno">
            <i class="fa-solid fa-chevron-right text-[10px]"></i>
          </button>
        </div>
      `;
    }

    bar.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0 flex-1">
        <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0ea5e9] to-[#0071e3] flex items-center justify-center text-white text-xs shrink-0 shadow-sm">
          <i class="fa-solid fa-magnifying-glass-chart"></i>
        </div>
        <div class="min-w-0">
          <h3 class="text-xs sm:text-sm font-bold text-white truncate">${escHtml(studio.headerTitle)}</h3>
          ${studio.grading ? `<p class="text-[11px] text-emerald-300 truncate"><i class="fa-solid fa-user-graduate mr-1"></i>Revisando a: <strong>${escHtml(studio.grading.studentName)}</strong>${studio.grading.studentGrade ? ` • ${escHtml(studio.grading.studentGrade)}` : ''}</p>` : ''}
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 shrink-0">
        ${siblingNavHtml}
        ${compareControlsHtml}
        <button type="button" id="mvBtnFullscreen" class="mv-btn" title="Pantalla completa (F)">
          <i class="fa-solid ${studio.isFullscreen ? 'fa-compress' : 'fa-expand'}"></i>
          <span class="hidden sm:inline">${studio.isFullscreen ? 'Restaurar' : 'Expandir'}</span>
        </button>
        <button type="button" id="mvBtnClose" class="mv-btn !bg-rose-500/20 hover:!bg-rose-500/35 !border-rose-400/30 !text-rose-200" title="Cerrar (Esc)">
          <i class="fa-solid fa-xmark"></i>
          <span>Cerrar</span>
        </button>
      </div>
    `;

    const btnSplit = document.getElementById('mvBtnToggleSplit');
    if (btnSplit) btnSplit.onclick = toggleSplitCompare;

    bar.querySelectorAll('[data-mv-side]').forEach(b => {
      b.onclick = () => switchMobileSide(b.getAttribute('data-mv-side'));
    });

    const btnFs = document.getElementById('mvBtnFullscreen');
    if (btnFs) btnFs.onclick = toggleStudioFullscreen;

    const btnClose = document.getElementById('mvBtnClose');
    if (btnClose) btnClose.onclick = closeMediaStudio;

    const prevStu = document.getElementById('mvPrevStudentBtn');
    if (prevStu && studio.grading?.onSiblingSelect) {
      prevStu.onclick = () => {
        const len = studio.grading.siblings.length;
        const nextIdx = (studio.grading.siblingIndex - 1 + len) % len;
        studio.grading.onSiblingSelect(studio.grading.siblings[nextIdx], nextIdx);
      };
    }
    const nextStu = document.getElementById('mvNextStudentBtn');
    if (nextStu && studio.grading?.onSiblingSelect) {
      nextStu.onclick = () => {
        const len = studio.grading.siblings.length;
        const nextIdx = (studio.grading.siblingIndex + 1) % len;
        studio.grading.onSiblingSelect(studio.grading.siblings[nextIdx], nextIdx);
      };
    }
  }

  function renderStudioLayout() {
    renderTopbar();

    const workspace = document.getElementById('mvWorkspace');
    const paneRefEl = document.getElementById('mvPaneRef');
    const paneMainEl = document.getElementById('mvPaneMain');
    const desktop = isDesktopSplitCapable();

    const showBoth = desktop && studio.splitActive && studio.ref.items.length > 0 && studio.main.items.length > 0;
    workspace.classList.toggle('mv-split-active', showBoth);

    if (showBoth) {
      paneRefEl.classList.remove('hidden');
      paneMainEl.classList.remove('hidden');
      renderSinglePane('ref', paneRefEl);
      renderSinglePane('main', paneMainEl);
    } else if (!desktop && studio.ref.items.length > 0 && studio.mobileActiveSide === 'ref') {
      paneRefEl.classList.remove('hidden');
      paneMainEl.classList.add('hidden');
      renderSinglePane('ref', paneRefEl);
    } else {
      paneRefEl.classList.add('hidden');
      paneMainEl.classList.remove('hidden');
      renderSinglePane('main', paneMainEl);
    }

    renderGradeDock();
  }

  function renderAnnotationToolbar(currentItem) {
    const totalMarks = countAllShapesInMap(studio.annotationsMap);

    // Vista para el Estudiante cuando su entrega tiene correcciones marcadas
    if (!studio.canAnnotate) {
      if (totalMarks === 0) return '';
      return `
        <div class="mv-ann-bar">
          <div class="flex items-center gap-2 text-xs">
            <span class="px-2.5 py-0.5 rounded-full bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-bold">
              <i class="fa-solid fa-highlighter mr-1"></i>Correcciones marcadas por tu profesor
            </span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" data-ann-act="toggle-vis" class="mv-btn ${studio.showAnnotations ? 'mv-btn-active' : ''}">
              <i class="fa-solid ${studio.showAnnotations ? 'fa-eye' : 'fa-eye-slash'}"></i>
              <span>${studio.showAnnotations ? 'Ocultar correcciones' : 'Mostrar correcciones'}</span>
            </button>
            ${currentItem.type === 'image' ? `
              <button type="button" data-ann-act="download-annotated" class="mv-btn mv-btn-emerald">
                <i class="fa-solid fa-file-arrow-down"></i>
                <span>Descargar imagen corregida</span>
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }

    // Barra completa de Pizarra de Corrección para el Docente / Admin
    const colors = [
      { hex: '#ef4444', title: 'Rojo corrección / error' },
      { hex: '#10b981', title: 'Verde acierto' },
      { hex: '#0ea5e9', title: 'Azul indicación' },
      { hex: '#f59e0b', title: 'Ámbar alerta' }
    ];

    const toolBtn = (id, icon, label, title) => `
      <button type="button" data-ann-tool="${id}" class="mv-btn ${studio.annTool === id ? 'mv-btn-active' : ''}" title="${title}">
        <i class="fa-solid ${icon}"></i>
        <span>${label}</span>
      </button>
    `;

    return `
      <div class="mv-ann-bar">
        <div class="flex flex-wrap items-center gap-1">
          <span class="text-[10px] font-bold uppercase tracking-wider text-rose-300 mr-1 hidden xl:inline">
            <i class="fa-solid fa-pen-clip mr-1"></i>Marcar:
          </span>
          ${toolBtn('pan', 'fa-hand', 'Mover', 'Mover hoja y hacer zoom')}
          ${toolBtn('ellipse', 'fa-circle-dot', 'Encerrar', 'Arrastra para encerrar el error en un círculo/óvalo')}
          ${toolBtn('arrow', 'fa-arrow-trend-up', 'Flecha', 'Arrastra para señalar el error con una flecha')}
          ${toolBtn('pen', 'fa-pen', 'Lápiz', 'Dibujo libre sobre la hoja')}
          ${toolBtn('stamp-x', 'fa-xmark', 'Error ✗', 'Clic sobre el ejercicio para marcar ✗')}
          ${toolBtn('stamp-ok', 'fa-check', 'Bien ✓', 'Clic sobre el ejercicio para marcar ✓')}
          ${toolBtn('text', 'fa-comment-medical', 'Nota', 'Clic sobre la hoja para pegar una etiqueta de texto')}
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <div class="flex items-center gap-1.5 px-1.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10">
            ${colors.map(c => `
              <button type="button" data-ann-color="${c.hex}" title="${c.title}"
                style="background-color:${c.hex}"
                class="mv-color-dot ${studio.annColor === c.hex ? 'is-selected' : ''}"></button>
            `).join('')}
          </div>
          <button type="button" data-ann-act="undo" class="mv-btn !px-2.5" title="Deshacer última marca">
            <i class="fa-solid fa-rotate-left"></i>
            <span class="hidden sm:inline">Deshacer</span>
          </button>
          <button type="button" data-ann-act="clear" class="mv-btn !px-2.5 hover:!bg-rose-500/25" title="Limpiar marcas de esta hoja">
            <i class="fa-solid fa-eraser"></i>
          </button>
          <button type="button" data-ann-act="toggle-vis" class="mv-btn !px-2.5" title="Mostrar u ocultar marcas">
            <i class="fa-solid ${studio.showAnnotations ? 'fa-eye' : 'fa-eye-slash'}"></i>
          </button>
        </div>
      </div>
    `;
  }

  function updateThumbsBadges() {
    const strip = document.querySelector('#mvPaneMain .mv-thumbs-strip');
    if (!strip) return;
    strip.querySelectorAll('[data-thumb-idx]').forEach(btn => {
      const idx = Number(btn.getAttribute('data-thumb-idx'));
      const it = studio.main.items[idx];
      if (!it) return;
      const count = countShapesForFileKey(it.fileKey);
      let badge = btn.querySelector('.mv-thumb-mark-pill');
      if (count > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'mv-thumb-mark-pill px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-bold';
          btn.appendChild(badge);
        }
        badge.innerText = `${count}`;
      } else if (badge) {
        badge.remove();
      }
    });
  }

  function renderSinglePane(paneKey, containerEl) {
    const pane = studio[paneKey];
    const items = pane.items || [];
    if (!items.length) {
      containerEl.innerHTML = `<div class="flex-1 flex items-center justify-center text-xs text-slate-400 p-8">Sin archivos para mostrar en este panel.</div>`;
      return;
    }

    const current = items[pane.index] || items[0];
    const isRef = paneKey === 'ref';
    const rolePill = isRef
      ? `<span class="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 border border-sky-400/30 text-[10px] font-bold shrink-0"><i class="fa-solid fa-book-open mr-1"></i>Material entregado (Tu PDF)</span>`
      : (current.badge
          ? `<span class="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold shrink-0"><i class="fa-solid fa-file-signature mr-1"></i>${escHtml(current.badge)}</span>`
          : '');

    const dlHref = buildDownloadHref(current.url, current.downloadName);

    let specificToolsHtml = '';
    if (current.type === 'pdf') {
      specificToolsHtml = `
        <div class="flex items-center gap-1">
          <button type="button" data-act="pdf-prev" class="mv-btn !px-2" title="Página anterior"><i class="fa-solid fa-chevron-up text-[10px]"></i></button>
          <span class="text-[11px] font-semibold text-slate-200 px-1">
            Pág. <input type="number" id="mvPdfPageInput-${paneKey}" min="1" value="1" class="w-11 bg-white/10 border border-white/15 rounded px-1 py-0.5 text-center text-[11px] font-bold text-white focus:outline-none">
            / <span id="mvPdfPageCount-${paneKey}">…</span>
          </span>
          <button type="button" data-act="pdf-next" class="mv-btn !px-2" title="Página siguiente"><i class="fa-solid fa-chevron-down text-[10px]"></i></button>
        </div>
        <div class="flex items-center gap-1">
          <button type="button" data-act="pdf-zoom-out" class="mv-btn !px-2.5" title="Alejar (-)"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
          <button type="button" data-act="pdf-fit" id="mvPdfZoomLabel-${paneKey}" class="mv-btn !px-2.5" title="Ajustar al ancho">Ancho</button>
          <button type="button" data-act="pdf-zoom-in" class="mv-btn !px-2.5" title="Acercar (+)"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
          <button type="button" data-act="pdf-rotate" class="mv-btn !px-2.5" title="Girar 90°"><i class="fa-solid fa-rotate-right"></i></button>
        </div>
      `;
    } else {
      const pct = Math.round(pane.imgZoom * 100);
      const filterLabel = pane.imgFilter === 'scan' ? 'Escáner B/N' : (pane.imgFilter === 'enhance' ? 'Realce Lápiz' : 'Original');
      specificToolsHtml = `
        <div class="flex items-center gap-1">
          <button type="button" data-act="img-zoom-out" class="mv-btn !px-2.5" title="Alejar (-)"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
          <button type="button" data-act="img-reset" id="mvImgZoomLabel-${paneKey}" class="mv-btn !px-2.5" title="Restablecer 100%">${pct}%</button>
          <button type="button" data-act="img-zoom-in" class="mv-btn !px-2.5" title="Acercar (+)"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
        </div>
        <div class="flex items-center gap-1">
          <button type="button" data-act="img-rot-left" class="mv-btn !px-2.5" title="Girar izquierda (-90°)"><i class="fa-solid fa-rotate-left"></i></button>
          <button type="button" data-act="img-rot-right" class="mv-btn !px-2.5" title="Girar derecha (+90°)"><i class="fa-solid fa-rotate-right"></i></button>
          <button type="button" data-act="img-filter" id="mvImgFilterBtn-${paneKey}" class="mv-btn ${pane.imgFilter !== 'normal' ? 'mv-btn-active' : ''}" title="Mejorar contraste para leer lápiz o cuaderno">
            <i class="fa-solid fa-wand-magic-sparkles"></i>
            <span>${filterLabel}</span>
          </button>
        </div>
      `;
    }

    const fileSelectorHtml = items.length > 1
      ? `<select data-act="select-item" class="bg-white/10 border border-white/15 rounded-lg px-2 py-1 text-[11px] font-semibold text-white max-w-[190px] truncate focus:outline-none">
           ${items.map((it, i) => `<option value="${i}" ${i === pane.index ? 'selected' : ''} class="text-slate-900">${i + 1}. ${escHtml(it.title)}</option>`).join('')}
         </select>`
      : `<span class="text-xs font-semibold text-slate-200 truncate max-w-[220px]">${escHtml(current.title)}</span>`;

    const annBarHtml = !isRef ? renderAnnotationToolbar(current) : '';
    const isDrawingActive = !isRef && studio.canAnnotate && studio.annTool !== 'pan';

    const thumbsHtml = (!isRef && items.length > 1)
      ? `<div class="mv-thumbs-strip aurora-scroll">
           ${items.map((it, i) => {
             const mCount = countShapesForFileKey(it.fileKey);
             return `
               <button type="button" data-thumb-idx="${i}" class="mv-thumb-chip ${i === pane.index ? 'is-active' : ''}">
                 ${it.type === 'image'
                   ? `<img src="${escHtml(it.url)}" alt="" class="mv-thumb-mini-img">`
                   : `<i class="fa-solid fa-file-pdf text-rose-400 text-sm"></i>`}
                 <span class="truncate">${i + 1}. ${escHtml(it.title)}</span>
                 ${mCount > 0 ? `<span class="mv-thumb-mark-pill px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-bold">${mCount}</span>` : ''}
               </button>
             `;
           }).join('')}
         </div>`
      : '';

    const navArrowsHtml = items.length > 1
      ? `
        <button type="button" data-act="prev-item" class="mv-nav-arrow mv-nav-prev" title="Archivo anterior (←)">
          <i class="fa-solid fa-chevron-left"></i>
        </button>
        <button type="button" data-act="next-item" class="mv-nav-arrow mv-nav-next" title="Archivo siguiente (→)">
          <i class="fa-solid fa-chevron-right"></i>
        </button>
      `
      : '';

    const initialShapes = !isRef ? (getEntryForTarget(current.fileKey, false).shapes || []) : [];

    containerEl.innerHTML = `
      <div class="mv-pane-toolbar">
        <div class="flex items-center gap-2 min-w-0">
          ${rolePill}
          ${fileSelectorHtml}
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${specificToolsHtml}
          <a href="${escHtml(current.url)}" target="_blank" rel="noopener" class="mv-btn !px-2.5" title="Abrir en pestaña nueva / Imprimir">
            <i class="fa-solid fa-print"></i>
          </a>
          <a href="${escHtml(dlHref)}" download="${escHtml(current.downloadName)}" class="mv-btn !bg-[#0071e3] hover:!bg-[#0077ed] !border-[#0071e3] !text-white" title="Descargar archivo">
            <i class="fa-solid fa-download"></i>
            <span class="hidden sm:inline">Descargar</span>
          </a>
        </div>
      </div>

      ${annBarHtml}

      <div class="flex-1 min-h-0 relative flex flex-col">
        ${navArrowsHtml}
        ${current.type === 'pdf'
          ? `<div id="mvPdfStage-${paneKey}" class="mv-stage-pdf aurora-scroll ${isDrawingActive ? 'mv-drawing-mode' : ''}">
               <div class="py-16 text-center text-xs text-slate-300"><i class="fa-solid fa-circle-notch fa-spin mr-2"></i>Cargando documento PDF en alta nitidez...</div>
             </div>`
          : `<div id="mvImgStage-${paneKey}" class="mv-stage-img ${isDrawingActive ? 'mv-drawing-mode mv-drawing-active' : ''}">
               <div id="mvImgWrap-${paneKey}" class="mv-img-wrap">
                 <img id="mvImgEl-${paneKey}" src="${escHtml(current.url)}" crossorigin="anonymous" alt="${escHtml(current.title)}" class="mv-img-el">
                 ${!isRef ? `<svg id="mvImgSvg-${paneKey}" data-ann-key="${escHtml(current.fileKey)}" class="mv-ann-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none">${buildSvgMarkupForShapes(initialShapes)}</svg>` : ''}
               </div>
               <div id="mvImgHint-${paneKey}" class="absolute top-2.5 right-3 px-2.5 py-1 rounded-full bg-slate-950/65 border border-white/10 text-[10px] text-slate-300 pointer-events-none whitespace-nowrap">
                 ${isDrawingActive ? 'Espacio + arrastrar para mover hoja • Rueda para zoom' : 'Rueda o doble clic para zoom • Arrastra para mover'}
               </div>
             </div>`}
      </div>

      ${thumbsHtml}
    `;

    bindPaneEvents(paneKey, containerEl, current);
  }

  function selectPaneItem(paneKey, newIdx) {
    const pane = studio[paneKey];
    if (!pane || !pane.items.length) return;
    destroyPanePdf(pane);
    const len = pane.items.length;
    pane.index = ((newIdx % len) + len) % len;
    pane.imgZoom = 1;
    pane.imgRotate = 0;
    pane.imgPanX = 0;
    pane.imgPanY = 0;
    pane.pdfRotate = 0;
    pane.pdfScaleMode = 'fit-width';

    const nextItem = pane.items[pane.index];
    if (paneKey === 'main' && nextItem && nextItem.type === 'image') {
      const savedEntry = getEntryForTarget(nextItem.fileKey, false);
      if (savedEntry && typeof savedEntry.rotation === 'number') {
        pane.imgRotate = savedEntry.rotation;
      }
    }

    if (paneKey === 'main' && !studio.grading) {
      studio.headerTitle = nextItem?.title || studio.headerTitle;
      renderTopbar();
    }
    const containerEl = document.getElementById(paneKey === 'ref' ? 'mvPaneRef' : 'mvPaneMain');
    if (containerEl) renderSinglePane(paneKey, containerEl);
  }

  function applyImageTransforms(paneKey) {
    const pane = studio[paneKey];
    const wrapEl = document.getElementById(`mvImgWrap-${paneKey}`);
    const imgEl = document.getElementById(`mvImgEl-${paneKey}`);
    const lbl = document.getElementById(`mvImgZoomLabel-${paneKey}`);
    const fBtn = document.getElementById(`mvImgFilterBtn-${paneKey}`);
    if (!wrapEl || !imgEl) return;

    wrapEl.style.transform = `translate3d(${pane.imgPanX}px, ${pane.imgPanY}px, 0) scale(${pane.imgZoom}) rotate(${pane.imgRotate}deg)`;
    imgEl.classList.toggle('mv-img-filter-enhance', pane.imgFilter === 'enhance');
    imgEl.classList.toggle('mv-img-filter-scan', pane.imgFilter === 'scan');

    if (lbl) lbl.innerText = `${Math.round(pane.imgZoom * 100)}%`;
    if (fBtn) {
      const fText = pane.imgFilter === 'scan' ? 'Escáner B/N' : (pane.imgFilter === 'enhance' ? 'Realce Lápiz' : 'Original');
      fBtn.classList.toggle('mv-btn-active', pane.imgFilter !== 'normal');
      fBtn.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i><span>${fText}</span>`;
    }
  }

  function getActiveTargetKeyForMain(currentItem, pane) {
    if (currentItem.type === 'pdf') {
      return `${currentItem.fileKey}::p${pane.pdfCurrentPage || 1}`;
    }
    return currentItem.fileKey;
  }

  function bindAnnotationBarEvents(containerEl, currentItem, pane) {
    containerEl.querySelectorAll('[data-ann-tool]').forEach(btn => {
      btn.onclick = () => {
        studio.annTool = btn.getAttribute('data-ann-tool');
        studio.showAnnotations = true;
        renderSinglePane('main', containerEl);
      };
    });

    containerEl.querySelectorAll('[data-ann-color]').forEach(btn => {
      btn.onclick = () => {
        studio.annColor = btn.getAttribute('data-ann-color');
        containerEl.querySelectorAll('[data-ann-color]').forEach(d => {
          d.classList.toggle('is-selected', d.getAttribute('data-ann-color') === studio.annColor);
        });
      };
    });

    const undoBtn = containerEl.querySelector('[data-ann-act="undo"]');
    if (undoBtn) {
      undoBtn.onclick = () => {
        const tKey = getActiveTargetKeyForMain(currentItem, pane);
        const entry = getEntryForTarget(tKey, false);
        if (entry.shapes && entry.shapes.length > 0) {
          entry.shapes.pop();
          studio.annDirty = true;
          refreshAllVisibleSvgs();
          updateThumbsBadges();
        }
      };
    }

    const clearBtn = containerEl.querySelector('[data-ann-act="clear"]');
    if (clearBtn) {
      clearBtn.onclick = () => {
        const tKey = getActiveTargetKeyForMain(currentItem, pane);
        const entry = getEntryForTarget(tKey, false);
        if (entry.shapes && entry.shapes.length > 0) {
          entry.shapes = [];
          studio.annDirty = true;
          refreshAllVisibleSvgs();
          updateThumbsBadges();
        }
      };
    }

    const visBtn = containerEl.querySelector('[data-ann-act="toggle-vis"]');
    if (visBtn) {
      visBtn.onclick = () => {
        studio.showAnnotations = !studio.showAnnotations;
        refreshAllVisibleSvgs();
        renderSinglePane('main', containerEl);
      };
    }

    const dlAnnBtn = containerEl.querySelector('[data-ann-act="download-annotated"]');
    if (dlAnnBtn) {
      dlAnnBtn.onclick = () => downloadAnnotatedImage(currentItem, pane);
    }
  }

  function bindPaneEvents(paneKey, containerEl, currentItem) {
    const pane = studio[paneKey];

    const sel = containerEl.querySelector('[data-act="select-item"]');
    if (sel) sel.onchange = () => selectPaneItem(paneKey, Number(sel.value));

    const prevBtn = containerEl.querySelector('[data-act="prev-item"]');
    if (prevBtn) prevBtn.onclick = () => selectPaneItem(paneKey, pane.index - 1);

    const nextBtn = containerEl.querySelector('[data-act="next-item"]');
    if (nextBtn) nextBtn.onclick = () => selectPaneItem(paneKey, pane.index + 1);

    containerEl.querySelectorAll('[data-thumb-idx]').forEach(btn => {
      btn.onclick = () => selectPaneItem(paneKey, Number(btn.getAttribute('data-thumb-idx')));
    });

    if (paneKey === 'main') {
      bindAnnotationBarEvents(containerEl, currentItem, pane);
    }

    if (currentItem.type === 'image') {
      const stage = document.getElementById(`mvImgStage-${paneKey}`);
      const wrapEl = document.getElementById(`mvImgWrap-${paneKey}`);

      const syncStageBounds = () => {
        if (!stage) return;
        const maxW = Math.max(180, stage.clientWidth - 28);
        const maxH = Math.max(180, stage.clientHeight - 28);
        stage.style.setProperty('--mv-stage-max-w', `${maxW}px`);
        stage.style.setProperty('--mv-stage-max-h', `${maxH}px`);
      };
      syncStageBounds();
      requestAnimationFrame(syncStageBounds);

      if (stage && 'ResizeObserver' in window) {
        const ro = new ResizeObserver(() => syncStageBounds());
        ro.observe(stage);
      }

      applyImageTransforms(paneKey);

      const svgEl = document.getElementById(`mvImgSvg-${paneKey}`);
      if (paneKey === 'main' && svgEl && wrapEl) {
        bindSvgDrawingEvents(svgEl, wrapEl, containerEl, () => pane.imgZoom, () => pane.imgRotate);
      }

      const zoomBy = (delta) => {
        pane.imgZoom = Math.max(0.4, Math.min(5, +(pane.imgZoom + delta).toFixed(2)));
        if (pane.imgZoom <= 1) {
          pane.imgPanX = 0;
          pane.imgPanY = 0;
        }
        applyImageTransforms(paneKey);
      };

      const recordImageRotationIfTeacher = () => {
        if (paneKey === 'main' && studio.canAnnotate) {
          const entry = getEntryForTarget(currentItem.fileKey, true);
          entry.rotation = pane.imgRotate;
          studio.annDirty = true;
        }
      };

      const zIn = containerEl.querySelector('[data-act="img-zoom-in"]');
      if (zIn) zIn.onclick = () => zoomBy(0.35);

      const zOut = containerEl.querySelector('[data-act="img-zoom-out"]');
      if (zOut) zOut.onclick = () => zoomBy(-0.35);

      const zReset = containerEl.querySelector('[data-act="img-reset"]');
      if (zReset) {
        zReset.onclick = () => {
          pane.imgZoom = 1;
          pane.imgPanX = 0;
          pane.imgPanY = 0;
          applyImageTransforms(paneKey);
        };
      }

      const rLeft = containerEl.querySelector('[data-act="img-rot-left"]');
      if (rLeft) {
        rLeft.onclick = () => {
          pane.imgRotate -= 90;
          recordImageRotationIfTeacher();
          applyImageTransforms(paneKey);
        };
      }

      const rRight = containerEl.querySelector('[data-act="img-rot-right"]');
      if (rRight) {
        rRight.onclick = () => {
          pane.imgRotate += 90;
          recordImageRotationIfTeacher();
          applyImageTransforms(paneKey);
        };
      }

      const fBtn = containerEl.querySelector('[data-act="img-filter"]');
      if (fBtn) {
        fBtn.onclick = () => {
          const order = ['normal', 'enhance', 'scan'];
          pane.imgFilter = order[(order.indexOf(pane.imgFilter) + 1) % order.length];
          applyImageTransforms(paneKey);
        };
      }

      if (stage) {
        stage.addEventListener('contextmenu', (e) => {
          if (paneKey === 'main' && studio.canAnnotate) e.preventDefault();
        });

        stage.addEventListener('wheel', (e) => {
          e.preventDefault();
          const step = e.deltaY < 0 ? 0.22 : -0.22;
          zoomBy(step);
        }, { passive: false });

        stage.addEventListener('dblclick', () => {
          if (paneKey === 'main' && studio.canAnnotate && studio.annTool !== 'pan') return;
          if (pane.imgZoom > 1.05) {
            pane.imgZoom = 1;
            pane.imgPanX = 0;
            pane.imgPanY = 0;
          } else {
            pane.imgZoom = 2.25;
          }
          applyImageTransforms(paneKey);
        });

        stage.addEventListener('mousedown', (e) => {
          const isAuxPan = e.button === 1 || e.button === 2 || studio.spacePressed;
          if (e.button !== 0 && !isAuxPan) return;
          if (paneKey === 'main' && studio.canAnnotate && studio.annTool !== 'pan' && !isAuxPan) return;
          e.preventDefault();
          pane.isDragging = true;
          pane.dragStartX = e.clientX - pane.imgPanX;
          pane.dragStartY = e.clientY - pane.imgPanY;
          stage.classList.add('mv-dragging');
        });

        stage.addEventListener('touchstart', (e) => {
          if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            pane.pinchStartDist = Math.hypot(dx, dy);
            pane.pinchStartZoom = pane.imgZoom;
            pane.isDragging = false;
          } else if (e.touches.length === 1) {
            if (paneKey === 'main' && studio.canAnnotate && studio.annTool !== 'pan') return;
            pane.isDragging = true;
            pane.dragStartX = e.touches[0].clientX - pane.imgPanX;
            pane.dragStartY = e.touches[0].clientY - pane.imgPanY;
            stage.classList.add('mv-dragging');
          }
        }, { passive: true });

        stage.addEventListener('touchmove', (e) => {
          if (e.touches.length === 2 && pane.pinchStartDist > 0) {
            e.preventDefault();
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            pane.imgZoom = Math.max(0.5, Math.min(5, +(pane.pinchStartZoom * (dist / pane.pinchStartDist)).toFixed(2)));
            applyImageTransforms(paneKey);
          } else if (e.touches.length === 1 && pane.isDragging) {
            e.preventDefault();
            pane.imgPanX = e.touches[0].clientX - pane.dragStartX;
            pane.imgPanY = e.touches[0].clientY - pane.dragStartY;
            applyImageTransforms(paneKey);
          }
        }, { passive: false });

        stage.addEventListener('touchend', () => {
          pane.isDragging = false;
          pane.pinchStartDist = 0;
          stage.classList.remove('mv-dragging');
        });
      }
    } else {
      loadAndRenderPdf(paneKey, currentItem, containerEl);

      const jumpToPage = (targetPage) => {
        if (!pane.pdfPageCount) return;
        const clamped = Math.max(1, Math.min(pane.pdfPageCount, targetPage));
        pane.pdfCurrentPage = clamped;
        const stage = document.getElementById(`mvPdfStage-${paneKey}`);
        const slot = stage && stage.querySelector(`[data-pdf-page="${clamped}"]`);
        if (slot) slot.scrollIntoView({ behavior: 'smooth', block: 'start' });
        const inp = document.getElementById(`mvPdfPageInput-${paneKey}`);
        if (inp) inp.value = String(clamped);
      };

      const pPrev = containerEl.querySelector('[data-act="pdf-prev"]');
      if (pPrev) pPrev.onclick = () => jumpToPage(pane.pdfCurrentPage - 1);

      const pNext = containerEl.querySelector('[data-act="pdf-next"]');
      if (pNext) pNext.onclick = () => jumpToPage(pane.pdfCurrentPage + 1);

      const pInp = document.getElementById(`mvPdfPageInput-${paneKey}`);
      if (pInp) pInp.onchange = () => jumpToPage(parseInt(pInp.value, 10) || 1);

      const zOut = containerEl.querySelector('[data-act="pdf-zoom-out"]');
      if (zOut) {
        zOut.onclick = () => {
          pane.pdfScaleMode = 'custom';
          pane.pdfZoom = Math.max(0.5, +(pane.pdfZoom - 0.22).toFixed(2));
          rerenderPdfPages(paneKey, currentItem, containerEl);
        };
      }

      const zIn = containerEl.querySelector('[data-act="pdf-zoom-in"]');
      if (zIn) {
        zIn.onclick = () => {
          pane.pdfScaleMode = 'custom';
          pane.pdfZoom = Math.min(3.4, +(pane.pdfZoom + 0.22).toFixed(2));
          rerenderPdfPages(paneKey, currentItem, containerEl);
        };
      }

      const zFit = containerEl.querySelector('[data-act="pdf-fit"]');
      if (zFit) {
        zFit.onclick = () => {
          pane.pdfScaleMode = 'fit-width';
          rerenderPdfPages(paneKey, currentItem, containerEl);
        };
      }

      const rotBtn = containerEl.querySelector('[data-act="pdf-rotate"]');
      if (rotBtn) {
        rotBtn.onclick = () => {
          pane.pdfRotate = (pane.pdfRotate + 90) % 360;
          rerenderPdfPages(paneKey, currentItem, containerEl);
        };
      }
    }
  }

  async function loadAndRenderPdf(paneKey, currentItem, containerEl) {
    const pane = studio[paneKey];
    const tokenId = ++pane.pdfRenderToken;
    const stage = document.getElementById(`mvPdfStage-${paneKey}`);
    if (!stage) return;

    try {
      const pdfjsLib = await ensurePdfJsLoaded();
      const loadingTask = pdfjsLib.getDocument({ url: currentItem.url, withCredentials: false });
      const pdfDoc = await loadingTask.promise;

      if (!studio.isOpen || tokenId !== pane.pdfRenderToken) {
        pdfDoc.destroy().catch(() => {});
        return;
      }

      pane.pdfDoc = pdfDoc;
      pane.pdfPageCount = pdfDoc.numPages;
      pane.pdfCurrentPage = 1;

      const countEl = document.getElementById(`mvPdfPageCount-${paneKey}`);
      if (countEl) countEl.innerText = String(pdfDoc.numPages);
      const inpEl = document.getElementById(`mvPdfPageInput-${paneKey}`);
      if (inpEl) {
        inpEl.max = String(pdfDoc.numPages);
        inpEl.value = '1';
      }

      await rerenderPdfPages(paneKey, currentItem, containerEl);

      stage.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          pane.pdfScaleMode = 'custom';
          const step = e.deltaY < 0 ? 0.16 : -0.16;
          pane.pdfZoom = Math.max(0.5, Math.min(3.4, +(pane.pdfZoom + step).toFixed(2)));
          rerenderPdfPages(paneKey, currentItem, containerEl);
        }
      }, { passive: false });

      stage.addEventListener('scroll', () => {
        const slots = stage.querySelectorAll('.mv-pdf-page-slot');
        const mid = stage.scrollTop + stage.clientHeight * 0.35;
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          if (s.offsetTop + s.offsetHeight >= mid) {
            const pNum = Number(s.getAttribute('data-pdf-page')) || 1;
            if (pane.pdfCurrentPage !== pNum) {
              pane.pdfCurrentPage = pNum;
              const pInput = document.getElementById(`mvPdfPageInput-${paneKey}`);
              if (pInput && document.activeElement !== pInput) pInput.value = String(pNum);
            }
            break;
          }
        }
      });
    } catch {
      if (!stage) return;
      stage.innerHTML = `
        <iframe src="${escHtml(currentItem.url)}" class="w-full h-full min-h-[70vh] rounded-xl bg-white border-0"></iframe>
      `;
    }
  }

  async function rerenderPdfPages(paneKey, currentItemArg, containerElArg) {
    const pane = studio[paneKey];
    const pdfDoc = pane.pdfDoc;
    const stage = document.getElementById(`mvPdfStage-${paneKey}`);
    if (!pdfDoc || !stage) return;

    const currentItem = currentItemArg || pane.items[pane.index];
    const containerEl = containerElArg || document.getElementById(paneKey === 'ref' ? 'mvPaneRef' : 'mvPaneMain');

    const currentToken = ++pane.pdfRenderToken;
    if (pane.pdfObserver) {
      pane.pdfObserver.disconnect();
      pane.pdfObserver = null;
    }
    pane.renderedPages.clear();

    const firstPage = await pdfDoc.getPage(1);
    const baseVp = firstPage.getViewport({ scale: 1, rotation: pane.pdfRotate });
    const availWidth = Math.max(260, stage.clientWidth - 32);

    if (pane.pdfScaleMode === 'fit-width') {
      pane.pdfZoom = Math.min(2.4, Math.max(0.55, +(availWidth / baseVp.width).toFixed(3)));
    }

    const zoomLbl = document.getElementById(`mvPdfZoomLabel-${paneKey}`);
    if (zoomLbl) {
      zoomLbl.innerText = pane.pdfScaleMode === 'fit-width' ? 'Ancho' : `${Math.round(pane.pdfZoom * 100)}%`;
    }

    stage.innerHTML = '';
    const slotsByPage = {};

    for (let p = 1; p <= pdfDoc.numPages; p++) {
      const page = p === 1 ? firstPage : await pdfDoc.getPage(p);
      if (currentToken !== pane.pdfRenderToken) return;
      const vp = page.getViewport({ scale: pane.pdfZoom, rotation: pane.pdfRotate });

      const slot = document.createElement('div');
      slot.className = 'mv-pdf-page-slot';
      slot.setAttribute('data-pdf-page', String(p));
      slot.style.width = `${Math.round(vp.width)}px`;
      slot.style.height = `${Math.round(vp.height)}px`;
      slot.innerHTML = `<span class="text-xs text-slate-400">Página ${p}…</span>`;
      stage.appendChild(slot);
      slotsByPage[p] = { slot, page, vp };
    }

    const renderSinglePdfPage = async (pNum) => {
      if (pane.renderedPages.has(pNum) || currentToken !== pane.pdfRenderToken) return;
      const info = slotsByPage[pNum];
      if (!info) return;
      pane.renderedPages.add(pNum);

      const dpr = Math.min(window.devicePixelRatio || 1, 2.2);
      const hiVp = info.page.getViewport({ scale: pane.pdfZoom * dpr, rotation: pane.pdfRotate });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(hiVp.width);
      canvas.height = Math.floor(hiVp.height);
      const ctx = canvas.getContext('2d', { alpha: false });

      await info.page.render({ canvasContext: ctx, viewport: hiVp }).promise;
      if (currentToken !== pane.pdfRenderToken) return;

      info.slot.innerHTML = '';
      info.slot.appendChild(canvas);

      if (paneKey === 'main' && currentItem) {
        const pageAnnKey = `${currentItem.fileKey}::p${pNum}`;
        const pageShapes = getEntryForTarget(pageAnnKey, false).shapes || [];
        const svgOverlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svgOverlay.setAttribute('class', 'mv-ann-svg');
        svgOverlay.setAttribute('data-ann-key', pageAnnKey);
        svgOverlay.setAttribute('viewBox', '0 0 1000 1000');
        svgOverlay.setAttribute('preserveAspectRatio', 'none');
        svgOverlay.innerHTML = buildSvgMarkupForShapes(pageShapes);
        info.slot.appendChild(svgOverlay);
        if (studio.canAnnotate && containerEl) {
          bindSvgDrawingEvents(svgOverlay, info.slot, containerEl, () => 1, () => 0);
        }
      }

      const badge = document.createElement('span');
      badge.className = 'mv-pdf-page-badge';
      badge.innerText = `${pNum} / ${pdfDoc.numPages}`;
      info.slot.appendChild(badge);
    };

    await renderSinglePdfPage(1);
    if (pdfDoc.numPages >= 2) renderSinglePdfPage(2);

    if ('IntersectionObserver' in window) {
      pane.pdfObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const pNum = Number(entry.target.getAttribute('data-pdf-page'));
            if (pNum) renderSinglePdfPage(pNum);
          }
        });
      }, { root: stage, rootMargin: '400px 0px' });

      Object.values(slotsByPage).forEach(({ slot }) => pane.pdfObserver.observe(slot));
    } else {
      for (let p = 3; p <= pdfDoc.numPages; p++) {
        await renderSinglePdfPage(p);
      }
    }
  }

  function renderGradeDock() {
    const dock = document.getElementById('mvGradeDock');
    if (!dock) return;

    if (!studio.grading || !studio.grading.submissionId) {
      dock.classList.add('hidden');
      dock.innerHTML = '';
      return;
    }

    const g = studio.grading;
    const scoreStr = (g.score !== null && g.score !== undefined) ? String(g.score) : '';
    const eq = computeGradeInfo(scoreStr);

    dock.classList.remove('hidden');
    dock.innerHTML = `
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-bold">
          <i class="fa-solid fa-award mr-1"></i>Evaluación y Aviso WhatsApp
        </span>
        <div class="flex items-center gap-1.5 bg-white/10 border border-white/15 rounded-xl px-2.5 py-1">
          <span class="text-[11px] text-slate-300 font-semibold">Nota (0-20):</span>
          <input type="number" id="mvQuickScoreInput" min="0" max="20" step="0.5" value="${escHtml(scoreStr)}" placeholder="0-20"
            class="w-16 bg-transparent text-white font-bold text-xs focus:outline-none">
        </div>
        <span id="mvQuickGradeBadge" class="px-2.5 py-1 rounded-xl border text-[11px] font-bold ${eq.cls}">
          ${eq.letter} • ${eq.label}
        </span>
      </div>

      <div class="flex flex-1 min-w-[240px] flex-wrap sm:flex-nowrap items-center gap-2">
        <input type="text" id="mvQuickFeedbackInput" value="${escHtml(g.feedback || '')}"
          placeholder="Observación para el alumno y su apoderado..."
          class="flex-1 min-w-[160px] bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-sky-400">
        <button type="button" id="mvQuickSaveMarksOnlyBtn"
          class="mv-btn !py-1.5 !px-3" title="Guardar únicamente los círculos/marcas sin calificar aún">
          <i class="fa-solid fa-pen-clip"></i>
          <span>Guardar marcas</span>
        </button>
        <button type="button" id="mvQuickSaveGradeBtn"
          class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition shrink-0">
          <i class="fa-solid fa-paper-plane mr-1"></i>Guardar Nota y Notificar
        </button>
      </div>
    `;

    const scoreInp = document.getElementById('mvQuickScoreInput');
    const badgeEl = document.getElementById('mvQuickGradeBadge');
    const fbInp = document.getElementById('mvQuickFeedbackInput');
    const saveMarksBtn = document.getElementById('mvQuickSaveMarksOnlyBtn');
    const saveBtn = document.getElementById('mvQuickSaveGradeBtn');

    scoreInp.addEventListener('input', () => {
      const info = computeGradeInfo(scoreInp.value);
      badgeEl.className = `px-2.5 py-1 rounded-xl border text-[11px] font-bold ${info.cls}`;
      badgeEl.innerText = `${info.letter} • ${info.label}`;
    });

    saveMarksBtn.addEventListener('click', async () => {
      saveMarksBtn.disabled = true;
      const serializedAnn = JSON.stringify(studio.annotationsMap || {});
      try {
        const curToken = localStorage.getItem('dc_token') || '';
        const res = await fetch(`/intranet/api/admin/submissions/${g.submissionId}/annotations`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${curToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ annotations_json: serializedAnn })
        });
        if (res.ok) {
          studio.annDirty = false;
          if (typeof showToast === 'function') showToast('Correcciones visuales guardadas en la entrega', 'success');
          if (typeof g.onAnnotationsSaved === 'function') g.onAnnotationsSaved(serializedAnn);
        } else {
          if (typeof showToast === 'function') showToast('Error guardando marcas', 'error');
        }
      } finally {
        saveMarksBtn.disabled = false;
      }
    });

    saveBtn.addEventListener('click', async () => {
      const val = parseFloat(scoreInp.value);
      if (isNaN(val) || val < 0 || val > 20) {
        if (typeof showToast === 'function') showToast('Ingresa una nota válida entre 0 y 20', 'error');
        return;
      }
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-1"></i>Enviando...';
      const serializedAnn = JSON.stringify(studio.annotationsMap || {});
      try {
        const curToken = localStorage.getItem('dc_token') || '';
        const res = await fetch(`/intranet/api/admin/submissions/${g.submissionId}/grade`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${curToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            grade_score: val,
            feedback: fbInp.value,
            annotations_json: serializedAnn
          })
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          g.score = val;
          g.feedback = fbInp.value;
          studio.annDirty = false;
          const waInfo = data.wa_queued ? ' y enviada al WhatsApp del apoderado' : '';
          if (typeof showToast === 'function') showToast(`Nota ${val}/20 guardada${waInfo}`, 'success');
          if (typeof g.onGradeSaved === 'function') g.onGradeSaved(val, fbInp.value, serializedAnn);
        } else {
          const err = await res.json().catch(() => ({}));
          if (typeof showToast === 'function') showToast(err.error || 'Error guardando nota', 'error');
        }
      } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i>Evaluación Guardada';
        setTimeout(() => {
          if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-paper-plane mr-1"></i>Guardar Nota y Notificar';
        }, 1800);
      }
    });
  }

  window.addEventListener('mousemove', (e) => {
    if (!studio.isOpen) return;
    if (studio.activeDraw && studio.activeDraw.svgEl && studio.activeDraw.wrapEl) {
      const curZoom = studio.activeDraw.getZoomFn ? studio.activeDraw.getZoomFn() : 1;
      const curRot = studio.activeDraw.getRotationFn ? studio.activeDraw.getRotationFn() : 0;
      const pt = clientPointToNormalizedCoords(studio.activeDraw.wrapEl, e.clientX, e.clientY, curZoom, curRot);
      const sh = studio.activeDraw.shape;
      if (sh.type === 'ellipse' || sh.type === 'arrow') {
        sh.x2 = pt.x;
        sh.y2 = pt.y;
      } else if (sh.type === 'pen') {
        const last = sh.pts[sh.pts.length - 1];
        if (!last || Math.hypot(pt.x - last[0], pt.y - last[1]) >= 3.5) {
          sh.pts.push([pt.x, pt.y]);
        }
      }
      refreshSvgOverlay(studio.activeDraw.svgEl);
      return;
    }
    ['main', 'ref'].forEach(pk => {
      const p = studio[pk];
      if (p && p.isDragging) {
        p.imgPanX = e.clientX - p.dragStartX;
        p.imgPanY = e.clientY - p.dragStartY;
        applyImageTransforms(pk);
      }
    });
  });

  window.addEventListener('mouseup', () => {
    if (!studio.isOpen) return;
    if (studio.activeDraw && studio.activeDraw.svgEl) {
      const { svgEl, targetKey, shape, rot } = studio.activeDraw;
      studio.activeDraw = null;
      let valid = true;
      if (shape.type === 'ellipse' || shape.type === 'arrow') {
        if (Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1) < 8) valid = false;
      } else if (shape.type === 'pen' && shape.pts.length < 2) {
        valid = false;
      }
      if (valid) {
        const entry = getEntryForTarget(targetKey, true);
        entry.rotation = rot || 0;
        entry.shapes.push(shape);
        studio.annDirty = true;
        updateThumbsBadges();
      }
      refreshSvgOverlay(svgEl);
    }
    ['main', 'ref'].forEach(pk => {
      const p = studio[pk];
      if (p && p.isDragging) {
        p.isDragging = false;
        const stg = document.getElementById(`mvImgStage-${pk}`);
        if (stg) stg.classList.remove('mv-dragging');
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (!studio.isOpen) return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    const inInput = tag === 'input' || tag === 'textarea' || tag === 'select';

    if (e.key === 'Escape') {
      e.preventDefault();
      closeMediaStudio();
      return;
    }
    if (inInput) return;

    if (e.code === 'Space' && !studio.spacePressed) {
      e.preventDefault();
      studio.spacePressed = true;
      const svgMain = document.getElementById('mvImgSvg-main');
      if (svgMain) svgMain.style.pointerEvents = 'none';
      const stgMain = document.getElementById('mvImgStage-main');
      if (stgMain) stgMain.style.cursor = 'grab';
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && studio.canAnnotate) {
      e.preventDefault();
      const cur = studio.main.items[studio.main.index];
      if (cur) {
        const tKey = getActiveTargetKeyForMain(cur, studio.main);
        const entry = getEntryForTarget(tKey, false);
        if (entry.shapes && entry.shapes.length > 0) {
          entry.shapes.pop();
          studio.annDirty = true;
          refreshAllVisibleSvgs();
          updateThumbsBadges();
        }
      }
      return;
    }

    if (e.key === 'ArrowLeft' && studio.main.items.length > 1) {
      e.preventDefault();
      selectPaneItem('main', studio.main.index - 1);
    } else if (e.key === 'ArrowRight' && studio.main.items.length > 1) {
      e.preventDefault();
      selectPaneItem('main', studio.main.index + 1);
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      toggleStudioFullscreen();
    } else if ((e.key === 'r' || e.key === 'R') && studio.main.items[studio.main.index]?.type === 'image') {
      e.preventDefault();
      studio.main.imgRotate += 90;
      applyImageTransforms('main');
    }
  });

  document.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && studio.spacePressed) {
      studio.spacePressed = false;
      const svgMain = document.getElementById('mvImgSvg-main');
      if (svgMain) svgMain.style.pointerEvents = '';
      const stgMain = document.getElementById('mvImgStage-main');
      if (stgMain) stgMain.style.cursor = '';
    }
  });

  window.openMediaStudio = openMediaStudio;
  window.closeMediaStudio = closeMediaStudio;

  window.openPdfModal = function (fileUrl, title, extraOpts = {}) {
    openMediaStudio({
      headerTitle: title || 'Documento PDF',
      items: extraOpts.items || [{
        url: fileUrl,
        title: title || 'Documento PDF',
        downloadName: (title || 'documento').endsWith('.pdf') ? title : `${title || 'documento'}.pdf`,
        type: 'pdf',
        badge: extraOpts.badge || ''
      }],
      startIndex: extraOpts.startIndex || 0,
      referenceItems: extraOpts.referenceItems || [],
      splitDefault: Boolean(extraOpts.splitDefault),
      annotationsMap: extraOpts.annotationsMap || null,
      grading: extraOpts.grading || null
    });
  };

  window.closePdfModal = closeMediaStudio;

  window.openImageModal = function (imgUrl, title, extraOpts = {}) {
    openMediaStudio({
      headerTitle: title || 'Imagen adjunta',
      items: extraOpts.items || [{
        url: imgUrl,
        title: title || 'Imagen adjunta',
        downloadName: title || 'evidencia.jpg',
        type: 'image',
        badge: extraOpts.badge || ''
      }],
      startIndex: extraOpts.startIndex || 0,
      referenceItems: extraOpts.referenceItems || [],
      splitDefault: Boolean(extraOpts.splitDefault),
      annotationsMap: extraOpts.annotationsMap || null,
      grading: extraOpts.grading || null
    });
  };

  window.closeImageModal = closeMediaStudio;
})();
