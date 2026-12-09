(function () {
  function renderInteractiveKpis(state, activeKpiId) {
    const k = state.kpiDetails;
    const tiles = [
      { id: 1, title: 'Alumnos Activos', val: '342 alumnos', sub: '+14 esta semana' },
      { id: 2, title: 'Asistencia Hoy', val: '91.8%', sub: '294 punt. · 20 tard. · 28 falt.' },
      { id: 3, title: 'Riesgo Deserción', val: `${k.riesgoDesercion.filter(r => r.status === 'Pendiente').length} en alerta`, sub: '2+ faltas injustificadas' },
      { id: 4, title: 'Simulacro #08', val: '1,168 pts', sub: '+42 pts vs Sem #07 · 48 cómputo' },
      { id: 5, title: 'Personal Hoy', val: '18/19 doc.', sub: '4/4 coord. · 1 tardanza' },
      { id: 6, title: 'Recaudación', val: '85.4% al día', sub: 'S/ 14,850 por cobrar' }
    ];

    let drilldownHtml = '';
    if (activeKpiId === 1) {
      drilldownHtml = `
        <div class="kpi-drilldown">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <div>
              <h3 style="margin:0; font-size:16px;">Desglose de Alumnos Activos (342 alumnos)</h3>
              <span style="font-size:12px; color:var(--ink-soft);">Ocupación total instalada: <strong>${k.ocupacionPct}%</strong></span>
            </div>
            <div style="width:220px;">
              <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${k.ocupacionPct}%;"></div></div>
            </div>
          </div>
          <div class="grid-3">
            ${k.ciclosDesglose.map(c => `
              <div style="padding:12px; border:1px solid var(--border); border-radius:12px; background:var(--surface);">
                <strong style="display:block; margin-bottom:8px;">${c.ciclo} (${c.total})</strong>
                ${c.aulas.map(a => `
                  <div style="display:flex; justify-content:space-between; font-size:12.5px; padding:4px 0; border-bottom:1px solid var(--border);">
                    <span>${a.name}</span>
                    <span><strong>${a.count}/${a.cap}</strong> ${a.lleno ? '<span class="badge badge-warn">Lleno</span>' : ''}</span>
                  </div>
                `).join('')}
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (activeKpiId === 2) {
      drilldownHtml = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:16px;">Asistencia en Vivo Hoy (91.8% · 294 puntuales, 20 tardanzas, 28 faltas)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Alumno</th><th>Aula</th><th>Hora Ingreso</th><th>Estado</th><th>Acción</th></tr></thead>
              <tbody>
                ${state.students.slice(0, 5).map((s, i) => {
                  const isLate = i === 2;
                  const isAbs = i === 3;
                  const st = isAbs ? 'Falta' : (isLate ? 'Tardanza' : 'Puntual');
                  const b = isAbs ? 'badge-bad' : (isLate ? 'badge-warn' : 'badge-ok');
                  return `
                    <tr>
                      <td><strong>${s.name}</strong></td>
                      <td>${s.aulaId}</td>
                      <td>${isAbs ? '--:--' : (isLate ? '07:58' : '07:40')}</td>
                      <td><span class="badge ${b}">${st}</span></td>
                      <td><button class="btn btn-outline btn-sm" onclick="notifyStudentWa('${s.id}', '${st}')">Notificar WhatsApp</button></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeKpiId === 3) {
      drilldownHtml = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:16px;">Alumnos en Riesgo de Deserción (9 alertas · 2+ faltas injustificadas)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>DNI</th><th>Alumno</th><th>Ciclo / Aula</th><th>Apoderado</th><th>Motivo</th><th>Acción</th></tr></thead>
              <tbody>
                ${k.riesgoDesercion.map(r => `
                  <tr>
                    <td>${r.dni}</td>
                    <td><strong>${r.name}</strong></td>
                    <td>${r.ciclo} · ${r.aula}</td>
                    <td>${r.phone}</td>
                    <td>${r.motivo}</td>
                    <td>
                      ${r.status === 'Contactado'
                        ? '<span class="badge badge-ok">Contactado</span>'
                        : `<button class="btn btn-primary btn-sm" onclick="registrarLlamadaTutoria('${r.id}')">Registrar Llamada</button>`}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeKpiId === 4) {
      drilldownHtml = `
        <div class="kpi-drilldown">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px;">
            <h3 style="margin:0; font-size:16px;">Simulacro Semanal #08 · Promedio 1,168 pts</h3>
            <span class="badge badge-ok">${k.simulacro08.zonaComputo} alumnos en Zona de Cómputo</span>
          </div>
          <div class="grid-2">
            <div class="table-wrap">
              <table>
                <thead><tr><th>#</th><th>Top 5 General</th><th>Ciclo</th><th>Puntaje</th></tr></thead>
                <tbody>
                  ${k.simulacro08.top5.map((t, i) => `
                    <tr><td><strong>#${i + 1}</strong></td><td>${t.name}</td><td>${t.ciclo}</td><td><strong>${t.score}</strong></td></tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
            <div class="card" style="padding:12px;">
              <strong style="display:block; margin-bottom:8px; font-size:13.5px;">Rendimiento por Curso (% Aciertos)</strong>
              ${k.simulacro08.cursos.map(c => `
                <div style="margin-bottom:6px;">
                  <div style="display:flex; justify-content:space-between; font-size:12px;"><span>${c.name}</span><strong>${c.pct}%</strong></div>
                  <div class="progress-bar-track" style="height:6px;"><div class="progress-bar-fill" style="width:${c.pct}%;"></div></div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    } else if (activeKpiId === 5) {
      drilldownHtml = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:16px;">Control de Personal Hoy (18/19 docentes · 4/4 coordinadoras)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Personal</th><th>Aula / Área</th><th>Horario</th><th>Ingreso</th><th>Estado</th><th>Acción</th></tr></thead>
              <tbody>
                ${state.staff.map(s => {
                  const b = s.status === 'Puntual' ? 'badge-ok' : (s.status === 'Tardanza' ? 'badge-warn' : 'badge-bad');
                  const lbl = s.status === 'Tardanza' ? `Tardanza (${s.lateMinutes}m)` : (s.replacement ? `Reemplazo: ${s.replacement}` : s.status);
                  return `
                    <tr>
                      <td><strong>${s.name}</strong></td>
                      <td>${s.area}</td>
                      <td>${s.scheduleStart}-${s.scheduleEnd}</td>
                      <td>${s.checkIn}</td>
                      <td><span class="badge ${b}">${lbl}</span></td>
                      <td>
                        <div style="display:flex; gap:6px;">
                          ${s.status === 'Pendiente' ? `<button class="btn btn-primary btn-sm" onclick="assignStaffReplacement('${s.id}')">Asignar Reemplazo</button>` : ''}
                          <button class="btn btn-outline btn-sm" onclick="openTopChat()">Chatear</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeKpiId === 6) {
      const r = k.recaudacion;
      drilldownHtml = `
        <div class="kpi-drilldown">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h3 style="margin:0; font-size:16px;">Recaudación y Morosidad (85.4% al día)</h3>
              <p style="margin:4px 0 0; font-size:13px; color:var(--ink-muted);">Recaudado: <strong>S/ ${r.recaudadoMes.toLocaleString('es-PE')}</strong> · Pendiente: <strong>S/ ${r.porCobrar.toLocaleString('es-PE')}</strong> (${r.vencidos} vencidos)</p>
            </div>
            <button class="btn btn-primary btn-sm" onclick="enviarRecordatorioMasivo()">Enviar Recordatorio Masivo WA</button>
          </div>
        </div>
      `;
    }

    return `
      <div class="grid-6" style="margin-bottom:14px;">
        ${tiles.map(t => `
          <button type="button" class="kpi-tile ${activeKpiId === t.id ? 'active' : ''}" onclick="selectKpiTile(${t.id})">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
              <span style="font-size:11.5px; color:var(--ink-soft); font-weight:600;">${t.title}</span>
              <span class="kpi-tile-dot"></span>
            </div>
            <strong style="display:block; font-size:19px; letter-spacing:-0.02em;">${t.val}</strong>
            <span style="display:block; font-size:11px; color:var(--ink-soft); margin-top:4px;">${t.sub}</span>
          </button>
        `).join('')}
      </div>
      ${drilldownHtml}
    `;
  }

  function renderKpiLegend() {
    return `
      <details open class="card anim-in" style="margin-top:18px;">
        <summary style="cursor:pointer; font-weight:700; font-size:15px; display:flex; align-items:center; justify-content:space-between;">
          <span>Guía y Leyenda Explicativa de KPIs Gerenciales</span>
          <span class="badge badge-neutral">Fórmulas y Umbrales</span>
        </summary>
        <div class="grid-3" style="margin-top:12px; font-size:12.5px; color:var(--ink-muted);">
          <div style="padding:10px; background:var(--surface); border-radius:10px; border:1px solid var(--border);"><strong>Alumnos Activos:</strong> Matriculados vigentes en Anual SM, Semestral UNI y Repaso.</div>
          <div style="padding:10px; background:var(--surface); border-radius:10px; border:1px solid var(--border);"><strong>Asistencia Diaria (%):</strong> Ingresos antes del cierre de puerta / total matriculado (meta &ge; 90%).</div>
          <div style="padding:10px; background:var(--surface); border-radius:10px; border:1px solid var(--border);"><strong>Riesgo de Deserción:</strong> Alumnos con 2+ faltas injustificadas en la semana (llamada obligatoria).</div>
          <div style="padding:10px; background:var(--surface); border-radius:10px; border:1px solid var(--border);"><strong>Simulacro y Zona de Cómputo:</strong> Promedio semanal DECO/UNI y alumnos sobre puntaje mínimo de ingreso.</div>
          <div style="padding:10px; background:var(--surface); border-radius:10px; border:1px solid var(--border);"><strong>Tasa de Recaudación (%):</strong> Pensiones canceladas frente al saldo pendiente del mes.</div>
          <div style="padding:10px; background:var(--surface); border-radius:10px; border:1px solid var(--border);"><strong>Personal y Horas Dictadas:</strong> Puntualidad en vivo y horas acumuladas para planilla mensual.</div>
        </div>
      </details>
    `;
  }

  function renderInternalChat(state, activeChannel, isTyping) {
    const channels = [
      { id: 'sala-docentes-y-coordinacion', label: '# sala-docentes-y-coordinacion', online: 'Grupo' },
      { id: 'direccion-y-coordinacion', label: '# direccion-y-coordinacion', online: 'Grupo' },
      { id: 'soporte-tecnico-dccorp', label: '# soporte-tecnico-dccorp', online: 'Grupo' },
      { id: 'dm-carlos', label: 'Prof. Carlos Mendoza', online: 'En aula' },
      { id: 'dm-andrea', label: 'Lic. Andrea Paredes', online: 'En línea' },
      { id: 'dm-soporte', label: 'Soporte DC Corp', online: 'En línea' }
    ];
    const msgs = (state.internalChat || []).filter(m => m.channel === activeChannel);

    return `
      <div class="grid-2 anim-in" style="grid-template-columns: 1fr; gap:14px;">
        <div class="card" style="padding:14px;">
          <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
            ${channels.map(c => `
              <button class="btn ${activeChannel === c.id ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setChatChannel('${c.id}')">
                <span style="width:7px;height:7px;border-radius:999px;background:${c.online === 'Grupo' ? '#71717a' : '#10b981'};display:inline-block;"></span>
                ${c.label}
              </button>
            `).join('')}
          </div>

          <div style="display:grid; gap:10px; max-height:320px; overflow-y:auto; padding:8px 4px; border-top:1px solid var(--border); border-bottom:1px solid var(--border);">
            ${msgs.length ? msgs.map(m => `
              <div class="anim-in" style="padding:10px 12px; border:1px solid var(--border); border-radius:12px; background:var(--surface);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                  <span><strong>${m.sender}</strong> <span class="badge badge-neutral">${m.role}</span> ${m.ref ? `<span class="badge badge-ok">${m.ref}</span>` : ''}</span>
                  <span style="font-size:11px; color:var(--ink-soft);">${m.time}</span>
                </div>
                <p style="margin:0; font-size:13.5px;">${m.text}</p>
              </div>
            `).join('') : '<p style="font-size:13px; color:var(--ink-soft); padding:12px;">No hay mensajes en este canal aún.</p>'}
            ${isTyping ? `<div style="padding:6px 10px; font-size:12px; color:var(--ink-soft); display:flex; align-items:center; gap:4px;"><span>Escribiendo</span><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>` : ''}
          </div>

          <form onsubmit="sendChatMessage(event)" style="display:flex; gap:8px; flex-wrap:wrap; margin-top:12px;">
            <select id="chatRefSelect" class="select" style="width:auto; min-width:130px;">
              <option value="">Sin etiqueta</option>
              <option value="Aula 101">Ref: Aula 101</option>
              <option value="Aula 201">Ref: Aula 201</option>
              <option value="Simulacro #08">Ref: Simulacro #08</option>
            </select>
            <input id="chatInput" class="input" style="flex:1; min-width:180px;" type="text" required placeholder="Escribe un mensaje en tiempo real..." />
            <button type="submit" class="btn btn-primary btn-sm">Enviar</button>
          </form>
        </div>
      </div>
    `;
  }

  function renderBroadcastCenter(state) {
    return `
      <div class="card anim-in" style="margin-bottom:16px;">
        <h3 style="margin:0 0 10px; font-size:16px;">Emisión de Comunicados Masivos</h3>
        <form onsubmit="publishAnnouncement(event)" style="display:grid; gap:10px;">
          <div class="grid-3">
            <div>
              <label class="label">Destinatarios</label>
              <select id="annTarget" class="select">
                <option value="Todos los Alumnos">Todos los Alumnos</option>
                <option value="Anual San Marcos">Ciclo Anual San Marcos</option>
                <option value="Semestral UNI">Ciclo Semestral UNI</option>
                <option value="Repaso Intensivo">Ciclo Repaso</option>
                <option value="Aula 101">Aula 101</option>
                <option value="Todos los Docentes">Todos los Docentes</option>
              </select>
            </div>
            <div>
              <label class="label">Prioridad</label>
              <select id="annPriority" class="select">
                <option value="Informativo">Informativo</option>
                <option value="Importante">Importante (Simulacro / Pago)</option>
                <option value="Urgente">Urgente (Cambio Horario)</option>
              </select>
            </div>
            <div>
              <label class="label">Canal de Entrega</label>
              <select id="annChannel" class="select">
                <option value="Intranet + WhatsApp">Intranet + WhatsApp Masivo</option>
                <option value="Intranet">Solo Intranet</option>
                <option value="Intranet + Correo">Intranet + Correo</option>
              </select>
            </div>
          </div>
          <div>
            <label class="label">Título del Comunicado</label>
            <input id="annTitle" class="input" type="text" required placeholder="Ej. Cambio de aula para Seminario de Álgebra" />
          </div>
          <div>
            <label class="label">Mensaje</label>
            <textarea id="annBody" class="textarea" rows="2" required placeholder="Redacta el comunicado oficial..."></textarea>
          </div>
          <div>
            <button type="submit" class="btn btn-primary btn-sm">Publicar Comunicado en Vivo</button>
          </div>
        </form>
      </div>

      <div style="display:grid; gap:10px;">
        ${(state.announcements || []).map(a => {
          const b = a.priority === 'Urgente' ? 'badge-bad' : (a.priority === 'Importante' ? 'badge-warn' : 'badge-neutral');
          return `
            <div class="card">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="badge ${b}">${a.priority}</span>
                  <span class="badge badge-neutral">${a.target}</span>
                  ${a.isNew ? '<span class="badge badge-ok">Nuevo</span>' : ''}
                </div>
                <span style="font-size:11.5px; color:var(--ink-soft);">${a.date} · ${a.channel}</span>
              </div>
              <strong style="display:block; font-size:15px;">${a.title}</strong>
              <p style="margin:4px 0 0; font-size:13px; color:var(--ink-muted);">${a.body}</p>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  window.MiLuchaCore = {
    renderInteractiveKpis,
    renderKpiLegend,
    renderInternalChat,
    renderBroadcastCenter
  };
})();

(function () {
  let state = window.MiLuchaData.loadState();
  let currentRole = null;
  let currentTab = null;
  let activeKpiId = 1;
  let activeAdmKpi = 1;
  let activeConKpi = 1;
  let activeProKpi = 1;
  let activeCooKpi = 1;
  let auxSede = '3-marias';
  let auxMode = 'qr';
  let chatChannel = 'sala-docentes-y-coordinacion';
  let chatTyping = false;
  let unreadChatCount = 2;
  let backupProgress = 0;
  let backupRunning = false;
  let userSearch = '';
  let userRoleFilter = 'all';
  let payFilter = 'all';
  let paySearch = '';
  let stuCourseFilter = 'all';
  let stuAnnFilter = 'all';
  let dirCommTab = 'chat';
  let cooCommTab = 'chat';
  let dirRankSearch = '';
  let targetCareerPts = 1480;
  let simChart = null;
  let dirSimChart = null;
  let dirCourseChart = null;

  const ROLE_TABS = {
    admin: [
      { id: 'adm-infra', label: 'Infraestructura', icon: 'server' },
      { id: 'adm-usuarios', label: 'Usuarios', icon: 'users' },
      { id: 'adm-reglas', label: 'Reglas y Aulas', icon: 'sliders' },
      { id: 'chat-interno', label: 'Chat Soporte', icon: 'message-square' },
      { id: 'adm-logs', label: 'Auditoría', icon: 'shield-alert' }
    ],
    direccion: [
      { id: 'dir-dashboard', label: 'Dashboard KPIs', icon: 'layout-dashboard' },
      { id: 'dir-personal', label: 'Personal', icon: 'users' },
      { id: 'dir-comunicacion', label: 'Chat y Avisos', icon: 'megaphone' },
      { id: 'dir-ranking', label: 'Ranking', icon: 'trophy' },
      { id: 'dir-reportes', label: 'Reportes', icon: 'file-spreadsheet' }
    ],
    contabilidad: [
      { id: 'con-caja', label: 'Resumen Caja', icon: 'wallet' },
      { id: 'con-pagos', label: 'Cobranza', icon: 'credit-card' },
      { id: 'con-planilla', label: 'Planilla Horas', icon: 'calculator' },
      { id: 'con-becas', label: 'Becas', icon: 'award' }
    ],
    profesor: [
      { id: 'pro-panel', label: 'Mi Panel', icon: 'layout-dashboard' },
      { id: 'chat-interno', label: 'Chat Interno', icon: 'message-square' },
      { id: 'pro-horario', label: 'Horario y Marca', icon: 'clock' },
      { id: 'pro-materiales', label: 'Materiales', icon: 'book-open' },
      { id: 'pro-diagnostico', label: 'Diagnóstico', icon: 'bar-chart-2' }
    ],
    coordinadora: [
      { id: 'coo-operativo', label: 'KPIs Operativos', icon: 'layout-dashboard' },
      { id: 'aux-escaner', label: 'Puerta USB/QR', icon: 'scan-barcode' },
      { id: 'coo-comunicacion', label: 'Chat y Material', icon: 'megaphone' },
      { id: 'coo-tutoria', label: 'Tutoría', icon: 'user-check' },
      { id: 'coo-simulacros', label: 'Simulacros', icon: 'trophy' }
    ],
    alumno: [
      { id: 'alu-carne', label: 'Mi Carné 3D', icon: 'qr-code' },
      { id: 'alu-comunicados', label: 'Comunicados', icon: 'bell' },
      { id: 'alu-asistencias', label: 'Asistencias', icon: 'calendar-check' },
      { id: 'alu-evolucion', label: 'Simulacros', icon: 'line-chart' },
      { id: 'alu-materiales', label: 'Biblioteca', icon: 'folder-open' },
      { id: 'alu-pagos', label: 'Estado Cuenta', icon: 'receipt' }
    ]
  };

  const ROLE_USERS = {
    admin: { name: 'Soporte DC Corp', sub: 'Admin · Infraestructura & Seguridad' },
    direccion: { name: 'Dirección General', sub: 'Gerencia Académica · 3 Sedes' },
    contabilidad: { name: 'Área Contabilidad', sub: 'Administración Financiera' },
    profesor: { name: 'Prof. Carlos Mendoza', sub: 'Docente · Álgebra (Aula 101)' },
    coordinadora: { name: 'Lic. Andrea Paredes', sub: 'Coordinación · Puerta y Tutoría' },
    alumno: { name: 'Mateo Vargas Quispe', sub: 'Anual San Marcos · Aula 101' }
  };

  function safeIcons() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        if (window.lucide.icons) {
          window.lucide.createIcons({ icons: window.lucide.icons });
        } else {
          window.lucide.createIcons();
        }
      }
    } catch (_) {}
  }

  function getSedeName(id) {
    return (state.sedes.find(s => s.id === id) || {}).name || id;
  }

  function playBeep(ok = true) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = ok ? 920 : 320;
      g.gain.value = 0.07;
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, 110);
    } catch (_) {}
  }

  function renderBarcodeSvg(code) {
    let bars = '', x = 4;
    for (let i = 0; i < code.length; i++) {
      const c = code.charCodeAt(i);
      for (let b = 0; b < 4; b++) {
        const w = ((c >> b) & 1) ? 3 : 1.5;
        if (b % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="40" fill="#0A0A0A" />`;
        x += w + 1.5;
      }
    }
    return `<svg viewBox="0 0 ${Math.ceil(x + 4)} 40" style="width:100%;max-width:210px;height:40px;">${bars}</svg>`;
  }

  function loginAs(role) {
    currentRole = role;
    currentTab = ROLE_TABS[role][0].id;
    document.getElementById('loginView').style.display = 'none';
    document.getElementById('appView').style.display = 'flex';
    document.getElementById('activeUserName').textContent = ROLE_USERS[role].name;
    document.getElementById('roleSubtitle').textContent = ROLE_USERS[role].sub;
    document.querySelectorAll('#rolePillBar .role-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.role === role);
    });
    const chatBtn = document.getElementById('topChatBtn');
    if (chatBtn) chatBtn.style.display = (role === 'alumno' || role === 'contabilidad') ? 'none' : 'inline-flex';
    updateChatBadge();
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
    unreadChatCount = 2;
    updateChatBadge();
    renderMain();
  }

  function updateChatBadge() {
    const b = document.getElementById('topChatBadge');
    if (!b) return;
    b.textContent = unreadChatCount;
    b.style.display = unreadChatCount > 0 ? 'inline-flex' : 'none';
  }

  function renderNav() {
    const tabs = ROLE_TABS[currentRole];
    document.getElementById('desktopSidebar').innerHTML = tabs.map(t => `
      <button class="sidebar-btn ${currentTab === t.id ? 'active' : ''}" onclick="switchTab('${t.id}')">
        <i data-lucide="${t.icon}" style="width:17px;height:17px;"></i>
        <span>${t.label}</span>
      </button>
    `).join('');
    document.getElementById('mobileNav').innerHTML = tabs.map(t => `
      <button class="mobile-nav-btn ${currentTab === t.id ? 'active' : ''}" onclick="switchTab('${t.id}')">
        <i data-lucide="${t.icon}" style="width:18px;height:18px;"></i>
        <span>${t.label}</span>
      </button>
    `).join('');
    safeIcons();
  }

  function switchTab(id) {
    currentTab = id;
    if (id === 'chat-interno') {
      unreadChatCount = 0;
      updateChatBadge();
    }
    renderNav();
    renderMain();
  }

  function renderMain() {
    const main = document.getElementById('appMain');
    try {
      const views = {
        'adm-infra': viewAdmInfra,
        'adm-usuarios': viewAdmUsuarios,
        'adm-reglas': viewAdmReglas,
        'adm-logs': viewAdmLogs,
        'dir-dashboard': viewDirDashboard,
        'dir-personal': viewDirPersonal,
        'dir-comunicacion': viewDirComunicacion,
        'dir-ranking': viewDirRanking,
        'dir-reportes': viewDirReportes,
        'con-caja': viewConCaja,
        'con-pagos': viewConPagos,
        'con-planilla': viewConPlanilla,
        'con-becas': viewConBecas,
        'pro-panel': viewProPanel,
        'pro-horario': viewProHorario,
        'pro-materiales': viewProMateriales,
        'pro-diagnostico': viewProDiagnostico,
        'coo-operativo': viewCooOperativo,
        'aux-escaner': viewAuxScanner,
        'coo-comunicacion': viewCooComunicacion,
        'coo-tutoria': viewCooTutoria,
        'coo-simulacros': viewCooSimulacros,
        'alu-carne': viewAluCarne,
        'alu-comunicados': viewAluComunicados,
        'alu-asistencias': viewAluAsistencias,
        'alu-evolucion': viewAluEvolucion,
        'alu-materiales': viewAluMateriales,
        'alu-pagos': viewAluPagos,
        'chat-interno': () => `
          <div style="margin-bottom:14px;">
            <h1 style="margin:0; font-size:22px;">Chat Interno en Tiempo Real</h1>
            <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Canales operativos y mensajes directos 1 a 1</p>
          </div>
          ${window.MiLuchaCore.renderInternalChat(state, chatChannel, chatTyping)}
        `
      };
      main.innerHTML = `<div class="anim-in">${(views[currentTab] || viewDirDashboard)()}</div>`;
      safeIcons();
      afterRenderHooks();
    } catch (err) {
      main.innerHTML = `<div class="card"><strong>Error al renderizar la vista:</strong> ${err.message}</div>`;
    }
  }

  // ---------------- ROL 1: ADMIN ----------------
  function viewAdmInfra() {
    const adm = state.roleKpis.admin;
    const openTickets = adm.tickets.filter(t => t.status === 'Abierto').length;
    const tiles = [
      { id: 1, title: 'Disponibilidad Servidor', val: '99.98% Uptime', sub: 'Latencia 24 ms' },
      { id: 2, title: 'Usuarios en Plataforma', val: '372 cuentas', sub: '148 conectados hoy' },
      { id: 3, title: 'Respaldos y Seguridad', val: 'Backup 03:00 AM', sub: '0 alertas críticas' },
      { id: 4, title: 'Tickets e Incidencias', val: `${openTickets} abiertos`, sub: '14 resueltos este mes' }
    ];

    let drill = '';
    if (activeAdmKpi === 1) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Estado de Servicios Críticos y Carga</h3>
          <div class="grid-2">
            <div class="table-wrap">
              <table>
                <thead><tr><th>Servicio</th><th>Estado</th><th>Detalle</th></tr></thead>
                <tbody>
                  ${adm.services.map(s => `<tr><td><strong>${s.name}</strong></td><td><span class="badge badge-ok">${s.status}</span></td><td>${s.detail}</td></tr>`).join('')}
                </tbody>
              </table>
            </div>
            <div class="card">
              <div style="margin-bottom:12px;"><div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>Uso de CPU</span><strong>${adm.cpuPct}%</strong></div><div class="progress-bar-track"><div class="progress-bar-fill" style="width:${adm.cpuPct}%;"></div></div></div>
              <div><div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>Uso de Memoria RAM</span><strong>${adm.ramPct}%</strong></div><div class="progress-bar-track"><div class="progress-bar-fill" style="width:${adm.ramPct}%;"></div></div></div>
            </div>
          </div>
        </div>
      `;
    } else if (activeAdmKpi === 2) {
      drill = `
        <div class="kpi-drilldown">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
            <h3 style="margin:0; font-size:15.5px;">Desglose Exacto por Tipo de Perfil (372 cuentas)</h3>
            <button class="btn btn-outline btn-sm" onclick="switchTab('adm-usuarios')">Ir a Gestión de Usuarios</button>
          </div>
          <div class="grid-3">
            ${adm.usersBreakdown.map(u => `
              <div style="padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface);display:flex;justify-content:space-between;align-items:center;">
                <span>${u.role}</span><strong>${u.count}</strong>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (activeAdmKpi === 3) {
      drill = `
        <div class="kpi-drilldown">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
            <h3 style="margin:0; font-size:15.5px;">Últimas 5 Copias de Seguridad Automáticas</h3>
            <button class="btn btn-primary btn-sm" onclick="runBackupNow()">Ejecutar Backup Manual Ahora</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Archivo</th><th>Peso</th><th>Estado</th></tr></thead>
              <tbody>
                ${adm.backups.map(b => `<tr><td>${b.date}</td><td><strong>${b.file}</strong></td><td>${b.size}</td><td><span class="badge badge-ok">${b.status}</span></td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeAdmKpi === 4) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Tickets e Incidencias Técnicas</h3>
          <div style="display:grid;gap:8px;">
            ${adm.tickets.map(t => `
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface);">
                <div><strong>${t.title}</strong><br><span style="font-size:12px;color:var(--ink-soft);">Solicitado por: ${t.from}</span></div>
                <div style="display:flex;gap:6px;">
                  ${t.status === 'Abierto' ? `<button class="btn btn-primary btn-sm" onclick="resolveAdminTicket('${t.id}')">Marcar como Resuelto</button>` : `<span class="badge badge-ok">Resuelto</span>`}
                  <button class="btn btn-outline btn-sm" onclick="openTopChat()">Chat Soporte</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:14px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Panel Admin · Soporte Técnico DC Corp</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Haz clic en cualquier viñeta para ver el detalle técnico</p>
        </div>
      </div>
      ${backupRunning || backupProgress > 0 ? `
        <div class="card" style="margin-bottom:14px;">
          <div style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:6px;">
            <strong>${backupProgress >= 100 ? '✓ Backup completado con éxito' : 'Ejecutando copia de seguridad...'}</strong>
            <span>${backupProgress}%</span>
          </div>
          <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${backupProgress}%;"></div></div>
        </div>
      ` : ''}
      <div class="grid-4" style="margin-bottom:14px;">
        ${tiles.map(t => `
          <button type="button" class="kpi-tile ${activeAdmKpi === t.id ? 'active' : ''}" onclick="selectAdmKpi(${t.id})">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:11.5px;color:var(--ink-soft);font-weight:600;">${t.title}</span><span class="kpi-tile-dot"></span></div>
            <strong style="display:block;font-size:19px;">${t.val}</strong>
            <span style="display:block;font-size:11px;color:var(--ink-soft);margin-top:4px;">${t.sub}</span>
          </button>
        `).join('')}
      </div>
      ${drill}
      <details open class="card" style="margin-top:16px;">
        <summary style="cursor:pointer;font-weight:700;font-size:15px;">Guía y Leyenda Explicativa de KPIs Técnicos</summary>
        <div class="grid-2" style="margin-top:10px;font-size:12.5px;color:var(--ink-muted);">
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Disponibilidad (SLA):</strong> Tiempo operativo continuo del servidor Cloud Ubuntu/Nginx y base de datos PostgreSQL.</div>
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Política de Respaldos:</strong> Copias automáticas diarias a las 03:00 AM con retención verificada en la nube.</div>
        </div>
      </details>
    `;
  }

  function viewAdmUsuarios() {
    const list = state.usersAccounts.filter(u =>
      (userRoleFilter === 'all' || u.role === userRoleFilter) &&
      (!userSearch || u.name.toLowerCase().includes(userSearch.toLowerCase()) || u.user.toLowerCase().includes(userSearch.toLowerCase()))
    );
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Gestión Integral de Usuarios</h1>
        <button class="btn btn-primary btn-sm" onclick="openNewUserModal()">+ Nuevo Usuario</button>
      </div>
      <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:14px;">
        <input class="input" style="max-width:260px;" placeholder="Buscar usuario o nombre..." value="${userSearch}" oninput="setUserSearch(this.value)" />
        <select class="select" style="width:auto;" onchange="setUserRoleFilter(this.value)">
          <option value="all">Todos los Roles</option>
          <option value="Admin" ${userRoleFilter === 'Admin' ? 'selected' : ''}>Admin</option>
          <option value="Dirección" ${userRoleFilter === 'Dirección' ? 'selected' : ''}>Dirección</option>
          <option value="Contabilidad" ${userRoleFilter === 'Contabilidad' ? 'selected' : ''}>Contabilidad</option>
          <option value="Profesores" ${userRoleFilter === 'Profesores' ? 'selected' : ''}>Profesores</option>
          <option value="Coordinadoras" ${userRoleFilter === 'Coordinadoras' ? 'selected' : ''}>Coordinadoras</option>
          <option value="Alumnos" ${userRoleFilter === 'Alumnos' ? 'selected' : ''}>Alumnos</option>
        </select>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            ${list.map(u => `
              <tr>
                <td><strong>${u.user}</strong></td>
                <td>${u.name}</td>
                <td><span class="badge badge-neutral">${u.role}</span></td>
                <td>
                  <button class="switch-btn ${u.status === 'Activo' ? 'on' : ''}" onclick="toggleUserStatus('${u.id}')" title="Activar/Bloquear">
                    <span class="switch-knob"></span>
                  </button>
                </td>
                <td><button class="btn btn-outline btn-sm" onclick="alert('Clave reseteada para ${u.user}')">Resetear Clave</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewAdmReglas() {
    const r = state.systemRules;
    return `
      <div style="margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Configuración Académica y Reglas</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Parámetros globales de asistencia y calificación DECO/UNI</p>
      </div>
      <div class="card" style="max-width:640px;">
        <form onsubmit="saveSystemRules(event)" style="display:grid; gap:12px;">
          <div class="grid-2">
            <div><label class="label">Hora Límite Turno Mañana</label><input id="ruleHora" class="input" type="time" value="${r.horaLimiteManana}" /></div>
            <div><label class="label">Minutos de Tolerancia</label><input id="ruleTol" class="input" type="number" value="${r.toleranciaMin}" /></div>
          </div>
          <div>
            <label class="label">Sistema de Calificación de Simulacro</label>
            <select id="ruleSim" class="select">
              <option ${r.sistemaCalificacion.includes('DECO') ? 'selected' : ''}>DECO San Marcos (+20 buena / -1.125 mala / 0 blanco)</option>
              <option ${r.sistemaCalificacion.includes('UNI') ? 'selected' : ''}>UNI (+15 buena / -3.75 mala / 0 blanco)</option>
            </select>
          </div>
          <div><button type="submit" class="btn btn-primary btn-sm">Guardar Parámetros</button></div>
        </form>
      </div>
    `;
  }

  function viewAdmLogs() {
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Auditoría y Logs de Seguridad</h1></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Hora</th><th>IP</th><th>Usuario</th><th>Rol</th><th>Acción Realizada</th></tr></thead>
          <tbody>
            ${state.auditLogs.map(l => `
              <tr><td><strong>${l.time}</strong></td><td>${l.ip}</td><td>${l.user}</td><td><span class="badge badge-neutral">${l.role}</span></td><td>${l.action}</td></tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ---------------- ROL 2: DIRECCION ----------------
  function viewDirDashboard() {
    return `
      <div style="margin-bottom:14px;">
        <h1 style="margin:0; font-size:22px;">Dashboard Ejecutivo (KPIs Interactivos)</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Haz clic en cualquier viñeta para desplegar el detalle en tiempo real</p>
      </div>
      ${window.MiLuchaCore.renderInteractiveKpis(state, activeKpiId)}
      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <h3 style="margin:0 0 8px; font-size:15px;">Evolución de Simulacros (Sem 01 a Sem 08)</h3>
          <canvas id="dirSimChart" height="150"></canvas>
        </div>
        <div class="card">
          <h3 style="margin:0 0 8px; font-size:15px;">Rendimiento por Curso (Simulacro #08)</h3>
          <canvas id="dirCourseChart" height="150"></canvas>
        </div>
      </div>
      ${window.MiLuchaCore.renderKpiLegend()}
    `;
  }

  function viewDirPersonal() {
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Supervisión de Docentes y Coordinadoras</h1>
        <button class="btn btn-outline btn-sm" onclick="exportStaffCsv()">Exportar Horas (CSV)</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Personal</th><th>Aula / Área</th><th>Horario</th><th>Entrada Real</th><th>Horas Mes</th><th>Acciones</th></tr></thead>
          <tbody>
            ${state.staff.map(s => {
              const b = s.status === 'Puntual' ? 'badge-ok' : (s.status === 'Tardanza' ? 'badge-warn' : 'badge-bad');
              return `
                <tr>
                  <td><strong>${s.name}</strong><br><span style="font-size:11.5px;color:var(--ink-soft);">${s.specialty}</span></td>
                  <td>${s.area}</td>
                  <td>${s.scheduleStart}-${s.scheduleEnd}</td>
                  <td>${s.checkIn} <span class="badge ${b}">${s.status}${s.lateMinutes ? ` (${s.lateMinutes}m)` : ''}</span></td>
                  <td><strong>${s.monthlyHours} hrs</strong></td>
                  <td>
                    <div style="display:flex; gap:6px;">
                      ${s.status === 'Pendiente' ? `<button class="btn btn-primary btn-sm" onclick="assignStaffReplacement('${s.id}')">Reemplazo</button>` : ''}
                      <button class="btn btn-outline btn-sm" onclick="openTopChat()">Chatear</button>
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

  function viewDirComunicacion() {
    return `
      <div style="display:flex; gap:8px; margin-bottom:14px;">
        <button class="btn ${dirCommTab === 'chat' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setDirCommTab('chat')">Chat Interno</button>
        <button class="btn ${dirCommTab === 'broadcast' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setDirCommTab('broadcast')">Comunicados Generales</button>
      </div>
      ${dirCommTab === 'chat' ? window.MiLuchaCore.renderInternalChat(state, chatChannel, chatTyping) : window.MiLuchaCore.renderBroadcastCenter(state)}
    `;
  }

  function viewDirRanking() {
    const list = state.students
      .filter(s => !dirRankSearch || s.name.toLowerCase().includes(dirRankSearch.toLowerCase()) || s.dni.includes(dirRankSearch))
      .sort((a, b) => b.simulacros[7] - a.simulacros[7]);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Rendimiento Académico y Ranking</h1>
        <input class="input" style="max-width:260px;" placeholder="Buscar por DNI o apellido..." value="${dirRankSearch}" oninput="setDirRankSearch(this.value)" />
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Puesto</th><th>Alumno</th><th>Sede</th><th>Último Puntaje</th><th>Ficha</th></tr></thead>
          <tbody>
            ${list.map((s, i) => `
              <tr>
                <td><strong>#${i + 1}</strong></td>
                <td><strong>${s.name}</strong><br><span style="font-size:11.5px;color:var(--ink-soft);">DNI ${s.dni} · ${s.code}</span></td>
                <td>${getSedeName(s.sedeId)}</td>
                <td><strong>${s.simulacros[7]} pts</strong></td>
                <td><button class="btn btn-outline btn-sm" onclick="openStudentDossier('${s.id}')">Ver Ficha</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewDirReportes() {
    const reps = [
      { title: 'Reporte Semanal de Deserción', desc: '9 alumnos en alerta temprana con teléfonos de apoderados.', file: 'reporte_desercion_sem08.csv' },
      { title: 'Consolidado de Simulacro #08', desc: 'Ranking general, promedios por ciclo y zona de cómputo.', file: 'consolidado_simulacro_08.csv' },
      { title: 'Balance Mensual de Asistencia', desc: 'Resumen de puntualidad y tardanzas por sede en Manchay.', file: 'balance_asistencia_dic.csv' }
    ];
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Reportes Gerenciales Exportables</h1></div>
      <div class="grid-3">
        ${reps.map(r => `
          <div class="card">
            <h3 style="margin:0 0 6px; font-size:16px;">${r.title}</h3>
            <p style="margin:0 0 14px; font-size:13px; color:var(--ink-muted);">${r.desc}</p>
            <button class="btn btn-primary btn-sm" onclick="exportStaffCsv('${r.file}')">Descargar CSV</button>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ---------------- ROL 3: CONTABILIDAD ----------------
  function viewConCaja() {
    const con = state.roleKpis.contabilidad;
    const tiles = [
      { id: 1, title: 'Recaudación del Mes', val: 'S/ 86,400', sub: '85.4% de la meta' },
      { id: 2, title: 'Cuentas por Cobrar', val: 'S/ 14,850', sub: '27 alumnos vencidos' },
      { id: 3, title: 'Planilla Docente', val: 'S/ 18,450', sub: '462 horas dictadas' },
      { id: 4, title: 'Becas y Descuentos', val: '18 alumnos', sub: 'S/ 4,200 exonerados' }
    ];

    let drill = '';
    if (activeConKpi === 1) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Desglose por Canal de Pago y Ciclo</h3>
          <div class="grid-2">
            <div class="card" style="padding:12px;">
              ${con.canales.map(c => `
                <div style="margin-bottom:8px;">
                  <div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>${c.name}</span><strong>S/ ${c.amount.toLocaleString('es-PE')} (${c.pct}%)</strong></div>
                  <div class="progress-bar-track" style="height:6px;"><div class="progress-bar-fill" style="width:${c.pct}%;"></div></div>
                </div>
              `).join('')}
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Ciclo</th><th>Ingresos del Mes</th></tr></thead>
                <tbody>
                  ${con.ciclosIngresos.map(c => `<tr><td>${c.name}</td><td><strong>S/ ${c.amount.toLocaleString('es-PE')}</strong></td></tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else if (activeConKpi === 2) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Alumnos con Mayor Retraso en Pensión</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Alumno</th><th>DNI</th><th>Ciclo</th><th>Atraso</th><th>Adeudo</th><th>Acciones</th></tr></thead>
              <tbody>
                ${con.morosos.map(m => `
                  <tr>
                    <td><strong>${m.name}</strong></td><td>${m.dni}</td><td>${m.ciclo}</td>
                    <td><span class="badge badge-bad">${m.dias} días</span></td>
                    <td><strong>S/ ${m.monto}</strong></td>
                    <td><div style="display:flex;gap:6px;"><button class="btn btn-outline btn-sm" onclick="notifyStudentWa('${m.studentId}','Pensión vencida')">Recordatorio WA</button><button class="btn btn-primary btn-sm" onclick="openPayModal('${m.studentId}')">Registrar Pago</button></div></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeConKpi === 3) {
      drill = `
        <div class="kpi-drilldown">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
            <h3 style="margin:0; font-size:15.5px;">Resumen Planilla Docente Acumulada</h3>
            <button class="btn btn-outline btn-sm" onclick="exportStaffCsv('planilla_docentes_milucha.csv')">Exportar Planilla</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Docente</th><th>Horas</th><th>Tarifa</th><th>Desc. Tardanza</th><th>Neto a Pagar</th></tr></thead>
              <tbody>
                ${state.staff.map(s => `<tr><td><strong>${s.name}</strong></td><td>${s.monthlyHours} hrs</td><td>S/ ${s.hourlyRate}</td><td>- S/ ${s.lateMinutes || 0}</td><td><strong>S/ ${(s.monthlyHours * s.hourlyRate - (s.lateMinutes || 0)).toLocaleString('es-PE')}</strong></td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeConKpi === 4) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Alumnos con Beca Integral (100%) o Media Beca (50%)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Alumno</th><th>Ciclo</th><th>Tipo Beca</th><th>Nota Mínima</th><th>Puntaje Actual</th><th>Estado</th></tr></thead>
              <tbody>
                ${state.scholarships.map(b => `<tr><td><strong>${b.student}</strong></td><td>${b.ciclo}</td><td>${b.type}</td><td>${b.minScore}</td><td><strong>${b.currentScore}</strong></td><td><span class="badge badge-ok">${b.status}</span></td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    return `
      <div style="margin-bottom:14px;">
        <h1 style="margin:0; font-size:22px;">Contabilidad y Finanzas</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Haz clic en cualquier viñeta financiera para ver el desglose</p>
      </div>
      <div class="grid-4" style="margin-bottom:14px;">
        ${tiles.map(t => `
          <button type="button" class="kpi-tile ${activeConKpi === t.id ? 'active' : ''}" onclick="selectConKpi(${t.id})">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:11.5px;color:var(--ink-soft);font-weight:600;">${t.title}</span><span class="kpi-tile-dot"></span></div>
            <strong style="display:block;font-size:19px;">${t.val}</strong>
            <span style="display:block;font-size:11px;color:var(--ink-soft);margin-top:4px;">${t.sub}</span>
          </button>
        `).join('')}
      </div>
      ${drill}
      <details open class="card" style="margin-top:16px;">
        <summary style="cursor:pointer;font-weight:700;font-size:15px;">Guía y Leyenda Explicativa de KPIs Financieros</summary>
        <div class="grid-3" style="margin-top:10px;font-size:12.5px;color:var(--ink-muted);">
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Tasa de Recaudación:</strong> Ingresos cobrados en el mes / facturación proyectada total.</div>
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Morosidad:</strong> Pensiones con fecha de vencimiento superada pendientes de cobro.</div>
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Liquidación Docente:</strong> (Horas dictadas &times; Tarifa/hora) menos descuentos por tardanza.</div>
        </div>
      </details>
    `;
  }

  function viewConPagos() {
    const list = state.students.filter(s =>
      (payFilter === 'all' || s.pensionStatus === payFilter) &&
      (!paySearch || s.name.toLowerCase().includes(paySearch.toLowerCase()) || s.dni.includes(paySearch))
    );
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
        <h1 style="margin:0; font-size:22px;">Cobranza y Pensiones</h1>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <input class="input" style="max-width:200px;" placeholder="DNI o alumno..." value="${paySearch}" oninput="setPaySearch(this.value)" />
          <select class="select" style="width:auto;" onchange="setPayFilter(this.value)">
            <option value="all">Todos</option>
            <option value="Al día" ${payFilter === 'Al día' ? 'selected' : ''}>Al día</option>
            <option value="Por vencer" ${payFilter === 'Por vencer' ? 'selected' : ''}>Por vencer</option>
            <option value="Vencido" ${payFilter === 'Vencido' ? 'selected' : ''}>Vencido</option>
          </select>
        </div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Alumno</th><th>Sede</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            ${list.map(s => {
              const b = s.pensionStatus === 'Al día' ? 'badge-ok' : (s.pensionStatus === 'Por vencer' ? 'badge-warn' : 'badge-bad');
              return `
                <tr>
                  <td><strong>${s.name}</strong><br><span style="font-size:11.5px;color:var(--ink-soft);">DNI ${s.dni}</span></td>
                  <td>${getSedeName(s.sedeId)}</td>
                  <td><strong>S/ ${s.monto}</strong></td>
                  <td><span class="badge ${b}">${s.pensionStatus}</span></td>
                  <td>
                    <div style="display:flex; gap:6px;">
                      <button class="btn btn-primary btn-sm" onclick="openPayModal('${s.id}')">Registrar Pago</button>
                      <button class="btn btn-outline btn-sm" onclick="notifyStudentWa('${s.id}', 'Pensión ${s.pensionStatus}')">Recordatorio WA</button>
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
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Planilla y Pago a Docentes por Hora</h1>
        <button class="btn btn-outline btn-sm" onclick="exportStaffCsv('planilla_docentes_milucha.csv')">Exportar Planilla CSV</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Docente / Personal</th><th>Horas Mes</th><th>Tarifa/Hora</th><th>Desc. Tardanza</th><th>Total Neto</th><th>Estado</th></tr></thead>
          <tbody>
            ${state.staff.map(s => {
              const desc = (s.lateMinutes || 0) * 1;
              const neto = s.monthlyHours * s.hourlyRate - desc;
              return `
                <tr>
                  <td><strong>${s.name}</strong><br><span style="font-size:11.5px;color:var(--ink-soft);">${s.specialty}</span></td>
                  <td>${s.monthlyHours} hrs</td>
                  <td>S/ ${s.hourlyRate}</td>
                  <td>- S/ ${desc}</td>
                  <td><strong>S/ ${neto.toLocaleString('es-PE')}</strong></td>
                  <td>
                    ${s.paid ? '<span class="badge badge-ok">Pagado</span>' : `<button class="btn btn-primary btn-sm" onclick="markStaffPaid('${s.id}')">Marcar Pagado</button>`}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function viewConBecas() {
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Becas y Descuentos Especiales</h1></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Alumno</th><th>Ciclo</th><th>Tipo Beca</th><th>Nota Mínima</th><th>Puntaje Actual</th><th>Estado</th></tr></thead>
          <tbody>
            ${state.scholarships.map(b => `
              <tr><td><strong>${b.student}</strong></td><td>${b.ciclo}</td><td>${b.type}</td><td>${b.minScore} pts</td><td><strong>${b.currentScore} pts</strong></td><td><span class="badge badge-ok">${b.status}</span></td></tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ---------------- ROL 4: PROFESORES ----------------
  function viewProPanel() {
    const pro = state.roleKpis.profesor;
    const tiles = [
      { id: 1, title: 'Mis Horas Dictadas', val: '64 hrs', sub: 'S/ 2,560 proyectado' },
      { id: 2, title: 'Índice de Puntualidad', val: '100%', sub: '0 min de tardanza' },
      { id: 3, title: 'Rendimiento Curso', val: '54% aciertos', sub: '+6% vs. Sem #07' },
      { id: 4, title: 'Alcance Material', val: '92% descargas', sub: '8 boletines publicados' }
    ];

    let drill = '';
    if (activeProKpi === 1) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Desglose de Horas Dictadas por Ciclo (Tarifa: S/ 40/hr)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Ciclo</th><th>Horas Dictadas</th><th>Pago Estimado</th></tr></thead>
              <tbody>${pro.horasCiclo.map(h => `<tr><td><strong>${h.ciclo}</strong></td><td>${h.horas} hrs</td><td><strong>S/ ${h.monto.toLocaleString('es-PE')}</strong></td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeProKpi === 2) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Registro Cronológico de Marcaciones</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Hora Programada</th><th>Hora Real</th><th>Estado</th></tr></thead>
              <tbody>${pro.marcaciones.map(m => `<tr><td>${m.fecha}</td><td>${m.prog}</td><td><strong>${m.real}</strong></td><td><span class="badge badge-ok">${m.estado}</span></td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeProKpi === 3) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Desglose por Tema Dictado · Álgebra</h3>
          ${pro.temas.map(t => `
            <div style="margin-bottom:8px;">
              <div style="display:flex;justify-content:space-between;font-size:12.5px;"><span>${t.name}</span><span class="badge ${t.pct < 45 ? 'badge-bad' : 'badge-neutral'}">${t.pct}% aciertos</span></div>
              <div class="progress-bar-track" style="height:6px;"><div class="progress-bar-fill" style="width:${t.pct}%;"></div></div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (activeProKpi === 4) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Descargas de Boletines y Solucionarios por Aula</h3>
          <div class="grid-3">
            ${pro.descargasAulas.map(d => `
              <div style="padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--surface);">
                <strong>${d.aula}</strong>
                <div style="font-size:18px;font-weight:700;margin-top:4px;">${d.pct}%</div>
                <span style="font-size:11.5px;color:var(--ink-soft);">${d.descargas} alumnos</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    return `
      <div style="margin-bottom:14px;">
        <h1 style="margin:0; font-size:22px;">Mi Panel Docente · Prof. Carlos Mendoza</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Curso: Álgebra · Haz clic en cualquier viñeta para ver tu detalle</p>
      </div>
      <div class="grid-4" style="margin-bottom:14px;">
        ${tiles.map(t => `
          <button type="button" class="kpi-tile ${activeProKpi === t.id ? 'active' : ''}" onclick="selectProKpi(${t.id})">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:11.5px;color:var(--ink-soft);font-weight:600;">${t.title}</span><span class="kpi-tile-dot"></span></div>
            <strong style="display:block;font-size:19px;">${t.val}</strong>
            <span style="display:block;font-size:11px;color:var(--ink-soft);margin-top:4px;">${t.sub}</span>
          </button>
        `).join('')}
      </div>
      ${drill}
      <details open class="card" style="margin-top:16px; margin-bottom:16px;">
        <summary style="cursor:pointer;font-weight:700;font-size:15px;">Guía y Leyenda Explicativa de KPIs Docentes</summary>
        <div class="grid-3" style="margin-top:10px;font-size:12.5px;color:var(--ink-muted);">
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Horas Efectivas:</strong> Bloques dictados validados en puerta/aula para cálculo mensual.</div>
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Puntualidad:</strong> Ingresos dentro de la tolerancia respecto al inicio del bloque.</div>
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Diagnóstico por Tema:</strong> % de aciertos en simulacros para priorizar reforzamiento.</div>
        </div>
      </details>
      <div class="card">
        <h3 style="margin:0 0 10px; font-size:16px;">Comunicados Recientes de Dirección / Coordinación</h3>
        <div style="display:grid; gap:8px;">
          ${state.announcements.map(a => `
            <div style="padding:10px 12px; border:1px solid var(--border); border-radius:10px; background:var(--surface);">
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <strong>${a.title}</strong>
                ${a.isNew ? '<span class="badge badge-ok">Nuevo</span>' : ''}
              </div>
              <p style="margin:0; font-size:13px; color:var(--ink-muted);">${a.body}</p>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function viewProHorario() {
    const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Mi Horario Semanal y Marcaciones</h1></div>
      <div class="grid-3" style="margin-bottom:18px;">
        ${days.map(d => `
          <div class="card">
            <strong>${d}</strong>
            <p style="margin:6px 0 0; font-size:13px; color:var(--ink-muted);">08:00 - 10:00 · Aula 101 (Anual SM)<br>10:15 - 12:15 · Aula 201 (UNI)</p>
          </div>
        `).join('')}
      </div>
      <div class="card">
        <h3 style="margin:0 0 10px; font-size:15px;">Historial de Marcaciones</h3>
        <div class="table-wrap">
          <table><thead><tr><th>Fecha</th><th>Ingreso</th><th>Salida</th><th>Estado</th></tr></thead>
          <tbody><tr><td>09/12/2026</td><td>07:52 a.m.</td><td>12:18 p.m.</td><td><span class="badge badge-ok">Puntual</span></td></tr></tbody></table>
        </div>
      </div>
    `;
  }

  function viewProMateriales() {
    const coordMats = (state.teacherMaterials || []).filter(m => m.target === 'ALL' || m.target === 'stf-1');
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Boletines, Prácticas y Clases Grabadas</h1></div>
      <div class="card" style="margin-bottom:18px;">
        <h3 style="margin:0 0 10px; font-size:15.5px;">Subir Nuevo Material para Alumnos</h3>
        <form onsubmit="publishStudentMaterial(event)" style="display:grid; gap:10px;">
          <div class="grid-3">
            <input id="pmTitle" class="input" required placeholder="Título del tema (Ej. Logaritmos)" />
            <select id="pmCiclo" class="select"><option>Anual San Marcos</option><option>Semestral UNI</option><option>Repaso Intensivo</option></select>
            <select id="pmTipo" class="select"><option>Boletín PDF</option><option>Práctica Dirigida</option><option>Enlace de Video</option></select>
          </div>
          <div><button type="submit" class="btn btn-primary btn-sm">Publicar Material</button></div>
        </form>
      </div>
      <div class="card" style="margin-bottom:18px;">
        <h3 style="margin:0 0 10px; font-size:15.5px;">Material Enviado por Coordinación</h3>
        <div class="grid-3">
          ${coordMats.map(m => `<div style="padding:12px;border:1px solid var(--border);border-radius:10px;"><span class="badge badge-ok">${m.type}</span><strong style="display:block;margin:6px 0 4px;">${m.title}</strong><span style="font-size:12px;color:var(--ink-soft);">${m.fileName}</span></div>`).join('')}
        </div>
      </div>
    `;
  }

  function viewProDiagnostico() {
    const temas = [
      { name: 'Ecuaciones e Inecuaciones', pct: 72, tag: 'Óptimo' },
      { name: 'Funciones Reales', pct: 58, tag: 'Regular' },
      { name: 'Logaritmos y Exponenciales', pct: 34, tag: 'Reforzar en clase' }
    ];
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Diagnóstico de Simulacros · Álgebra</h1></div>
      <div style="display:grid; gap:12px;">
        ${temas.map(t => `
          <div class="card">
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
              <strong>${t.name}</strong>
              <span class="badge ${t.pct < 45 ? 'badge-bad' : 'badge-neutral'}">${t.pct}% aciertos · ${t.tag}</span>
            </div>
            <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${t.pct}%;"></div></div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ---------------- ROL 5: COORDINADORAS ----------------
  function viewCooOperativo() {
    const coo = state.roleKpis.coordinacion;
    const pendingJust = state.justifications.filter(j => j.status === 'Pendiente').length;
    const riesgoCount = state.kpiDetails.riesgoDesercion.filter(r => r.status === 'Pendiente').length;
    const tiles = [
      { id: 1, title: 'Asistencia Alumnos', val: '91.8%', sub: '294 punt. · 20 tard. · 28 falt.' },
      { id: 2, title: 'Riesgo Deserción', val: `${riesgoCount} alertas`, sub: '2+ faltas injustificadas' },
      { id: 3, title: 'Cobertura Docentes', val: '18/19 en aula', sub: '1 aula pendiente' },
      { id: 4, title: 'Justificaciones', val: `${pendingJust} pendientes`, sub: 'Solicitudes por revisar' },
      { id: 5, title: 'Particip. Simulacro', val: '96.5% rindieron', sub: '12 ausentes' }
    ];

    let drill = '';
    if (activeCooKpi === 1) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Asistencia por Aula Hoy</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Aula</th><th>% Asistencia</th><th>Puntuales</th><th>Tardanzas</th><th>Faltas</th><th>Acción</th></tr></thead>
              <tbody>
                ${coo.asistenciaAulas.map(a => `
                  <tr>
                    <td><strong>${a.aula}</strong></td><td><strong>${a.pct}</strong></td><td>${a.punt}</td><td>${a.tard}</td><td>${a.falt}</td>
                    <td><button class="btn btn-outline btn-sm" onclick="notifyStudentWa('st-3','Tardanza / Falta')">Notificar WhatsApp</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeCooKpi === 2) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Alumnos en Riesgo de Deserción</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Alumno</th><th>Ciclo / Aula</th><th>Teléfono</th><th>Motivo</th><th>Acción</th></tr></thead>
              <tbody>
                ${state.kpiDetails.riesgoDesercion.map(r => `
                  <tr>
                    <td><strong>${r.name}</strong></td><td>${r.ciclo} · ${r.aula}</td><td>${r.phone}</td><td>${r.motivo}</td>
                    <td>${r.status === 'Contactado' ? '<span class="badge badge-ok">Contactado</span>' : `<button class="btn btn-primary btn-sm" onclick="registrarLlamadaTutoria('${r.id}')">Registrar Llamada</button>`}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeCooKpi === 3) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Cobertura de Docentes en Aula (18/19)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Docente</th><th>Aula</th><th>Horario</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                ${state.staff.map(s => {
                  const b = s.status === 'Puntual' ? 'badge-ok' : (s.status === 'Tardanza' ? 'badge-warn' : 'badge-bad');
                  return `
                    <tr>
                      <td><strong>${s.name}</strong></td><td>${s.area}</td><td>${s.scheduleStart}-${s.scheduleEnd}</td>
                      <td><span class="badge ${b}">${s.replacement ? 'Reemplazo: ' + s.replacement : s.status}</span></td>
                      <td><div style="display:flex;gap:6px;">${s.status === 'Pendiente' ? `<button class="btn btn-primary btn-sm" onclick="assignStaffReplacement('${s.id}')">Asignar Reemplazo</button>` : ''}<button class="btn btn-outline btn-sm" onclick="openTopChat()">Chatear</button></div></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeCooKpi === 4) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Justificaciones Pendientes</h3>
          <div style="display:grid;gap:8px;">
            ${state.justifications.map(j => `
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:10px;border:1px solid var(--border);border-radius:10px;background:var(--surface);">
                <div><strong>${j.student}</strong> (${j.aula} · ${j.date})<br><span style="font-size:12px;color:var(--ink-muted);">${j.reason}</span></div>
                <div style="display:flex;gap:6px;">
                  ${j.status === 'Pendiente' ? `<button class="btn btn-primary btn-sm" onclick="resolveJust('${j.id}','Aprobada')">Aprobar</button><button class="btn btn-outline btn-sm" onclick="resolveJust('${j.id}','Rechazada')">Rechazar</button>` : `<span class="badge ${j.status === 'Aprobada' ? 'badge-ok' : 'badge-bad'}">${j.status}</span>`}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (activeCooKpi === 5) {
      drill = `
        <div class="kpi-drilldown">
          <h3 style="margin:0 0 10px; font-size:15.5px;">Ausentes en Último Simulacro (Reprogramación Tutorial)</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Alumno</th><th>DNI</th><th>Ciclo</th><th>Aula</th><th>Teléfono</th></tr></thead>
              <tbody>${coo.ausentesSimulacro.map(a => `<tr><td><strong>${a.name}</strong></td><td>${a.dni}</td><td>${a.ciclo}</td><td>${a.aula}</td><td>${a.phone}</td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
      `;
    }

    return `
      <div style="margin-bottom:14px;">
        <h1 style="margin:0; font-size:22px;">Panel Operativo de Coordinación</h1>
        <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Haz clic en cualquier viñeta operativa para gestionar el turno en vivo</p>
      </div>
      <div class="grid-5" style="margin-bottom:14px;">
        ${tiles.map(t => `
          <button type="button" class="kpi-tile ${activeCooKpi === t.id ? 'active' : ''}" onclick="selectCooKpi(${t.id})">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:11.5px;color:var(--ink-soft);font-weight:600;">${t.title}</span><span class="kpi-tile-dot"></span></div>
            <strong style="display:block;font-size:18px;">${t.val}</strong>
            <span style="display:block;font-size:11px;color:var(--ink-soft);margin-top:4px;">${t.sub}</span>
          </button>
        `).join('')}
      </div>
      ${drill}
      <details open class="card" style="margin-top:16px;">
        <summary style="cursor:pointer;font-weight:700;font-size:15px;">Guía y Leyenda Explicativa de KPIs Operativos</summary>
        <div class="grid-3" style="margin-top:10px;font-size:12.5px;color:var(--ink-muted);">
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Tolerancia de Ingreso:</strong> 10 minutos tras la hora de inicio del turno.</div>
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Alerta Temprana:</strong> 2 o más faltas injustificadas activan seguimiento tutorial.</div>
          <div style="padding:10px;background:var(--surface);border-radius:10px;border:1px solid var(--border);"><strong>Reemplazos:</strong> Cobertura inmediata de aulas pendientes desde coordinación.</div>
        </div>
      </details>
    `;
  }

  function viewAuxScanner() {
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <div>
          <h1 style="margin:0; font-size:22px;">Escáner QR y Pistola USB en Puerta</h1>
          <p style="margin:2px 0 0; font-size:13px; color:var(--ink-soft);">Control de alumnos y personal · Aviso automático por WhatsApp</p>
        </div>
        <select class="select" style="width:auto;" onchange="setAuxSede(this.value)">
          ${state.sedes.map(s => `<option value="${s.id}" ${auxSede === s.id ? 'selected' : ''}>${s.name}</option>`).join('')}
        </select>
      </div>
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
        <button class="btn ${auxMode === 'qr' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setAuxMode('qr')">Escáner QR (Láser)</button>
        <button class="btn ${auxMode === 'usb' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setAuxMode('usb')">Pistola USB (HID)</button>
        <button class="btn ${auxMode === 'manual' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setAuxMode('manual')">Búsqueda DNI</button>
      </div>
      ${auxMode === 'qr' ? `
        <div class="card" style="text-align:center; padding:24px; margin-bottom:16px;">
          <div class="qr-viewport">
            <div class="laser-line"></div>
            <i data-lucide="qr-code" style="width:82px;height:82px;opacity:0.8;"></i>
          </div>
          <button class="btn btn-primary btn-sm" onclick="simulateScan()">Simular Escaneo de Carné QR</button>
        </div>
      ` : ''}
      ${auxMode === 'usb' ? `
        <div class="usb-scanner-box armed" style="margin-bottom:16px;">
          <input id="usbInput" class="input" placeholder="Escanea código de barras o DNI y presiona Enter..." autofocus />
          <button class="btn btn-primary btn-sm" style="margin-top:10px;" onclick="simulateScan()">Simular Disparo Pistola USB</button>
        </div>
      ` : ''}
      ${auxMode === 'manual' ? `
        <div class="card" style="margin-bottom:16px;">
          ${state.students.slice(0, 4).map(s => `
            <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid var(--border);">
              <span><strong>${s.name}</strong> (DNI ${s.dni})</span>
              <button class="btn btn-primary btn-sm" onclick="registerAttendance('${s.id}', 'Manual')">Marcar</button>
            </div>
          `).join('')}
        </div>
      ` : ''}
      <div id="scanFeedback" style="margin-bottom:14px;"></div>
    `;
  }

  function viewCooComunicacion() {
    const teachers = state.staff.filter(s => s.role === 'Docente');
    return `
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
        <button class="btn ${cooCommTab === 'chat' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setCooCommTab('chat')">Chat Interno</button>
        <button class="btn ${cooCommTab === 'broadcast' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setCooCommTab('broadcast')">Difusión de Avisos</button>
        <button class="btn ${cooCommTab === 'matprof' ? 'btn-primary' : 'btn-outline'} btn-sm" onclick="setCooCommTab('matprof')">Material para Profesores</button>
      </div>
      ${cooCommTab === 'chat' ? window.MiLuchaCore.renderInternalChat(state, chatChannel, chatTyping) : ''}
      ${cooCommTab === 'broadcast' ? window.MiLuchaCore.renderBroadcastCenter(state) : ''}
      ${cooCommTab === 'matprof' ? `
        <div class="card">
          <h3 style="margin:0 0 10px;">Subir Material para Profesores</h3>
          <form onsubmit="submitTeacherMaterial(event)" style="display:grid; gap:10px;">
            <div class="grid-3">
              <select id="tmTarget" class="select">
                <option value="ALL">Boletín General (Todos los Profesores)</option>
                ${teachers.map(t => `<option value="${t.id}">Tema para: ${t.name}</option>`).join('')}
              </select>
              <input id="tmTitle" class="input" required placeholder="Título del tema o boletín..." />
              <input id="tmFile" class="input" value="temario_sem09.pdf" required />
            </div>
            <div><button type="submit" class="btn btn-primary btn-sm">Enviar a Profesores</button></div>
          </form>
        </div>
      ` : ''}
    `;
  }

  function viewCooTutoria() {
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Tutoría y Justificación de Faltas</h1></div>
      <div class="card" style="margin-bottom:16px;">
        <h3 style="margin:0 0 10px; font-size:15.5px;">Bandeja de Solicitudes de Justificación</h3>
        <div style="display:grid; gap:10px;">
          ${state.justifications.map(j => `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding:10px; border:1px solid var(--border); border-radius:10px;">
              <div><strong>${j.student}</strong> (${j.aula} · ${j.date})<br><span style="font-size:12.5px;color:var(--ink-muted);">${j.reason}</span></div>
              <div style="display:flex; gap:6px;">
                ${j.status === 'Pendiente'
                  ? `<button class="btn btn-primary btn-sm" onclick="resolveJust('${j.id}', 'Aprobada')">Aprobar</button><button class="btn btn-outline btn-sm" onclick="resolveJust('${j.id}', 'Rechazada')">Rechazar</button>`
                  : `<span class="badge ${j.status === 'Aprobada' ? 'badge-ok' : 'badge-bad'}">${j.status}</span>`}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function viewCooSimulacros() {
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Gestión y Carga de Simulacros</h1>
        <button class="btn btn-primary btn-sm" onclick="alert('Simulacro Semanal #09 creado y listo para carga CSV.')">+ Crear Simulacro #09</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Alumno</th><th>Buenas</th><th>Malas</th><th>Puntaje</th></tr></thead>
          <tbody>
            ${[...state.students].sort((a, b) => b.simulacros[7] - a.simulacros[7]).slice(0, 6).map((s, i) => `
              <tr><td><strong>#${i + 1}</strong></td><td>${s.name}</td><td>${s.buenas}</td><td>${s.malas}</td><td><strong>${s.simulacros[7]}</strong></td></tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ---------------- ROL 6: ALUMNOS ----------------
  function viewAluCarne() {
    const st = state.students[0];
    return `
      <div class="carne-card carne-card-3d" style="margin:0 auto;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
          <div style="display:flex; align-items:center; gap:10px;">
            <img src="./logo.jpg" alt="Mi Lucha" style="width:42px;height:42px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);" />
            <div><strong style="display:block;font-size:14px;">ACADEMIA MI LUCHA</strong><span style="font-size:11px;opacity:0.75;">Sede 3 Marías · Manchay</span></div>
          </div>
          <span class="badge" style="background:rgba(255,255,255,0.14);color:#fff;">Mañana</span>
        </div>
        <div style="font-size:18px;font-weight:700;">Mateo Vargas Quispe</div>
        <div style="font-size:12.5px;opacity:0.8;">DNI: ${st.dni} · Código: ${st.code}</div>
        <div style="font-size:12.5px;opacity:0.8;">Anual San Marcos · Aula 101</div>
        <div class="carne-codes">
          <div id="aluQrBox"></div>
          ${renderBarcodeSvg(st.code)}
          <span style="font-size:11px;color:var(--ink-soft);">Carné Oficial Dual (QR + Pistola USB)</span>
        </div>
      </div>
    `;
  }

  function viewAluComunicados() {
    const list = state.announcements.filter(a => stuAnnFilter === 'all' || a.priority === stuAnnFilter);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Comunicados y Avisos</h1>
        <select class="select" style="width:auto;" onchange="setStuAnnFilter(this.value)">
          <option value="all">Todas las Prioridades</option>
          <option value="Urgente" ${stuAnnFilter === 'Urgente' ? 'selected' : ''}>Urgente</option>
          <option value="Importante" ${stuAnnFilter === 'Importante' ? 'selected' : ''}>Importante</option>
          <option value="Informativo" ${stuAnnFilter === 'Informativo' ? 'selected' : ''}>Informativo</option>
        </select>
      </div>
      <div style="display:grid; gap:10px;">
        ${list.map(a => `
          <div class="card">
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
              <span class="badge ${a.priority === 'Urgente' ? 'badge-bad' : 'badge-ok'}">${a.priority} · ${a.target}</span>
              ${a.isNew ? '<span class="badge badge-ok">Nuevo</span>' : ''}
            </div>
            <strong>${a.title}</strong>
            <p style="margin:4px 0 0; font-size:13px; color:var(--ink-muted);">${a.body}</p>
          </div>
        `).join('')}
      </div>
    `;
  }

  function viewAluAsistencias() {
    return `
      <div style="margin-bottom:16px;"><h1 style="margin:0; font-size:22px;">Mis Asistencias y Puntualidad (96%)</h1></div>
      <div class="grid-3" style="margin-bottom:16px;">
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Puntuales</span><strong style="display:block;font-size:24px;">22 días</strong></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Tardanzas</span><strong style="display:block;font-size:24px;">1 día</strong></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Faltas</span><strong style="display:block;font-size:24px;">0 días</strong></div>
      </div>
    `;
  }

  function viewAluEvolucion() {
    const st = state.students[0];
    const diff = targetCareerPts - st.simulacros[7];
    return `
      <div class="grid-3" style="margin-bottom:16px;">
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Puesto en Aula 101</span><strong style="display:block;font-size:24px;">4 / 48</strong></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Puesto General</span><strong style="display:block;font-size:24px;">19 / 342</strong></div>
        <div class="card"><span style="font-size:12px;color:var(--ink-soft);">Último Simulacro</span><strong style="display:block;font-size:24px;">${st.simulacros[7]} pts</strong></div>
      </div>
      <div class="card" style="margin-bottom:16px;">
        <h3 style="margin:0 0 8px; font-size:15.5px;">Evolución Sem 01 a Sem 08</h3>
        <canvas id="simChartCanvas" height="120"></canvas>
      </div>
      <div class="card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
          <div>
            <strong>Simulador Objetivo: Medicina Humana UNMSM</strong>
            <p style="margin:4px 0 0; font-size:13px; color:var(--ink-muted);">Meta referencial: <strong>${targetCareerPts} pts</strong> · Te faltan <strong>${Math.max(0, diff).toFixed(1)} pts</strong></p>
          </div>
          <select class="select" style="width:auto;" onchange="setCareerTarget(this.value)">
            <option value="1480" ${targetCareerPts === 1480 ? 'selected' : ''}>Medicina Humana UNMSM (1,480 pts)</option>
            <option value="1320" ${targetCareerPts === 1320 ? 'selected' : ''}>Ingeniería de Sistemas UNMSM (1,320 pts)</option>
          </select>
        </div>
      </div>
    `;
  }

  function viewAluMateriales() {
    const list = state.materiales.filter(m => stuCourseFilter === 'all' || m.curso === stuCourseFilter);
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <h1 style="margin:0; font-size:22px;">Biblioteca de Boletines y Material</h1>
        <select class="select" style="width:auto;" onchange="setStuCourseFilter(this.value)">
          <option value="all">Todos los Cursos</option>
          <option value="Álgebra">Álgebra</option><option value="Física">Física</option><option value="Química">Química</option><option value="RV">RV</option><option value="RM">RM</option><option value="Historia">Historia</option>
        </select>
      </div>
      <div class="grid-3">
        ${list.map(m => `
          <div class="card">
            <span class="badge badge-neutral" style="margin-bottom:8px;">${m.curso} · ${m.tipo || 'PDF'}</span>
            <h4 style="margin:0 0 8px; font-size:14.5px;">${m.titulo}</h4>
            <button class="btn btn-outline btn-sm" onclick="alert('Descargando ${m.archivo}')">Descargar</button>
          </div>
        `).join('')}
      </div>
    `;
  }

  function viewAluPagos() {
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:16px;">
        <div><h1 style="margin:0; font-size:22px;">Mi Estado de Cuenta</h1><p style="margin:2px 0 0;font-size:13px;color:var(--ink-soft);">Próximo vencimiento: 05/01/2027</p></div>
        <button class="btn btn-primary btn-sm" onclick="openPayModal('st-1')">Reportar Pago Yape / Plin</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Recibo</th><th>Fecha</th><th>Concepto</th><th>Método</th><th>Monto</th></tr></thead>
          <tbody>
            ${state.paymentReceipts.map(r => `<tr><td><strong>${r.id}</strong></td><td>${r.date}</td><td>${r.concepto || 'Pensión'}</td><td>${r.method}</td><td><strong>S/ ${r.amount}</strong></td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function afterRenderHooks() {
    if (currentTab === 'aux-escaner' && auxMode === 'usb') {
      const inp = document.getElementById('usbInput');
      if (inp) {
        inp.focus();
        inp.onkeydown = e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const raw = inp.value.trim();
            inp.value = '';
            if (!raw) return;
            const st = state.students.find(s => s.code.toLowerCase() === raw.toLowerCase() || s.dni === raw);
            if (st) {
              registerAttendance(st.id, 'Pistola USB');
            } else {
              playBeep(false);
              const fb = document.getElementById('scanFeedback');
              if (fb) fb.innerHTML = `<div class="badge badge-bad">Código no encontrado: ${raw}</div>`;
            }
          }
        };
      }
    }
    if (currentTab === 'dir-dashboard' && window.Chart) {
      const s = state.kpiDetails.simulacro08;
      const c1 = document.getElementById('dirSimChart');
      if (c1) {
        if (dirSimChart) dirSimChart.destroy();
        dirSimChart = new window.Chart(c1, {
          type: 'line',
          data: {
            labels: s.evolucionLabels,
            datasets: [
              { label: 'Anual SM', data: s.anualSM, borderColor: '#0A0A0A', tension: 0.3, borderWidth: 2.5 },
              { label: 'Semestral UNI', data: s.semestralUNI, borderColor: '#52525B', borderDash: [5, 4], tension: 0.3, borderWidth: 2 },
              { label: 'Repaso', data: s.repaso, borderColor: '#A1A1AA', tension: 0.3, borderWidth: 2 }
            ]
          },
          options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
        });
      }
      const c2 = document.getElementById('dirCourseChart');
      if (c2) {
        if (dirCourseChart) dirCourseChart.destroy();
        dirCourseChart = new window.Chart(c2, {
          type: 'bar',
          data: {
            labels: s.cursos.map(x => x.name),
            datasets: [{ label: '% Aciertos', data: s.cursos.map(x => x.pct), backgroundColor: '#0A0A0A', borderRadius: 6 }]
          },
          options: { indexAxis: 'y', responsive: true, plugins: { legend: { display: false } }, scales: { x: { max: 100 } } }
        });
      }
    }
    if (currentTab === 'alu-carne') {
      const box = document.getElementById('aluQrBox');
      if (box && window.QRCode) {
        box.innerHTML = '';
        new window.QRCode(box, { text: 'MILUCHA|ML-2026-0148|74128901', width: 136, height: 136 });
      }
    }
    if (currentTab === 'alu-evolucion') {
      const c = document.getElementById('simChartCanvas');
      if (c && window.Chart) {
        if (simChart) simChart.destroy();
        simChart = new window.Chart(c, {
          type: 'line',
          data: {
            labels: ['Sem 01', 'Sem 02', 'Sem 03', 'Sem 04', 'Sem 05', 'Sem 06', 'Sem 07', 'Sem 08'],
            datasets: [{ label: 'Puntaje', data: state.students[0].simulacros, borderColor: '#0A0A0A', tension: 0.3, fill: true, backgroundColor: 'rgba(10,10,10,0.06)' }]
          },
          options: { responsive: true, plugins: { legend: { display: false } } }
        });
      }
    }
  }

  // Global Actions
  window.loginAs = loginAs;
  window.logout = logout;
  window.resetDemo = resetDemo;
  window.switchTab = switchTab;
  window.openTopChat = () => {
    if (currentRole === 'direccion') {
      dirCommTab = 'chat';
      switchTab('dir-comunicacion');
    } else if (currentRole === 'coordinadora') {
      cooCommTab = 'chat';
      switchTab('coo-comunicacion');
    } else {
      switchTab('chat-interno');
    }
  };
  window.selectKpiTile = id => { activeKpiId = id; renderMain(); };
  window.selectAdmKpi = id => { activeAdmKpi = id; renderMain(); };
  window.selectConKpi = id => { activeConKpi = id; renderMain(); };
  window.selectProKpi = id => { activeProKpi = id; renderMain(); };
  window.selectCooKpi = id => { activeCooKpi = id; renderMain(); };
  window.resolveAdminTicket = id => {
    const t = state.roleKpis.admin.tickets.find(x => x.id === id);
    if (t) { t.status = 'Resuelto'; window.MiLuchaData.saveState(state); renderMain(); }
  };
  window.setChatChannel = ch => { chatChannel = ch; renderMain(); };
  window.setDirCommTab = t => { dirCommTab = t; renderMain(); };
  window.setCooCommTab = t => { cooCommTab = t; renderMain(); };
  window.setAuxSede = v => { auxSede = v; renderMain(); };
  window.setAuxMode = m => { auxMode = m; renderMain(); };
  window.setUserSearch = v => { userSearch = v; renderMain(); };
  window.setUserRoleFilter = v => { userRoleFilter = v; renderMain(); };
  window.setPayFilter = v => { payFilter = v; renderMain(); };
  window.setPaySearch = v => { paySearch = v; renderMain(); };
  window.setDirRankSearch = v => { dirRankSearch = v; renderMain(); };
  window.setStuCourseFilter = v => { stuCourseFilter = v; renderMain(); };
  window.setStuAnnFilter = v => { stuAnnFilter = v; renderMain(); };
  window.setCareerTarget = v => { targetCareerPts = Number(v); renderMain(); };

  window.runBackupNow = () => {
    backupRunning = true;
    backupProgress = 25;
    renderMain();
    setTimeout(() => { backupProgress = 70; renderMain(); }, 350);
    setTimeout(() => { backupProgress = 100; backupRunning = false; renderMain(); }, 750);
  };

  window.toggleUserStatus = id => {
    const u = state.usersAccounts.find(x => x.id === id);
    if (u) { u.status = u.status === 'Activo' ? 'Bloqueado' : 'Activo'; window.MiLuchaData.saveState(state); renderMain(); }
  };

  window.openNewUserModal = () => {
    const name = prompt('Nombre completo del nuevo usuario:');
    if (!name) return;
    state.usersAccounts.unshift({ id: 'usr-' + Date.now(), user: 'USR-' + Math.floor(100 + Math.random() * 900), name, role: 'Profesores', status: 'Activo', lastLogin: 'Recién creado' });
    window.MiLuchaData.saveState(state);
    renderMain();
  };

  window.saveSystemRules = e => {
    e.preventDefault();
    state.systemRules.horaLimiteManana = document.getElementById('ruleHora').value;
    state.systemRules.toleranciaMin = Number(document.getElementById('ruleTol').value);
    state.systemRules.sistemaCalificacion = document.getElementById('ruleSim').value;
    window.MiLuchaData.saveState(state);
    alert('Parámetros guardados correctamente.');
  };

  window.registrarLlamadaTutoria = id => {
    const r = state.kpiDetails.riesgoDesercion.find(x => x.id === id);
    if (r) { r.status = 'Contactado'; window.MiLuchaData.saveState(state); renderMain(); }
  };

  window.notifyStudentWa = (id, label) => {
    const st = state.students.find(s => s.id === id);
    if (st) alert(`WhatsApp enviado a ${st.apoderado} (${st.phone}): ${st.name} — ${label}.`);
  };

  window.enviarRecordatorioMasivo = () => alert('Recordatorio masivo enviado por WhatsApp a los 27 apoderados con pensión vencida.');

  window.assignStaffReplacement = id => {
    const s = state.staff.find(x => x.id === id);
    if (!s) return;
    const rep = prompt(`Asignar reemplazo para ${s.area}:`, 'Prof. Luis Navarro');
    if (rep) { s.replacement = rep; window.MiLuchaData.saveState(state); renderMain(); }
  };

  window.markStaffPaid = id => {
    const s = state.staff.find(x => x.id === id);
    if (s) { s.paid = true; window.MiLuchaData.saveState(state); renderMain(); }
  };

  window.openStudentDossier = id => {
    const s = state.students.find(x => x.id === id);
    if (s) alert(`Ficha Integral: ${s.name}\nDNI: ${s.dni} | Código: ${s.code}\nÚltimo Simulacro: ${s.simulacros[7]} pts\nPensión: ${s.pensionStatus}`);
  };

  window.openPayModal = id => {
    const st = state.students.find(s => s.id === id) || state.students[0];
    const root = document.getElementById('modalRoot');
    root.style.display = 'block';
    root.innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this) closeModal()">
        <div class="modal-card">
          <h3 style="margin:0 0 8px;">Registrar Pago · ${st.name}</h3>
          <p style="margin:0 0 12px; font-size:13px; color:var(--ink-soft);">Monto: <strong>S/ ${st.monto}</strong> · ${getSedeName(st.sedeId)}</p>
          <label class="label">Método</label>
          <select id="payM" class="select" style="margin-bottom:10px;"><option>Yape</option><option>Plin</option><option>Transferencia</option><option>Efectivo</option></select>
          <label class="label">N.° de Operación</label>
          <input id="payOp" class="input" value="OP-${Math.floor(100000 + Math.random() * 899999)}" style="margin-bottom:14px;" />
          <div style="display:flex; gap:8px; justify-content:flex-end;">
            <button class="btn btn-outline btn-sm" onclick="closeModal()">Cancelar</button>
            <button class="btn btn-primary btn-sm" onclick="confirmPay('${st.id}')">Confirmar y Emitir Boleta</button>
          </div>
        </div>
      </div>
    `;
  };

  window.closeModal = () => {
    const root = document.getElementById('modalRoot');
    root.style.display = 'none';
    root.innerHTML = '';
  };

  window.confirmPay = id => {
    const st = state.students.find(s => s.id === id);
    const method = document.getElementById('payM').value;
    const op = document.getElementById('payOp').value;
    if (st) {
      st.pensionStatus = 'Al día';
      state.paymentReceipts.unshift({ id: 'REC-' + Math.floor(1000 + Math.random() * 9000), date: '09/12/2026', studentName: st.name, concepto: 'Pensión Diciembre', sede: getSedeName(st.sedeId), amount: st.monto, method, op });
      window.MiLuchaData.saveState(state);
    }
    window.closeModal();
    renderMain();
  };

  window.simulateScan = () => {
    const st = state.students[Math.floor(Math.random() * state.students.length)];
    playBeep(true);
    const fb = document.getElementById('scanFeedback');
    if (fb) fb.innerHTML = `<div class="badge badge-ok">✓ ${st.name} (${st.code}) · Puntual 07:42 a.m. · WhatsApp enviado a ${st.apoderado}</div>`;
  };

  window.registerAttendance = (id, m) => {
    const st = state.students.find(s => s.id === id);
    playBeep(true);
    const fb = document.getElementById('scanFeedback');
    if (fb && st) fb.innerHTML = `<div class="badge badge-ok">✓ ${st.name} · Marcado (${m})</div>`;
  };

  window.resolveJust = (id, res) => {
    const j = state.justifications.find(x => x.id === id);
    if (j) { j.status = res; window.MiLuchaData.saveState(state); renderMain(); }
  };

  window.publishStudentMaterial = e => {
    e.preventDefault();
    state.materiales.unshift({ id: 'mat-' + Date.now(), curso: 'Álgebra', titulo: document.getElementById('pmTitle').value, ciclo: document.getElementById('pmCiclo').value, tipo: document.getElementById('pmTipo').value, fecha: '09/12/2026', archivo: 'nuevo_material.pdf' });
    window.MiLuchaData.saveState(state);
    alert('Material publicado. Ya está visible en la Biblioteca del Alumno.');
    renderMain();
  };

  window.submitTeacherMaterial = e => {
    e.preventDefault();
    const target = document.getElementById('tmTarget').value;
    state.teacherMaterials.unshift({ id: 'tm-' + Date.now(), target, type: target === 'ALL' ? 'Boletín General' : 'Tema Asignado', title: document.getElementById('tmTitle').value, uploadedBy: 'Coordinación', date: '09/12/2026', fileName: document.getElementById('tmFile').value });
    window.MiLuchaData.saveState(state);
    alert('Material enviado a Profesores.');
    renderMain();
  };

  window.publishAnnouncement = e => {
    e.preventDefault();
    state.announcements.unshift({
      id: 'ann-' + Date.now(),
      title: document.getElementById('annTitle').value,
      body: document.getElementById('annBody').value,
      target: document.getElementById('annTarget').value,
      priority: document.getElementById('annPriority').value,
      channel: document.getElementById('annChannel').value,
      author: ROLE_USERS[currentRole].name,
      date: '09/12/2026 Ahora',
      isNew: true
    });
    window.MiLuchaData.saveState(state);
    renderMain();
  };

  window.sendChatMessage = e => {
    e.preventDefault();
    const inp = document.getElementById('chatInput');
    const ref = document.getElementById('chatRefSelect').value;
    const text = inp.value.trim();
    if (!text) return;
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    state.internalChat.push({ id: 'ch-' + Date.now(), channel: chatChannel, sender: ROLE_USERS[currentRole].name, role: currentRole, time, text, ref });
    chatTyping = true;
    window.MiLuchaData.saveState(state);
    renderMain();
    setTimeout(() => { chatTyping = false; renderMain(); }, 650);
  };

  window.exportStaffCsv = (fname = 'reporte_milucha.csv') => {
    const csv = '\uFEFFCodigo,Nombre,Rol,Horas,Tarifa\n' + state.staff.map(s => `${s.code},"${s.name}",${s.role},${s.monthlyHours},${s.hourlyRate}`).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = fname;
    a.click();
  };

  document.getElementById('loginForm').addEventListener('submit', e => { e.preventDefault(); loginAs('direccion'); });
  safeIcons();
})();
