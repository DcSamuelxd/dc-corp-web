(function () {
  let state = window.MiLuchaData.loadState();
  let currentRole = null;
  let currentTab = null;
  let selectedSede = 'all';
  let auxSede = '3-marias';
  let auxMode = 'usb';
  let selectedStudentId = 'st-1';
  let simChart = null;
  let dirSimChart = null;
  let dirCourseChart = null;
  let staffRoleFilter = 'all';
  let staffStatusFilter = 'all';
  let activeTeacherId = 'stf-1';
  let chatChannel = 'general';
  let waPreviewId = null;

  const ROLE_TABS = {
    admin: [
      { id: 'dir-dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
      { id: 'adm-config', label: 'Config. y Auditoría', icon: 'settings' },
      { id: 'dir-personal', label: 'Docentes y Coord.', icon: 'users' },
      { id: 'dir-ciclos', label: 'Ciclos y Aulas', icon: 'layers' },
      { id: 'con-pagos', label: 'Contabilidad', icon: 'calculator' },
      { id: 'dir-whatsapp', label: 'WhatsApp Virtual', icon: 'message-circle' },
      { id: 'chat-interno', label: 'Chat Interno', icon: 'messages-square' }
    ],
    direccion: [
      { id: 'dir-dashboard', label: 'Dashboard', icon: 'layout-dashboard' },
      { id: 'dir-personal', label: 'Docentes y Coord.', icon: 'users' },
      { id: 'coo-tutoria', label: 'Riesgo Deserción', icon: 'alert-triangle' },
      { id: 'chat-interno', label: 'Chat Interno', icon: 'messages-square' }
    ],
    contabilidad: [
      { id: 'con-pagos', label: 'Pensiones y Pagos', icon: 'credit-card' },
      { id: 'con-planilla', label: 'Planilla Docentes', icon: 'calculator' },
      { id: 'con-recibos', label: 'Comprobantes', icon: 'receipt' }
    ],
    profesor: [
      { id: 'pro-horario', label: 'Mi Horario y Horas', icon: 'clock' },
      { id: 'pro-coord-mat', label: 'Material Coordinación', icon: 'folder-open' },
      { id: 'doc-materiales', label: 'Boletines Alumnos', icon: 'file-text' },
      { id: 'doc-simulacros', label: 'Simulacros', icon: 'trophy' },
      { id: 'chat-interno', label: 'Chat Interno', icon: 'messages-square' }
    ],
    coordinadora: [
      { id: 'aux-escaner', label: 'Puerta (USB/QR)', icon: 'scan-barcode' },
      { id: 'coo-tutoria', label: 'Tutoría y Deserción', icon: 'user-check' },
      { id: 'coo-mat-prof', label: 'Material Profesores', icon: 'upload' },
      { id: 'doc-simulacros', label: 'Simulacros', icon: 'trophy' },
      { id: 'chat-interno', label: 'Chat Interno', icon: 'messages-square' }
    ],
    alumno: [
      { id: 'alu-carne', label: 'Carné QR/USB', icon: 'qr-code' },
      { id: 'alu-asistencias', label: 'Asistencias', icon: 'calendar-check' },
      { id: 'alu-evolucion', label: 'Simulacros', icon: 'line-chart' },
      { id: 'alu-materiales', label: 'Material y Pagos', icon: 'folder-open' }
    ]
  };

  const ROLE_LABELS = {
    admin: 'Admin · Soporte Técnico DC Corp',
    direccion: 'Dirección · Gerencia Académica',
    contabilidad: 'Contabilidad · Administración Financiera',
    profesor: 'Profesores · Portal Docente',
    coordinadora: 'Coordinadoras · Puerta y Tutoría',
    alumno: 'Alumnos y Apoderados'
  };

  function getSedeName(sedeId) {
    const s = state.sedes.find(x => x.id === sedeId);
    return s ? s.name : sedeId;
  }

  function getAulaName(aulaId) {
    const a = state.aulas.find(x => x.id === aulaId);
    return a ? a.name : aulaId;
  }

  function getCicloName(cicloId) {
    const c = state.ciclos.find(x => x.id === cicloId);
    return c ? c.name : cicloId;
  }

  function playBeep(ok = true) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = ok ? 920 : 320;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, ok ? 110 : 220);
    } catch (_) {}
  }

  function pushWaMessage(student, type, customText) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const id = 'wa-' + Date.now();
    const item = {
      id,
      time: `${hh}:${mm}`,
      sede: getSedeName(student.sedeId),
      to: `${student.apoderado} (${student.phone})`,
      type,
      status: 'Enviado',
      text: customText
    };
    state.waQueue.unshift(item);
    waPreviewId = id;
    window.MiLuchaData.saveState(state);
    return item;
  }

  function renderBarcodeSvg(code) {
    let bars = '';
    let x = 4;
    for (let i = 0; i < code.length; i++) {
      const charCode = code.charCodeAt(i);
      for (let b = 0; b < 4; b++) {
        const w = ((charCode >> b) & 1) ? 3 : 1.5;
        if (b % 2 === 0) {
          bars += `<rect x="${x}" y="0" width="${w}" height="42" fill="#0A0A0A" />`;
        }
        x += w + 1.5;
      }
    }
    return `<svg viewBox="0 0 ${Math.ceil(x + 4)} 42" style="width:100%; max-width:220px; height:42px;">${bars}</svg>`;
  }

  function loginAs(role) {
    currentRole = role;
    currentTab = ROLE_TABS[role][0].id;
    document.getElementById('loginView').style.display = 'none';
    document.getElementById('appView').style.display = 'flex';
    document.getElementById('quickRoleSwitch').value = role;
    document.getElementById('roleSubtitle').textContent = ROLE_LABELS[role];
    renderNav();
    renderMain();
  }

  function logout() {
    currentRole = null;
    document.getElementById('appView').style.display = 'none';
    document.getElementById('loginView').style.display = 'flex';
  }

  function resetDemo() {
    state = window.MiLuchaData.resetDemoState();
    renderMain();
  }

  function renderNav() {
    const tabs = ROLE_TABS[currentRole];
    const sidebar = document.getElementById('desktopSidebar');
    const mobile = document.getElementById('mobileNav');

    sidebar.innerHTML = tabs.map(t => `
      <button class="sidebar-btn ${currentTab === t.id ? 'active' : ''}" onclick="switchTab('${t.id}')">
        <i data-lucide="${t.icon}" style="width:17px;height:17px;"></i>
        <span>${t.label}</span>
      </button>
    `).join('');

    mobile.innerHTML = tabs.map(t => `
      <button class="mobile-nav-btn ${currentTab === t.id ? 'active' : ''}" onclick="switchTab('${t.id}')">
        <i data-lucide="${t.icon}" style="width:18px;height:18px;"></i>
        <span>${t.label}</span>
      </button>
    `).join('');

    lucide.createIcons();
  }

  function switchTab(tabId) {
    currentTab = tabId;
    renderNav();
    renderMain();
  }

  function filteredStudents() {
    if (selectedSede === 'all') return state.students;
    return state.students.filter(s => s.sedeId === selectedSede);
  }

  function renderMain() {
    const main = document.getElementById('appMain');
    if (currentTab === 'dir-dashboard') main.innerHTML = viewDirDashboard();
    else if (currentTab === 'adm-config') main.innerHTML = viewAdmConfig();
    else if (currentTab === 'dir-personal') main.innerHTML = viewDirPersonal();
    else if (currentTab === 'dir-ciclos') main.innerHTML = viewDirCiclos();
    else if (currentTab === 'con-pagos') main.innerHTML = viewConPagos();
    else if (currentTab === 'con-planilla') main.innerHTML = viewConPlanilla();
    else if (currentTab === 'con-recibos') main.innerHTML = viewConRecibos();
    else if (currentTab === 'pro-horario') main.innerHTML = viewProHorario();
    else if (currentTab === 'pro-coord-mat') main.innerHTML = viewProCoordMat();
    else if (currentTab === 'coo-tutoria') main.innerHTML = viewCooTutoria();
    else if (currentTab === 'coo-mat-prof') main.innerHTML = viewCooMatProf();
    else if (currentTab === 'chat-interno') main.innerHTML = viewChatInterno();
    else if (currentTab === 'dir-whatsapp') main.innerHTML = viewDirWhatsapp();
    else if (currentTab === 'aux-escaner') main.innerHTML = viewAuxScanner();
    else if (currentTab === 'aux-historial') main.innerHTML = viewAuxHistory();
    else if (currentTab === 'doc-simulacros') main.innerHTML = viewDocSimulacros();
    else if (currentTab === 'doc-materiales') main.innerHTML = viewDocMateriales();
    else if (currentTab === 'alu-carne') main.innerHTML = viewAluCarne();
    else if (currentTab === 'alu-asistencias') main.innerHTML = viewAluAsistencias();
    else if (currentTab === 'alu-evolucion') main.innerHTML = viewAluEvolucion();
    else if (currentTab === 'alu-materiales') main.innerHTML = viewAluMateriales();

    lucide.createIcons();
    afterRenderHooks();
  }

  function sedeFilterBar(onChangeFn = 'setGlobalSede') {
    return `
      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <select class="select" style="width:auto;" onchange="${onChangeFn}(this.value)">
          <option value="all" ${selectedSede === 'all' ? 'selected' : ''}>Todas las Sedes (Manchay)</option>
          ${state.sedes.map(s => `<option value="${s.id}" ${selectedSede === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
        </select>
      </div>
    `;
  }

  // ---------------- ROL 1: DIRECCION ----------------
  function viewDirDashboard() {
    const m = state.dashboardMetrics;
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Dashboard Ejecutivo</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Control consolidado de Manchay · Pachacámac (3 Marías · Portada · Dunas)</p>
        </div>
        ${sedeFilterBar()}
      </div>

      <div class="grid-5" style="margin-bottom:18px;">
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Alumnos Activos</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${m.alumnosActivos} alumnos</strong>
          <span class="kpi-sub">${m.alumnosDelta}</span>
        </div>
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Asistencia Alumnos Hoy</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${m.asistenciaPct}%</strong>
          <span class="kpi-sub">${m.puntuales} puntuales, ${m.tardanzas} tardanzas, ${m.faltas} faltas · ${m.riesgoDesercion} en riesgo de deserción</span>
        </div>
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Último Simulacro</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${m.ultimoSimulacro.toLocaleString('es-PE')} pts</strong>
          <span class="kpi-sub">${m.simulacroDelta} · ${m.zonaComputo} en zona de cómputo</span>
        </div>
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Recaudación del Mes</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${m.recaudacionPct}% al día</strong>
          <span class="kpi-sub">S/ ${m.porCobrar.toLocaleString('es-PE')} por cobrar · ${m.vencidos} vencidos</span>
        </div>
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Asistencia Personal Hoy</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${m.docentesActivos}/${m.docentesTotal} docentes</strong>
          <span class="kpi-sub">${m.coordinadoresActivos}/${m.coordinadoresTotal} coordinadores · ${m.tardanzasDocente} tardanza docente</span>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <h3 style="margin:0 0 4px; font-size:15.5px;">Evolución Semanal de Simulacros por Ciclo</h3>
          <p style="margin:0 0 12px; font-size:12px; color:var(--ink-soft);">Promedio Sem 04 a Sem 08 (Anual San Marcos, Semestral UNI y Repaso)</p>
          <canvas id="dirSimChart" height="160"></canvas>
        </div>
        <div class="card">
          <h3 style="margin:0 0 4px; font-size:15.5px;">Rendimiento de Aciertos por Curso</h3>
          <p style="margin:0 0 12px; font-size:12px; color:var(--ink-soft);">Porcentaje promedio de aciertos en el último simulacro</p>
          <canvas id="dirCourseChart" height="160"></canvas>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <h3 style="margin:0 0 12px; font-size:16px;">Resumen por Sede en Manchay</h3>
        <div class="grid-3">
          ${state.sedes.map(s => {
            const st = state.students.filter(x => x.sedeId === s.id);
            const pend = st.filter(x => x.pensionStatus !== 'Al día').length;
            return `
              <div style="padding:14px; border:1px solid var(--border); border-radius:12px; background:var(--surface);">
                <strong>${s.name}</strong>
                <p style="margin:4px 0 8px; font-size:12.5px; color:var(--ink-soft);">${s.district}</p>
                <div style="display:flex; justify-content:space-between; font-size:13px;">
                  <span>Alumnos muestra: <strong>${st.length}</strong></span>
                  <span>Pendientes: <strong>${pend}</strong></span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <details open class="card">
        <summary style="cursor:pointer; font-weight:700; font-size:15.5px; display:flex; align-items:center; justify-content:space-between;">
          <span>Guía y Leyenda de Indicadores (KPIs)</span>
          <span class="badge badge-neutral">Referencia Gerencial</span>
        </summary>
        <div class="grid-2" style="margin-top:14px; font-size:13px; color:var(--ink-muted);">
          <div style="padding:10px 12px; background:var(--surface); border-radius:10px; border:1px solid var(--border);">
            <strong style="color:var(--ink);">Alumnos Activos:</strong> Total de estudiantes matriculados con estado vigente en el ciclo actual (Anual SM, Semestral UNI o Repaso).
          </div>
          <div style="padding:10px 12px; background:var(--surface); border-radius:10px; border:1px solid var(--border);">
            <strong style="color:var(--ink);">Asistencia Diaria (%):</strong> Porcentaje de alumnos que registraron ingreso hoy antes del cierre de puerta respecto al total matriculado.
          </div>
          <div style="padding:10px 12px; background:var(--surface); border-radius:10px; border:1px solid var(--border);">
            <strong style="color:var(--ink);">Riesgo de Deserción:</strong> Alumnos que acumulan 2 o más faltas injustificadas en la semana (alerta temprana para llamada de tutoría).
          </div>
          <div style="padding:10px 12px; background:var(--surface); border-radius:10px; border:1px solid var(--border);">
            <strong style="color:var(--ink);">Promedio de Simulacro y Zona de Cómputo:</strong> Puntaje medio del último examen semanal tipo admisión y cantidad de alumnos que superan el puntaje mínimo referencial de ingreso.
          </div>
          <div style="padding:10px 12px; background:var(--surface); border-radius:10px; border:1px solid var(--border);">
            <strong style="color:var(--ink);">Tasa de Recaudación (%):</strong> Porcentaje de pensiones del mes ya canceladas frente al saldo pendiente por cobrar.
          </div>
          <div style="padding:10px 12px; background:var(--surface); border-radius:10px; border:1px solid var(--border);">
            <strong style="color:var(--ink);">Asistencia de Personal y Horas Dictadas:</strong> Control en tiempo real de puntualidad de docentes/coordinadoras y acumulación de horas efectivas para el cálculo de planilla.
          </div>
        </div>
      </details>
    `;
  }

  function viewDirPersonal() {
    const staff = state.staff || [];
    const totalHours = staff.reduce((acc, s) => acc + (Number(s.monthlyHours) || 0), 0);
    const totalLateMin = staff.reduce((acc, s) => acc + (Number(s.lateMinutes) || 0), 0);
    const docentesPresentes = 18 - staff.filter(s => s.role === 'Docente' && s.status === 'Pendiente').length + 1;
    const coordPresentes = staff.filter(s => s.role === 'Coordinador' && s.status !== 'Pendiente').length;

    const filtered = staff.filter(s => {
      const okRole = staffRoleFilter === 'all' || s.role === staffRoleFilter;
      const okStatus = staffStatusFilter === 'all' || s.status === staffStatusFilter;
      return okRole && okStatus;
    });

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Docentes y Coordinadores</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Control de asistencia en vivo y cómputo mensual de horas dictadas</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" onclick="openStaffCheckInModal()">
            <i data-lucide="qr-code" style="width:15px;height:15px;"></i>
            Registrar Ingreso/Salida Personal
          </button>
          <button class="btn btn-outline btn-sm" onclick="exportStaffCsv()">
            <i data-lucide="download" style="width:15px;height:15px;"></i>
            Exportar Reporte de Horas (CSV)
          </button>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:18px;">
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Docentes en Aula Hoy</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${docentesPresentes}/19</strong>
          <span class="kpi-sub">Control de ingreso por bloque</span>
        </div>
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Coordinadores en Turno</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${coordPresentes}/4</strong>
          <span class="kpi-sub">Dirección y puerta principal</span>
        </div>
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Tardanzas Acumuladas</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${totalLateMin} min</strong>
          <span class="kpi-sub">Registro automático de hoy</span>
        </div>
        <div class="card">
          <span style="font-size:12px; color:var(--ink-soft);">Total Horas Dictadas (Mes)</span>
          <strong style="display:block; font-size:24px; margin-top:4px;">${totalHours} hrs</strong>
          <span class="kpi-sub">Base para cálculo de planilla</span>
        </div>
      </div>

      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
        <select class="select" style="width:auto;" onchange="setStaffRoleFilter(this.value)">
          <option value="all" ${staffRoleFilter === 'all' ? 'selected' : ''}>Rol: Todos</option>
          <option value="Docente" ${staffRoleFilter === 'Docente' ? 'selected' : ''}>Solo Docentes</option>
          <option value="Coordinador" ${staffRoleFilter === 'Coordinador' ? 'selected' : ''}>Solo Coordinadores</option>
        </select>
        <select class="select" style="width:auto;" onchange="setStaffStatusFilter(this.value)">
          <option value="all" ${staffStatusFilter === 'all' ? 'selected' : ''}>Estado: Todos</option>
          <option value="Puntual" ${staffStatusFilter === 'Puntual' ? 'selected' : ''}>Puntual</option>
          <option value="Tardanza" ${staffStatusFilter === 'Tardanza' ? 'selected' : ''}>Tardanza</option>
          <option value="Pendiente" ${staffStatusFilter === 'Pendiente' ? 'selected' : ''}>Pendiente / Reemplazo</option>
        </select>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nombre y Especialidad</th>
              <th>Aula / Área Asignada</th>
              <th>Bloque Horario</th>
              <th>Hora Real Ingreso</th>
              <th>Estado</th>
              <th>Horas (Mes)</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(s => {
              let badgeClass = 'badge-ok';
              let statusLabel = 'Puntual';
              if (s.status === 'Tardanza') {
                badgeClass = 'badge-warn';
                statusLabel = `Tardanza (${s.lateMinutes} min)`;
              } else if (s.status === 'Pendiente') {
                badgeClass = 'badge-bad';
                statusLabel = s.replacement ? `Reemplazo: ${s.replacement}` : 'Pendiente / Reemplazo';
              }
              return `
                <tr>
                  <td>
                    <strong>${s.name}</strong><br>
                    <span style="font-size:11.5px; color:var(--ink-soft);">${s.role} - ${s.specialty} · ${s.code}</span>
                  </td>
                  <td>${s.area}</td>
                  <td>${s.scheduleStart} - ${s.scheduleEnd}</td>
                  <td><strong>${s.checkIn}</strong></td>
                  <td><span class="badge ${badgeClass}">${statusLabel}</span></td>
                  <td><strong>${s.monthlyHours} hrs</strong></td>
                  <td>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      ${s.status === 'Pendiente' ? `<button class="btn btn-primary btn-sm" onclick="assignStaffReplacement('${s.id}')">Asignar Reemplazo</button>` : ''}
                      <button class="btn btn-outline btn-sm" onclick="quickCheckInStaff('${s.id}')">Marcar Ahora</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewDirCiclos() {
    const aulas = state.aulas.filter(a => selectedSede === 'all' || a.sedeId === selectedSede);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Gestión de Ciclos y Aulas</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Anual San Marcos, Semestral UNI, Repaso Intensivo y Escolar</p>
        </div>
        <div style="display:flex; gap:8px;">
          ${sedeFilterBar()}
          <button class="btn btn-primary btn-sm" onclick="openAddAulaModal()">+ Nueva Aula</button>
        </div>
      </div>

      <div class="grid-4" style="margin-bottom:18px;">
        ${state.ciclos.map(c => `
          <div class="card">
            <strong style="display:block; font-size:15px;">${c.name}</strong>
            <span style="font-size:12px; color:var(--ink-soft);">Turno: ${c.turno}</span>
            <div style="margin-top:8px; font-size:13px;">Pensión base: <strong>S/ ${c.pension}</strong></div>
          </div>
        `).join('')}
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Aula</th><th>Sede</th><th>Ciclo</th><th>Turno</th><th>Capacidad</th></tr>
          </thead>
          <tbody>
            ${aulas.map(a => `
              <tr>
                <td><strong>${a.name}</strong></td>
                <td>${getSedeName(a.sedeId)}</td>
                <td>${getCicloName(a.cicloId)}</td>
                <td><span class="badge badge-neutral">${a.turno}</span></td>
                <td>${a.capacidad} alumnos</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewDirPagos() {
    const list = filteredStudents();
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Control de Pagos y Pensiones</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Envía recordatorios directos al WhatsApp del apoderado</p>
        </div>
        ${sedeFilterBar()}
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Alumno</th><th>Sede</th><th>Apoderado</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr>
          </thead>
          <tbody>
            ${list.map(s => {
              const badge = s.pensionStatus === 'Al día' ? 'badge-ok' : (s.pensionStatus === 'Por vencer' ? 'badge-warn' : 'badge-bad');
              return `
                <tr>
                  <td><strong>${s.name}</strong><br><span style="font-size:11.5px;color:var(--ink-soft);">DNI ${s.dni}</span></td>
                  <td>${getSedeName(s.sedeId)}</td>
                  <td>${s.apoderado}<br><span style="font-size:11.5px;color:var(--ink-soft);">${s.phone}</span></td>
                  <td><strong>S/ ${s.monto}</strong></td>
                  <td><span class="badge ${badge}">${s.pensionStatus}</span></td>
                  <td>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      ${s.pensionStatus !== 'Al día' ? `<button class="btn btn-outline btn-sm" onclick="markPaid('${s.id}')">Marcar Pagado</button>` : ''}
                      <button class="btn btn-primary btn-sm" onclick="sendPayReminder('${s.id}')">Recordatorio WA</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewDirWhatsapp() {
    const activeWa = state.waQueue.find(w => w.id === waPreviewId) || state.waQueue[0];
    return `
      <div style="margin-bottom:18px;">
        <h1 style="margin:0; font-size:22px;">WhatsApp Gateway Virtualizado (DC Corp)</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Instancia dedicada en entorno virtualizado · Cero costos por conversación de API oficial Meta (Simulado en maqueta)</p>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <strong>Estado del Contenedor</strong>
            <span class="badge badge-ok">Conectado · 24/7</span>
          </div>
          <p style="font-size:13px; color:var(--ink-muted); margin:0 0 12px;">
            Motor virtualizado activo para las 3 sedes (<strong>3 Marías, Portada, Dunas</strong>). Permite envíos ilimitados de asistencia, tardanzas y cobranzas sin pagar tarifas por mensaje a terceros.
          </p>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <span class="badge badge-neutral">Sesión: +51 992 507 489</span>
            <span class="badge badge-neutral">Cola hoy: ${state.waQueue.length} mensajes</span>
          </div>
        </div>

        <div class="wa-phone-mock">
          <div class="wa-phone-head">
            <span>Vista Previa · WhatsApp Apoderado</span>
            <span style="font-size:11px; opacity:0.85;">en línea</span>
          </div>
          <div style="padding:14px; min-height:110px; display:flex; flex-direction:column; justify-content:flex-end;">
            ${activeWa ? `<div class="wa-bubble">${activeWa.text}<div style="font-size:10px; color:#667781; text-align:right; margin-top:4px;">${activeWa.time} ✓✓</div></div>` : '<p style="font-size:12px;">Sin mensajes recientes.</p>'}
          </div>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Hora</th><th>Sede</th><th>Destinatario</th><th>Tipo</th><th>Estado</th><th>Vista</th></tr>
          </thead>
          <tbody>
            ${state.waQueue.map(w => `
              <tr>
                <td>${w.time}</td>
                <td>${w.sede}</td>
                <td>${w.to}</td>
                <td>${w.type}</td>
                <td><span class="badge ${w.status === 'Enviado' ? 'badge-ok' : 'badge-warn'}">${w.status}</span></td>
                <td><button class="btn btn-outline btn-sm" onclick="previewWa('${w.id}')">Ver</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ---------------- ROL 2: AUXILIAR ----------------
  function viewAuxScanner() {
    const sedeStudents = state.students.filter(s => s.sedeId === auxSede);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Control de Asistencia en Puerta</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Compatible con Pistola Escáner USB (HID) y Cámara QR</p>
        </div>
        <select class="select" style="width:auto;" onchange="setAuxSede(this.value)">
          ${state.sedes.map(s => `<option value="${s.id}" ${auxSede === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
        </select>
      </div>

      <div style="display:flex; gap:8px; margin-bottom:14px; flex-wrap:wrap;">
        <button class="btn ${auxMode === 'usb' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setAuxMode('usb')">
          <i data-lucide="scan-barcode" style="width:15px;height:15px;"></i> Pistola Escáner USB
        </button>
        <button class="btn ${auxMode === 'qr' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setAuxMode('qr')">
          <i data-lucide="qr-code" style="width:15px;height:15px;"></i> Escáner QR (Celular)
        </button>
        <button class="btn ${auxMode === 'manual' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setAuxMode('manual')">
          <i data-lucide="search" style="width:15px;height:15px;"></i> Búsqueda Manual
        </button>
        <button class="btn btn-outline btn-sm" onclick="openStaffCheckInModal()">
          <i data-lucide="users" style="width:15px;height:15px;"></i> Marcar Personal (QR)
        </button>
      </div>

      ${auxMode === 'usb' ? `
        <div class="usb-scanner-box armed" style="margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
            <strong>Lector USB Listo (Auto-foco activo)</strong>
            <span class="badge badge-ok">Plug &amp; Play · Enter automático</span>
          </div>
          <input id="usbInput" class="input" type="text" placeholder="Escanea código de barras o DNI y presiona Enter (Ej. ML26-001 o 74128901)" autofocus />
          <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="simulateUsbScan()">Simular Disparo Pistola USB</button>
            <span style="font-size:12px; color:var(--ink-soft); align-self:center;">Registra ingreso + emite pitido + envía WhatsApp al apoderado.</span>
          </div>
        </div>
      ` : ''}

      ${auxMode === 'qr' ? `
        <div class="card" style="text-align:center; padding:26px; margin-bottom:16px;">
          <div style="width:180px; height:180px; margin:0 auto 14px; border:2px dashed var(--ink); border-radius:18px; display:flex; align-items:center; justify-content:center; background:var(--surface);">
            <i data-lucide="qr-code" style="width:74px;height:74px; opacity:0.75;"></i>
          </div>
          <p style="margin:0 0 12px; font-size:13.5px; color:var(--ink-muted);">Apunta la cámara al Carné Digital del alumno.</p>
          <button class="btn btn-primary btn-sm" onclick="simulateUsbScan()">Simular Lectura QR</button>
        </div>
      ` : ''}

      ${auxMode === 'manual' ? `
        <div class="card" style="margin-bottom:16px;">
          <label class="label">Buscar alumno en ${getSedeName(auxSede)} por DNI o Nombre</label>
          <input id="manualSearch" class="input" type="text" placeholder="Escribe nombre o DNI..." oninput="filterManualList(this.value)" style="margin-bottom:10px;" />
          <div id="manualResults" style="display:grid; gap:8px;">
            ${sedeStudents.map(s => `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border:1px solid var(--border); border-radius:10px;">
                <div><strong>${s.name}</strong><br><span style="font-size:12px;color:var(--ink-soft);">DNI ${s.dni} · ${s.code}</span></div>
                <button class="btn btn-primary btn-sm" onclick="registerAttendance('${s.id}', 'Manual')">Marcar Ingreso</button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div id="scanFeedback" style="margin-bottom:14px;"></div>

      <div class="card">
        <h3 style="margin:0 0 10px; font-size:15px;">Últimos ingresos registrados hoy (${getSedeName(auxSede)})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Hora</th><th>Alumno</th><th>Estado</th><th>Método</th><th>WhatsApp</th></tr></thead>
            <tbody>
              ${state.attendance.filter(a => a.sedeId === auxSede).slice(0, 8).map(a => {
                const st = state.students.find(s => s.id === a.studentId);
                const b = a.status === 'Puntual' ? 'badge-ok' : (a.status === 'Tardanza' ? 'badge-warn' : 'badge-bad');
                return `
                  <tr>
                    <td><strong>${a.time}</strong></td>
                    <td>${st ? st.name : a.studentId}</td>
                    <td><span class="badge ${b}">${a.status}</span></td>
                    <td>${a.method}</td>
                    <td><button class="btn btn-outline btn-sm" onclick="notifyAttWa('${a.id}')">Notificar WA</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function viewAuxHistory() {
    const rows = state.attendance.filter(a => a.sedeId === auxSede);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Historial Diario · ${getSedeName(auxSede)}</h1>
        <select class="select" style="width:auto;" onchange="setAuxSede(this.value)">
          ${state.sedes.map(s => `<option value="${s.id}" ${auxSede === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Alumno</th><th>Aula</th><th>Hora</th><th>Estado</th><th>Acción</th></tr></thead>
          <tbody>
            ${rows.map(a => {
              const st = state.students.find(s => s.id === a.studentId);
              const b = a.status === 'Puntual' ? 'badge-ok' : (a.status === 'Tardanza' ? 'badge-warn' : 'badge-bad');
              return `
                <tr>
                  <td><strong>${st ? st.name : a.studentId}</strong></td>
                  <td>${getAulaName(a.aulaId)}</td>
                  <td>${a.time}</td>
                  <td><span class="badge ${b}">${a.status}</span></td>
                  <td>
                    ${a.status === 'Falta' ? `<button class="btn btn-outline btn-sm" onclick="justifyAbsence('${a.id}')">Justificar</button>` : `<button class="btn btn-ghost btn-sm" onclick="notifyAttWa('${a.id}')">Reenviar WA</button>`}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ---------------- ROL 3: DOCENTE ----------------
  function viewDocSimulacros() {
    const ranked = [...filteredStudents()]
      .map(s => ({ ...s, score: window.MiLuchaData.calcScore(s.buenas, s.malas) }))
      .sort((a, b) => b.score - a.score);

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Simulacros Tipo Admisión</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Orden de mérito automático · Buenas (20 pts) - Malas (1.125 pts)</p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${sedeFilterBar()}
          <button class="btn btn-primary btn-sm" onclick="simulateCsvImport()">Simular Carga CSV/Excel</button>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>Puesto</th><th>Alumno</th><th>Sede</th><th>Buenas</th><th>Malas</th><th>Blanco</th><th>Puntaje</th></tr></thead>
          <tbody>
            ${ranked.map((s, idx) => `
              <tr>
                <td><strong>#${idx + 1}</strong></td>
                <td>${s.name}</td>
                <td>${getSedeName(s.sedeId)}</td>
                <td><input class="input" type="number" style="width:72px;padding:5px 8px;" value="${s.buenas}" onchange="updateSimScore('${s.id}', 'buenas', this.value)" /></td>
                <td><input class="input" type="number" style="width:72px;padding:5px 8px;" value="${s.malas}" onchange="updateSimScore('${s.id}', 'malas', this.value)" /></td>
                <td>${s.blanco}</td>
                <td><span class="badge badge-neutral"><strong>${s.score}</strong></span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewDocMateriales() {
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Boletines y Material PDF</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Álgebra, Geometría, Física, Química, RV y RM</p>
        </div>
        <button class="btn btn-primary btn-sm" onclick="openAddMaterialModal()">+ Subir Boletín PDF</button>
      </div>

      <div class="grid-3">
        ${state.materiales.map(m => `
          <div class="card">
            <span class="badge badge-neutral" style="margin-bottom:8px;">${m.curso}</span>
            <h3 style="margin:0 0 6px; font-size:15px;">${m.titulo}</h3>
            <p style="margin:0 0 12px; font-size:12.5px; color:var(--ink-soft);">${m.ciclo} · ${m.fecha}</p>
            <button class="btn btn-outline btn-sm" onclick="alert('Descargando ${m.archivo} (Demo)')">Descargar PDF</button>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ---------------- ROL 4: ALUMNO ----------------
  function getActiveStudent() {
    return state.students.find(s => s.id === selectedStudentId) || state.students[0];
  }

  function studentSelectorBar() {
    return `
      <div style="margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <span class="badge badge-neutral">Vista Alumno / Apoderado</span>
        <select class="select" style="width:auto;" onchange="setDemoStudent(this.value)">
          ${state.students.map(s => `<option value="${s.id}" ${s.id === selectedStudentId ? 'selected' : ''}>${s.name} (${getSedeName(s.sedeId)})</option>`).join('')}
        </select>
      </div>
    `;
  }

  function viewAluCarne() {
    const st = getActiveStudent();
    return `
      ${studentSelectorBar()}
      <div class="carne-card" style="margin:0 auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <img src="./logo.jpg" alt="Mi Lucha" style="width:42px;height:42px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);" />
            <div>
              <strong style="display:block; font-size:14px;">ACADEMIA MI LUCHA</strong>
              <span style="font-size:11px; opacity:0.75;">${getSedeName(st.sedeId)}</span>
            </div>
          </div>
          <span class="badge" style="background:rgba(255,255,255,0.14); color:#fff;">${st.turno}</span>
        </div>

        <div style="margin-bottom:8px;">
          <div style="font-size:18px; font-weight:700;">${st.name}</div>
          <div style="font-size:12.5px; opacity:0.8;">DNI: ${st.dni} · Código: ${st.code}</div>
          <div style="font-size:12.5px; opacity:0.8;">${getCicloName(st.cicloId)} · ${getAulaName(st.aulaId)}</div>
        </div>

        <div class="carne-codes">
          <div id="aluQrBox"></div>
          ${renderBarcodeSvg(st.code)}
          <span style="font-size:11px; color:var(--ink-soft);">Válido para Pistola Escáner USB y Lector QR en puerta</span>
        </div>
      </div>
    `;
  }

  function viewAluAsistencias() {
    const st = getActiveStudent();
    const list = state.attendance.filter(a => a.studentId === st.id);
    return `
      ${studentSelectorBar()}
      <div class="card">
        <h2 style="margin:0 0 12px; font-size:18px;">Mis Asistencias · ${st.name}</h2>
        <div style="display:grid; gap:10px;">
          ${list.length ? list.map(a => {
            const b = a.status === 'Puntual' ? 'badge-ok' : (a.status === 'Tardanza' ? 'badge-warn' : 'badge-bad');
            return `
              <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border:1px solid var(--border); border-radius:12px;">
                <div><strong>${a.date}</strong> · ${a.time}<br><span style="font-size:12px;color:var(--ink-soft);">${getSedeName(a.sedeId)} (${a.method})</span></div>
                <span class="badge ${b}">${a.status}</span>
              </div>
            `;
          }).join('') : '<p style="color:var(--ink-soft);">Aún no hay registros hoy para este alumno. Prueba escanearlo en el rol Auxiliar.</p>'}
        </div>
      </div>
    `;
  }

  function viewAluEvolucion() {
    const st = getActiveStudent();
    const lastScore = st.simulacros[st.simulacros.length - 1];
    return `
      ${studentSelectorBar()}
      <div class="grid-2" style="margin-bottom:14px;">
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Último Simulacro</span><strong style="display:block;font-size:26px;">${lastScore} pts</strong></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Sede Actual</span><strong style="display:block;font-size:20px;margin-top:4px;">${getSedeName(st.sedeId)}</strong></div>
      </div>
      <div class="card">
        <h3 style="margin:0 0 12px; font-size:16px;">Evolución Semanal de Simulacros</h3>
        <canvas id="simChartCanvas" height="120"></canvas>
      </div>
    `;
  }

  function viewAluMateriales() {
    const st = getActiveStudent();
    const badge = st.pensionStatus === 'Al día' ? 'badge-ok' : (st.pensionStatus === 'Por vencer' ? 'badge-warn' : 'badge-bad');
    return `
      ${studentSelectorBar()}
      <div class="card" style="margin-bottom:16px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div>
            <h3 style="margin:0 0 4px; font-size:16px;">Estado de Cuenta</h3>
            <p style="margin:0; font-size:13px; color:var(--ink-soft);">Pensión mensual: S/ ${st.monto} · Último pago: ${st.ultimoPago}</p>
          </div>
          <span class="badge ${badge}">${st.pensionStatus}</span>
        </div>
      </div>

      <div class="grid-3">
        ${state.materiales.map(m => `
          <div class="card">
            <span class="badge badge-neutral" style="margin-bottom:8px;">${m.curso}</span>
            <h4 style="margin:0 0 6px; font-size:14.5px;">${m.titulo}</h4>
            <button class="btn btn-outline btn-sm" onclick="alert('Descargando ${m.archivo} (Demo)')">Descargar PDF</button>
          </div>
        `).join('')}
      </div>
    `;
  }

  function afterRenderHooks() {
    if (currentTab === 'dir-dashboard' && window.Chart) {
      const m = state.dashboardMetrics;
      const simCanvas = document.getElementById('dirSimChart');
      if (simCanvas) {
        if (dirSimChart) dirSimChart.destroy();
        dirSimChart = new window.Chart(simCanvas, {
          type: 'line',
          data: {
            labels: m.evolucionSimulacros.labels,
            datasets: [
              { label: 'Anual San Marcos', data: m.evolucionSimulacros.anualSM, borderColor: '#0A0A0A', backgroundColor: 'rgba(10,10,10,0.06)', tension: 0.3, borderWidth: 2.5 },
              { label: 'Semestral UNI', data: m.evolucionSimulacros.semestralUNI, borderColor: '#52525B', borderDash: [5, 4], tension: 0.3, borderWidth: 2 },
              { label: 'Repaso', data: m.evolucionSimulacros.repaso, borderColor: '#A1A1AA', tension: 0.3, borderWidth: 2 }
            ]
          },
          options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
        });
      }

      const courseCanvas = document.getElementById('dirCourseChart');
      if (courseCanvas) {
        if (dirCourseChart) dirCourseChart.destroy();
        dirCourseChart = new window.Chart(courseCanvas, {
          type: 'bar',
          data: {
            labels: m.rendimientoCursos.labels,
            datasets: [{
              label: '% Aciertos',
              data: m.rendimientoCursos.values,
              backgroundColor: ['#0A0A0A', '#27272A', '#52525B', '#71717A', '#A1A1AA'],
              borderRadius: 6
            }]
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            plugins: { legend: { display: false } },
            scales: { x: { max: 100, ticks: { callback: v => v + '%' } } }
          }
        });
      }
    }

    if (currentTab === 'aux-escaner' && auxMode === 'usb') {
      const inp = document.getElementById('usbInput');
      if (inp) {
        inp.focus();
        inp.onkeydown = function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleUsbCode(inp.value.trim());
            inp.value = '';
          }
        };
      }
    }

    if (currentTab === 'alu-carne') {
      const box = document.getElementById('aluQrBox');
      const st = getActiveStudent();
      if (box && window.QRCode) {
        box.innerHTML = '';
        new window.QRCode(box, { text: `MILUCHA|${st.code}|${st.dni}|${st.sedeId}`, width: 128, height: 128 });
      }
    }

    if (currentTab === 'alu-evolucion') {
      const canvas = document.getElementById('simChartCanvas');
      const st = getActiveStudent();
      if (canvas && window.Chart) {
        if (simChart) simChart.destroy();
        simChart = new window.Chart(canvas, {
          type: 'line',
          data: {
            labels: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4', 'Sem 5', 'Sem 6'],
            datasets: [{
              label: 'Puntaje Simulacro',
              data: st.simulacros,
              borderColor: '#0A0A0A',
              backgroundColor: 'rgba(10,10,10,0.08)',
              tension: 0.3,
              fill: true
            }]
          },
          options: { responsive: true, plugins: { legend: { display: false } } }
        });
      }
    }
  }

  function handleUsbCode(raw) {
    if (!raw) return;
    const st = state.students.find(s => s.code.toLowerCase() === raw.toLowerCase() || s.dni === raw);
    if (!st) {
      playBeep(false);
      document.getElementById('scanFeedback').innerHTML = `<div class="badge badge-bad">Código no encontrado: ${raw}</div>`;
      return;
    }
    registerAttendance(st.id, 'Pistola USB');
  }

  function registerAttendance(studentId, method) {
    const st = state.students.find(s => s.id === studentId);
    if (!st) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const isLate = now.getHours() >= 8 && now.getMinutes() > 5;
    const status = isLate ? 'Tardanza' : 'Puntual';

    state.attendance.unshift({
      id: 'att-' + Date.now(),
      studentId: st.id,
      sedeId: st.sedeId,
      aulaId: st.aulaId,
      date: '09/12/2026',
      time: `${hh}:${mm}`,
      status,
      method,
      waSent: true,
      note: ''
    });

    pushWaMessage(
      st,
      status === 'Puntual' ? 'Ingreso Puntual' : 'Tardanza',
      `🦉 *Academia MI LUCHA (${getSedeName(st.sedeId)})*: Estimado(a) ${st.apoderado}, su hijo(a) ${st.name} registró ingreso *${status.toUpperCase()}* a las ${hh}:${mm} (${method}).`
    );
    playBeep(true);
    window.MiLuchaData.saveState(state);
    renderMain();
    const fb = document.getElementById('scanFeedback');
    if (fb) {
      fb.innerHTML = `<div class="badge badge-ok">✓ ${st.name} · ${status} (${hh}:${mm}) · WhatsApp enviado a ${st.apoderado}</div>`;
    }
  }

  // Global handlers
  window.loginAs = loginAs;
  window.logout = logout;
  window.resetDemo = resetDemo;
  window.switchTab = switchTab;
  window.setGlobalSede = function (v) { selectedSede = v; renderMain(); };
  window.setAuxSede = function (v) { auxSede = v; renderMain(); };
  window.setAuxMode = function (m) { auxMode = m; renderMain(); };
  window.setDemoStudent = function (id) { selectedStudentId = id; renderMain(); };
  window.previewWa = function (id) { waPreviewId = id; renderMain(); };
  window.registerAttendance = registerAttendance;

  window.simulateUsbScan = function () {
    const pool = state.students.filter(s => s.sedeId === auxSede);
    const pick = pool[Math.floor(Math.random() * pool.length)] || state.students[0];
    registerAttendance(pick.id, auxMode === 'qr' ? 'QR Móvil' : 'Pistola USB');
  };

  window.markPaid = function (id) {
    const st = state.students.find(s => s.id === id);
    if (st) {
      st.pensionStatus = 'Al día';
      st.ultimoPago = '09/12/2026';
      window.MiLuchaData.saveState(state);
      renderMain();
    }
  };

  window.sendPayReminder = function (id) {
    const st = state.students.find(s => s.id === id);
    if (!st) return;
    pushWaMessage(st, 'Recordatorio Pensión', `🦉 *Academia MI LUCHA (${getSedeName(st.sedeId)})*: Estimado(a) ${st.apoderado}, le recordamos que la pensión de ${st.name} (S/ ${st.monto}) se encuentra ${st.pensionStatus.toLowerCase()}.`);
    alert(`Recordatorio enviado a la cola de WhatsApp Virtualizado para ${st.apoderado}.`);
  };

  window.notifyAttWa = function (attId) {
    const a = state.attendance.find(x => x.id === attId);
    const st = a ? state.students.find(s => s.id === a.studentId) : null;
    if (!st) return;
    pushWaMessage(st, a.status, `🦉 *Academia MI LUCHA (${getSedeName(st.sedeId)})*: Estimado(a) ${st.apoderado}, le informamos el registro de asistencia de ${st.name}: *${a.status}* (${a.time}).`);
    alert(`Notificación enviada a ${st.apoderado} vía WhatsApp Virtualizado.`);
  };

  window.justifyAbsence = function (attId) {
    const a = state.attendance.find(x => x.id === attId);
    if (a) {
      a.status = 'Justificado';
      window.MiLuchaData.saveState(state);
      renderMain();
    }
  };

  window.updateSimScore = function (id, field, val) {
    const st = state.students.find(s => s.id === id);
    if (st) {
      st[field] = Number(val) || 0;
      window.MiLuchaData.saveState(state);
      renderMain();
    }
  };

  window.simulateCsvImport = function () {
    state.students.forEach(s => { s.buenas = Math.min(100, s.buenas + 1); });
    window.MiLuchaData.saveState(state);
    alert('Carga masiva CSV/Excel simulada: se actualizaron puntajes de simulacro.');
    renderMain();
  };

  window.openAddAulaModal = function () {
    const name = prompt('Nombre de la nueva aula (Ej. Aula A-204):');
    if (!name) return;
    state.aulas.push({ id: 'au-' + Date.now(), sedeId: selectedSede === 'all' ? '3-marias' : selectedSede, cicloId: 'anual-sm', name, turno: 'Mañana', capacidad: 35 });
    window.MiLuchaData.saveState(state);
    renderMain();
  };

  window.openAddMaterialModal = function () {
    const titulo = prompt('Título del boletín PDF:');
    if (!titulo) return;
    state.materiales.unshift({ id: 'mat-' + Date.now(), curso: 'Álgebra', titulo, ciclo: 'Anual San Marcos', fecha: '09/12/2026', archivo: 'nuevo_boletin.pdf' });
    window.MiLuchaData.saveState(state);
    renderMain();
  };

  window.setStaffRoleFilter = function (v) { staffRoleFilter = v; renderMain(); };
  window.setStaffStatusFilter = function (v) { staffStatusFilter = v; renderMain(); };

  function toMinutes(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  function markStaffNow(staffId) {
    const stf = (state.staff || []).find(s => s.id === staffId);
    if (!stf) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const nowStr = `${hh}:${mm}`;
    const diff = toMinutes(nowStr) - toMinutes(stf.scheduleStart);
    stf.checkIn = nowStr;
    if (diff > 0) {
      stf.status = 'Tardanza';
      stf.lateMinutes = diff;
    } else {
      stf.status = 'Puntual';
      stf.lateMinutes = 0;
    }
    stf.monthlyHours = (Number(stf.monthlyHours) || 0) + 2;
    playBeep(true);
    window.MiLuchaData.saveState(state);
    renderMain();
  }

  window.quickCheckInStaff = markStaffNow;

  window.openStaffCheckInModal = function () {
    const root = document.getElementById('modalRoot');
    root.style.display = 'block';
    root.innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this) closeStaffModal()">
        <div class="modal-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <h3 style="margin:0; font-size:17px;">Registrar Ingreso / Salida Personal</h3>
            <button class="btn btn-ghost btn-sm" onclick="closeStaffModal()">✕</button>
          </div>
          <p style="margin:0 0 12px; font-size:13px; color:var(--ink-soft);">Simula el escaneo de fotocheck QR o selecciona al docente/coordinador:</p>
          <select id="modalStaffSelect" class="select" style="margin-bottom:14px;">
            ${(state.staff || []).map(s => `<option value="${s.id}">${s.name} (${s.code} · ${s.scheduleStart})</option>`).join('')}
          </select>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button class="btn btn-outline btn-sm" onclick="closeStaffModal()">Cancelar</button>
            <button class="btn btn-primary btn-sm" onclick="submitStaffCheckIn()">Escanear Fotocheck QR</button>
          </div>
        </div>
      </div>
    `;
  };

  window.closeStaffModal = function () {
    const root = document.getElementById('modalRoot');
    root.style.display = 'none';
    root.innerHTML = '';
  };

  window.submitStaffCheckIn = function () {
    const sel = document.getElementById('modalStaffSelect');
    if (sel && sel.value) {
      markStaffNow(sel.value);
    }
    window.closeStaffModal();
  };

  window.assignStaffReplacement = function (staffId) {
    const stf = (state.staff || []).find(s => s.id === staffId);
    if (!stf) return;
    const rep = prompt(`Asignar docente de reemplazo para ${stf.area} (${stf.specialty}):`, 'Prof. Luis Navarro');
    if (!rep) return;
    stf.replacement = rep.trim();
    window.MiLuchaData.saveState(state);
    renderMain();
  };

  window.exportStaffCsv = function () {
    const headers = ['Codigo', 'Nombre', 'Rol', 'Especialidad', 'Aula/Area', 'Bloque Horario', 'Hora Ingreso', 'Estado', 'Tardanza (min)', 'Horas Mes'];
    const rows = (state.staff || []).map(s => [
      s.code,
      `"${s.name}"`,
      s.role,
      `"${s.specialty}"`,
      `"${s.area}"`,
      `${s.scheduleStart}-${s.scheduleEnd}`,
      s.checkIn,
      s.status,
      s.lateMinutes,
      s.monthlyHours
    ].join(','));
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reporte_horas_personal_milucha.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ---------------- ADMIN: CONFIGURACION Y AUDITORIA ----------------
  function viewAdmConfig() {
    return `
      <div style="margin-bottom:18px;">
        <h1 style="margin:0; font-size:22px;">Configuración y Auditoría (DC Corp)</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Soporte técnico, usuarios, respaldos y logs de actividad</p>
      </div>

      <div class="grid-4" style="margin-bottom:18px;">
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Servidor Cloud</span><strong style="display:block;font-size:18px;margin-top:4px;">Online 24/7</strong><span class="kpi-sub">Ubuntu + Nginx + SSL</span></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Respaldos</span><strong style="display:block;font-size:18px;margin-top:4px;">Diario 03:00 a.m.</strong><span class="kpi-sub">Último backup OK</span></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Usuarios Activos</span><strong style="display:block;font-size:18px;margin-top:4px;">${(state.usersAccounts || []).length} cuentas</strong><span class="kpi-sub">6 perfiles configurados</span></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Soporte Técnico</span><strong style="display:block;font-size:18px;margin-top:4px;">DC Corp</strong><span class="kpi-sub">www.dccorp.lat</span></div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <h3 style="margin:0 0 12px; font-size:16px;">Gestión de Usuarios y Contraseñas</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Usuario</th><th>Nombre</th><th>Perfil</th><th>Último Acceso</th><th>Acción</th></tr></thead>
            <tbody>
              ${(state.usersAccounts || []).map(u => `
                <tr>
                  <td><strong>${u.user}</strong></td>
                  <td>${u.name}</td>
                  <td><span class="badge badge-neutral">${u.role}</span></td>
                  <td>${u.lastLogin}</td>
                  <td><button class="btn btn-outline btn-sm" onclick="resetUserPass('${u.user}')">Restablecer Clave</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="margin:0 0 12px; font-size:16px;">Logs de Actividad del Sistema</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Hora</th><th>Usuario</th><th>Evento</th></tr></thead>
            <tbody>
              ${(state.auditLogs || []).map(l => `
                <tr><td><strong>${l.time}</strong></td><td>${l.user}</td><td>${l.action}</td></tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ---------------- CONTABILIDAD ----------------
  function viewConPagos() {
    const list = filteredStudents();
    const m = state.dashboardMetrics;
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Pensiones y Cobranza</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Recaudación: ${m.recaudacionPct}% al día · S/ ${m.porCobrar.toLocaleString('es-PE')} por cobrar · ${m.vencidos} vencidos</p>
        </div>
        ${sedeFilterBar()}
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>Alumno</th><th>Sede</th><th>Apoderado</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            ${list.map(s => {
              const badge = s.pensionStatus === 'Al día' ? 'badge-ok' : (s.pensionStatus === 'Por vencer' ? 'badge-warn' : 'badge-bad');
              return `
                <tr>
                  <td><strong>${s.name}</strong><br><span style="font-size:11.5px;color:var(--ink-soft);">DNI ${s.dni}</span></td>
                  <td>${getSedeName(s.sedeId)}</td>
                  <td>${s.apoderado}<br><span style="font-size:11.5px;color:var(--ink-soft);">${s.phone}</span></td>
                  <td><strong>S/ ${s.monto}</strong></td>
                  <td><span class="badge ${badge}">${s.pensionStatus}</span></td>
                  <td>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      <button class="btn btn-primary btn-sm" onclick="openPayModal('${s.id}')">Registrar Pago</button>
                      <button class="btn btn-outline btn-sm" onclick="sendPayReminder('${s.id}')">Recordatorio WA</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewConPlanilla() {
    const staff = state.staff || [];
    const totalPay = staff.reduce((acc, s) => acc + (Number(s.monthlyHours) || 0) * (Number(s.hourlyRate) || 0), 0);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Cálculo de Pago a Docentes y Personal</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Basado en el reporte mensual de horas dictadas</p>
        </div>
        <button class="btn btn-outline btn-sm" onclick="exportStaffCsv()">Exportar Planilla CSV</button>
      </div>

      <div class="card" style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
        <div>
          <span style="font-size:12px; color:var(--ink-soft);">Total Planilla Estimada del Mes</span>
          <strong style="display:block; font-size:26px;">S/ ${totalPay.toLocaleString('es-PE')}</strong>
        </div>
        <span class="badge badge-neutral">${staff.reduce((a, s) => a + s.monthlyHours, 0)} horas acumuladas</span>
      </div>

      <div class="table-wrap">
        <table>
          <thead><tr><th>Personal</th><th>Rol</th><th>Horas (Mes)</th><th>Tarifa / Hora (S/)</th><th>Total a Pagar</th></tr></thead>
          <tbody>
            ${staff.map(s => `
              <tr>
                <td><strong>${s.name}</strong><br><span style="font-size:11.5px;color:var(--ink-soft);">${s.specialty}</span></td>
                <td>${s.role}</td>
                <td><strong>${s.monthlyHours} hrs</strong></td>
                <td><input class="input" type="number" style="width:84px;padding:5px 8px;" value="${s.hourlyRate || 30}" onchange="updateHourlyRate('${s.id}', this.value)" /></td>
                <td><strong>S/ ${(s.monthlyHours * (s.hourlyRate || 30)).toLocaleString('es-PE')}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewConRecibos() {
    return `
      <div style="margin-bottom:18px;">
        <h1 style="margin:0; font-size:22px;">Comprobantes y Recibos Emitidos</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Historial de pagos por Yape, Plin, Transferencia y Efectivo</p>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Recibo</th><th>Fecha</th><th>Alumno</th><th>Sede</th><th>Método</th><th>Monto</th></tr></thead>
          <tbody>
            ${(state.paymentReceipts || []).map(r => `
              <tr>
                <td><strong>${r.id}</strong></td>
                <td>${r.date}</td>
                <td>${r.studentName}</td>
                <td>${r.sede}</td>
                <td><span class="badge badge-neutral">${r.method}</span></td>
                <td><strong>S/ ${r.amount}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ---------------- PROFESORES ----------------
  function viewProHorario() {
    const teachers = (state.staff || []).filter(s => s.role === 'Docente');
    const me = teachers.find(t => t.id === activeTeacherId) || teachers[0];
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Mi Horario y Horas Dictadas</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Bloques asignados, marcaciones y acumulado mensual</p>
        </div>
        <select class="select" style="width:auto;" onchange="setActiveTeacher(this.value)">
          ${teachers.map(t => `<option value="${t.id}" ${t.id === me.id ? 'selected' : ''}>${t.name} (${t.specialty})</option>`).join('')}
        </select>
      </div>

      <div class="grid-3" style="margin-bottom:18px;">
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Bloque Asignado</span><strong style="display:block;font-size:20px;margin-top:4px;">${me.scheduleStart} - ${me.scheduleEnd}</strong><span class="kpi-sub">${me.area}</span></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Última Marcación</span><strong style="display:block;font-size:20px;margin-top:4px;">${me.checkIn}</strong><span class="kpi-sub">Estado: ${me.status}</span></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Horas Acumuladas (Mes)</span><strong style="display:block;font-size:24px;margin-top:4px;">${me.monthlyHours} hrs</strong><span class="kpi-sub">Listo para planilla</span></div>
      </div>
    `;
  }

  function viewProCoordMat() {
    const teachers = (state.staff || []).filter(s => s.role === 'Docente');
    const me = teachers.find(t => t.id === activeTeacherId) || teachers[0];
    const mats = (state.teacherMaterials || []).filter(m => m.target === 'ALL' || m.target === me.id);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Material Enviado por Coordinación</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Temas asignados para ${me.name} y boletines generales</p>
        </div>
        <select class="select" style="width:auto;" onchange="setActiveTeacher(this.value)">
          ${teachers.map(t => `<option value="${t.id}" ${t.id === me.id ? 'selected' : ''}>${t.name}</option>`).join('')}
        </select>
      </div>
      <div class="grid-3">
        ${mats.map(m => `
          <div class="card">
            <span class="badge ${m.target === 'ALL' ? 'badge-ok' : 'badge-neutral'}" style="margin-bottom:8px;">${m.type}</span>
            <h3 style="margin:0 0 6px; font-size:15px;">${m.title}</h3>
            <p style="margin:0 0 12px; font-size:12px; color:var(--ink-soft);">Por: ${m.uploadedBy} · ${m.date}</p>
            <button class="btn btn-outline btn-sm" onclick="alert('Descargando ${m.fileName}')">Descargar PDF</button>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ---------------- COORDINADORAS: TUTORIA Y MATERIAL PROFESORES ----------------
  function viewCooTutoria() {
    const atRisk = state.students.filter((_, idx) => idx % 3 === 2).slice(0, 5);
    return `
      <div style="margin-bottom:18px;">
        <h1 style="margin:0; font-size:22px;">Tutoría y Riesgo de Deserción</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Alumnos con 2+ faltas injustificadas en la semana y justificación de asistencias</p>
      </div>
      <div class="table-wrap" style="margin-bottom:18px;">
        <table>
          <thead><tr><th>Alumno en Riesgo</th><th>Sede</th><th>Apoderado</th><th>Faltas Semana</th><th>Acción</th></tr></thead>
          <tbody>
            ${atRisk.map(s => `
              <tr>
                <td><strong>${s.name}</strong></td>
                <td>${getSedeName(s.sedeId)}</td>
                <td>${s.apoderado} (${s.phone})</td>
                <td><span class="badge badge-bad">2 faltas</span></td>
                <td><button class="btn btn-primary btn-sm" onclick="sendPayReminder('${s.id}')">Contactar Apoderado WA</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewCooMatProf() {
    const teachers = (state.staff || []).filter(s => s.role === 'Docente');
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:18px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Material para Profesores</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Sube temas específicos por docente o un boletín general para todos</p>
        </div>
      </div>

      <div class="card" style="margin-bottom:18px;">
        <form onsubmit="submitTeacherMaterial(event)" style="display:grid; gap:12px;">
          <div class="grid-3">
            <div>
              <label class="label">Destinatario</label>
              <select id="tmTarget" class="select">
                <option value="ALL">Boletín General (Todos los Profesores)</option>
                ${teachers.map(t => `<option value="${t.id}">Tema para: ${t.name} (${t.specialty})</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="label">Título del Tema o Boletín</label>
              <input id="tmTitle" class="input" type="text" required placeholder="Ej. Temario Sem. 10: Geometría del Espacio" />
            </div>
            <div>
              <label class="label">Archivo PDF</label>
              <input id="tmFile" class="input" type="text" value="temario_sem10.pdf" required />
            </div>
          </div>
          <div><button type="submit" class="btn btn-primary btn-sm">Publicar Material a Profesores</button></div>
        </form>
      </div>

      <div class="grid-3">
        ${(state.teacherMaterials || []).map(m => {
          const targetName = m.target === 'ALL' ? 'Todos los Profesores' : ((state.staff || []).find(s => s.id === m.target)?.name || m.target);
          return `
            <div class="card">
              <span class="badge ${m.target === 'ALL' ? 'badge-ok' : 'badge-neutral'}" style="margin-bottom:8px;">${m.type} · ${targetName}</span>
              <h4 style="margin:0 0 6px; font-size:14.5px;">${m.title}</h4>
              <p style="margin:0; font-size:12px; color:var(--ink-soft);">${m.fileName} · ${m.date}</p>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  // ---------------- CHAT INTERNO ----------------
  function viewChatInterno() {
    const msgs = (state.internalChat || []).filter(c => c.channel === chatChannel);
    return `
      <div style="margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Chat Interno de la Intranet</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Comunicación directa entre Profesores, Coordinación y Dirección</p>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
        <button class="btn ${chatChannel === 'general' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setChatChannel('general')"># General Académico</button>
        <button class="btn ${chatChannel === 'reemplazos' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setChatChannel('reemplazos')"># Reemplazos y Aulas</button>
        <button class="btn ${chatChannel === 'temarios' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setChatChannel('temarios')"># Boletines y Temarios</button>
      </div>

      <div class="card" style="display:flex; flex-direction:column; gap:12px;">
        <div style="display:grid; gap:10px; max-height:360px; overflow-y:auto; padding-right:4px;">
          ${msgs.map(m => `
            <div style="padding:10px 12px; border:1px solid var(--border); border-radius:12px; background:var(--surface);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <span><strong>${m.sender}</strong> <span class="badge badge-neutral">${m.role}</span></span>
                <span style="font-size:11.5px; color:var(--ink-soft);">${m.time}</span>
              </div>
              <p style="margin:0; font-size:13.5px;">${m.text}</p>
            </div>
          `).join('')}
        </div>
        <form onsubmit="sendChatMessage(event)" style="display:flex; gap:8px; border-top:1px solid var(--border); padding-top:12px;">
          <input id="chatInput" class="input" type="text" required placeholder="Escribe un mensaje al equipo..." />
          <button type="submit" class="btn btn-primary btn-sm">Enviar</button>
        </form>
      </div>
    `;
  }

  window.resetUserPass = function (user) {
    alert(`Contraseña restablecida para ${user}. Se notificó al usuario.`);
  };

  window.openPayModal = function (studentId) {
    const st = state.students.find(s => s.id === studentId);
    if (!st) return;
    const root = document.getElementById('modalRoot');
    root.style.display = 'block';
    root.innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this) closeStaffModal()">
        <div class="modal-card">
          <h3 style="margin:0 0 8px;">Registrar Pago · ${st.name}</h3>
          <p style="margin:0 0 12px; font-size:13px; color:var(--ink-soft);">Monto: <strong>S/ ${st.monto}</strong> · ${getSedeName(st.sedeId)}</p>
          <label class="label">Método de Pago</label>
          <select id="payMethodSelect" class="select" style="margin-bottom:14px;">
            <option value="Yape">Yape</option>
            <option value="Plin">Plin</option>
            <option value="Transferencia">Transferencia</option>
            <option value="Efectivo">Efectivo</option>
          </select>
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button class="btn btn-outline btn-sm" onclick="closeStaffModal()">Cancelar</button>
            <button class="btn btn-primary btn-sm" onclick="confirmStudentPay('${st.id}')">Confirmar y Emitir Recibo</button>
          </div>
        </div>
      </div>
    `;
  };

  window.confirmStudentPay = function (studentId) {
    const st = state.students.find(s => s.id === studentId);
    const method = document.getElementById('payMethodSelect')?.value || 'Yape';
    if (st) {
      st.pensionStatus = 'Al día';
      st.ultimoPago = '09/12/2026';
      state.paymentReceipts = state.paymentReceipts || [];
      state.paymentReceipts.unshift({
        id: 'REC-' + String(Math.floor(1000 + Math.random() * 9000)),
        date: '09/12/2026',
        studentName: st.name,
        sede: getSedeName(st.sedeId),
        amount: st.monto,
        method
      });
      window.MiLuchaData.saveState(state);
    }
    window.closeStaffModal();
    renderMain();
  };

  window.updateHourlyRate = function (staffId, val) {
    const stf = (state.staff || []).find(s => s.id === staffId);
    if (stf) {
      stf.hourlyRate = Number(val) || 0;
      window.MiLuchaData.saveState(state);
      renderMain();
    }
  };

  window.setActiveTeacher = function (id) { activeTeacherId = id; renderMain(); };
  window.setChatChannel = function (ch) { chatChannel = ch; renderMain(); };

  window.submitTeacherMaterial = function (e) {
    e.preventDefault();
    const target = document.getElementById('tmTarget').value;
    const title = document.getElementById('tmTitle').value.trim();
    const fileName = document.getElementById('tmFile').value.trim();
    if (!title) return;
    state.teacherMaterials = state.teacherMaterials || [];
    state.teacherMaterials.unshift({
      id: 'tm-' + Date.now(),
      target,
      type: target === 'ALL' ? 'Boletín General' : 'Tema Asignado',
      title,
      week: 'Sem 09',
      uploadedBy: 'Coordinación Académica',
      date: '09/12/2026',
      fileName
    });
    window.MiLuchaData.saveState(state);
    renderMain();
  };

  window.sendChatMessage = function (e) {
    e.preventDefault();
    const inp = document.getElementById('chatInput');
    const text = inp.value.trim();
    if (!text) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const roleMap = { admin: 'Admin', direccion: 'Dirección', profesor: 'Profesor', coordinadora: 'Coordinación' };
    state.internalChat = state.internalChat || [];
    state.internalChat.push({
      id: 'ch-' + Date.now(),
      channel: chatChannel,
      sender: ROLE_LABELS[currentRole] || 'Usuario',
      role: roleMap[currentRole] || 'Equipo',
      time,
      text
    });
    window.MiLuchaData.saveState(state);
    renderMain();
  };

  document.getElementById('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    loginAs('direccion');
  });

  document.getElementById('quickRoleSwitch').addEventListener('change', function (e) {
    loginAs(e.target.value);
  });

  lucide.createIcons();
})();
