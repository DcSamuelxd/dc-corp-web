(function () {
  const {
    apiFetch,
    setToken,
    getToken,
    getOfflineQueue,
    enqueueOfflineAttendance,
    syncOfflineQueue,
    renderBarcodeSvg,
    safeIcons
  } = window.MiluchaAPI;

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
      { id: 'payments', label: 'Cobranzas', icon: 'wallet' },
      { id: 'license', label: 'Licencia Piloto', icon: 'shield-check' }
    ],
    direccion: [
      { id: 'dashboard', label: 'Dirección Sede Dunas', icon: 'layout-dashboard' },
      { id: 'students', label: 'Alumnos e Importación', icon: 'graduation-cap' },
      { id: 'attendance', label: 'Asistencias', icon: 'calendar-check' },
      { id: 'simulacros', label: 'Simulacros', icon: 'trending-up' },
      { id: 'communications', label: 'Comunicados', icon: 'megaphone' },
      { id: 'justifications', label: 'Justificaciones', icon: 'file-check' },
      { id: 'users', label: 'Personal', icon: 'users' }
    ],
    contabilidad: [
      { id: 'payments', label: 'Caja y Cobranzas', icon: 'wallet' },
      { id: 'students', label: 'Estado de Alumnos', icon: 'graduation-cap' },
      { id: 'dashboard', label: 'Resumen Sede Dunas', icon: 'bar-chart-3' }
    ],
    coordinadora: [
      { id: 'scanner', label: 'Puerta USB/QR', icon: 'scan-barcode' },
      { id: 'attendance', label: 'Asistencia Hoy', icon: 'calendar-check' },
      { id: 'justifications', label: 'Justificaciones', icon: 'file-check' },
      { id: 'communications', label: 'Comunicados', icon: 'megaphone' }
    ],
    profesor: [
      { id: 'materials', label: 'Materiales de Clase', icon: 'book-open' },
      { id: 'simulacros', label: 'Notas Simulacros', icon: 'trending-up' },
      { id: 'students', label: 'Lista de Alumnos', icon: 'users' }
    ],
    alumno: [
      { id: 'carne', label: 'Mi Carné 3D', icon: 'qr-code' },
      { id: 'attendance', label: 'Mis Asistencias', icon: 'calendar-check' },
      { id: 'simulacros', label: 'Mis Simulacros', icon: 'trending-up' },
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
    state.previewRole = role === 'admin_dccorp' ? null : role;
    const tabs = ROLE_TABS[effectiveRole()] || [];
    state.activeTab = tabs[0] ? tabs[0].id : 'dashboard';
    renderShell();
    loadAndRenderTab();
  };

  window.logout = async function () {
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
        const dash = await apiFetch('/dashboard');
        state.attendance = dash.recentAttendance || [];
        renderScanner();
      } else if (tab === 'attendance') {
        const res = await apiFetch('/attendance');
        state.attendance = res.attendance || [];
        renderAttendance();
      } else if (tab === 'payments') {
        const [payRes, stRes] = await Promise.all([apiFetch('/payments'), apiFetch('/students')]);
        state.payments = payRes.payments || [];
        state.students = stRes.students || [];
        renderPayments();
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
        renderLicense();
      } else if (tab === 'carne') {
        renderCarne3D();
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
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
        <div>
          <h2 style="margin:0;font-size:20px;">Panel Operativo · Sede Dunas (Manchay)</h2>
          <span style="font-size:13px;color:var(--ink-soft);">Datos en tiempo real · Fecha Lima: ${esc(d.limaDate || '')}</span>
        </div>
        ${renderExportButtons()}
      </div>

      <div class="grid-3" style="margin-bottom:18px;">
        <div class="card" style="padding:18px;">
          <span class="label">Alumnos Activos (Sede Dunas)</span>
          <strong style="font-size:28px;display:block;">${d.totalStudents || 0}</strong>
          <span style="font-size:12px;color:var(--ink-soft);">Base real SQLite</span>
        </div>
        <div class="card" style="padding:18px;">
          <span class="label">Asistencia Hoy</span>
          <strong style="font-size:28px;display:block;">${d.attendanceToday || 0}</strong>
          <span style="font-size:12px;color:var(--emerald-ink);">${d.puntualToday || 0} puntuales · ${d.tardanzaToday || 0} tardanzas</span>
        </div>
        <div class="card" style="padding:18px;">
          <span class="label">Recaudación del Mes</span>
          <strong style="font-size:28px;display:block;">S/ ${Number(d.collectionMonth || 0).toFixed(2)}</strong>
          <span style="font-size:12px;color:var(--amber-ink);">${d.pendingPayments || 0} pagos por validar</span>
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
          ${canEdit ? `<button class="btn btn-primary btn-sm" onclick="openNewStudentModal()"><i data-lucide="user-plus" style="width:14px;height:14px;"></i> Nuevo Alumno</button>` : ''}
          ${['admin_dccorp', 'direccion'].includes(effectiveRole()) ? `<button class="btn btn-outline btn-sm" onclick="openImportStudentsModal()"><i data-lucide="file-spreadsheet" style="width:14px;height:14px;"></i> Importar Excel/CSV</button>` : ''}
          ${renderExportButtons()}
        </div>
      </div>

      <div class="card" style="padding:16px;">
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Código</th><th>DNI</th><th>Apellidos y Nombres</th><th>Ciclo / Aula</th><th>Apoderado / WhatsApp</th><th>Pensión</th><th>Estado</th></tr>
            </thead>
            <tbody>
              ${state.students.map((s) => `
                <tr>
                  <td><strong>${esc(s.code)}</strong></td>
                  <td>${esc(s.dni)}</td>
                  <td>${esc(s.full_name)}</td>
                  <td>${esc(s.ciclo)}<br><span style="font-size:11.5px;color:var(--ink-soft);">${esc(s.aula)} · ${esc(s.turno)}</span></td>
                  <td>${esc(s.apoderado || '-')}<br><span style="font-size:11.5px;color:var(--ink-soft);">${esc(s.whatsapp_apoderado || '-')}</span></td>
                  <td>S/ ${Number(s.mensualidad || 0).toFixed(0)} ${s.beca_pct > 0 ? `<span class="badge badge-ok">-${s.beca_pct}%</span>` : ''}</td>
                  <td><span class="badge ${s.estado_pago === 'Al día' ? 'badge-ok' : 'badge-warn'}">${esc(s.estado_pago)}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.openNewStudentModal = function () {
    openModal('Registrar Alumno · Sede Dunas', `
      <form id="newStudentForm" style="display:grid;gap:10px;">
        <div class="grid-2">
          <div><label class="label">Código</label><input class="input" name="code" placeholder="ML-DUNAS-002" required /></div>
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
        <button type="submit" class="btn btn-primary">Guardar Alumno</button>
      </form>
    `, () => {
      document.getElementById('newStudentForm').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          await apiFetch('/students', { method: 'POST', body: JSON.stringify(fd) });
          closeModal();
          showToast('Alumno registrado y cuenta creada.');
          loadAndRenderTab();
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
          <h2 style="margin:0;font-size:20px;">Control de Puerta · Pistola USB HID / QR</h2>
          <span style="font-size:13px;color:var(--ink-soft);">Con respaldo automático offline para Sede Dunas (Manchay)</span>
        </div>
      </div>

      <div class="grid-2">
        <div class="card" style="padding:20px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Escanear Código o DNI</h3>
          <form id="doorScanForm" style="display:grid;gap:10px;">
            <input id="doorScanInput" class="input" type="text" autofocus placeholder="Escanee código de barras, QR o escriba DNI..." autocomplete="off" />
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary" style="flex:1;">Registrar Ingreso</button>
              <button type="button" class="btn btn-outline" onclick="toggleQrCamera()">
                <i data-lucide="camera" style="width:15px;height:15px;"></i> Cámara QR
              </button>
            </div>
          </form>
          <div id="qrCameraBox" style="display:none;margin-top:12px;">
            <video id="qrVideo" autoplay playsinline style="width:100%;border-radius:12px;border:1px solid var(--border);"></video>
          </div>
          <div id="scanFeedback" style="margin-top:14px;"></div>
        </div>

        <div class="card" style="padding:20px;">
          <h3 style="margin:0 0 12px;font-size:16px;">Últimas Marcaciones Hoy</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Alumno</th><th>Hora</th><th>Estado</th></tr></thead>
              <tbody>
                ${state.attendance.map((a) => `
                  <tr>
                    <td><strong>${esc(a.full_name)}</strong><br><span style="font-size:11px;color:var(--ink-soft);">${esc(a.codigo)}</span></td>
                    <td>${esc(a.hora)}</td>
                    <td><span class="badge ${a.estado === 'PUNTUAL' ? 'badge-ok' : 'badge-warn'}">${esc(a.estado)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const input = document.getElementById('doorScanInput');
    if (input) input.focus();
    document.getElementById('doorScanForm').onsubmit = async (e) => {
      e.preventDefault();
      const code = input.value.trim();
      if (!code) return;
      input.value = '';
      await processDoorScan(code, 'USB_HID');
      input.focus();
    };
  }

  async function processDoorScan(code, metodo) {
    const fb = document.getElementById('scanFeedback');
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const localHora = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const localFecha = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    try {
      if (navigator.onLine === false) throw new Error('OFFLINE');
      const res = await apiFetch('/attendance', {
        method: 'POST',
        body: JSON.stringify({ code, metodo })
      });
      const waUrl = res.student && res.student.whatsapp_apoderado
        ? `https://wa.me/51${res.student.whatsapp_apoderado.replace(/\D/g, '')}?text=${encodeURIComponent(res.waText)}`
        : '';
      fb.innerHTML = `
        <div style="padding:12px;border-radius:12px;background:var(--emerald-bg);border:1px solid var(--emerald-border);color:var(--emerald-ink);">
          <strong>${esc(res.student.full_name)}</strong> · ${esc(res.estado)} (${esc(res.hora)})
          ${waUrl ? `<div style="margin-top:8px;"><a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-sm btn-primary">Enviar WhatsApp al Apoderado</a></div>` : ''}
        </div>
      `;
      const dash = await apiFetch('/dashboard');
      state.attendance = dash.recentAttendance || [];
    } catch (err) {
      if (err.message === 'OFFLINE' || err.name === 'TypeError') {
        const count = enqueueOfflineAttendance({ code, metodo, fecha: localFecha, hora: localHora });
        fb.innerHTML = `
          <div style="padding:12px;border-radius:12px;background:var(--amber-bg);border:1px solid var(--amber-border);color:var(--amber-ink);">
            <strong>Modo Offline:</strong> Marcación de <code>${esc(code)}</code> guardada localmente (${count} pendientes de subir).
          </div>
        `;
      } else {
        fb.innerHTML = `<div style="padding:12px;border-radius:12px;background:var(--rose-bg);border:1px solid var(--rose-border);color:var(--rose-ink);">${esc(err.message)}</div>`;
      }
    }
  }

  window.toggleQrCamera = async function () {
    const box = document.getElementById('qrCameraBox');
    const video = document.getElementById('qrVideo');
    if (box.style.display === 'block') {
      box.style.display = 'none';
      if (state.qrScannerStream) {
        state.qrScannerStream.getTracks().forEach((t) => t.stop());
        state.qrScannerStream = null;
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      state.qrScannerStream = stream;
      video.srcObject = stream;
      box.style.display = 'block';
      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128'] });
        const tick = async () => {
          if (!state.qrScannerStream) return;
          try {
            const codes = await detector.detect(video);
            if (codes.length > 0) {
              await processDoorScan(codes[0].rawValue, 'QR_CAM');
              window.toggleQrCamera();
              return;
            }
          } catch {
            // ignore frame error
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else {
        showToast('Cámara activa. Si su navegador no soporta BarcodeDetector, use la pistola USB o ingrese el código.');
      }
    } catch {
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

  function renderPayments() {
    const role = effectiveRole();
    const isAlumno = role === 'alumno';
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">
        <h2 style="margin:0;font-size:20px;">${isAlumno ? 'Mi Estado de Cuenta y Pagos' : 'Caja y Cobranzas · Sede Dunas'}</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" onclick="openPaymentModal()">
            <i data-lucide="plus" style="width:14px;height:14px;"></i> ${isAlumno ? 'Reportar Pago' : 'Registrar Cobro'}
          </button>
          ${renderExportButtons()}
        </div>
      </div>
      <div class="card" style="padding:16px;">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Boleta</th><th>Fecha</th><th>Alumno</th><th>Concepto</th><th>Método</th><th>Monto</th><th>Estado</th>${!isAlumno ? '<th>Acción</th>' : ''}</tr></thead>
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
                  ${!isAlumno ? `<td>${p.estado === 'PENDIENTE_VALIDACION' ? `<button class="btn btn-sm btn-primary" onclick="validatePayment(${p.id}, 'VALIDADO')">Validar</button>` : '-'}</td>` : ''}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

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
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="card" style="padding:24px;max-width:560px;">
        <h2 style="margin:0 0 8px;font-size:20px;">Control de Licencia Piloto · Sede Dunas</h2>
        <p style="margin:0 0 16px;color:var(--ink-muted);font-size:14px;">
          Fecha límite del piloto: <strong>${esc(p.expiresAt || '2026-12-31 23:59:59')}</strong> (America/Lima)<br>
          Estado comercial: <strong>${p.licenseActive ? 'LICENCIA COMERCIAL ACTIVA' : 'MODO PILOTO (Expira 31 Dic 2026)'}</strong>
        </p>
        <button class="btn ${p.licenseActive ? 'btn-outline' : 'btn-primary'}" onclick="toggleCommercialLicense(${p.licenseActive ? 'false' : 'true'})">
          ${p.licenseActive ? 'Volver a Modo Piloto' : 'Activar Licencia Comercial (license_active = 1)'}
        </button>
      </div>
    `;
  }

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
