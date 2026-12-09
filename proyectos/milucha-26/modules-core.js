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
