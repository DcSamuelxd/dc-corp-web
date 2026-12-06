// ============================================================================
// MITAGI v3.0 — Reportes Oficiales por Universidad (Logo + Excel + PNG + PDF)
// ============================================================================

function getReportRangeSlice(course) {
  const weeks = Array.isArray(course?.weeks) ? course.weeks : [];
  if (!weeks.length) return { fromIdx: 0, toIdx: 0, slice: [] };
  const fromEl = document.getElementById('repWeekFrom');
  const toEl = document.getElementById('repWeekTo');
  let fromIdx = fromEl ? Number(fromEl.value || 0) : 0;
  let toIdx = toEl ? Number(toEl.value ?? weeks.length - 1) : weeks.length - 1;
  fromIdx = Math.max(0, Math.min(fromIdx, weeks.length - 1));
  toIdx = Math.max(fromIdx, Math.min(toIdx, weeks.length - 1));
  return { fromIdx, toIdx, slice: weeks.slice(fromIdx, toIdx + 1) };
}

function downloadBlobFile(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderAdminAttendanceReportPreview() {
  const container = document.getElementById('adminAttReportPreview');
  if (!container) return;
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  if (!course) {
    container.innerHTML = '<p class="text-xs text-slate-600">Crea un curso para previsualizar el reporte.</p>';
    return;
  }

  const uniMeta = UNIVERSITIES[course.university] || UNIVERSITIES.UNMSM;
  const cfg = db.reportConfig || {};
  const cols = cfg.cols || {};
  const { fromIdx, toIdx, slice } = getReportRangeSlice(course);
  const roster = getCourseRosterStudents(course.id);
  const dateStr = new Date().toLocaleDateString('es-PE', { year: 'numeric', month: 'short', day: '2-digit' });

  let okCount = 0;
  let riskCount = 0;

  const rowsHtml = roster.map((stu, idx) => {
    const stats = computeStudentAttendanceSummary(course, stu.id, fromIdx, toIdx);
    if (stats.status === 'Habilitado') okCount++;
    else if (stats.status === 'En riesgo') riskCount++;

    const weekCells = cols.weekly
      ? slice.map(w => {
          const v = ((db.attendance[course.id] || {})[w.id] || {})[stu.id] || '—';
          const cls = v === 'P' ? 'text-emerald-700 font-bold'
            : v === 'T' ? 'text-amber-700 font-bold'
            : v === 'J' ? 'text-sky-700 font-bold'
            : v === 'F' ? 'text-rose-700 font-bold' : 'text-slate-400';
          return `<td class="py-1.5 px-1.5 text-center border border-slate-200 ${cls}">${esc(v)}</td>`;
        }).join('')
      : '';

    const statusBadge = stats.status === 'Habilitado'
      ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">Habilitado</span>'
      : stats.status === 'En riesgo'
        ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">En riesgo</span>'
        : '<span class="text-slate-500 text-xs">Sin registro</span>';

    return `
      <tr>
        <td class="py-1.5 px-2 border border-slate-200 text-slate-600 font-mono-tech">${idx + 1}</td>
        <td class="py-1.5 px-2.5 border border-slate-200 font-semibold">${esc(stu.name)}</td>
        ${cols.code ? `<td class="py-1.5 px-2 border border-slate-200 font-mono-tech">${esc(stu.code || '—')}</td>` : ''}
        ${cols.uni ? `<td class="py-1.5 px-2 border border-slate-200 font-bold">${esc(stu.uni || '—')}</td>` : ''}
        ${weekCells}
        ${cols.totals ? `<td class="py-1.5 px-2 border border-slate-200 text-center font-mono-tech">${stats.P}/${stats.T}/${stats.J}/${stats.F}</td>` : ''}
        ${cols.percent ? `<td class="py-1.5 px-2 border border-slate-200 text-center font-mono-tech font-bold">${stats.pct === null ? '—' : `${stats.pct}%`}</td>` : ''}
        ${cols.status ? `<td class="py-1.5 px-2 border border-slate-200 text-center">${statusBadge}</td>` : ''}
      </tr>`;
  }).join('');

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b-2 border-slate-900">
        <div class="flex items-center gap-3">
          ${getUniLogoSvg(course.university, 44)}
          <div>
            <span class="font-mono-tech text-xs font-bold uppercase tracking-wider text-blue-700">${esc(uniMeta.fullName)} · ${esc(cfg.cycle || '')}</span>
            <h4 class="font-display text-lg font-bold text-slate-900">${esc(cfg.title || 'Reporte Oficial de Asistencia')}</h4>
            <p class="text-xs text-slate-600">${esc(course.code)} — ${esc(course.name)} (${esc(course.section || '')}) · ${esc(slice[0]?.label || '—')} a ${esc(slice[slice.length - 1]?.label || '—')}</p>
          </div>
        </div>
        <div class="text-right text-xs font-mono-tech text-slate-600">
          <p>Emitido: ${esc(dateStr)}</p>
          <p>Mínimo: <strong>${Number(cfg.minPercent ?? 70)}%</strong></p>
          <p>P=${cfg.weights?.P ?? 100}% · T=${cfg.weights?.T ?? 75}% · J=${cfg.weights?.J ?? 100}% · F=${cfg.weights?.F ?? 0}%</p>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-2.5 text-center text-xs">
        <div class="p-2.5 rounded-xl bg-slate-100"><span class="block text-xs text-slate-600">Matriculados</span><strong class="font-mono-tech text-base">${roster.length}</strong></div>
        <div class="p-2.5 rounded-xl bg-emerald-50"><span class="block text-xs text-emerald-800">Habilitados</span><strong class="font-mono-tech text-base text-emerald-800">${okCount}</strong></div>
        <div class="p-2.5 rounded-xl bg-rose-50"><span class="block text-xs text-rose-800">En riesgo</span><strong class="font-mono-tech text-base text-rose-800">${riskCount}</strong></div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-xs">
          <thead>
            <tr class="bg-slate-900 text-white">
              <th class="py-2 px-2 border border-slate-700">#</th>
              <th class="py-2 px-2.5 border border-slate-700 text-left">Estudiante</th>
              ${cols.code ? '<th class="py-2 px-2 border border-slate-700">Código</th>' : ''}
              ${cols.uni ? '<th class="py-2 px-2 border border-slate-700">Univ.</th>' : ''}
              ${cols.weekly ? slice.map(w => `<th class="py-2 px-1.5 border border-slate-700 font-mono-tech">S${w.weekNumber}</th>`).join('') : ''}
              ${cols.totals ? '<th class="py-2 px-2 border border-slate-700">P/T/J/F</th>' : ''}
              ${cols.percent ? '<th class="py-2 px-2 border border-slate-700">%</th>' : ''}
              ${cols.status ? '<th class="py-2 px-2 border border-slate-700">Condición</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || '<tr><td colspan="20" class="py-6 text-center text-slate-500">Sin estudiantes inscritos en este curso.</td></tr>'}
          </tbody>
        </table>
      </div>

      <div class="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>${esc(cfg.footerNote || '')}</span>
        <span class="font-semibold text-slate-900">${esc(cfg.signer || CONFIG.docentePrincipal)}</span>
      </div>
    </div>`;
}

function exportAdminAttendanceExcel() {
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  if (!course) return;
  const cfg = db.reportConfig || {};
  const cols = cfg.cols || {};
  const { fromIdx, toIdx, slice } = getReportRangeSlice(course);
  const roster = getCourseRosterStudents(course.id);

  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>`;
  html += `<h3>${esc(course.university)} — ${esc(cfg.title || 'Reporte de Asistencia')}</h3>`;
  html += `<p>${esc(course.code)} ${esc(course.name)} | Docente: ${esc(course.teacher)} | ${esc(cfg.cycle || '')}</p>`;
  html += `<table border="1" cellspacing="0" cellpadding="5"><thead><tr style="background:#0a1628;color:#ffffff;">`;
  html += `<th>#</th><th>Estudiante</th>`;
  if (cols.code) html += `<th>Código</th>`;
  if (cols.uni) html += `<th>Universidad</th>`;
  if (cols.weekly) slice.forEach(w => { html += `<th>${esc(w.label)}</th>`; });
  if (cols.totals) html += `<th>P</th><th>T</th><th>J</th><th>F</th>`;
  if (cols.percent) html += `<th>% Asistencia</th>`;
  if (cols.status) html += `<th>Condición</th>`;
  html += `</tr></thead><tbody>`;

  roster.forEach((stu, i) => {
    const s = computeStudentAttendanceSummary(course, stu.id, fromIdx, toIdx);
    html += `<tr><td>${i + 1}</td><td>${esc(stu.name)}</td>`;
    if (cols.code) html += `<td>${esc(stu.code || '')}</td>`;
    if (cols.uni) html += `<td>${esc(stu.uni || '')}</td>`;
    if (cols.weekly) slice.forEach(w => { html += `<td align="center">${esc(((db.attendance[course.id] || {})[w.id] || {})[stu.id] || '-')}</td>`; });
    if (cols.totals) html += `<td align="center">${s.P}</td><td align="center">${s.T}</td><td align="center">${s.J}</td><td align="center">${s.F}</td>`;
    if (cols.percent) html += `<td align="center">${s.pct === null ? '-' : `${s.pct}%`}</td>`;
    if (cols.status) html += `<td align="center">${esc(s.status)}</td>`;
    html += `</tr>`;
  });

  html += `</tbody></table><p>${esc(cfg.signer || '')}</p></body></html>`;
  downloadBlobFile('\ufeff' + html, 'application/vnd.ms-excel;charset=utf-8;', `MITAGI_${course.university}_Asistencia_${course.code}.xls`);
  showMitagiToast('Reporte Excel de asistencia descargado.');
}

function exportAdminAttendanceCsv() {
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  if (!course) return;
  const { fromIdx, toIdx, slice } = getReportRangeSlice(course);
  const roster = getCourseRosterStudents(course.id);
  const header = ['N°', 'Estudiante', 'Codigo', 'Universidad', ...slice.map(w => w.label), 'P', 'T', 'J', 'F', '% Asistencia', 'Condicion'];
  const lines = [header.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')];
  roster.forEach((stu, idx) => {
    const s = computeStudentAttendanceSummary(course, stu.id, fromIdx, toIdx);
    const vals = [idx + 1, stu.name, stu.code || '', stu.uni || '', ...slice.map(w => ((db.attendance[course.id] || {})[w.id] || {})[stu.id] || '-'), s.P, s.T, s.J, s.F, s.pct === null ? '-' : `${s.pct}%`, s.status];
    lines.push(vals.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','));
  });
  downloadBlobFile('\ufeff' + lines.join('\n'), 'text/csv;charset=utf-8;', `MITAGI_${course.university}_Asistencia_${course.code}.csv`);
  showMitagiToast('CSV de asistencia descargado.');
}

function exportCourseGradesExcel() {
  const course = db.courses.find(c => c.id === uiState.gradeCourseId) || db.courses[0];
  if (!course) return;
  const practices = course.practices || [];
  const roster = getCourseRosterStudents(course.id);
  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>`;
  html += `<h3>${esc(course.university)} — Acta de Notas (${esc(course.code)} ${esc(course.name)})</h3>`;
  html += `<p>Docente: ${esc(course.teacher)} | Fórmula: 40% Prácticas + 30% Parcial + 30% Final (Sustitutorio reemplaza menor examen)</p>`;
  html += `<table border="1" cellspacing="0" cellpadding="5"><thead><tr style="background:#0a1628;color:#ffffff;">`;
  html += `<th>#</th><th>Estudiante</th><th>Código</th>`;
  practices.forEach(p => { html += `<th>${esc(p.name)}</th>`; });
  html += `<th>Prom. Prácticas (40%)</th><th>Parcial (30%)</th><th>Final (30%)</th><th>Sustitutorio</th><th>Reemplazo</th><th>Promedio Final</th><th>Estado</th><th>Observación</th></tr></thead><tbody>`;

  roster.forEach((stu, i) => {
    const entry = ((db.grades[course.id] || {})[stu.id]) || { practices: {}, ep: '', ef: '', sust: '', note: '' };
    const sum = computeUniversityGrade(course, stu.id);
    html += `<tr><td>${i + 1}</td><td>${esc(stu.name)}</td><td>${esc(stu.code || '')}</td>`;
    practices.forEach(p => { html += `<td align="center">${entry.practices?.[p.id] ?? '-'}</td>`; });
    html += `<td align="center">${sum.pp ?? '-'}</td><td align="center">${sum.ep ?? '-'}</td><td align="center">${sum.ef ?? '-'}</td><td align="center">${sum.sust ?? '-'}</td>`;
    html += `<td align="center">${sum.sustReplaced === 'ep' ? 'Reemplazó Parcial' : (sum.sustReplaced === 'ef' ? 'Reemplazó Final' : '—')}</td>`;
    html += `<td align="center"><b>${sum.average ?? '-'}</b></td><td align="center">${esc(sum.status)}</td><td>${esc(sum.note || '')}</td></tr>`;
  });

  html += `</tbody></table></body></html>`;
  downloadBlobFile('\ufeff' + html, 'application/vnd.ms-excel;charset=utf-8;', `MITAGI_${course.university}_Notas_${course.code}.xls`);
  showMitagiToast('Acta de notas Excel descargada.');
}

async function exportReportElementPng(elId, filename) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (!window.html2canvas) { showMitagiToast('Usa Imprimir / PDF.'); return; }
  showMitagiToast('Generando imagen PNG...');
  try {
    const canvas = await window.html2canvas(el, { backgroundColor: '#ffffff', scale: 2, useCORS: true });
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = filename || 'Reporte_MITAGI.png';
    a.click();
    showMitagiToast('Imagen PNG descargada.');
  } catch {
    showMitagiToast('No se pudo generar la imagen. Usa Imprimir / PDF.');
  }
}

function printMitagiReport() { window.print(); }

function exportMitagiBackupJson() {
  downloadBlobFile(JSON.stringify(db, null, 2), 'application/json;charset=utf-8;', `MITAGI_Respaldo_${new Date().toISOString().slice(0, 10)}.json`);
  showMitagiToast('Respaldo JSON exportado.');
}

function importMitagiBackupJson(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      if (!Array.isArray(parsed.courses) || !Array.isArray(parsed.students)) {
        showMitagiToast('JSON inválido.'); return;
      }
      db = parsed;
      saveAcademyState();
      renderAuthenticatedShell();
      showMitagiToast('Base de datos restaurada.');
    } catch { showMitagiToast('Error leyendo el archivo JSON.'); }
  };
  reader.readAsText(file);
  event.target.value = '';
}
