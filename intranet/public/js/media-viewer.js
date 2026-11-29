// ==================== ESTUDIO MULTIMEDIA DC CORP (PDF.js + LIGHTBOX PRO + VISTA COMPARATIVA) ====================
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

  // Estado por panel ('main' = derecha/único, 'ref' = izquierda material docente)
  function createPaneState() {
    return {
      items: [],
      index: 0,
      // Imagen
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
      // PDF
      pdfDoc: null,
      pdfPageCount: 0,
      pdfCurrentPage: 1,
      pdfScaleMode: 'fit-width', // 'fit-width' | 'custom'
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
    mobileActiveSide: 'main', // 'main' | 'ref' cuando pantalla < 1024px y hay referenceItems
    headerTitle: '',
    main: createPaneState(),
    ref: createPaneState(),
    grading: null // { submissionId, studentName, studentGrade, score, feedback, siblings, siblingIndex, onSiblingSelect, onGradeSaved }
  };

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

    studio.main = createPaneState();
    studio.main.items = rawItems.map((it, idx) => ({
      url: it.url,
      downloadName: it.downloadName || it.title || `Archivo_${idx + 1}`,
      title: it.title || `Archivo ${idx + 1}`,
      type: detectMediaType(it.url, it.type, it.title),
      badge: it.badge || ''
    }));
    studio.main.index = Math.max(0, Math.min(studio.main.items.length - 1, Number(opts.startIndex) || 0));

    studio.ref = createPaneState();
    studio.ref.items = rawRefs.map((it, idx) => ({
      url: it.url,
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

    // Mantener compatibilidad con handlers existentes de Escape que revisan pdfViewerModal / imageViewerModal
    renderStudioLayout();
  }

  function closeMediaStudio() {
    studio.isOpen = false;
    studio.isFullscreen = false;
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
    // Reajustar ancho de PDF si está en fit-width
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

    const thumbsHtml = (!isRef && items.length > 1)
      ? `<div class="mv-thumbs-strip aurora-scroll">
           ${items.map((it, i) => `
             <button type="button" data-thumb-idx="${i}" class="mv-thumb-chip ${i === pane.index ? 'is-active' : ''}">
               ${it.type === 'image'
                 ? `<img src="${escHtml(it.url)}" alt="" class="mv-thumb-mini-img">`
                 : `<i class="fa-solid fa-file-pdf text-rose-400 text-sm"></i>`}
               <span class="truncate">${i + 1}. ${escHtml(it.title)}</span>
             </button>
           `).join('')}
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

      <div class="flex-1 min-h-0 relative flex flex-col">
        ${navArrowsHtml}
        ${current.type === 'pdf'
          ? `<div id="mvPdfStage-${paneKey}" class="mv-stage-pdf aurora-scroll">
               <div class="py-16 text-center text-xs text-slate-300"><i class="fa-solid fa-circle-notch fa-spin mr-2"></i>Cargando documento PDF en alta nitidez...</div>
             </div>`
          : `<div id="mvImgStage-${paneKey}" class="mv-stage-img">
               <img id="mvImgEl-${paneKey}" src="${escHtml(current.url)}" alt="${escHtml(current.title)}" class="mv-img-el">
               <div class="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950/70 border border-white/10 text-[10px] text-slate-300 pointer-events-none whitespace-nowrap">
                 Rueda o doble clic para zoom • Arrastra para mover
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
    if (paneKey === 'main' && !studio.grading) {
      studio.headerTitle = pane.items[pane.index]?.title || studio.headerTitle;
      renderTopbar();
    }
    const containerEl = document.getElementById(paneKey === 'ref' ? 'mvPaneRef' : 'mvPaneMain');
    if (containerEl) renderSinglePane(paneKey, containerEl);
  }

  function applyImageTransforms(paneKey) {
    const pane = studio[paneKey];
    const imgEl = document.getElementById(`mvImgEl-${paneKey}`);
    const lbl = document.getElementById(`mvImgZoomLabel-${paneKey}`);
    const fBtn = document.getElementById(`mvImgFilterBtn-${paneKey}`);
    if (!imgEl) return;

    imgEl.style.transform = `translate3d(${pane.imgPanX}px, ${pane.imgPanY}px, 0) scale(${pane.imgZoom}) rotate(${pane.imgRotate}deg)`;
    imgEl.classList.toggle('mv-img-filter-enhance', pane.imgFilter === 'enhance');
    imgEl.classList.toggle('mv-img-filter-scan', pane.imgFilter === 'scan');

    if (lbl) lbl.innerText = `${Math.round(pane.imgZoom * 100)}%`;
    if (fBtn) {
      const fText = pane.imgFilter === 'scan' ? 'Escáner B/N' : (pane.imgFilter === 'enhance' ? 'Realce Lápiz' : 'Original');
      fBtn.classList.toggle('mv-btn-active', pane.imgFilter !== 'normal');
      fBtn.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i><span>${fText}</span>`;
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

    if (currentItem.type === 'image') {
      applyImageTransforms(paneKey);

      const zoomBy = (delta) => {
        pane.imgZoom = Math.max(0.4, Math.min(5, +(pane.imgZoom + delta).toFixed(2)));
        if (pane.imgZoom <= 1) {
          pane.imgPanX = 0;
          pane.imgPanY = 0;
        }
        applyImageTransforms(paneKey);
      };

      const zIn = containerEl.querySelector('[data-act="img-zoom-in"]');
      if (zIn) zIn.onclick = () => zoomBy(0.35);

      const zOut = containerEl.querySelector('[data-act="img-zoom-out"]');
      if (zOut) zOut.onclick = () => zoomBy(-0.35);

      const zReset = containerEl.querySelector('[data-act="img-reset"]');
      if (zReset) {
        zReset.onclick = () => {
          pane.imgZoom = 1;
          pane.imgRotate = 0;
          pane.imgPanX = 0;
          pane.imgPanY = 0;
          applyImageTransforms(paneKey);
        };
      }

      const rLeft = containerEl.querySelector('[data-act="img-rot-left"]');
      if (rLeft) {
        rLeft.onclick = () => {
          pane.imgRotate -= 90;
          applyImageTransforms(paneKey);
        };
      }

      const rRight = containerEl.querySelector('[data-act="img-rot-right"]');
      if (rRight) {
        rRight.onclick = () => {
          pane.imgRotate += 90;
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

      const stage = document.getElementById(`mvImgStage-${paneKey}`);
      if (stage) {
        stage.addEventListener('wheel', (e) => {
          e.preventDefault();
          const step = e.deltaY < 0 ? 0.22 : -0.22;
          zoomBy(step);
        }, { passive: false });

        stage.addEventListener('dblclick', () => {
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
          if (e.button !== 0) return;
          pane.isDragging = true;
          pane.dragStartX = e.clientX - pane.imgPanX;
          pane.dragStartY = e.clientY - pane.imgPanY;
          stage.classList.add('mv-dragging');
        });

        // Soporte táctil (arrastrar con 1 dedo y pellizcar con 2 dedos en celular)
        stage.addEventListener('touchstart', (e) => {
          if (e.touches.length === 2) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            pane.pinchStartDist = Math.hypot(dx, dy);
            pane.pinchStartZoom = pane.imgZoom;
            pane.isDragging = false;
          } else if (e.touches.length === 1) {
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
      loadAndRenderPdf(paneKey, currentItem.url);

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
      if (pInp) {
        pInp.onchange = () => jumpToPage(parseInt(pInp.value, 10) || 1);
      }

      const zOut = containerEl.querySelector('[data-act="pdf-zoom-out"]');
      if (zOut) {
        zOut.onclick = () => {
          pane.pdfScaleMode = 'custom';
          pane.pdfZoom = Math.max(0.5, +(pane.pdfZoom - 0.22).toFixed(2));
          rerenderPdfPages(paneKey);
        };
      }

      const zIn = containerEl.querySelector('[data-act="pdf-zoom-in"]');
      if (zIn) {
        zIn.onclick = () => {
          pane.pdfScaleMode = 'custom';
          pane.pdfZoom = Math.min(3.4, +(pane.pdfZoom + 0.22).toFixed(2));
          rerenderPdfPages(paneKey);
        };
      }

      const zFit = containerEl.querySelector('[data-act="pdf-fit"]');
      if (zFit) {
        zFit.onclick = () => {
          pane.pdfScaleMode = 'fit-width';
          rerenderPdfPages(paneKey);
        };
      }

      const rotBtn = containerEl.querySelector('[data-act="pdf-rotate"]');
      if (rotBtn) {
        rotBtn.onclick = () => {
          pane.pdfRotate = (pane.pdfRotate + 90) % 360;
          rerenderPdfPages(paneKey);
        };
      }
    }
  }

  async function loadAndRenderPdf(paneKey, fileUrl) {
    const pane = studio[paneKey];
    const tokenId = ++pane.pdfRenderToken;
    const stage = document.getElementById(`mvPdfStage-${paneKey}`);
    if (!stage) return;

    try {
      const pdfjsLib = await ensurePdfJsLoaded();
      const loadingTask = pdfjsLib.getDocument({ url: fileUrl, withCredentials: false });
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

      await rerenderPdfPages(paneKey);

      stage.addEventListener('wheel', (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          pane.pdfScaleMode = 'custom';
          const step = e.deltaY < 0 ? 0.16 : -0.16;
          pane.pdfZoom = Math.max(0.5, Math.min(3.4, +(pane.pdfZoom + step).toFixed(2)));
          rerenderPdfPages(paneKey);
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
      // Fallback nativo si el navegador bloqueó CDN externo
      stage.innerHTML = `
        <iframe src="${escHtml(fileUrl)}" class="w-full h-full min-h-[70vh] rounded-xl bg-white border-0"></iframe>
      `;
    }
  }

  async function rerenderPdfPages(paneKey) {
    const pane = studio[paneKey];
    const pdfDoc = pane.pdfDoc;
    const stage = document.getElementById(`mvPdfStage-${paneKey}`);
    if (!pdfDoc || !stage) return;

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
      const badge = document.createElement('span');
      badge.className = 'mv-pdf-page-badge';
      badge.innerText = `${pNum} / ${pdfDoc.numPages}`;
      info.slot.appendChild(badge);
    };

    // Renderizar las 2 primeras de inmediato para respuesta instantánea y el resto según visibilidad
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
          <i class="fa-solid fa-award mr-1"></i>Calificar entrega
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

      <div class="flex flex-1 min-w-[240px] items-center gap-2">
        <input type="text" id="mvQuickFeedbackInput" value="${escHtml(g.feedback || '')}"
          placeholder="Escribe retroalimentación u observaciones para el alumno..."
          class="flex-1 bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-sky-400">
        <button type="button" id="mvQuickSaveGradeBtn"
          class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition shrink-0">
          <i class="fa-solid fa-floppy-disk mr-1"></i>Guardar Nota
        </button>
      </div>
    `;

    const scoreInp = document.getElementById('mvQuickScoreInput');
    const badgeEl = document.getElementById('mvQuickGradeBadge');
    const fbInp = document.getElementById('mvQuickFeedbackInput');
    const saveBtn = document.getElementById('mvQuickSaveGradeBtn');

    scoreInp.addEventListener('input', () => {
      const info = computeGradeInfo(scoreInp.value);
      badgeEl.className = `px-2.5 py-1 rounded-xl border text-[11px] font-bold ${info.cls}`;
      badgeEl.innerText = `${info.letter} • ${info.label}`;
    });

    saveBtn.addEventListener('click', async () => {
      const val = parseFloat(scoreInp.value);
      if (isNaN(val) || val < 0 || val > 20) {
        if (typeof showToast === 'function') showToast('Ingresa una nota válida entre 0 y 20', 'error');
        return;
      }
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin mr-1"></i>Guardando...';
      try {
        const curToken = localStorage.getItem('dc_token') || '';
        const res = await fetch(`/intranet/api/admin/submissions/${g.submissionId}/grade`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${curToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ grade_score: val, feedback: fbInp.value })
        });
        if (res.ok) {
          g.score = val;
          g.feedback = fbInp.value;
          if (typeof showToast === 'function') showToast(`Nota ${val}/20 guardada para ${g.studentName}`, 'success');
          if (typeof g.onGradeSaved === 'function') g.onGradeSaved(val, fbInp.value);
        } else {
          const err = await res.json().catch(() => ({}));
          if (typeof showToast === 'function') showToast(err.error || 'Error guardando nota', 'error');
        }
      } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fa-solid fa-check mr-1"></i>Nota Guardada';
        setTimeout(() => {
          if (saveBtn) saveBtn.innerHTML = '<i class="fa-solid fa-floppy-disk mr-1"></i>Guardar Nota';
        }, 1600);
      }
    });
  }

  // Arrastre global de imagen sin acumular listeners
  window.addEventListener('mousemove', (e) => {
    if (!studio.isOpen) return;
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
    ['main', 'ref'].forEach(pk => {
      const p = studio[pk];
      if (p && p.isDragging) {
        p.isDragging = false;
        const stg = document.getElementById(`mvImgStage-${pk}`);
        if (stg) stg.classList.remove('mv-dragging');
      }
    });
  });

  // Atajos globales de teclado cuando el visor está abierto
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

  // API pública compatible hacia atrás y extendida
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
      grading: extraOpts.grading || null
    });
  };

  window.closeImageModal = closeMediaStudio;
})();
