// ============================================================================
// MITAGI v3.0 — Importador de Listas de Asistencia y Alumnos desde Excel
// ============================================================================
let pendingExcelStudents = [];

function normalizeKey(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function handleExcelRosterFile(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  if (!window.XLSX) {
    showMitagiToast('Cargando librería Excel... intenta de nuevo en un segundo.');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = window.XLSX.read(data, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (!rows.length) {
        showMitagiToast('El archivo Excel está vacío.');
        return;
      }

      const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
      const defaultUni = course?.university || 'UNMSM';

      pendingExcelStudents = rows.map((row) => {
        const mapped = {};
        Object.keys(row).forEach(k => { mapped[normalizeKey(k)] = String(row[k] ?? '').trim(); });

        const name = mapped.estudiante || mapped['apellidos y nombres'] || mapped.nombre || mapped.nombres || mapped.alumno || Object.values(row)[0] || '';
        const code = mapped.codigo || mapped.dni || mapped.matricula || mapped.id || String(Math.floor(20260000 + Math.random() * 8999));
        const uniRaw = (mapped.universidad || mapped.uni || defaultUni).toUpperCase();
        const uni = ['UNMSM', 'UNFV', 'UCV'].includes(uniRaw) ? uniRaw : defaultUni;
        const email = mapped.correo || mapped.email || `${code}@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`;
        const statusRaw = (mapped.estado || mapped.asistencia || '').toUpperCase();
        const att = ['P', 'T', 'J', 'F'].includes(statusRaw) ? statusRaw : '';

        return { name: String(name).trim(), code: String(code).trim(), uni, email, att };
      }).filter(item => item.name.length > 1);

      renderExcelImportPreview(file.name);
    } catch {
      showMitagiToast('No se pudo leer el archivo Excel. Verifica que sea .xlsx, .xls o .csv.');
    }
  };
  reader.readAsArrayBuffer(file);
  event.target.value = '';
}

function renderExcelImportPreview(fileName) {
  const box = document.getElementById('excelImportPreview');
  if (!box) return;
  if (!pendingExcelStudents.length) {
    box.classList.add('hidden');
    showMitagiToast('No se detectaron nombres válidos en el Excel.');
    return;
  }

  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="p-4 rounded-2xl bg-blue-50 border border-blue-200 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="text-xs font-bold text-[#1d4ed8]">Archivo leído: ${esc(fileName)}</span>
          <p class="text-xs text-slate-700">Se detectaron <strong>${pendingExcelStudents.length}</strong> estudiante(s) para importar a <strong>${esc(course?.code)} (${esc(course?.university)})</strong>.</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="cancelExcelRosterImport()" class="px-3 py-1.5 rounded-full bg-white border border-slate-300 text-slate-800 text-xs font-bold">Cancelar</button>
          <button type="button" onclick="confirmExcelRosterImport()" class="px-4 py-1.5 rounded-full bg-[#1d4ed8] text-white text-xs font-bold">Confirmar e Importar</button>
        </div>
      </div>
      <div class="max-h-40 overflow-y-auto mitagi-scroll rounded-xl bg-white border border-slate-200">
        <table class="w-full text-left text-xs border-collapse">
          <thead><tr class="bg-slate-100 text-slate-700"><th class="py-1.5 px-2.5">Estudiante</th><th class="py-1.5 px-2">Código</th><th class="py-1.5 px-2">Univ.</th><th class="py-1.5 px-2">Asist.</th></tr></thead>
          <tbody class="divide-y divide-slate-200">
            ${pendingExcelStudents.slice(0, 12).map(s => `
              <tr>
                <td class="py-1.5 px-2.5 font-semibold">${esc(s.name)}</td>
                <td class="py-1.5 px-2 font-mono-tech">${esc(s.code)}</td>
                <td class="py-1.5 px-2 font-bold">${esc(s.uni)}</td>
                <td class="py-1.5 px-2 font-mono-tech">${esc(s.att || '—')}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function cancelExcelRosterImport() {
  pendingExcelStudents = [];
  const box = document.getElementById('excelImportPreview');
  if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
}

function confirmExcelRosterImport() {
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  const wk = course?.weeks?.[uiState.attWeekIdx];
  if (!course || !pendingExcelStudents.length) return;

  let added = 0;
  pendingExcelStudents.forEach(item => {
    let existing = db.students.find(s =>
      (item.code && s.code === item.code) ||
      s.name.toLowerCase() === item.name.toLowerCase()
    );
    if (!existing) {
      existing = {
        id: makeId('st'),
        name: item.name,
        code: item.code,
        uni: item.uni,
        email: item.email,
        provider: 'local',
        courses: [course.id]
      };
      db.students.unshift(existing);
      added++;
    } else if (!existing.courses.includes(course.id)) {
      existing.courses.push(course.id);
      added++;
    }

    if (item.att && wk) {
      if (!db.attendance[course.id]) db.attendance[course.id] = {};
      if (!db.attendance[course.id][wk.id]) db.attendance[course.id][wk.id] = {};
      db.attendance[course.id][wk.id][existing.id] = item.att;
    }
  });

  saveAcademyState();
  cancelExcelRosterImport();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
  showMitagiToast(`Lista Excel importada: ${added} alumno(s) agregados a ${course.code}.`);
}

function downloadExcelRosterTemplate() {
  if (!window.XLSX) {
    showMitagiToast('Librería Excel no cargada aún.');
    return;
  }
  const course = db.courses.find(c => c.id === uiState.attCourseId) || db.courses[0];
  const uni = course?.university || 'UNMSM';
  const sample = [
    { 'Apellidos y Nombres': 'Alarcón Quispe, Renato', 'Código': '20261011', 'Universidad': uni, 'Correo': `20261011@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`, 'Asistencia': 'P' },
    { 'Apellidos y Nombres': 'Benites Chávez, Valeria', 'Código': '20261012', 'Universidad': uni, 'Correo': `20261012@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`, 'Asistencia': 'P' },
    { 'Apellidos y Nombres': 'Castro Mendoza, Diego', 'Código': '20261013', 'Universidad': uni, 'Correo': `20261013@${UNIVERSITIES[uni]?.domain || 'mitagi.edu.pe'}`, 'Asistencia': 'T' }
  ];
  const ws = window.XLSX.utils.json_to_sheet(sample);
  const wb = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(wb, ws, 'Lista_Asistencia');
  window.XLSX.writeFile(wb, `Plantilla_Lista_${uni}.xlsx`);
  showMitagiToast('Plantilla Excel descargada.');
}
