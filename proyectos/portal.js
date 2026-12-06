(function () {
  let catalog = { whatsappNumber: '51992507489', projects: [] };
  let activeProject = null;

  const gateView = document.getElementById('gateView');
  const previewWorkspace = document.getElementById('previewWorkspace');
  const codeForm = document.getElementById('codeAccessForm');
  const codeInput = document.getElementById('clientCodeInput');
  const codeError = document.getElementById('codeErrorMsg');

  const pvClientName = document.getElementById('pvClientName');
  const pvProjectTitle = document.getElementById('pvProjectTitle');
  const pvVersionBadge = document.getElementById('pvVersionBadge');
  const pvStatusBadge = document.getElementById('pvStatusBadge');
  const pvStepper = document.getElementById('pvStepper');
  const pvNotesBar = document.getElementById('pvNotesBar');
  const pvNotesText = document.getElementById('pvNotesText');
  const pvUpdatedText = document.getElementById('pvUpdatedText');

  const pvFrameContainer = document.getElementById('pvFrameContainer');
  const pvIframe = document.getElementById('pvIframe');
  const pvMigratedBox = document.getElementById('pvMigratedBox');
  const pvProdLink = document.getElementById('pvProdLink');

  const btnOpenFullscreen = document.getElementById('btnOpenFullscreen');
  const btnDeviceDesktop = document.getElementById('btnDeviceDesktop');
  const btnDeviceTablet = document.getElementById('btnDeviceTablet');
  const btnDeviceMobile = document.getElementById('btnDeviceMobile');
  const btnToggleGuide = document.getElementById('btnToggleGuide');

  let guideEnabled = true;
  try {
    guideEnabled = localStorage.getItem('dc_showroom_guide') !== '0';
  } catch {}

  function syncGuideToggleBtn() {
    if (!btnToggleGuide) return;
    btnToggleGuide.innerHTML = guideEnabled
      ? '<i class="fa-solid fa-circle-info"></i><span>Guía: ON</span>'
      : '<i class="fa-regular fa-circle-question"></i><span>Guía: OFF</span>';
    btnToggleGuide.className = guideEnabled
      ? 'portal-btn px-3 py-1.5 rounded-full bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 text-sky-200 text-[11px] font-bold inline-flex items-center gap-1.5'
      : 'portal-btn px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 text-[11px] font-bold inline-flex items-center gap-1.5';
  }

  btnToggleGuide?.addEventListener('click', () => {
    guideEnabled = !guideEnabled;
    try { localStorage.setItem('dc_showroom_guide', guideEnabled ? '1' : '0'); } catch {}
    syncGuideToggleBtn();
    try {
      pvIframe.contentWindow?.postMessage({ type: 'MITAGI_GUIDE_TOGGLE', enabled: guideEnabled }, '*');
    } catch {}
  });
  syncGuideToggleBtn();

  const feedbackModal = document.getElementById('feedbackModal');
  const fbModalForm = document.getElementById('fbModalForm');
  const fbActionType = document.getElementById('fbActionType');
  const fbCommentInput = document.getElementById('fbCommentInput');

  function normalizeCode(raw) {
    return String(raw || '')
      .trim()
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, '-')
      .replace(/[^A-Z0-9-_]/g, '');
  }

  function compactCode(raw) {
    return normalizeCode(raw).replace(/[-_]/g, '');
  }

  function showError(msg) {
    if (!codeError) return;
    codeError.textContent = msg;
    codeError.classList.remove('hidden');
  }

  function clearError() {
    if (!codeError) return;
    codeError.textContent = '';
    codeError.classList.add('hidden');
  }

  function setDeviceMode(mode) {
    const inactive = 'px-3 py-1 rounded-full text-slate-300 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition';
    const active = 'px-3 py-1 rounded-full bg-sky-500 text-white text-[11px] font-bold inline-flex items-center gap-1 transition';
    if (btnDeviceDesktop) btnDeviceDesktop.className = mode === 'desktop' ? active : inactive;
    if (btnDeviceTablet) btnDeviceTablet.className = mode === 'tablet' ? active : inactive;
    if (btnDeviceMobile) btnDeviceMobile.className = mode === 'mobile' ? active : inactive;

    if (mode === 'mobile') {
      pvFrameContainer.className = 'flex-1 bg-slate-900 flex items-center justify-center overflow-auto p-4 sm:p-6';
      pvIframe.className = 'w-[390px] max-w-full h-[760px] max-h-full rounded-[32px] border-[6px] border-slate-700 shadow-2xl bg-white transition-all duration-300';
    } else if (mode === 'tablet') {
      pvFrameContainer.className = 'flex-1 bg-slate-900 flex items-center justify-center overflow-auto p-4 sm:p-6';
      pvIframe.className = 'w-[768px] max-w-full h-[90%] rounded-[24px] border-[6px] border-slate-700 shadow-2xl bg-white transition-all duration-300';
    } else {
      pvFrameContainer.className = 'flex-1 bg-slate-900 flex items-center justify-center overflow-auto p-0';
      pvIframe.className = 'w-full h-full border-0 bg-white transition-all duration-300';
    }
  }

  function renderProgressStepper(status) {
    if (!pvStepper) return;
    const s = String(status || '').toLowerCase();
    let step = 2;
    if (s.includes('migr')) step = 4;
    else if (s.includes('aprob')) step = 3;

    const labels = ['1. Diseño', '2. Revisión', '3. Aprobado', '4. Dominio Propio'];
    pvStepper.innerHTML = labels.map((lbl, idx) => {
      const n = idx + 1;
      const done = n <= step;
      return `
        <span class="px-2.5 py-1 rounded-full border ${done ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200' : 'bg-white/5 border-white/10 text-slate-400'}">
          ${done ? '<i class="fa-solid fa-check mr-1 text-[9px]"></i>' : ''}${lbl}
        </span>
      `;
    }).join('<span class="text-slate-600">→</span>');
  }

  function updateStatusHeaderUI(proj) {
    pvStatusBadge.textContent = proj.status || 'En revisión';
    const statusLower = String(proj.status || '').toLowerCase();
    if (statusLower.includes('aprob') || statusLower.includes('migr')) {
      pvStatusBadge.className = 'px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-bold';
    } else if (statusLower.includes('cambio')) {
      pvStatusBadge.className = 'px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 text-[10px] font-bold';
    } else {
      pvStatusBadge.className = 'px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-bold';
    }
    renderProgressStepper(proj.status);
  }

  function openProjectPreview(proj) {
    activeProject = proj;
    clearError();

    pvClientName.textContent = proj.clientName || proj.code;
    pvProjectTitle.textContent = `${proj.projectTitle || 'Maqueta Web'} (${proj.code})`;
    pvVersionBadge.textContent = proj.version || 'Borrador';
    updateStatusHeaderUI(proj);

    if (proj.notes || proj.updatedAt) {
      pvNotesText.textContent = proj.notes ? `📌 ${proj.notes}` : '';
      pvUpdatedText.textContent = proj.updatedAt ? `Actualizado: ${proj.updatedAt}` : '';
      pvNotesBar.classList.remove('hidden');
    } else {
      pvNotesBar.classList.add('hidden');
    }

    const statusLower = String(proj.status || '').toLowerCase();
    if (proj.productionUrl && statusLower.includes('migr')) {
      pvFrameContainer.classList.add('hidden');
      pvMigratedBox.classList.remove('hidden');
      pvProdLink.href = proj.productionUrl;
      btnOpenFullscreen.href = proj.productionUrl;
    } else {
      pvMigratedBox.classList.add('hidden');
      pvFrameContainer.classList.remove('hidden');
      setDeviceMode('desktop');
      const sep = proj.previewPath.includes('?') ? '&' : '?';
      const bustedUrl = `${proj.previewPath}${sep}v=${encodeURIComponent(proj.version || '1')}-${Date.now()}&guide=${guideEnabled ? '1' : '0'}`;
      pvIframe.src = bustedUrl;
      btnOpenFullscreen.href = bustedUrl;
    }

    gateView.classList.add('hidden');
    previewWorkspace.classList.remove('hidden');

    const url = new URL(window.location.href);
    url.searchParams.set('code', proj.code);
    window.history.replaceState({}, '', url.toString());
  }

  function closeProjectPreview() {
    activeProject = null;
    pvIframe.src = 'about:blank';
    previewWorkspace.classList.add('hidden');
    gateView.classList.remove('hidden');
    const url = new URL(window.location.href);
    url.searchParams.delete('code');
    window.history.replaceState({}, '', url.toString());
    if (codeInput) codeInput.focus();
  }

  async function findProjectByCode(rawCode) {
    const code = normalizeCode(rawCode);
    if (!code) return null;

    try {
      const apiRes = await fetch(`/intranet/api/public/web-projects/${encodeURIComponent(code)}`);
      if (apiRes.ok) {
        const data = await apiRes.json();
        if (data.whatsappNumber) catalog.whatsappNumber = data.whatsappNumber;
        return data.project;
      }
    } catch {}

    try {
      const res = await fetch('/proyectos/proyectos.json?t=' + Date.now());
      if (res.ok) {
        catalog = await res.json();
      }
    } catch {}
    return (catalog.projects || []).find(p => {
      const np = normalizeCode(p.code);
      const cp = compactCode(p.code);
      const ci = compactCode(code);
      return np === code || cp === ci || (ci.length >= 5 && cp.startsWith(ci));
    }) || null;
  }

  function openFeedbackModal(mode) {
    if (!activeProject) return;
    const isApprove = mode === 'approve';
    fbActionType.value = isApprove ? 'approve' : 'changes';
    fbCommentInput.value = '';
    fbCommentInput.required = !isApprove;

    document.getElementById('fbModalBadge').textContent = isApprove ? 'Paso Final: Dominio Propio' : 'Solicitar Ajustes';
    document.getElementById('fbModalBadge').className = isApprove
      ? 'inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-bold'
      : 'inline-block px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-bold';
    document.getElementById('fbModalTitle').textContent = isApprove
      ? '¡Aprobar Maqueta para Migrar!'
      : 'Solicitar Cambios en la Maqueta';
    document.getElementById('fbModalDesc').textContent = isApprove
      ? 'Al aprobar esta maqueta, notificaremos a DC CORP para coordinar la migración definitiva a tu propio dominio (.com / .pe).'
      : 'Cuéntanos qué textos, colores, fotos o secciones te gustaría ajustar en el siguiente borrador.';
    document.getElementById('fbCommentLabel').textContent = isApprove
      ? 'Dominio deseado o comentario adicional (opcional)'
      : 'Detalle de los cambios solicitados *';
    fbCommentInput.placeholder = isApprove
      ? 'Ej: Me gustaría el dominio www.minegocio.com'
      : 'Ej: Cambiar el teléfono de contacto y poner el botón en azul...';

    const submitBtn = document.getElementById('btnSubmitFb');
    submitBtn.className = isApprove
      ? 'px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition'
      : 'px-5 py-2.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 transition';
    submitBtn.innerHTML = isApprove
      ? '<i class="fa-solid fa-check"></i><span>Confirmar Aprobación</span>'
      : '<i class="fa-solid fa-paper-plane"></i><span>Enviar Cambios</span>';

    feedbackModal.classList.remove('hidden');
  }

  function closeFeedbackModal() {
    feedbackModal.classList.add('hidden');
  }

  fbModalForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeProject) return;
    const action = fbActionType.value;
    const comment = fbCommentInput.value.trim();

    try {
      const res = await fetch(`/intranet/api/public/web-projects/${encodeURIComponent(activeProject.code)}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, comment })
      });
      if (res.ok) {
        const data = await res.json();
        activeProject.status = data.status;
        updateStatusHeaderUI(activeProject);
      }
    } catch {}

    closeFeedbackModal();

    const waPhone = (catalog.whatsappNumber || '51992507489').replace(/\D/g, '');
    const waMsg = action === 'approve'
      ? `Hola DC CORP, ¡apruebo la maqueta *${activeProject.clientName}* (Código: *${activeProject.code}*) para migrarla a dominio propio!${comment ? `\nNota: ${comment}` : ''}`
      : `Hola DC CORP, revisé la maqueta *${activeProject.clientName}* (Código: *${activeProject.code}*) y solicito estos ajustes:\n${comment}`;

    if (confirm('¡Registrado en el sistema! ¿Deseas abrir también WhatsApp para coordinar en directo con DC CORP?')) {
      window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}`, '_blank');
    }
  });

  codeForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    const code = normalizeCode(codeInput.value);
    if (!code) {
      showError('Ingresa tu código de cliente.');
      return;
    }
    const found = await findProjectByCode(code);
    if (!found) {
      showError('Código no encontrado. Verifica las letras y números o escríbenos por WhatsApp.');
      return;
    }
    openProjectPreview(found);
  });

  document.getElementById('btnBackToGate')?.addEventListener('click', closeProjectPreview);
  btnDeviceDesktop?.addEventListener('click', () => setDeviceMode('desktop'));
  btnDeviceTablet?.addEventListener('click', () => setDeviceMode('tablet'));
  btnDeviceMobile?.addEventListener('click', () => setDeviceMode('mobile'));
  document.getElementById('btnOpenChangesModal')?.addEventListener('click', () => openFeedbackModal('changes'));
  document.getElementById('btnOpenApproveModal')?.addEventListener('click', () => openFeedbackModal('approve'));
  document.getElementById('btnCloseFbModal')?.addEventListener('click', closeFeedbackModal);
  document.getElementById('btnCancelFbModal')?.addEventListener('click', closeFeedbackModal);

  (async function init() {
    const params = new URLSearchParams(window.location.search);
    const initialCode = normalizeCode(params.get('code'));
    if (initialCode) {
      if (codeInput) codeInput.value = initialCode;
      const found = await findProjectByCode(initialCode);
      if (found) {
        openProjectPreview(found);
      } else {
        showError('No encontramos ninguna maqueta con ese código. Verifica con DC CORP.');
      }
    }
  })();
})();
