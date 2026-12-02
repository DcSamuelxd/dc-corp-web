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
  const pvNotesBar = document.getElementById('pvNotesBar');
  const pvNotesText = document.getElementById('pvNotesText');
  const pvUpdatedText = document.getElementById('pvUpdatedText');

  const pvFrameContainer = document.getElementById('pvFrameContainer');
  const pvIframe = document.getElementById('pvIframe');
  const pvMigratedBox = document.getElementById('pvMigratedBox');
  const pvProdLink = document.getElementById('pvProdLink');

  const btnOpenFullscreen = document.getElementById('btnOpenFullscreen');
  const btnWaChanges = document.getElementById('btnWaChanges');
  const btnWaApprove = document.getElementById('btnWaApprove');
  const btnDeviceDesktop = document.getElementById('btnDeviceDesktop');
  const btnDeviceMobile = document.getElementById('btnDeviceMobile');

  function normalizeCode(raw) {
    return String(raw || '').trim().toUpperCase();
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
    if (mode === 'mobile') {
      pvFrameContainer.className = 'flex-1 bg-slate-900 flex items-center justify-center overflow-auto p-4 sm:p-6';
      pvIframe.className = 'w-[390px] max-w-full h-[760px] max-h-full rounded-[32px] border-[6px] border-slate-700 shadow-2xl bg-white transition-all duration-300';
      btnDeviceMobile.className = 'px-3 py-1 rounded-full bg-sky-500 text-white text-[11px] font-bold inline-flex items-center gap-1 transition';
      btnDeviceDesktop.className = 'px-3 py-1 rounded-full text-slate-300 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition';
    } else {
      pvFrameContainer.className = 'flex-1 bg-slate-900 flex items-center justify-center overflow-auto p-0';
      pvIframe.className = 'w-full h-full border-0 bg-white transition-all duration-300';
      btnDeviceDesktop.className = 'px-3 py-1 rounded-full bg-sky-500 text-white text-[11px] font-bold inline-flex items-center gap-1 transition';
      btnDeviceMobile.className = 'px-3 py-1 rounded-full text-slate-300 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition';
    }
  }

  function openProjectPreview(proj) {
    activeProject = proj;
    clearError();

    pvClientName.textContent = proj.clientName || proj.code;
    pvProjectTitle.textContent = `${proj.projectTitle || 'Maqueta Web'} (${proj.code})`;
    pvVersionBadge.textContent = proj.version || 'Borrador';
    pvStatusBadge.textContent = proj.status || 'En revisión';

    const statusLower = String(proj.status || '').toLowerCase();
    if (statusLower.includes('aprob') || statusLower.includes('migr')) {
      pvStatusBadge.className = 'px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 text-[10px] font-bold';
    } else {
      pvStatusBadge.className = 'px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-bold';
    }

    if (proj.notes || proj.updatedAt) {
      pvNotesText.textContent = proj.notes ? `Nota: ${proj.notes}` : '';
      pvUpdatedText.textContent = proj.updatedAt ? `Actualizado: ${proj.updatedAt}` : '';
      pvNotesBar.classList.remove('hidden');
    } else {
      pvNotesBar.classList.add('hidden');
    }

    const waPhone = (catalog.whatsappNumber || '51992507489').replace(/\D/g, '');
    const msgChanges = `Hola DC CORP, revisé la maqueta *${proj.projectTitle || ''}* (Código: *${proj.code}*) y quisiera solicitar algunos cambios: `;
    const msgApprove = `Hola DC CORP, ¡me encantó la maqueta *${proj.projectTitle || ''}* (Código: *${proj.code}*)! La apruebo para migrarla a mi dominio propio.`;
    btnWaChanges.href = `https://wa.me/${waPhone}?text=${encodeURIComponent(msgChanges)}`;
    btnWaApprove.href = `https://wa.me/${waPhone}?text=${encodeURIComponent(msgApprove)}`;

    if (proj.productionUrl && statusLower.includes('migr')) {
      pvFrameContainer.classList.add('hidden');
      pvMigratedBox.classList.remove('hidden');
      pvProdLink.href = proj.productionUrl;
      btnOpenFullscreen.href = proj.productionUrl;
    } else {
      pvMigratedBox.classList.add('hidden');
      pvFrameContainer.classList.remove('hidden');
      setDeviceMode('desktop');
      pvIframe.src = proj.previewPath;
      btnOpenFullscreen.href = proj.previewPath;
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

  async function loadCatalog() {
    try {
      const res = await fetch('/proyectos/proyectos.json?t=' + Date.now());
      if (res.ok) {
        catalog = await res.json();
      }
    } catch {}

    const params = new URLSearchParams(window.location.search);
    const initialCode = normalizeCode(params.get('code'));
    if (initialCode) {
      if (codeInput) codeInput.value = initialCode;
      const found = (catalog.projects || []).find(p => normalizeCode(p.code) === initialCode);
      if (found) {
        openProjectPreview(found);
      } else {
        showError('No encontramos ninguna maqueta con ese código. Verifica con DC CORP.');
      }
    }
  }

  if (codeForm) {
    codeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      clearError();
      const target = normalizeCode(codeInput.value);
      if (!target) {
        showError('Ingresa tu código de cliente.');
        return;
      }
      const found = (catalog.projects || []).find(p => normalizeCode(p.code) === target);
      if (!found) {
        showError('Código no encontrado. Verifica las letras y números o contáctanos por WhatsApp.');
        return;
      }
      openProjectPreview(found);
    });
  }

  document.getElementById('btnBackToGate')?.addEventListener('click', closeProjectPreview);
  btnDeviceDesktop?.addEventListener('click', () => setDeviceMode('desktop'));
  btnDeviceMobile?.addEventListener('click', () => setDeviceMode('mobile'));

  loadCatalog();
})();
