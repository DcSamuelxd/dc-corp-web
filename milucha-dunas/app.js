(function () {
  const {
    apiFetch,
    setToken,
    getToken,
    getOfflineQueue,
    enqueueOfflineAttendance,
    syncOfflineQueue,
    renderBarcodeSvg,
    normalizeScannerInput,
    playScanTone,
    safeIcons
  } = window.MiluchaAPI;

  // Global Camera Manager (prevents background MediaStream leaks)
  window.miluchaCameraManager = {
    activeStream: null,
    rafId: null,
    intervalId: null,
    videoEl: null,
    lastCode: '',
    lastCodeAt: 0
  };

  function stopAllCameras() {
    const cm = window.miluchaCameraManager;
    if (cm.rafId) { cancelAnimationFrame(cm.rafId); cm.rafId = null; }
    if (cm.intervalId) { clearInterval(cm.intervalId); cm.intervalId = null; }
    if (cm.activeStream) {
      try { cm.activeStream.getTracks().forEach((t) => t.stop()); } catch { /* ignore */ }
      cm.activeStream = null;
    }
    if (cm.videoEl) {
      try { cm.videoEl.srcObject = null; } catch { /* ignore */ }
      cm.videoEl = null;
    }
    const box = document.getElementById('qrCameraBox');
    if (box) box.style.display = 'none';
    const btn = document.getElementById('toggleQrCamBtn');
    if (btn) btn.innerHTML = '<i data-lucide="camera" style="width:15px;height:15px;"></i> Activar Cámara QR';
    safeIcons();
  }
  window.stopAllCameras = stopAllCameras;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAllCameras();
  });
  window.addEventListener('beforeunload', () => stopAllCameras());

  const state = {
    user: null,
    student: null,
    pilot: null,
    previewRole: null,
    activeTab: '',
    dashboard: null,
    students: [],
    attendance: [],
    payments: [],
    simulacros: [],
    communications: [],
    materials: [],
    justifications: [],
    users: [],
    chat: [],
    chartInstance: null,
    qrScannerStream: null,
    lastScanResult: null
  };

  const ROLE_TABS = {
    admin_dccorp: [
      { id: 'dashboard', label: 'Panel Sede Dunas', icon: 'layout-dashboard' },
      { id: 'users', label: 'Usuarios y Accesos', icon: 'users' },
      { id: 'students', label: 'Alumnos e Importación', icon: 'graduation-cap' },
      { id: 'scanner', label: 'Puerta USB/QR', icon: 'scan-barcode' },
      { id: 'teacher_attendance', label: 'Asistencia Docente', icon: 'user-check' },
      { id: 'payments', label: 'Suite Contable', icon: 'wallet' },
      { id: 'whatsapp', label: 'WhatsApp Bot', icon: 'message-circle' },
      { id: 'license', label: 'Licencia y Add-ons', icon: 'shield-check' }
    ],
    direccion: [
      { id: 'dashboard', label: 'Dirección Sede Dunas', icon: 'layout-dashboard' },
      { id: 'students', label: 'Alumnos e Importación', icon: 'graduation-cap' },
      { id: 'attendance', label: 'Asistencias', icon: 'calendar-check' },
      { id: 'teacher_attendance', label: 'Asistencia Docente', icon: 'user-check' },
      { id: 'simulacros', label: 'Simulacros', icon: 'trending-up' },
      { id: 'whatsapp', label: 'WhatsApp Bot', icon: 'message-circle' },
      { id: 'communications', label: 'Comunicados', icon: 'megaphone' },
      { id: 'justifications', label: 'Justificaciones', icon: 'file-check' },
      { id: 'users', label: 'Personal', icon: 'users' }
    ],
    contabilidad: [
      { id: 'payments', label: 'Suite Contable', icon: 'wallet' },
      { id: 'students', label: 'Estado de Alumnos', icon: 'graduation-cap' },
      { id: 'whatsapp', label: 'WhatsApp Bot', icon: 'message-circle' },
      { id: 'dashboard', label: 'Resumen Sede Dunas', icon: 'bar-chart-3' }
    ],
    coordinadora: [
      { id: 'scanner', label: 'Puerta USB/QR', icon: 'scan-barcode' },
      { id: 'students', label: 'Alumnos y Carnés', icon: 'graduation-cap' },
      { id: 'teacher_attendance', label: 'Asistencia Docente', icon: 'user-check' },
      { id: 'attendance', label: 'Asistencia Hoy', icon: 'calendar-check' },
      { id: 'whatsapp', label: 'WhatsApp Bot', icon: 'message-circle' },
      { id: 'justifications', label: 'Justificaciones', icon: 'file-check' },
      { id: 'communications', label: 'Comunicados', icon: 'megaphone' }
    ],
    profesor: [
      { id: 'teacher_attendance', label: 'Mi Asistencia Aula', icon: 'user-check' },
      { id: 'materials', label: 'Materiales de Clase', icon: 'book-open' },
      { id: 'simulacros', label: 'Notas Simulacros', icon: 'trending-up' },
      { id: 'students', label: 'Lista de Alumnos', icon: 'users' }
    ],
    alumno: [
      { id: 'analytics', label: 'Mi Evolución y KPIs', icon: 'trending-up' },
      { id: 'carne', label: 'Mi Carné 3D', icon: 'qr-code' },
      { id: 'attendance', label: 'Mis Asistencias', icon: 'calendar-check' },
      { id: 'simulacros', label: 'Mis Simulacros', icon: 'award' },
      { id: 'payments', label: 'Mis Pagos', icon: 'wallet' },
      { id: 'materials', label: 'Materiales', icon: 'book-open' },
      { id: 'justifications', label: 'Justificaciones', icon: 'file-check' }
    ]
  };

  function effectiveRole() {
    if (state.user && state.user.role === 'admin_dccorp' && state.previewRole) {
      return state.previewRole;
    }
    return state.user ? state.user.role : 'alumno';
  }

  function roleLabel(role) {
    const map = {
      admin_dccorp: 'Soporte DC Corp',
      direccion: 'Dirección Sede Dunas',
      contabilidad: 'Contabilidad / Caja',
      coordinadora: 'Coordinadora de Puerta',
      profesor: 'Docente Sede Dunas',
      alumno: 'Alumno / Apoderado'
    };
    return map[role] || role;
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, isError = false) {
    const el = document.createElement('div');
    el.textContent = msg;
    el.style.cssText = `position:fixed;bottom:20px;right:20px;z-index:9999;padding:11px 16px;border-radius:12px;font-size:13px;font-weight:600;box-shadow:0 10px 25px rgba(0,0,0,.15);background:${isError ? '#9f1239' : '#0a0a0a'};color:#fff;max-width:340px;`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  window.showExpiredLockout = function () {
    document.getElementById('loginView').style.display = 'none';
    document.getElementById('appView').style.display = 'none';
    document.getElementById('expiredView').style.display = 'flex';
    safeIcons();
  };

  window.showAdminUnlockLogin = function () {
    document.getElementById('expiredView').style.display = 'none';
    document.getElementById('appView').style.display = 'none';
    document.getElementById('loginView').style.display = 'flex';
    document.getElementById('loginUser').value = 'admin@dccorp.lat';
    document.getElementById('loginPass').focus();
    safeIcons();
  };

  window.updateOfflineBadge = function () {
    const badge = document.getElementById('offlineQueueBadge');
    const txt = document.getElementById('offlineQueueText');
    if (!badge || !txt) return;
    const queue = getOfflineQueue();
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isOffline || queue.length > 0) {
      badge.style.display = 'inline-flex';
      txt.textContent = `Modo Offline — ${queue.length} marcaciones pendientes de subir`;
    } else {
      badge.style.display = 'none';
    }
  };

  window.manualSyncOfflineQueue = async function () {
    const res = await syncOfflineQueue();
    if (res.synced > 0) {
      showToast(`Sincronizadas ${res.synced} marcaciones pendientes.`);
      if (state.activeTab === 'scanner' || state.activeTab === 'attendance') {
        await loadAndRenderTab();
      }
    } else if (res.remaining > 0) {
      showToast(`Sin conexión. ${res.remaining} marcaciones siguen en cola.`, true);
    } else {
      showToast('No hay marcaciones pendientes.');
    }
    window.updateOfflineBadge();
  };

  window.onOfflineSynced = function (res) {
    showToast(`Conexión restaurada: ${res.synced} marcaciones sincronizadas.`);
    window.updateOfflineBadge();
    if (state.user) loadAndRenderTab();
  };

  window.handleSedeSelect = function (selectEl) {
    if (selectEl.value !== 'dunas') {
      selectEl.value = 'dunas';
      openModal(
        'Plan Multi-Sede MI LUCHA',
        `<p style="margin:0 0 12px;color:var(--ink-muted);font-size:14px;">
          Su entorno actual corresponde al <strong>Piloto Activo de Sede Dunas (Manchay)</strong>.
        </p>
        <p style="margin:0 0 16px;color:var(--ink-muted);font-size:14px;">
          Las sedes <strong>Sede 3 Marías</strong> y <strong>Sede Portada</strong> se habilitan al activar el <strong>Plan Multi-Sede</strong> con DC Corp, unificando reportes, cobranzas y asistencias en tiempo real.
        </p>
        <a href="https://wa.me/51992507489?text=Hola%20DC%20Corp%2C%20queremos%20activar%20el%20Plan%20Multi-Sede%20para%20MI%20LUCHA." target="_blank" rel="noopener" class="btn btn-primary" style="width:100%;">
          Solicitar Plan Multi-Sede (+51 992 507 489)
        </a>`
      );
    }
  };

  window.switchAdminPreview = function (role) {
    stopAllCameras();
    state.previewRole = role === 'admin_dccorp' ? null : role;
    const tabs = ROLE_TABS[effectiveRole()] || [];
    state.activeTab = tabs[0] ? tabs[0].id : 'dashboard';
    renderShell();
    loadAndRenderTab();
  };

  window.logout = async function () {
    stopAllCameras();
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setToken('');
    state.user = null;
    state.student = null;
    state.previewRole = null;
    document.getElementById('appView').style.display = 'none';
    document.getElementById('expiredView').style.display = 'none';
    document.getElementById('loginView').style.display = 'flex';
    safeIcons();
  };

  function renderShell() {
    const role = effectiveRole();
    const realRole = state.user.role;
    document.getElementById('loginView').style.display = 'none';
    document.getElementById('expiredView').style.display = 'none';
    document.getElementById('appView').style.display = 'flex';

    document.getElementById('activeUserName').textContent = state.user.fullName;
    document.getElementById('roleSubtitle').textContent = `${roleLabel(role)} · Sede Dunas`;

    const isAdminOrStaff = ['admin_dccorp', 'direccion', 'contabilidad', 'coordinadora'].includes(realRole);
    document.getElementById('pilotStatusPill').style.display = isAdminOrStaff ? 'inline-flex' : 'none';
    document.getElementById('sedeSelectorWrap').style.display = ['admin_dccorp', 'direccion'].includes(role) ? 'block' : 'none';
    document.getElementById('adminPreviewWrap').style.display = realRole === 'admin_dccorp' ? 'inline-flex' : 'none';

    const banner = document.getElementById('renewalBanner');
    if (state.pilot && state.pilot.isWarningWindow && ['admin_dccorp', 'direccion'].includes(realRole)) {
      banner.style.display = 'flex';
      banner.innerHTML = `
        <span><strong>Aviso de Cierre Piloto:</strong> El periodo de prueba de Sede Dunas finaliza el <strong>31 de diciembre de 2026</strong>. Asegure la continuidad para el Ciclo Verano / Anual 2027.</span>
        <a href="https://wa.me/51992507489?text=Hola%20DC%20Corp%2C%20deseamos%20renovar%20MI%20LUCHA%20Sede%20Dunas%20para%202027." target="_blank" rel="noopener" class="btn btn-sm btn-primary">Coordinar Continuidad</a>
      `;
    } else {
      banner.style.display = 'none';
    }

    const tabs = ROLE_TABS[role] || [];
    if (!tabs.some((t) => t.id === state.activeTab)) {
      state.activeTab = tabs[0] ? tabs[0].id : 'dashboard';
    }

    document.getElementById('desktopSidebar').innerHTML = tabs.map((t) => `
      <button class="sidebar-btn ${t.id === state.activeTab ? 'active' : ''}" onclick="selectTab('${t.id}')">
        <i data-lucide="${t.icon}" style="width:17px;height:17px;"></i>
        <span>${t.label}</span>
      </button>
    `).join('');

    document.getElementById('mobileNav').innerHTML = tabs.slice(0, 5).map((t) => `
      <button class="mobile-nav-btn ${t.id === state.activeTab ? 'active' : ''}" onclick="selectTab('${t.id}')">
        <i data-lucide="${t.icon}" style="width:18px;height:18px;"></i>
        <span>${t.label.split(' ')[0]}</span>
      </button>
    `).join('');

    window.updateOfflineBadge();
    safeIcons();
  }

  window.selectTab = function (tabId) {
    stopAllCameras();
    state.activeTab = tabId;
    renderShell();
    loadAndRenderTab();
  };

  async function loadAndRenderTab() {
    const main = document.getElementById('appMain');
    main.innerHTML = `<div class="card" style="padding:28px;text-align:center;color:var(--ink-soft);">Cargando información de Sede Dunas...</div>`;
    try {
      const tab = state.activeTab;
      if (tab === 'dashboard') {
        state.dashboard = await apiFetch('/dashboard');
        renderDashboard();
      } else if (tab === 'students') {
        const res = await apiFetch('/students');
        state.students = res.students || [];
        renderStudents();
      } else if (tab === 'scanner') {
        const [dash, stRes] = await Promise.all([apiFetch('/dashboard'), apiFetch('/students')]);
        state.attendance = dash.recentAttendance || [];
        state.students = stRes.students || [];
        renderScanner();
      } else if (tab === 'attendance') {
        const res = await apiFetch('/attendance');
        state.attendance = res.attendance || [];
        renderAttendance();
      } else if (tab === 'payments') {
        if (effectiveRole() === 'alumno') {
          const payRes = await apiFetch('/payments');
          state.payments = payRes.payments || [];
          renderPayments();
        } else {
          const [payRes, stRes, accRes, expRes, comRes, payRollRes] = await Promise.all([
            apiFetch('/payments'),
            apiFetch('/students'),
            apiFetch('/accounting/summary'),
            apiFetch('/expenses'),
            apiFetch('/commitments'),
            apiFetch('/teacher-payroll')
          ]);
          state.payments = payRes.payments || [];
          state.students = stRes.students || [];
          state.accounting = { summary: accRes, expenses: expRes.expenses || [], commitments: comRes.commitments || [], payroll: payRollRes.payroll || [] };
          renderPayments();
        }
      } else if (tab === 'simulacros') {
        const [simRes, stRes] = await Promise.all([apiFetch('/simulacros'), apiFetch('/students')]);
        state.simulacros = simRes.simulacros || [];
        state.students = stRes.students || [];
        renderSimulacros();
      } else if (tab === 'communications') {
        const res = await apiFetch('/communications');
        state.communications = res.communications || [];
        renderCommunications();
      } else if (tab === 'materials') {
        const res = await apiFetch('/materials');
        state.materials = res.materials || [];
        renderMaterials();
      } else if (tab === 'justifications') {
        const [jRes, stRes] = await Promise.all([apiFetch('/justifications'), apiFetch('/students')]);
        state.justifications = jRes.justifications || [];
        state.students = stRes.students || [];
        renderJustifications();
      } else if (tab === 'users') {
        const res = await apiFetch('/users');
        state.users = res.users || [];
        renderUsers();
      } else if (tab === 'license') {
        const st = await apiFetch('/status');
        state.pilot = st.pilot;
        state.whatsappAddonEnabled = st.whatsappAddonEnabled;
        renderLicense();
      } else if (tab === 'carne') {
        renderCarne3D();
      } else if (tab === 'teacher_attendance') {
        const res = await apiFetch('/teacher-attendance');
        renderTeacherAttendance(res);
      } else if (tab === 'whatsapp') {
        const res = await apiFetch('/whatsapp/overview');
        renderWhatsappBot(res);
      } else if (tab === 'analytics') {
        const res = await apiFetch('/student-analytics');
        renderStudentAnalytics(res);
      }
      safeIcons();
    } catch (err) {
      main.innerHTML = `<div class="card" style="padding:24px;color:var(--rose-ink);background:var(--rose-bg);border-color:var(--rose-border);">Error: ${esc(err.message)}</div>`;
    }
  }

  function renderExportButtons() {
    const role = effectiveRole();
    if (!['admin_dccorp', 'direccion', 'contabilidad'].includes(role)) return '';
    return `
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="btn btn-outline btn-sm" onclick="downloadBackup('students')">
          <i data-lucide="download" style="width:14px;height:14px;"></i> Exportar Alumnos (.csv)
        </button>
        <button class="btn btn-outline btn-sm" onclick="downloadBackup('attendance')">
          <i data-lucide="download" style="width:14px;height:14px;"></i> Exportar Asistencias (.csv)
        </button>
        <button class="btn btn-outline btn-sm" onclick="downloadBackup('payments')">
          <i data-lucide="download" style="width:14px;height:14px;"></i> Exportar Pagos (.csv)
        </button>
      </div>
    `;
  }

  window.downloadBackup = function (type) {
    const token = getToken();
    window.open(`/api/milucha/export?type=${encodeURIComponent(type)}&token=${encodeURIComponent(token)}`, '_blank');
  };

  function renderDashboard() {
    const d = state.dashboard || {};
    const totalSt = Number(d.totalStudents || 0);
    const attToday = Number(d.attendanceToday || 0);
    const attPct = totalSt > 0 ? Math.round((attToday / totalSt) * 100) : 0;
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
        <div>
          <h2 style="margin:0;font-size:20px;">Panel Operativo · Sede Dunas (Manchay)</h2>
          <span style="font-size:13px;color:var(--ink-soft);">KPIs en tiempo real · Fecha Lima: ${esc(d.limaDate || '')}</span>
        </div>
        ${renderExportButtons()}
      </div>

      <div class="grid-3" style="margin-bottom:18px;">
        <div class="card" style="padding:18px;">
          <span class="label">1. Alumnos Activos</span>
          <strong style="font-size:28px;display:block;">${totalSt}</strong>
          <span style="font-size:12px;color:var(--ink-soft);">Sede Dunas · Base real SQLite</span>
        </div>
        <div class="card" style="padding:18px;">
          <span class="label">2. Asistencia Hoy</span>
          <strong style="font-size:28px;display:block;">${attPct}% <span style="font-size:14px;color:var(--ink-soft);">(${attToday}/${totalSt})</span></strong>
          <span style="font-size:12px;color:var(--emerald-ink);">${d.puntualToday || 0} punt. · ${d.tardanzaToday || 0} tard.</span>
        </div>
        <div class="card" style="padding:18px;">
          <span class="label">3. Promedio Simulacros</span>
          <strong style="font-size:28px;display:block;">${d.avgSimulacro || 0} pts</strong>
          <span style="font-size:12px;color:var(--ink-soft);">Evaluaciones semanales Sede Dunas</span>
        </div>
        <div class="card" style="padding:18px;">
          <span class="label">4. Personal Docente Hoy</span>
          <strong style="font-size:28px;display:block;">${d.teachersToday || 0}/${d.totalTeachers || 0}</strong>
          <span style="font-size:12px;color:var(--ink-soft);">Control de aula y planilla</span>
        </div>
        <div class="card" style="padding:18px;">
          <span class="label">5. Recaudación & Balance Neto</span>
          <strong style="font-size:28px;display:block;">S/ ${Number(d.collectionMonth || 0).toFixed(2)}</strong>
          <span style="font-size:12px;color:var(--ink-soft);">Egresos: S/ ${Number(d.expensesMonth || 0).toFixed(2)} · Neto: <strong>S/ ${Number(d.netBalanceMonth || 0).toFixed(2)}</strong></span>
        </div>
        <div class="card" style="padding:18px;">
          <span class="label">6. Alertas Operativas</span>
          <strong style="font-size:28px;display:block;">${d.overdueCount || 0} <span style="font-size:14px;color:var(--ink-soft);">cuotas pend.</span></strong>
          <span style="font-size:12px;color:var(--amber-ink);">${d.pendingPayments || 0} pagos por validar · ${d.pendingJustifications || 0} justif.</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="padding:18px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Distribución por Ciclo</h3>
          <canvas id="cicloChart" height="180"></canvas>
        </div>
        <div class="card" style="padding:18px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Últimos Ingresos en Puerta Hoy</h3>
          ${(d.recentAttendance || []).length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Alumno</th><th>Hora</th><th>Estado</th></tr></thead>
                <tbody>
                  ${d.recentAttendance.map((a) => `
                    <tr>
                      <td><strong>${esc(a.full_name)}</strong><br><span style="font-size:11px;color:var(--ink-soft);">${esc(a.codigo)}</span></td>
                      <td>${esc(a.hora)}</td>
                      <td><span class="badge ${a.estado === 'PUNTUAL' ? 'badge-ok' : 'badge-warn'}">${esc(a.estado)}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `<p style="color:var(--ink-soft);font-size:13px;">Aún no hay marcaciones registradas hoy.</p>`}
        </div>
      </div>
    `;

    const ctx = document.getElementById('cicloChart');
    if (ctx && window.Chart) {
      if (state.chartInstance) state.chartInstance.destroy();
      const labels = (d.cicloBreakdown || []).map((c) => c.ciclo);
      const values = (d.cicloBreakdown || []).map((c) => c.total);
      state.chartInstance = new window.Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels.length ? labels : ['Sin datos'],
          datasets: [{ label: 'Alumnos', data: values.length ? values : [0], backgroundColor: '#0a0a0a', borderRadius: 8 }]
        },
        options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
      });
    }
  }

  function renderStudents() {
    const main = document.getElementById('appMain');
    const canEdit = ['admin_dccorp', 'direccion', 'contabilidad', 'coordinadora'].includes(effectiveRole());
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0;font-size:20px;">Alumnos · Sede Dunas (${state.students.length})</h2>
          <span style="font-size:13px;color:var(--ink-soft);">Aislado exclusivamente a Sede Dunas (Manchay)</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${canEdit ? `<button class="btn btn-primary btn-sm" onclick="openNewStudentModal()"><i data-lucide="user-plus" style="width:14px;height:14px;"></i> + Registrar Nuevo Estudiante</button>` : ''}
          <button class="btn btn-outline btn-sm" onclick="printBatchCarnets()"><i data-lucide="printer" style="width:14px;height:14px;"></i> Imprimir Carnés Seleccionados (Hoja A4)</button>
          ${['admin_dccorp', 'direccion'].includes(effectiveRole()) ? `<button class="btn btn-outline btn-sm" onclick="openImportStudentsModal()"><i data-lucide="file-spreadsheet" style="width:14px;height:14px;"></i> Importar Excel/CSV</button>` : ''}
          ${renderExportButtons()}
        </div>
      </div>

      <div class="card" style="padding:16px;">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th><input type="checkbox" id="selectAllStudents" onchange="toggleAllStudentChecks(this.checked)" /></th>
                <th>Código</th><th>DNI</th><th>Apellidos y Nombres</th><th>Ciclo / Aula</th><th>Apoderado / WhatsApp</th><th>Pensión</th><th>Estado</th><th>Carné</th>
              </tr>
            </thead>
            <tbody>
              ${state.students.map((s) => `
                <tr>
                  <td><input type="checkbox" class="student-carnet-chk" value="${s.id}" /></td>
                  <td><strong>${esc(s.code)}</strong></td>
                  <td>${esc(s.dni)}</td>
                  <td>${esc(s.full_name)}</td>
                  <td>${esc(s.ciclo)}<br><span style="font-size:11.5px;color:var(--ink-soft);">${esc(s.aula)} · ${esc(s.turno)}</span></td>
                  <td>${esc(s.apoderado || '-')}<br><span style="font-size:11.5px;color:var(--ink-soft);">${esc(s.whatsapp_apoderado || '-')}</span></td>
                  <td>S/ ${Number(s.mensualidad || 0).toFixed(0)} ${s.beca_pct > 0 ? `<span class="badge badge-ok">-${s.beca_pct}%</span>` : ''}</td>
                  <td><span class="badge ${s.estado_pago === 'Al día' ? 'badge-ok' : 'badge-warn'}">${esc(s.estado_pago)}</span></td>
                  <td>
                    <button class="btn btn-outline btn-sm" onclick="openCarnetById(${s.id})" title="Ver / Imprimir Carné">
                      <i data-lucide="id-card" style="width:14px;height:14px;"></i> Carné
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.toggleAllStudentChecks = function (checked) {
    document.querySelectorAll('.student-carnet-chk').forEach((chk) => { chk.checked = checked; });
  };

  window.openCarnetById = function (id) {
    const st = state.students.find((s) => s.id === id);
    if (st) openCarnetModal(st);
  };

  function buildCarnetCardHtml(s, qrId) {
    return `
      <div class="pvc-carnet" id="carnetCardNode">
        <div class="pvc-carnet-head">
          <img src="./logo.jpg?v=20261210c" alt="Mi Lucha" crossorigin="anonymous" />
          <div style="line-height:1.15;">
            <strong style="display:block;font-size:10.5px;letter-spacing:0.03em;">ACADEMIA PREUNIVERSITARIA MI LUCHA</strong>
            <span style="font-size:9px;color:#52525b;">SEDE DUNAS · MANCHAY · CARNÉ ESTUDIANTIL</span>
          </div>
        </div>
        <div class="pvc-carnet-body">
          <div style="min-width:0;flex:1;">
            <div style="font-size:12px;font-weight:800;line-height:1.2;margin-bottom:3px;word-break:break-word;">${esc(s.full_name)}</div>
            <div style="font-size:9.5px;color:#3f3f46;line-height:1.35;">
              <strong>Código:</strong> ${esc(s.code)}<br>
              <strong>DNI:</strong> ${esc(s.dni)}<br>
              <strong>Ciclo:</strong> ${esc(s.ciclo)}<br>
              <strong>Aula:</strong> ${esc(s.aula)} · ${esc(s.turno)}
            </div>
          </div>
          <div id="${qrId}" class="pvc-carnet-qr"></div>
        </div>
        <div class="pvc-carnet-barcode">${renderBarcodeSvg(s.code)}</div>
      </div>
    `;
  }

  function openCarnetModal(student) {
    const qrId = `modalCarnetQr_${student.id}`;
    openModal(`Carné Estudiantil · ${student.code}`, `
      <div style="display:grid;gap:14px;">
        ${buildCarnetCardHtml(student, qrId)}
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn btn-primary btn-sm" onclick="printSingleCarnet(${student.id})">
            <i data-lucide="printer" style="width:15px;height:15px;"></i> Imprimir Carné Ahora
          </button>
          <button type="button" class="btn btn-outline btn-sm" onclick="downloadCarnetPng('${esc(student.code)}')">
            <i data-lucide="download" style="width:15px;height:15px;"></i> Descargar Carné (PNG)
          </button>
        </div>
      </div>
    `, () => {
      const box = document.getElementById(qrId);
      if (box && window.QRCode) {
        new window.QRCode(box, { text: `MILUCHA|${student.code}|${student.dni}`, width: 64, height: 64 });
      }
    });
  }

  window.downloadCarnetPng = async function (code) {
    const node = document.getElementById('carnetCardNode');
    if (!node || !window.html2canvas) {
      showToast('No se pudo generar la imagen PNG en este navegador.', true);
      return;
    }
    try {
      const canvas = await window.html2canvas(node, { scale: 3, backgroundColor: '#ffffff', useCORS: true });
      const link = document.createElement('a');
      link.download = `carne_${code}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast(`Carné ${code} descargado en PNG.`);
    } catch {
      showToast('Error al exportar PNG.', true);
    }
  };

  window.printSingleCarnet = function (id) {
    const st = state.students.find((s) => s.id === id) || { id, code: 'ML-DUNAS', dni: '-', full_name: 'Estudiante', ciclo: '', aula: '', turno: '' };
    openPrintCarnetsWindow([st], false);
  };

  window.printBatchCarnets = function () {
    const ids = Array.from(document.querySelectorAll('.student-carnet-chk:checked')).map((c) => Number(c.value));
    const list = state.students.filter((s) => ids.includes(s.id));
    if (!list.length) {
      showToast('Seleccione al menos un alumno para imprimir.', true);
      return;
    }
    openPrintCarnetsWindow(list, true);
  };

  function openPrintCarnetsWindow(list, isA4) {
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      showToast('Permita las ventanas emergentes para imprimir.', true);
      return;
    }
    const cardsHtml = list.map((s, idx) => `
      <div class="print-cell">
        ${buildCarnetCardHtml(s, `printQr_${idx}`)}
      </div>
    `).join('');

    win.document.write(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Impresión de Carnés MI LUCHA</title>
      <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>
      <style>
        body { margin: 0; padding: ${isA4 ? '10mm' : '0'}; font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #fff; }
        .grid-a4 { display: grid; grid-template-columns: repeat(2, 85.6mm); gap: 6mm; justify-content: center; }
        .print-cell { ${isA4 ? 'border: 1px dashed #cbd5e1; padding: 2mm; page-break-inside: avoid;' : ''} }
        .pvc-carnet { width: 85.6mm; min-height: 54mm; padding: 8px 10px; border: 1px solid #d4d4d8; border-radius: 8px; display: flex; flex-direction: column; justify-content: space-between; box-sizing: border-box; }
        .pvc-carnet-head { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid #e4e4e7; padding-bottom: 4px; }
        .pvc-carnet-head img { width: 24px; height: 24px; border-radius: 999px; object-fit: cover; }
        .pvc-carnet-body { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 0; }
        .pvc-carnet-qr { padding: 3px; border: 1px solid #e4e4e7; border-radius: 6px; }
        .pvc-carnet-barcode svg { width: 100%; height: 34px; display: block; }
        @page { size: ${isA4 ? 'A4' : '85.6mm 54mm'}; margin: ${isA4 ? '8mm' : '0'}; }
      </style></head><body>
      <div class="${isA4 ? 'grid-a4' : ''}">${cardsHtml}</div>
      <script>
        window.onload = function() {
          const data = ${JSON.stringify(list.map((s) => ({ code: s.code, dni: s.dni })))};
          data.forEach((d, i) => {
            const el = document.getElementById('printQr_' + i);
            if (el && window.QRCode) new window.QRCode(el, { text: 'MILUCHA|' + d.code + '|' + d.dni, width: 60, height: 60 });
          });
          setTimeout(() => window.print(), 450);
        };
      <\/script></body></html>`);
    win.document.close();
  }

  window.openNewStudentModal = function () {
    openModal('+ Registrar Nuevo Estudiante · Sede Dunas', `
      <form id="newStudentForm" style="display:grid;gap:10px;">
        <div class="grid-2">
          <div><label class="label">Código (Opcional: autogenerado)</label><input class="input" name="code" placeholder="Auto (ML-DUNAS-XXX)" /></div>
          <div><label class="label">DNI</label><input class="input" name="dni" placeholder="74123456" required /></div>
        </div>
        <div><label class="label">Apellidos y Nombres</label><input class="input" name="fullName" placeholder="Quispe Rojas, Mateo" required /></div>
        <div class="grid-3">
          <div><label class="label">Ciclo</label>
            <select class="input" name="ciclo">
              <option>Anual San Marcos</option><option>Semestral UNI</option><option>Repaso</option><option>Escolar</option>
            </select>
          </div>
          <div><label class="label">Aula</label><input class="input" name="aula" value="Aula 301" /></div>
          <div><label class="label">Turno</label><select class="input" name="turno"><option>Mañana</option><option>Tarde</option></select></div>
        </div>
        <div class="grid-2">
          <div><label class="label">Apoderado</label><input class="input" name="apoderado" /></div>
          <div><label class="label">WhatsApp Apoderado</label><input class="input" name="whatsappApoderado" placeholder="987654321" /></div>
        </div>
        <div class="grid-2">
          <div><label class="label">Mensualidad (S/)</label><input class="input" type="number" name="mensualidad" value="240" /></div>
          <div><label class="label">Beca (%)</label><input class="input" type="number" name="becaPct" value="0" /></div>
        </div>
        <button type="submit" class="btn btn-primary">Guardar y Generar Carné</button>
      </form>
    `, () => {
      document.getElementById('newStudentForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          const res = await apiFetch('/students', { method: 'POST', body: JSON.stringify(fd) });
          closeModal();
          showToast(`Alumno ${res.student.code} registrado.`);
          state.students.unshift(res.student);
          if (state.activeTab === 'students') renderStudents();
          openCarnetModal(res.student);
        } catch (err) {
          showToast(err.message, true);
        }
      };
    });
  };

  window.openImportStudentsModal = function () {
    openModal('Importación Masiva (Excel / CSV)', `
      <p style="font-size:13px;color:var(--ink-muted);margin:0 0 10px;">
        Pegue filas desde Excel o CSV con columnas:<br>
        <code>Código, DNI, Apellidos y Nombres, Ciclo, Aula, Turno, Apoderado, WhatsApp, Mensualidad, Beca %</code>
      </p>
      <textarea id="importRawText" class="input" rows="7" placeholder="ML-DUNAS-002,75112233,Pérez Luna Sofía,Anual San Marcos,Aula 301,Mañana,Ana Luna,987654321,240,0"></textarea>
      <button class="btn btn-primary" style="margin-top:12px;width:100%;" onclick="submitMassImport()">Importar Alumnos</button>
    `);
  };

  window.submitMassImport = async function () {
    const rawText = document.getElementById('importRawText').value;
    try {
      const res = await apiFetch('/students/import', { method: 'POST', body: JSON.stringify({ rawText }) });
      closeModal();
      showToast(`Importados: ${res.imported} · Actualizados: ${res.updated}`);
      loadAndRenderTab();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  function renderScanner() {
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0;font-size:20px;">Control de Puerta · Pistola USB HID & Cámara QR</h2>
          <span style="font-size:13px;color:var(--ink-soft);">Con respaldo automático offline para Sede Dunas (Manchay)</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="usb-ready-pill"><i data-lucide="usb" style="width:14px;height:14px;"></i> Lector USB Activo — Listo para escanear</span>
          <select id="toleranceSelect" class="input" style="width:auto;padding:5px 10px;font-size:12.5px;" title="Hora de Tolerancia">
            <option value="08:05" selected>Turno Mañana (Tol. 08:05 AM)</option>
            <option value="15:05">Turno Tarde (Tol. 03:05 PM)</option>
          </select>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card" style="padding:20px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Escanear Carné (Pistola USB o Cámara QR)</h3>
          <form id="doorScanForm" style="display:grid;gap:10px;">
            <input id="barcode-scanner-input" class="input" type="text" autofocus placeholder="Escanee código de barras, QR o escriba DNI..." autocomplete="off" />
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary" style="flex:1;">Registrar Ingreso</button>
              <button type="button" id="toggleQrCamBtn" class="btn btn-outline" onclick="toggleQrCamera()">
                <i data-lucide="camera" style="width:15px;height:15px;"></i> Activar Cámara QR
              </button>
            </div>
          </form>
          <div id="qrCameraBox" style="display:none;margin-top:12px;">
            <video id="qrVideo" autoplay playsinline muted style="width:100%;border-radius:12px;border:1px solid var(--border);"></video>
            <canvas id="qrCanvas" style="display:none;"></canvas>
          </div>
          <div id="scanFeedback" style="margin-top:14px;"></div>
        </div>

        <div class="card" style="padding:20px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Buscador Instantáneo Manual (Sin Carné)</h3>
          <input id="manualStudentSearch" class="input" type="text" placeholder="Buscar por apellidos, nombres o DNI..." autocomplete="off" oninput="filterManualStudents(this.value)" />
          <div id="manualSearchResults" class="manual-autocomplete" style="display:none;"></div>
        </div>
      </div>

      <div class="card" style="padding:20px;">
        <h3 style="margin:0 0 12px;font-size:16px;">Feed en Vivo de Ingresos Hoy (${state.attendance.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Alumno</th><th>Aula</th><th>Hora</th><th>Estado</th><th>Método</th><th>Acciones</th></tr></thead>
            <tbody>
              ${state.attendance.length ? state.attendance.map((a) => `
                <tr>
                  <td><strong>${esc(a.full_name)}</strong><br><span style="font-size:11px;color:var(--ink-soft);">${esc(a.codigo)}</span></td>
                  <td>${esc(a.aula || '-')}</td>
                  <td>${esc(a.hora)}</td>
                  <td><span class="badge ${a.estado === 'PUNTUAL' ? 'badge-ok' : 'badge-warn'}">${esc(a.estado)}</span></td>
                  <td><span class="badge">${esc(a.metodo || 'USB_HID')}</span></td>
                  <td style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button class="btn btn-outline btn-sm" onclick="cancelAttendance(${a.id})" title="Anular marcación">Anular</button>
                  </td>
                </tr>
              `).join('') : `<tr><td colspan="6" style="color:var(--ink-soft);">Aún no hay marcaciones hoy.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const input = document.getElementById('barcode-scanner-input');
    if (input) {
      input.focus();
      let hidTimer = null;
      input.addEventListener('input', () => {
        clearTimeout(hidTimer);
        const val = input.value.trim();
        if (val.length >= 8) {
          hidTimer = setTimeout(() => {
            if (input.value.trim().length >= 8) {
              const code = input.value.trim();
              input.value = '';
              processDoorScan(code, 'USB_HID');
            }
          }, 90);
        }
      });
    }
    document.getElementById('doorScanForm').onsubmit = async (e) => {
      e.preventDefault();
      const code = input.value.trim();
      if (!code) return;
      input.value = '';
      await processDoorScan(code, 'USB_HID');
      input.focus();
    };
  }

  window.filterManualStudents = function (q) {
    const box = document.getElementById('manualSearchResults');
    const term = String(q || '').trim().toLowerCase();
    if (!term) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const matches = state.students.filter((s) => `${s.code} ${s.dni} ${s.full_name}`.toLowerCase().includes(term)).slice(0, 8);
    if (!matches.length) {
      box.style.display = 'block';
      box.innerHTML = `<div class="manual-ac-row" style="color:var(--ink-soft);">Sin coincidencias</div>`;
      return;
    }
    box.style.display = 'block';
    box.innerHTML = matches.map((s) => `
      <div class="manual-ac-row">
        <div>
          <strong>${esc(s.full_name)}</strong> <span style="font-size:11.5px;color:var(--ink-soft);">(${esc(s.code)})</span>
          ${s.estado_pago !== 'Al día' ? `<span class="badge badge-bad" style="margin-left:6px;">Cuota: ${esc(s.estado_pago)}</span>` : ''}
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-primary" onclick="manualMark(${s.id}, 'PUNTUAL')">Puntual</button>
          <button class="btn btn-sm btn-outline" onclick="manualMark(${s.id}, 'TARDANZA')">Tardanza</button>
        </div>
      </div>
    `).join('');
  };

  window.manualMark = async function (studentId, estado) {
    await processDoorScan(String(studentId), 'MANUAL', { studentId, estado });
    document.getElementById('manualStudentSearch').value = '';
    document.getElementById('manualSearchResults').style.display = 'none';
  };

  window.cancelAttendance = async function (id) {
    try {
      await apiFetch(`/attendance/${id}`, { method: 'DELETE' });
      showToast('Marcación anulada.');
      loadAndRenderTab();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  async function processDoorScan(rawCode, metodo, extra = {}) {
    const fb = document.getElementById('scanFeedback');
    const tolEl = document.getElementById('toleranceSelect');
    const toleranceTime = tolEl ? tolEl.value : '08:05';
    const code = extra.studentId ? '' : normalizeScannerInput(rawCode);
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const localHora = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const localFecha = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    try {
      if (navigator.onLine === false) throw new Error('OFFLINE');
      const res = await apiFetch('/attendance', {
        method: 'POST',
        body: JSON.stringify({ code, metodo, toleranceTime, ...extra })
      });
      if (res.alreadyMarked) {
        playScanTone('alert');
        fb.innerHTML = `<div style="padding:12px;border-radius:12px;background:var(--amber-bg);border:1px solid var(--amber-border);color:var(--amber-ink);"><strong>YA REGISTRADO HOY:</strong> ${esc(res.student.full_name)} ingresó a las ${esc(res.hora)} (${esc(res.estado)}).</div>`;
        return;
      }
      playScanTone(res.estado === 'TARDANZA' ? 'tardanza' : 'puntual');
      const name = res.isTeacher ? res.teacher.full_name : res.student.full_name;
      const waUrl = res.student && res.student.whatsapp_apoderado
        ? `https://wa.me/51${res.student.whatsapp_apoderado.replace(/\D/g, '')}?text=${encodeURIComponent(res.waText)}`
        : '';
      fb.innerHTML = `
        <div style="padding:12px;border-radius:12px;background:var(--emerald-bg);border:1px solid var(--emerald-border);color:var(--emerald-ink);">
          <strong>${esc(name)}</strong> · ${esc(res.estado)} (${esc(res.hora)})
          ${waUrl ? `<div style="margin-top:8px;"><a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Enviar WhatsApp al Apoderado</a></div>` : ''}
        </div>
      `;
      const dash = await apiFetch('/dashboard');
      state.attendance = dash.recentAttendance || [];
    } catch (err) {
      if (err.message === 'OFFLINE' || err.name === 'TypeError') {
        playScanTone('tardanza');
        const count = enqueueOfflineAttendance({ code, metodo, fecha: localFecha, hora: localHora });
        fb.innerHTML = `
          <div style="padding:12px;border-radius:12px;background:var(--amber-bg);border:1px solid var(--amber-border);color:var(--amber-ink);">
            <strong>Modo Offline:</strong> Marcación de <code>${esc(code)}</code> guardada localmente (${count} pendientes de subir).
          </div>
        `;
      } else {
        playScanTone('alert');
        fb.innerHTML = `<div style="padding:12px;border-radius:12px;background:var(--rose-bg);border:1px solid var(--rose-border);color:var(--rose-ink);">${esc(err.message)}</div>`;
      }
    }
  }

  window.toggleQrCamera = async function () {
    const cm = window.miluchaCameraManager;
    if (cm.activeStream) {
      stopAllCameras();
      return;
    }
    const box = document.getElementById('qrCameraBox');
    const video = document.getElementById('qrVideo');
    const canvas = document.getElementById('qrCanvas');
    const btn = document.getElementById('toggleQrCamBtn');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      cm.activeStream = stream;
      cm.videoEl = video;
      video.srcObject = stream;
      box.style.display = 'block';
      if (btn) btn.innerHTML = '<i data-lucide="camera-off" style="width:15px;height:15px;"></i> Apagar Cámara';
      safeIcons();

      const handleDetected = async (rawVal) => {
        const norm = normalizeScannerInput(rawVal);
        const now = Date.now();
        if (!norm || (norm === cm.lastCode && now - cm.lastCodeAt < 3000)) return;
        cm.lastCode = norm;
        cm.lastCodeAt = now;
        await processDoorScan(norm, 'QR_CAM');
      };

      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39', 'ean_13'] });
        const tick = async () => {
          if (!cm.activeStream) return;
          try {
            const codes = await detector.detect(video);
            if (codes.length > 0) await handleDetected(codes[0].rawValue);
          } catch { /* ignore */ }
          cm.rafId = requestAnimationFrame(tick);
        };
        cm.rafId = requestAnimationFrame(tick);
      } else if (window.jsQR && canvas) {
        const ctx = canvas.getContext('2d');
        cm.intervalId = setInterval(async () => {
          if (!cm.activeStream || video.readyState < 2) return;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = window.jsQR(imgData.data, imgData.width, imgData.height);
          if (code && code.data) await handleDetected(code.data);
        }, 220);
      }
    } catch {
      stopAllCameras();
      showToast('No se pudo acceder a la cámara.', true);
    }
  };

  function renderAttendance() {
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">Registro de Asistencias (${state.attendance.length})</h2>
        ${renderExportButtons()}
      </div>
      <div class="card" style="padding:16px;">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Fecha</th><th>Hora</th><th>Alumno</th><th>Aula</th><th>Estado</th><th>Método</th></tr></thead>
            <tbody>
              ${state.attendance.map((a) => `
                <tr>
                  <td>${esc(a.fecha)}</td>
                  <td>${esc(a.hora)}</td>
                  <td><strong>${esc(a.full_name || a.codigo)}</strong></td>
                  <td>${esc(a.aula || '-')}</td>
                  <td><span class="badge ${a.estado === 'PUNTUAL' ? 'badge-ok' : 'badge-warn'}">${esc(a.estado)}</span></td>
                  <td>${esc(a.metodo)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  let accountingSubtab = 'cobranzas';

  function renderPayments() {
    const role = effectiveRole();
    const isAlumno = role === 'alumno';
    const main = document.getElementById('appMain');

    if (isAlumno) {
      main.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
          <h2 style="margin:0;font-size:20px;">Mi Estado de Cuenta y Pagos</h2>
          <button class="btn btn-primary btn-sm" onclick="openPaymentModal()">
            <i data-lucide="plus" style="width:14px;height:14px;"></i> Reportar Pago
          </button>
        </div>
        <div class="card" style="padding:16px;">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Boleta</th><th>Fecha</th><th>Concepto</th><th>Método</th><th>Monto</th><th>Estado</th></tr></thead>
              <tbody>
                ${state.payments.map((p) => `
                  <tr>
                    <td><strong>${esc(p.receipt_no)}</strong></td>
                    <td>${esc(p.fecha)}</td>
                    <td>${esc(p.concepto)}</td>
                    <td>${esc(p.metodo)}</td>
                    <td><strong>S/ ${Number(p.monto).toFixed(2)}</strong></td>
                    <td><span class="badge ${p.estado === 'VALIDADO' ? 'badge-ok' : (p.estado === 'RECHAZADO' ? 'badge-bad' : 'badge-warn')}">${esc(p.estado)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      return;
    }

    const acc = state.accounting || { summary: {}, expenses: [], commitments: [], payroll: [] };
    const sum = acc.summary || {};
    const payrollTotal = (acc.payroll || []).reduce((a, r) => a + Number(r.total_pagar || 0), 0);

    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0;font-size:20px;">Suite Contable · Sede Dunas</h2>
          <span style="font-size:13px;color:var(--ink-soft);">Periodo: ${esc(sum.from || '')} al ${esc(sum.to || '')}</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" onclick="openPaymentModal()">+ Registrar Cobro</button>
          <button class="btn btn-outline btn-sm" onclick="openExpenseModal()">+ Registrar Egreso</button>
          <button class="btn btn-outline btn-sm" onclick="downloadBackup('payments')">Exportar Pagos (.csv)</button>
          <button class="btn btn-outline btn-sm" onclick="downloadBackup('expenses')">Exportar Egresos (.csv)</button>
          <button class="btn btn-outline btn-sm" onclick="downloadBackup('payroll')">Exportar Planilla (.csv)</button>
        </div>
      </div>

      <div class="grid-3" style="margin-bottom:16px;">
        <div class="card" style="padding:16px;">
          <span class="label">Ingresos Validados</span>
          <strong style="font-size:24px;color:var(--emerald-ink);">S/ ${Number(sum.totalIngresos || 0).toFixed(2)}</strong>
        </div>
        <div class="card" style="padding:16px;">
          <span class="label">Egresos Caja Chica</span>
          <strong style="font-size:24px;color:var(--rose-ink);">S/ ${Number(sum.totalEgresos || 0).toFixed(2)}</strong>
        </div>
        <div class="card" style="padding:16px;">
          <span class="label">Balance Neto / Planilla Est.</span>
          <strong style="font-size:24px;">S/ ${Number(sum.balanceNeto || 0).toFixed(2)}</strong>
          <span style="font-size:11.5px;color:var(--ink-soft);display:block;">Planilla Docente: S/ ${payrollTotal.toFixed(2)}</span>
        </div>
      </div>

      <div class="subtab-bar">
        <button class="subtab-btn ${accountingSubtab === 'cobranzas' ? 'active' : ''}" onclick="setAccountingSubtab('cobranzas')">Cobranzas y Recibo 80mm</button>
        <button class="subtab-btn ${accountingSubtab === 'arqueo' ? 'active' : ''}" onclick="setAccountingSubtab('arqueo')">Arqueo Multi-Método</button>
        <button class="subtab-btn ${accountingSubtab === 'egresos' ? 'active' : ''}" onclick="setAccountingSubtab('egresos')">Caja Chica y Egresos</button>
        <button class="subtab-btn ${accountingSubtab === 'morosidad' ? 'active' : ''}" onclick="setAccountingSubtab('morosidad')">Morosidad y Compromisos</button>
        <button class="subtab-btn ${accountingSubtab === 'planilla' ? 'active' : ''}" onclick="setAccountingSubtab('planilla')">Planilla Docente</button>
      </div>

      <div id="accountingBody"></div>
    `;

    const body = document.getElementById('accountingBody');
    if (accountingSubtab === 'cobranzas') {
      body.innerHTML = `
        <div class="card" style="padding:16px;">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Boleta</th><th>Fecha</th><th>Alumno</th><th>Concepto</th><th>Método</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                ${state.payments.map((p) => `
                  <tr>
                    <td><strong>${esc(p.receipt_no)}</strong></td>
                    <td>${esc(p.fecha)}</td>
                    <td>${esc(p.student_name)}</td>
                    <td>${esc(p.concepto)}</td>
                    <td>${esc(p.metodo)}</td>
                    <td><strong>S/ ${Number(p.monto).toFixed(2)}</strong></td>
                    <td><span class="badge ${p.estado === 'VALIDADO' ? 'badge-ok' : (p.estado === 'RECHAZADO' ? 'badge-bad' : 'badge-warn')}">${esc(p.estado)}</span></td>
                    <td style="display:flex;gap:6px;">
                      ${p.estado === 'PENDIENTE_VALIDACION' ? `<button class="btn btn-sm btn-primary" onclick="validatePayment(${p.id}, 'VALIDADO')">Validar</button>` : ''}
                      <button class="btn btn-sm btn-outline" onclick="openReceipt80mm(${p.id})">Recibo 80mm</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (accountingSubtab === 'arqueo') {
      const methods = sum.byMethod || [];
      body.innerHTML = `
        <div class="card" style="padding:18px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Desglose por Método de Pago</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Método</th><th>Operaciones</th><th>Total Recaudado</th></tr></thead>
              <tbody>
                ${methods.length ? methods.map((m) => `<tr><td><strong>${esc(m.metodo)}</strong></td><td>${m.count}</td><td><strong>S/ ${Number(m.total).toFixed(2)}</strong></td></tr>`).join('') : `<tr><td colspan="3" style="color:var(--ink-soft);">Sin ingresos en el periodo.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (accountingSubtab === 'egresos') {
      body.innerHTML = `
        <div class="card" style="padding:16px;">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Categoría</th><th>Descripción</th><th>Método</th><th>Monto</th></tr></thead>
              <tbody>
                ${acc.expenses.length ? acc.expenses.map((e) => `<tr><td>${esc(e.fecha)}</td><td><span class="badge">${esc(e.categoria)}</span></td><td>${esc(e.descripcion)}</td><td>${esc(e.metodo)}</td><td><strong>S/ ${Number(e.monto).toFixed(2)}</strong></td></tr>`).join('') : `<tr><td colspan="5" style="color:var(--ink-soft);">Sin egresos registrados.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (accountingSubtab === 'morosidad') {
      const overdue = sum.overdueStudents || [];
      body.innerHTML = `
        <div class="grid-2">
          <div class="card" style="padding:16px;">
            <h3 style="margin:0 0 10px;font-size:15.5px;">Alumnos con Cuota Pendiente (${overdue.length})</h3>
            ${overdue.length ? overdue.map((s) => `<div style="padding:8px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;"><span><strong>${esc(s.full_name)}</strong> (${esc(s.estado_pago)})</span><button class="btn btn-sm btn-outline" onclick="openCommitmentModal(${s.id})">+ Compromiso</button></div>`).join('') : '<p style="color:var(--ink-soft);font-size:13px;">Todos los alumnos están al día.</p>'}
          </div>
          <div class="card" style="padding:16px;">
            <h3 style="margin:0 0 10px;font-size:15.5px;">Compromisos de Pago (${acc.commitments.length})</h3>
            ${acc.commitments.length ? acc.commitments.map((c) => `<div style="padding:8px 0;border-bottom:1px solid var(--border);"><strong>${esc(c.student_name)}</strong> · ${esc(c.fecha_compromiso)} · S/ ${c.monto_pendiente} <span class="badge ${c.estado === 'CUMPLIDO' ? 'badge-ok' : 'badge-warn'}">${esc(c.estado)}</span></div>`).join('') : '<p style="color:var(--ink-soft);font-size:13px;">Sin compromisos registrados.</p>'}
          </div>
        </div>
      `;
    } else if (accountingSubtab === 'planilla') {
      body.innerHTML = `
        <div class="card" style="padding:16px;">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Código</th><th>Docente</th><th>Sesiones</th><th>Horas Efectivas</th><th>Tarifa/Hora</th><th>Total a Pagar</th></tr></thead>
              <tbody>
                ${acc.payroll.map((r) => `<tr><td>${esc(r.teacher_code || '-')}</td><td><strong>${esc(r.full_name)}</strong></td><td>${r.sessions}</td><td>${r.total_hours} h</td><td>S/ ${r.hourly_rate}</td><td><strong>S/ ${Number(r.total_pagar).toFixed(2)}</strong></td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }
  }

  window.setAccountingSubtab = function (tab) {
    accountingSubtab = tab;
    renderPayments();
    safeIcons();
  };

  window.openReceipt80mm = function (paymentId) {
    const p = state.payments.find((x) => x.id === paymentId);
    if (!p) return;
    openModal(`Recibo Interno · ${p.receipt_no}`, `
      <div class="receipt-80mm" id="receiptPrintArea">
        <div style="text-align:center;border-bottom:1px dashed #9ca3af;padding-bottom:8px;margin-bottom:8px;">
          <strong>ACADEMIA MI LUCHA</strong><br>Sede Dunas · Manchay<br><strong>${esc(p.receipt_no)}</strong>
        </div>
        <div><strong>Fecha:</strong> ${esc(p.fecha)}</div>
        <div><strong>Alumno:</strong> ${esc(p.student_name)}</div>
        <div><strong>Concepto:</strong> ${esc(p.concepto)}</div>
        <div><strong>Método:</strong> ${esc(p.metodo)}</div>
        <div style="font-size:15px;margin-top:8px;border-top:1px dashed #9ca3af;padding-top:6px;"><strong>TOTAL: S/ ${Number(p.monto).toFixed(2)}</strong></div>
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:14px;" onclick="window.print()">Imprimir Recibo (80mm)</button>
    `);
  };

  window.openExpenseModal = function () {
    openModal('Registrar Egreso · Caja Chica', `
      <form id="expenseForm" style="display:grid;gap:10px;">
        <div class="grid-2">
          <div><label class="label">Categoría</label><select class="input" name="categoria"><option>Impresiones</option><option>Limpieza</option><option>Servicios</option><option>Movilidad</option><option>Materiales</option><option>Otros</option></select></div>
          <div><label class="label">Monto (S/)</label><input class="input" type="number" step="0.01" name="monto" required /></div>
        </div>
        <div><label class="label">Descripción</label><input class="input" name="descripcion" required /></div>
        <button type="submit" class="btn btn-primary">Guardar Egreso</button>
      </form>
    `, () => {
      document.getElementById('expenseForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        await apiFetch('/expenses', { method: 'POST', body: JSON.stringify(fd) });
        closeModal();
        showToast('Egreso registrado.');
        loadAndRenderTab();
      };
    });
  };

  window.openCommitmentModal = function (studentId) {
    openModal('Registrar Compromiso de Pago', `
      <form id="commitForm" style="display:grid;gap:10px;">
        <input type="hidden" name="studentId" value="${studentId}" />
        <div><label class="label">Fecha Compromiso</label><input class="input" type="date" name="fechaCompromiso" required /></div>
        <div><label class="label">Monto Pendiente (S/)</label><input class="input" type="number" name="montoPendiente" value="240" required /></div>
        <div><label class="label">Nota</label><input class="input" name="nota" /></div>
        <button type="submit" class="btn btn-primary">Guardar Compromiso</button>
      </form>
    `, () => {
      document.getElementById('commitForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        await apiFetch('/commitments', { method: 'POST', body: JSON.stringify(fd) });
        closeModal();
        showToast('Compromiso guardado.');
        loadAndRenderTab();
      };
    });
  };

  window.validatePayment = async function (id, estado) {
    try {
      await apiFetch(`/payments/${id}/validate`, { method: 'PUT', body: JSON.stringify({ estado }) });
      showToast('Pago validado correctamente.');
      loadAndRenderTab();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  window.openPaymentModal = function () {
    const isAlumno = effectiveRole() === 'alumno';
    openModal(isAlumno ? 'Reportar Pago Realizado' : 'Registrar Cobro en Caja', `
      <form id="paymentForm" style="display:grid;gap:10px;">
        ${!isAlumno ? `
          <div>
            <label class="label">Alumno</label>
            <select class="input" name="studentId" required>
              ${state.students.map((s) => `<option value="${s.id}">${esc(s.code)} — ${esc(s.full_name)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <div class="grid-2">
          <div><label class="label">Monto (S/)</label><input class="input" type="number" step="0.01" name="monto" value="240" required /></div>
          <div><label class="label">Método</label><select class="input" name="metodo"><option>Yape</option><option>Plin</option><option>BCP</option><option>Efectivo</option></select></div>
        </div>
        <div class="grid-2">
          <div><label class="label">Concepto</label><input class="input" name="concepto" value="Mensualidad" required /></div>
          <div><label class="label">N° Operación / Ref.</label><input class="input" name="referencia" placeholder="Ej. YP-123456" /></div>
        </div>
        <button type="submit" class="btn btn-primary">${isAlumno ? 'Enviar Reporte de Pago' : 'Emitir Boleta Interna'}</button>
      </form>
    `, () => {
      document.getElementById('paymentForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          const res = await apiFetch('/payments', { method: 'POST', body: JSON.stringify(fd) });
          closeModal();
          showToast(`Registrado: ${res.receiptNo}`);
          loadAndRenderTab();
        } catch (err) {
          showToast(err.message, true);
        }
      };
    });
  };

  function renderSimulacros() {
    const canAdd = ['admin_dccorp', 'direccion', 'profesor'].includes(effectiveRole());
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">Simulacros Semanales (${state.simulacros.length})</h2>
        ${canAdd ? `<button class="btn btn-primary btn-sm" onclick="openSimulacroModal()">+ Registrar Simulacro</button>` : ''}
      </div>
      <div class="card" style="padding:16px;">
        <div class="table-wrap">
          <table>
            <thead><tr><th>#</th><th>Fecha</th><th>Alumno</th><th>Título</th><th>Puntaje</th><th>Puesto</th><th>B / M / Bl</th></tr></thead>
            <tbody>
              ${state.simulacros.map((s) => `
                <tr>
                  <td>#${s.numero}</td>
                  <td>${esc(s.fecha)}</td>
                  <td><strong>${esc(s.student_name)}</strong></td>
                  <td>${esc(s.titulo)}</td>
                  <td><strong>${s.puntaje} pts</strong></td>
                  <td>${s.puesto ? `#${s.puesto}` : '-'}</td>
                  <td>${s.buenas} / ${s.malas} / ${s.blanco}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.openSimulacroModal = function () {
    openModal('Registrar Resultado de Simulacro', `
      <form id="simForm" style="display:grid;gap:10px;">
        <div><label class="label">Alumno</label>
          <select class="input" name="studentId" required>
            ${state.students.map((s) => `<option value="${s.id}">${esc(s.code)} — ${esc(s.full_name)}</option>`).join('')}
          </select>
        </div>
        <div class="grid-2">
          <div><label class="label">N° Simulacro</label><input class="input" type="number" name="numero" value="1" required /></div>
          <div><label class="label">Puntaje</label><input class="input" type="number" step="0.01" name="puntaje" value="1200" required /></div>
        </div>
        <div class="grid-3">
          <div><label class="label">Buenas</label><input class="input" type="number" name="buenas" value="60" /></div>
          <div><label class="label">Malas</label><input class="input" type="number" name="malas" value="20" /></div>
          <div><label class="label">Puesto</label><input class="input" type="number" name="puesto" value="1" /></div>
        </div>
        <button type="submit" class="btn btn-primary">Guardar Nota</button>
      </form>
    `, () => {
      document.getElementById('simForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          await apiFetch('/simulacros', { method: 'POST', body: JSON.stringify(fd) });
          closeModal();
          showToast('Simulacro registrado.');
          loadAndRenderTab();
        } catch (err) {
          showToast(err.message, true);
        }
      };
    });
  };

  function renderCommunications() {
    const canAdd = ['admin_dccorp', 'direccion', 'coordinadora'].includes(effectiveRole());
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">Comunicados Sede Dunas</h2>
        ${canAdd ? `<button class="btn btn-primary btn-sm" onclick="openCommModal()">+ Nuevo Comunicado</button>` : ''}
      </div>
      <div style="display:grid;gap:12px;">
        ${state.communications.length ? state.communications.map((c) => `
          <div class="card" style="padding:16px;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <strong>${esc(c.titulo)}</strong>
              <span class="badge badge-ok">${esc(c.destino)}</span>
            </div>
            <p style="margin:8px 0 6px;color:var(--ink-muted);font-size:14px;">${esc(c.mensaje)}</p>
            <span style="font-size:11.5px;color:var(--ink-soft);">Publicado por ${esc(c.autor)} · ${esc(c.canal)}</span>
          </div>
        `).join('') : `<div class="card" style="padding:20px;color:var(--ink-soft);">No hay comunicados publicados aún.</div>`}
      </div>
    `;
  }

  window.openCommModal = function () {
    openModal('Publicar Comunicado', `
      <form id="commForm" style="display:grid;gap:10px;">
        <div><label class="label">Título</label><input class="input" name="titulo" required /></div>
        <div><label class="label">Destino</label><select class="input" name="destino"><option>Todos</option><option>Apoderados</option><option>Alumnos</option><option>Docentes</option></select></div>
        <div><label class="label">Mensaje</label><textarea class="input" name="mensaje" rows="4" required></textarea></div>
        <button type="submit" class="btn btn-primary">Publicar</button>
      </form>
    `, () => {
      document.getElementById('commForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          await apiFetch('/communications', { method: 'POST', body: JSON.stringify(fd) });
          closeModal();
          showToast('Comunicado publicado.');
          loadAndRenderTab();
        } catch (err) {
          showToast(err.message, true);
        }
      };
    });
  };

  function renderMaterials() {
    const canAdd = ['admin_dccorp', 'direccion', 'profesor', 'coordinadora'].includes(effectiveRole());
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">Materiales de Estudio</h2>
        ${canAdd ? `<button class="btn btn-primary btn-sm" onclick="openMaterialModal()">+ Subir Material</button>` : ''}
      </div>
      <div class="grid-2">
        ${state.materials.length ? state.materials.map((m) => `
          <div class="card" style="padding:16px;">
            <span class="badge badge-ok">${esc(m.curso)} · ${esc(m.ciclo)}</span>
            <h3 style="margin:8px 0 4px;font-size:15.5px;">${esc(m.titulo)}</h3>
            <p style="margin:0 0 10px;font-size:12px;color:var(--ink-soft);">${esc(m.tipo)} · Por ${esc(m.autor)}</p>
            <a href="${esc(m.url_o_archivo)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">Abrir Material</a>
          </div>
        `).join('') : `<div class="card" style="padding:20px;color:var(--ink-soft);">No hay materiales cargados aún.</div>`}
      </div>
    `;
  }

  window.openMaterialModal = function () {
    openModal('Publicar Material de Clase', `
      <form id="matForm" style="display:grid;gap:10px;">
        <div class="grid-2">
          <div><label class="label">Curso</label><input class="input" name="curso" placeholder="Álgebra" required /></div>
          <div><label class="label">Ciclo</label><select class="input" name="ciclo"><option>Anual San Marcos</option><option>Semestral UNI</option><option>Repaso</option><option>Escolar</option></select></div>
        </div>
        <div><label class="label">Título</label><input class="input" name="titulo" required /></div>
        <div><label class="label">Enlace PDF / Drive / Video</label><input class="input" name="urlOArchivo" placeholder="https://..." required /></div>
        <button type="submit" class="btn btn-primary">Publicar Material</button>
      </form>
    `, () => {
      document.getElementById('matForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          await apiFetch('/materials', { method: 'POST', body: JSON.stringify(fd) });
          closeModal();
          showToast('Material publicado.');
          loadAndRenderTab();
        } catch (err) {
          showToast(err.message, true);
        }
      };
    });
  };

  function renderJustifications() {
    const canReview = ['admin_dccorp', 'direccion', 'coordinadora'].includes(effectiveRole());
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">Justificaciones de Inasistencia</h2>
        <button class="btn btn-primary btn-sm" onclick="openJustModal()">+ Nueva Justificación</button>
      </div>
      <div class="card" style="padding:16px;">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Fecha Falta</th><th>Alumno</th><th>Motivo</th><th>Estado</th>${canReview ? '<th>Acción</th>' : ''}</tr></thead>
            <tbody>
              ${state.justifications.map((j) => `
                <tr>
                  <td>${esc(j.fecha_falta)}</td>
                  <td><strong>${esc(j.student_name)}</strong></td>
                  <td>${esc(j.motivo)}</td>
                  <td><span class="badge ${j.estado === 'APROBADA' ? 'badge-ok' : (j.estado === 'RECHAZADA' ? 'badge-bad' : 'badge-warn')}">${esc(j.estado)}</span></td>
                  ${canReview ? `<td>${j.estado === 'PENDIENTE' ? `<button class="btn btn-sm btn-primary" onclick="reviewJust(${j.id}, 'APROBADA')">Aprobar</button>` : '-'}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.reviewJust = async function (id, estado) {
    await apiFetch(`/justifications/${id}`, { method: 'PUT', body: JSON.stringify({ estado }) });
    showToast(`Justificación ${estado.toLowerCase()}.`);
    loadAndRenderTab();
  };

  window.openJustModal = function () {
    const isAlumno = effectiveRole() === 'alumno';
    openModal('Registrar Justificación', `
      <form id="justForm" style="display:grid;gap:10px;">
        ${!isAlumno ? `
          <div><label class="label">Alumno</label>
            <select class="input" name="studentId" required>
              ${state.students.map((s) => `<option value="${s.id}">${esc(s.code)} — ${esc(s.full_name)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
        <div><label class="label">Fecha de Falta</label><input class="input" type="date" name="fechaFalta" required /></div>
        <div><label class="label">Motivo</label><textarea class="input" name="motivo" rows="3" required></textarea></div>
        <button type="submit" class="btn btn-primary">Enviar Justificación</button>
      </form>
    `, () => {
      document.getElementById('justForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        await apiFetch('/justifications', { method: 'POST', body: JSON.stringify(fd) });
        closeModal();
        showToast('Justificación enviada.');
        loadAndRenderTab();
      };
    });
  };

  function renderUsers() {
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">Usuarios del Piloto Sede Dunas (${state.users.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="openNewUserModal()">+ Nuevo Usuario</button>
      </div>
      <div class="card" style="padding:16px;">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Usuario</th><th>Nombre Completo</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              ${state.users.map((u) => `
                <tr>
                  <td><strong>${esc(u.username)}</strong></td>
                  <td>${esc(u.full_name)}</td>
                  <td><span class="badge">${esc(u.role)}</span></td>
                  <td><span class="badge ${u.active ? 'badge-ok' : 'badge-bad'}">${u.active ? 'Activo' : 'Inactivo'}</span></td>
                  <td>
                    <button class="btn btn-outline btn-sm" onclick="toggleUserActive(${u.id}, ${u.active ? 0 : 1})">${u.active ? 'Desactivar' : 'Activar'}</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.toggleUserActive = async function (id, active) {
    try {
      await apiFetch(`/users/${id}`, { method: 'PUT', body: JSON.stringify({ active }) });
      showToast('Estado de usuario actualizado.');
      loadAndRenderTab();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  window.openNewUserModal = function () {
    openModal('Crear Usuario · Sede Dunas', `
      <form id="newUserForm" style="display:grid;gap:10px;">
        <div><label class="label">Usuario</label><input class="input" name="username" required /></div>
        <div><label class="label">Nombre Completo</label><input class="input" name="fullName" required /></div>
        <div><label class="label">Rol</label>
          <select class="input" name="role">
            <option value="coordinadora">Coordinadora de Puerta</option>
            <option value="contabilidad">Contabilidad / Caja</option>
            <option value="profesor">Docente</option>
            <option value="direccion">Dirección</option>
          </select>
        </div>
        <div><label class="label">Contraseña Inicial</label><input class="input" type="password" name="password" required /></div>
        <button type="submit" class="btn btn-primary">Crear Cuenta</button>
      </form>
    `, () => {
      document.getElementById('newUserForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          await apiFetch('/users', { method: 'POST', body: JSON.stringify(fd) });
          closeModal();
          showToast('Usuario creado.');
          loadAndRenderTab();
        } catch (err) {
          showToast(err.message, true);
        }
      };
    });
  };

  function renderLicense() {
    const p = state.pilot || {};
    const waOn = Boolean(state.whatsappAddonEnabled);
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:grid;gap:18px;max-width:620px;">
        <div class="card" style="padding:24px;">
          <h2 style="margin:0 0 8px;font-size:20px;">Control de Licencia Piloto · Sede Dunas</h2>
          <p style="margin:0 0 16px;color:var(--ink-muted);font-size:14px;">
            Fecha límite del piloto: <strong>${esc(p.expiresAt || '2026-12-31 23:59:59')}</strong> (America/Lima)<br>
            Estado comercial: <strong>${p.licenseActive ? 'LICENCIA COMERCIAL ACTIVA' : 'MODO PILOTO (Expira 31 Dic 2026)'}</strong>
          </p>
          <button class="btn ${p.licenseActive ? 'btn-outline' : 'btn-primary'}" onclick="toggleCommercialLicense(${p.licenseActive ? 'false' : 'true'})">
            ${p.licenseActive ? 'Volver a Modo Piloto' : 'Activar Licencia Comercial (license_active = 1)'}
          </button>
        </div>

        <div class="card" style="padding:24px;">
          <h2 style="margin:0 0 8px;font-size:18px;">Módulo Add-on: Bot de WhatsApp Virtualizado</h2>
          <p style="margin:0 0 14px;color:var(--ink-muted);font-size:14px;">
            Estado actual en Sede Dunas: <span class="badge ${waOn ? 'badge-ok' : 'badge-warn'}">${waOn ? 'ACTIVO (Desbloqueado)' : 'INACTIVO (Vista Previa Comercial)'}</span>
          </p>
          <button class="btn ${waOn ? 'btn-outline' : 'btn-primary'}" onclick="toggleWhatsappAddon(${waOn ? 'false' : 'true'})">
            ${waOn ? 'Desactivar Módulo WhatsApp Bot' : 'Activar Módulo Add-on WhatsApp Bot para Sede Dunas'}
          </button>
        </div>
      </div>
    `;
  }

  window.toggleWhatsappAddon = async function (enabled) {
    const res = await apiFetch('/settings/whatsapp-toggle', { method: 'POST', body: JSON.stringify({ enabled }) });
    state.whatsappAddonEnabled = res.whatsappAddonEnabled;
    showToast(enabled ? 'Módulo WhatsApp Bot ACTIVADO para Sede Dunas.' : 'Módulo WhatsApp Bot desactivado.');
    renderLicense();
  };

  window.toggleCommercialLicense = async function (activate) {
    const res = await apiFetch('/license', { method: 'PUT', body: JSON.stringify({ licenseActive: activate }) });
    state.pilot = res.pilot;
    showToast(activate ? 'Licencia comercial activada.' : 'Modo piloto restaurado.');
    renderLicense();
  };

  function renderCarne3D() {
    const s = state.student || { code: state.user.username, dni: '-', full_name: state.user.fullName, ciclo: 'Anual San Marcos', aula: 'Aula 301', turno: 'Mañana' };
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="max-width:460px;margin:0 auto;">
        <h2 style="margin:0 0 14px;font-size:20px;text-align:center;">Mi Carné Digital 3D · Sede Dunas</h2>
        <div class="carne-card carne-card-3d" style="padding:22px;border-radius:20px;border:1px solid var(--border);background:#fff;box-shadow:var(--shadow-lg);text-align:center;">
          <div style="display:flex;align-items:center;justify-content:center;gap:10px;margin-bottom:14px;">
            <img src="./logo.jpg?v=20261209a" alt="Mi Lucha" style="width:42px;height:42px;border-radius:999px;border:1px solid var(--border);" />
            <div style="text-align:left;">
              <strong style="display:block;font-size:14px;">ACADEMIA MI LUCHA</strong>
              <span style="font-size:11.5px;color:var(--ink-soft);">Sede Dunas · Manchay</span>
            </div>
          </div>
          <h3 style="margin:0 0 4px;font-size:18px;">${esc(s.full_name)}</h3>
          <p style="margin:0 0 14px;font-size:13px;color:var(--ink-soft);">${esc(s.code)} · DNI ${esc(s.dni)}<br>${esc(s.ciclo)} · ${esc(s.aula)}</p>
          <div id="carneQrBox" style="display:inline-block;padding:10px;border:1px solid var(--border);border-radius:12px;background:#fff;margin-bottom:12px;"></div>
          <div class="barcode-svg-wrap">${renderBarcodeSvg(s.code)}</div>
        </div>
      </div>
    `;
    const box = document.getElementById('carneQrBox');
    if (box && window.QRCode) {
      new window.QRCode(box, { text: `MILUCHA|${s.code}|${s.dni}`, width: 136, height: 136 });
    }
  }

  window.openTopChat = async function () {
    const res = await apiFetch('/chat?channel=general');
    const msgs = res.messages || [];
    openModal('Chat Interno · Sede Dunas', `
      <div id="chatMessagesBox" style="max-height:260px;overflow-y:auto;display:grid;gap:8px;margin-bottom:12px;padding:8px;background:var(--surface);border-radius:12px;border:1px solid var(--border);">
        ${msgs.length ? msgs.map((m) => `
          <div style="font-size:13px;">
            <strong>${esc(m.sender_name)}</strong> <span style="font-size:11px;color:var(--ink-soft);">(${esc(m.sender_role)})</span>: ${esc(m.message)}
          </div>
        `).join('') : '<span style="font-size:12px;color:var(--ink-soft);">Sin mensajes aún.</span>'}
      </div>
      <form id="chatSendForm" style="display:flex;gap:8px;">
        <input id="chatInput" class="input" placeholder="Escribir mensaje..." required />
        <button type="submit" class="btn btn-primary btn-sm">Enviar</button>
      </form>
    `, () => {
      document.getElementById('chatSendForm').onsubmit = async (e) => {
        e.preventDefault();
        const msg = document.getElementById('chatInput').value.trim();
        if (!msg) return;
        await apiFetch('/chat', { method: 'POST', body: JSON.stringify({ channel: 'general', message: msg }) });
        window.openTopChat();
      };
    });
  };

  function openModal(title, bodyHtml, onMount) {
    stopAllCameras();
    const root = document.getElementById('modalRoot');
    root.style.display = 'flex';
    root.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(10,10,10,0.45);display:flex;align-items:center;justify-content:center;padding:18px;';
    root.innerHTML = `
      <div class="card" style="max-width:520px;width:100%;padding:22px;box-shadow:var(--shadow-lg);max-height:90vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;font-size:17px;">${esc(title)}</h3>
          <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕</button>
        </div>
        ${bodyHtml}
      </div>
    `;
    if (typeof onMount === 'function') onMount();
    safeIcons();
  }

  window.closeModal = function () {
    const root = document.getElementById('modalRoot');
    root.style.display = 'none';
    root.innerHTML = '';
  };

  // ==========================================================================
  // MODULE 1: TEACHER ATTENDANCE
  // ==========================================================================
  function renderTeacherAttendance(data) {
    const role = effectiveRole();
    const isProf = role === 'profesor';
    const records = data.records || [];
    const teachers = data.teachers || [];
    const main = document.getElementById('appMain');

    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0;font-size:20px;">${isProf ? 'Mi Asistencia a Aula · Sede Dunas' : 'Asistencia Docente del Día'}</h2>
          <span style="font-size:13px;color:var(--ink-soft);">Fecha: ${esc(data.fecha)} · Conectado a Planilla Contable</span>
        </div>
        ${isProf ? `
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="teacherCheckInWithGps()">Marcar Ingreso a Aula</button>
            <button class="btn btn-outline btn-sm" onclick="openTeacherCheckoutModal()">Marcar Salida + Tema Dictado</button>
          </div>
        ` : ''}
      </div>

      ${!isProf ? `
        <div class="card" style="padding:16px;margin-bottom:16px;">
          <h3 style="margin:0 0 10px;font-size:15.5px;">Marcación Rápida en 1 Clic</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Código</th><th>Docente</th><th>Curso / Aula</th><th>Horario</th><th>Acción Rápida</th></tr></thead>
              <tbody>
                ${teachers.map((t) => `
                  <tr>
                    <td><strong>${esc(t.teacher_code || 'DOC-001')}</strong></td>
                    <td>${esc(t.full_name)}</td>
                    <td>${esc(t.course || 'General')} · ${esc(t.aula || 'Aula 301')}</td>
                    <td>${esc(t.start_time || '08:00')} - ${esc(t.end_time || '10:00')}</td>
                    <td style="display:flex;gap:6px;flex-wrap:wrap;">
                      <button class="btn btn-sm btn-primary" onclick="quickTeacherMark(${t.id}, 'Puntual')">Puntual</button>
                      <button class="btn btn-sm btn-outline" onclick="quickTeacherMark(${t.id}, 'Tardanza')">Tardanza</button>
                      <button class="btn btn-sm btn-outline" onclick="quickTeacherMark(${t.id}, 'Reemplazo')">Reemplazo</button>
                      <button class="btn btn-sm btn-outline" onclick="quickTeacherMark(${t.id}, 'Falta')">Falta</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}

      <div class="card" style="padding:16px;">
        <h3 style="margin:0 0 10px;font-size:15.5px;">Registros de Hoy</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Docente</th><th>Ingreso</th><th>Salida</th><th>Tema Dictado</th><th>Tardanza</th><th>Horas Efec.</th><th>Estado</th></tr></thead>
            <tbody>
              ${records.length ? records.map((r) => `
                <tr>
                  <td><strong>${esc(r.teacher_name)}</strong><br><span style="font-size:11px;color:var(--ink-soft);">${esc(r.teacher_code)}</span></td>
                  <td>${esc(r.check_in || '-')}</td>
                  <td>${esc(r.check_out || '-')}</td>
                  <td>${esc(r.topic || '-')}</td>
                  <td>${r.late_minutes || 0} min</td>
                  <td><strong>${r.effective_hours || 0} h</strong></td>
                  <td><span class="badge ${r.status === 'Puntual' ? 'badge-ok' : 'badge-warn'}">${esc(r.status)}</span></td>
                </tr>
              `).join('') : `<tr><td colspan="7" style="color:var(--ink-soft);">Sin marcaciones docentes hoy.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.teacherCheckInWithGps = function () {
    const send = async (lat, lng) => {
      try {
        const res = await apiFetch('/teacher-attendance/checkin', { method: 'POST', body: JSON.stringify({ lat, lng }) });
        showToast(`Ingreso registrado (${res.checkIn}) · ${res.status}${res.gpsDistance !== null ? ` · ${res.gpsDistance}m de Sede Dunas` : ''}`);
        loadAndRenderTab();
      } catch (err) {
        showToast(err.message, true);
      }
    };
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => send(pos.coords.latitude, pos.coords.longitude),
        () => send(undefined, undefined),
        { timeout: 3500 }
      );
    } else {
      send(undefined, undefined);
    }
  };

  window.openTeacherCheckoutModal = function () {
    openModal('Marcar Salida y Tema Dictado', `
      <form id="tCheckoutForm" style="display:grid;gap:10px;">
        <div><label class="label">Tema Dictado en Clase</label><input class="input" name="topic" placeholder="Ej. Polinomios y Factorización" required /></div>
        <button type="submit" class="btn btn-primary">Cerrar Sesión de Clase</button>
      </form>
    `, () => {
      document.getElementById('tCheckoutForm').onsubmit = async (e) => {
        e.preventDefault();
        const topic = new FormData(e.target).get('topic');
        try {
          const res = await apiFetch('/teacher-attendance/checkout', { method: 'POST', body: JSON.stringify({ topic }) });
          closeModal();
          showToast(`Salida registrada (${res.checkOut}) · ${res.effectiveHours} h efectivas`);
          loadAndRenderTab();
        } catch (err) {
          showToast(err.message, true);
        }
      };
    });
  };

  window.quickTeacherMark = async function (userId, status) {
    try {
      await apiFetch('/teacher-attendance/quick', { method: 'POST', body: JSON.stringify({ userId, status }) });
      showToast(`Docente marcado como ${status}.`);
      loadAndRenderTab();
    } catch (err) {
      showToast(err.message, true);
    }
  };

  // ==========================================================================
  // MODULE 2: VIRTUALIZED WHATSAPP BOT
  // ==========================================================================
  function renderWhatsappBot(data) {
    const enabled = Boolean(data.enabled);
    const templates = data.templates || [];
    const queue = data.queue || [];
    const main = document.getElementById('appMain');

    main.innerHTML = `
      <div style="margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">WhatsApp Bot & Automatización · Sede Dunas</h2>
        <span style="font-size:13px;color:var(--ink-soft);">Instancia Virtualizada DC Corp sin costo de API Meta</span>
      </div>

      ${!enabled ? `
        <div class="wa-lock-banner">
          <div>
            <strong>Módulo Premium Inactivo</strong> — Solicite a <strong>DC Corp (+51 992 507 489)</strong> la activación de su instancia dedicada de WhatsApp ilimitado para esta sede.
          </div>
          <a href="https://wa.me/51992507489?text=Hola%20DC%20Corp%2C%20deseamos%20activar%20el%20Bot%20de%20WhatsApp%20para%20Sede%20Dunas." target="_blank" rel="noopener" class="btn btn-sm btn-primary">Solicitar Activación</a>
        </div>
      ` : ''}

      <div class="grid-2">
        <div class="card" style="padding:18px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Plantillas Automáticas (${templates.length})</h3>
          <div style="display:grid;gap:10px;">
            ${templates.map((t) => `
              <div style="padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--surface);">
                <strong style="display:block;font-size:13.5px;margin-bottom:4px;">${esc(t.name)}</strong>
                <p style="margin:0;font-size:12.5px;color:var(--ink-muted);">${esc(t.body)}</p>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card" style="padding:18px;">
          <h3 style="margin:0 0 12px;font-size:16px;">${enabled ? 'Cola de Envíos Reales' : 'Simulador Local (Demo 1 Mensaje)'}</h3>
          ${!enabled ? `
            <div style="display:grid;gap:10px;">
              <input id="waDemoPhone" class="input" placeholder="987654321" value="921876543" />
              <textarea id="waDemoMsg" class="input" rows="3">🦉 *Academia MI LUCHA - Sede Dunas*: Estimada Carmen, Daniela Vásquez registró ingreso PUNTUAL a las 07:41.</textarea>
              <button class="btn btn-outline" onclick="runWaDemoSim()">Simular Vista Previa</button>
              <div id="waDemoOut"></div>
            </div>
          ` : `
            <div class="table-wrap">
              <table>
                <thead><tr><th>Destino</th><th>Tipo</th><th>Estado</th></tr></thead>
                <tbody>
                  ${queue.length ? queue.map((q) => `<tr><td>${esc(q.recipient_name)} (${esc(q.phone)})</td><td>${esc(q.type)}</td><td><span class="badge badge-ok">${esc(q.status)}</span></td></tr>`).join('') : `<tr><td colspan="3" style="color:var(--ink-soft);">Cola vacía.</td></tr>`}
                </tbody>
              </table>
            </div>
          `}
        </div>
      </div>
    `;
  }

  window.runWaDemoSim = function () {
    const phone = document.getElementById('waDemoPhone').value;
    const msg = document.getElementById('waDemoMsg').value;
    document.getElementById('waDemoOut').innerHTML = `
      <div style="padding:10px;border-radius:10px;background:var(--emerald-bg);color:var(--emerald-ink);font-size:12.5px;">
        <strong>Vista previa generada para ${esc(phone)}:</strong><br>${esc(msg)}
      </div>
    `;
  };

  // ==========================================================================
  // MODULE 3: STUDENT EVOLUTION KPIs & ANALYTICS
  // ==========================================================================
  function renderStudentAnalytics(data) {
    const s = data.student || {};
    const delta = Number(data.scoreDelta || 0);
    const main = document.getElementById('appMain');

    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <div>
          <h2 style="margin:0;font-size:20px;">Mi Evolución y KPIs · ${esc(s.full_name || '')}</h2>
          <span style="font-size:13px;color:var(--ink-soft);">Meta: <strong>${esc(s.target_career || 'Medicina Humana UNMSM')}</strong> (${s.target_score || 1550} pts)</span>
        </div>
      </div>

      <div class="grid-3" style="margin-bottom:16px;">
        <div class="card" style="padding:16px;">
          <span class="label">Último Simulacro</span>
          <strong style="font-size:26px;display:block;">${data.lastScore || 0} pts</strong>
          <span style="font-size:12px;color:${delta >= 0 ? 'var(--emerald-ink)' : 'var(--rose-ink)'};">${delta >= 0 ? `+${delta} pts ▲` : `${delta} pts ▼`} vs anterior</span>
        </div>
        <div class="card" style="padding:16px;">
          <span class="label">Ranking Sede Dunas</span>
          <strong style="font-size:26px;display:block;">#${data.rankSede || 1} <span style="font-size:14px;color:var(--ink-soft);">/ ${data.totalSede || 1}</span></strong>
          <span style="font-size:12px;color:var(--ink-soft);">Aula ${esc(s.aula || '')}</span>
        </div>
        <div class="card" style="padding:16px;">
          <span class="label">Asistencia y Racha</span>
          <strong style="font-size:26px;display:block;">${data.attendancePct || 100}%</strong>
          <span style="font-size:12px;color:var(--emerald-ink);">Racha puntual: ${data.punctualStreak || 0} días</span>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;">
        <div class="card" style="padding:18px;">
          <h3 style="margin:0 0 10px;font-size:16px;">Curva de Evolución vs Promedio Aula</h3>
          <canvas id="studentCurveChart" height="190"></canvas>
        </div>
        <div class="card" style="padding:18px;">
          <h3 style="margin:0 0 10px;font-size:16px;">Diagnóstico por Curso</h3>
          <div style="margin-bottom:12px;">
            <span class="label">2 Cursos Más Fuertes</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${(data.strongestCourses || []).map((c) => `<span class="badge badge-ok">${esc(c.course)}: ${c.avg} aciertos</span>`).join('') || '<span style="font-size:12px;color:var(--ink-soft);">Sin datos aún</span>'}
            </div>
          </div>
          <div style="margin-bottom:16px;">
            <span class="label">2 Cursos a Reforzar</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${(data.weakestCourses || []).map((c) => `<span class="badge badge-warn">${esc(c.course)}: ${c.avg} aciertos</span>`).join('') || '<span style="font-size:12px;color:var(--ink-soft);">Sin datos aún</span>'}
            </div>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:12px;">
            <span class="label">Calculadora de Aciertos hacia tu Meta</span>
            <p style="margin:4px 0 0;font-size:13px;color:var(--ink-muted);">
              Te faltan <strong>${Math.max(0, Number(s.target_score || 1550) - Number(data.lastScore || 0)).toFixed(1)} pts</strong> (aprox. <strong>${Math.ceil(Math.max(0, Number(s.target_score || 1550) - Number(data.lastScore || 0)) / 20)} preguntas buenas adicionales</strong>).
            </p>
          </div>
        </div>
      </div>
    `;

    const ctx = document.getElementById('studentCurveChart');
    if (ctx && window.Chart) {
      if (state.chartInstance) state.chartInstance.destroy();
      const curve = data.simulacroCurve || [];
      state.chartInstance = new window.Chart(ctx, {
        type: 'line',
        data: {
          labels: curve.map((c) => `Sim #${c.numero}`),
          datasets: [
            { label: 'Mi Puntaje', data: curve.map((c) => c.puntaje), borderColor: '#0a0a0a', tension: 0.3 },
            { label: 'Promedio Aula', data: curve.map((c) => c.aulaAvg), borderColor: '#71717a', borderDash: [5, 5], tension: 0.3 }
          ]
        }
      });
    }
  }
  // Login form handler
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = document.getElementById('loginError');
    errBox.style.display = 'none';
    const username = document.getElementById('loginUser').value.trim();
    const password = document.getElementById('loginPass').value;
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      setToken(res.token);
      state.user = res.user;
      state.student = res.student;
      state.pilot = res.pilot;
      renderShell();
      await loadAndRenderTab();
    } catch (err) {
      if (err.code === 'PILOT_EXPIRED') return;
      errBox.textContent = err.message;
      errBox.style.display = 'block';
    }
  });

  // Boot: restore session if token exists
  (async function boot() {
    safeIcons();
    window.updateOfflineBadge();
    if (!getToken()) {
      try {
        const st = await apiFetch('/status');
        if (st.pilot && st.pilot.isExpired) {
          window.showExpiredLockout(st.pilot);
        }
      } catch {
        // ignore
      }
      return;
    }
    try {
      const me = await apiFetch('/auth/me');
      state.user = me.user;
      state.student = me.student;
      state.pilot = me.pilot;
      renderShell();
      await loadAndRenderTab();
    } catch {
      setToken('');
    }
  })();
})();
