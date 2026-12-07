// ==================== MATERIALES + TARJETAS DE CLASE ====================
function cleanDisplayName(str) {
  if (!str) return '';
  try {
    return decodeURIComponent(escape(str));
  } catch {
    return str;
  }
}

function buildTeacherReferenceItems(mat) {
  return ((mat && mat.files) || [])
    .filter(f => f.file_type === 'pdf' || f.file_type === 'image' || /\.(pdf|jpg|jpeg|png|webp|gif)$/i.test(f.original_name || ''))
    .map(f => {
      const extPdf = f.file_type === 'pdf' || /\.pdf$/i.test(f.original_name || '');
      const cleanOrig = cleanDisplayName(f.original_name || 'Material');
      return {
        fileName: f.file_name,
        url: `/intranet/api/files/${f.file_name}?token=${token}`,
        title: `${f.label ? `${f.label} — ` : ''}${cleanOrig}`,
        downloadName: cleanOrig,
        type: extPdf ? 'pdf' : 'image',
        badge: 'Material entregado (Mi PDF)'
      };
    });
}

function getSubmissionNormalizedFiles(sb) {
  if (sb && sb.files && sb.files.length) return sb.files;
  if (sb && sb.file_name) {
    return [{
      id: sb.id,
      file_name: sb.file_name,
      original_name: sb.original_name,
      file_type: (sb.original_name || '').toLowerCase().endsWith('.pdf') ? 'pdf' : 'image'
    }];
  }
  return [];
}

function openTeacherMaterialViewer(matId, targetFileName = '') {
  const mat = (materialsCache || []).find(m => Number(m.id) === Number(matId));
  if (!mat) return;
  const refItems = buildTeacherReferenceItems(mat);
  if (!refItems.length) return;
  const foundIdx = targetFileName ? refItems.findIndex(it => it.fileName === targetFileName) : 0;
  openMediaStudio({
    headerTitle: `Material entregado — ${mat.title}`,
    items: refItems,
    startIndex: foundIdx >= 0 ? foundIdx : 0,
    splitDefault: false
  });
}

function countAdminSubmissionMarks(annJson) {
  if (!annJson) return 0;
  try {
    const obj = typeof annJson === 'string' ? JSON.parse(annJson) : annJson;
    let total = 0;
    Object.values(obj || {}).forEach(e => {
      if (Array.isArray(e)) total += e.length;
      else if (e && Array.isArray(e.shapes)) total += e.shapes.length;
    });
    return total;
  } catch {
    return 0;
  }
}

function openSubmissionStudio(matId, subId, fileIdx = 0, preferSplit = false) {
  const mat = (materialsCache || []).find(m => Number(m.id) === Number(matId));
  if (!mat) return;
  const subs = mat.submissions || [];
  const subIndex = subs.findIndex(s => Number(s.id) === Number(subId));
  const sb = subs[subIndex];
  if (!sb) return;

  const sFiles = getSubmissionNormalizedFiles(sb);
  if (!sFiles.length) return;

  const studentItems = sFiles.map((sf, idx) => {
    const cleanOrig = cleanDisplayName(sf.original_name || `Evidencia_${idx + 1}`);
    const isPdf = sf.file_type === 'pdf' || /\.pdf$/i.test(cleanOrig);
    return {
      fileKey: sf.file_name,
      url: `/intranet/api/files/${sf.file_name}?token=${token}`,
      title: `${cleanOrig}`,
      downloadName: cleanOrig,
      type: isPdf ? 'pdf' : 'image',
      badge: `Tarea entregada (${idx + 1}/${sFiles.length})`
    };
  });

  const refItems = buildTeacherReferenceItems(mat);

  openMediaStudio({
    headerTitle: `${mat.title} — Entrega de ${sb.student_name || 'Estudiante'}`,
    items: studentItems,
    startIndex: fileIdx,
    referenceItems: refItems,
    splitDefault: Boolean(preferSplit && refItems.length > 0),
    annotationsMap: sb.annotations_json || '{}',
    grading: {
      submissionId: sb.id,
      studentName: sb.student_name || 'Estudiante',
      studentGrade: sb.student_grade || '',
      score: sb.grade_score,
      feedback: sb.feedback || '',
      annotationsJson: sb.annotations_json || '{}',
      siblings: subs,
      siblingIndex: subIndex,
      onSiblingSelect: (targetSub) => {
        openSubmissionStudio(mat.id, targetSub.id, 0, true);
      },
      onAnnotationsSaved: (serializedAnn) => {
        sb.annotations_json = serializedAnn;
        renderGlobalSubmissionsPanel();
        if (selectedClassroomCardId) renderMaterialsFiltered();
      },
      onGradeSaved: (newScore, newFeedback, serializedAnn) => {
        sb.grade_score = newScore;
        sb.feedback = newFeedback;
        if (serializedAnn !== undefined) sb.annotations_json = serializedAnn;
        const cardInp = document.getElementById(`gradeScore-${sb.id}`);
        const cardFb = document.getElementById(`gradeFeedback-${sb.id}`);
        if (cardInp) {
          cardInp.value = newScore;
          updateGradePreviewBadge(sb.id);
        }
        if (cardFb) cardFb.value = newFeedback;
        renderGlobalSubmissionsPanel();
        if (selectedClassroomCardId) renderMaterialsFiltered();
      }
    }
  });
}

function renderAttachmentAdmin(f, matId = null, opts = {}) {
  const fileUrl = `/intranet/api/files/${f.file_name}?token=${token}`;
  const cleanOrig = cleanDisplayName(f.original_name || 'Archivo');
  const dlUrl = `${fileUrl}&download=1&name=${encodeURIComponent(cleanOrig)}`;
  const safeTitle = `${f.label} — ${cleanOrig}`.replace(/'/g, "\\'");
  const safeFileName = String(f.file_name || '').replace(/'/g, "\\'");
  const isImg = f.file_type === 'image' || /\.(jpg|jpeg|png|webp|gif)$/i.test(cleanOrig);
  const validMatId = (typeof matId === 'number' && matId > 0) ? matId : null;
  const hideLabel = Boolean(opts && opts.hideLabel);

  if (f.file_type === 'pdf') {
    const clickCall = validMatId ? `openTeacherMaterialViewer(${validMatId}, '${safeFileName}')` : `openPdfModal('${fileUrl}', '${safeTitle}')`;
    return `
      <div class="dc-file-row flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <div class="w-9 h-9 rounded-lg bg-red-500/10 text-red-700 flex items-center justify-center text-sm shrink-0">
            <i class="fa-solid fa-file-pdf"></i>
          </div>
          <div class="min-w-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] font-semibold text-[#475569] block truncate">${escapeHtml(f.label)}</span>` : ''}
            <p class="text-xs sm:text-sm font-semibold text-[#0b1120] break-words leading-snug">${escapeHtml(cleanOrig)}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="${clickCall}"
            class="btn-interactive px-3.5 py-2 rounded-full bg-[#0b1120] hover:bg-[#0062d6] text-white text-xs font-semibold transition inline-flex items-center gap-1.5">
            <i class="fa-solid fa-book-open-reader"></i>
            <span>Ver PDF</span>
          </button>
          <a href="${dlUrl}" download="${escapeHtml(cleanOrig)}"
            class="w-9 h-9 rounded-full border border-[#d2dce8] bg-white hover:bg-[#eef2f8] text-[#0b1120] text-xs font-semibold inline-flex items-center justify-center transition" title="Descargar">
            <i class="fa-solid fa-download"></i>
          </a>
        </div>
      </div>
    `;
  } else if (isImg) {
    const clickCall = validMatId ? `openTeacherMaterialViewer(${validMatId}, '${safeFileName}')` : `openImageModal('${fileUrl}', '${safeTitle}')`;
    return `
      <div class="dc-file-row flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <img src="${fileUrl}" alt="" class="w-10 h-10 rounded-lg object-cover border border-[#d2dce8] shrink-0">
          <div class="min-w-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] font-semibold text-[#0058c4] block truncate">${escapeHtml(f.label)}</span>` : ''}
            <p class="text-xs sm:text-sm font-semibold text-[#0b1120] break-words leading-snug">${escapeHtml(cleanOrig)}</p>
          </div>
        </div>
        <button type="button" onclick="${clickCall}"
          class="btn-interactive px-3.5 py-2 rounded-full bg-[#0b1120] hover:bg-[#0062d6] text-white text-xs font-semibold shrink-0 transition">
          <i class="fa-solid fa-magnifying-glass-plus mr-1"></i> Ver Imagen
        </button>
      </div>
    `;
  } else if (f.file_type === 'audio') {
    return `
      <div class="dc-file-row space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid fa-headphones text-[#0062d6] text-xs shrink-0"></i>
            <span class="text-xs sm:text-sm font-semibold text-[#0b1120] truncate">${escapeHtml(cleanOrig)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] text-[#475569]">${escapeHtml(f.label)}</span>` : ''}
            <a href="${dlUrl}" download="${escapeHtml(cleanOrig)}" class="text-xs font-semibold text-[#0058c4] hover:underline" title="Descargar MP3">
              <i class="fa-solid fa-download"></i>
            </a>
          </div>
        </div>
        <audio controls preload="none" src="${fileUrl}" class="w-full h-9"></audio>
      </div>
    `;
  } else if (f.file_type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(cleanOrig)) {
    return `
      <div class="dc-file-row space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid fa-film text-[#0062d6] text-xs shrink-0"></i>
            <span class="text-xs sm:text-sm font-semibold text-[#0b1120] truncate">${escapeHtml(cleanOrig)}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] text-[#475569]">${escapeHtml(f.label)}</span>` : ''}
            <a href="${dlUrl}" download="${escapeHtml(cleanOrig)}" class="text-[#0058c4] text-xs font-semibold hover:underline shrink-0"><i class="fa-solid fa-download mr-0.5"></i>Descargar</a>
          </div>
        </div>
        <video controls playsinline preload="metadata" src="${fileUrl}" class="w-full max-h-72 rounded-xl bg-black"></video>
      </div>
    `;
  } else {
    return `
      <div class="dc-file-row flex items-center justify-between gap-2">
        <span class="text-xs font-medium text-[#0b1120] truncate">${!hideLabel ? `<strong class="text-[#0058c4]">[${escapeHtml(f.label)}]</strong> ` : ''}${escapeHtml(cleanOrig)}</span>
        <a href="${dlUrl}" download="${escapeHtml(cleanOrig)}" class="text-[#0058c4] text-xs font-semibold hover:underline shrink-0">Descargar</a>
      </div>
    `;
  }
}

function getGradeEquivalence(rawScore) {
  const n = parseFloat(rawScore);
  if (isNaN(n) || n < 0 || n > 20) {
    return {
      valid: false,
      letter: '—',
      label: 'Ingresa 0 – 20',
      badgeClass: 'bg-black/5 text-[#6e6e73] border-black/10',
      trophy: false
    };
  }
  if (n >= 18) {
    return {
      valid: true,
      letter: 'AD',
      label: 'Excelente / Logro destacado',
      badgeClass: 'bg-emerald-600 text-white border-emerald-700',
      trophy: true
    };
  }
  if (n >= 14) {
    return {
      valid: true,
      letter: 'A',
      label: 'Bueno / Logro esperado',
      badgeClass: 'bg-emerald-500 text-white border-emerald-600',
      trophy: false
    };
  }
  if (n >= 11) {
    return {
      valid: true,
      letter: 'B',
      label: 'Regular / En proceso',
      badgeClass: 'bg-amber-400 text-amber-950 border-amber-500',
      trophy: false
    };
  }
  return {
    valid: true,
    letter: 'C',
    label: 'Deficiente / En inicio',
    badgeClass: 'bg-red-600 text-white border-red-700',
    trophy: false
  };
}

function updateGradePreviewBadge(subId) {
  const inp = document.getElementById(`gradeScore-${subId}`);
  const badge = document.getElementById(`gradeEquivBadge-${subId}`);
  if (!inp || !badge) return;
  const eq = getGradeEquivalence(inp.value);
  badge.className = `px-3 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition ${eq.badgeClass}`;
  badge.innerHTML = `${eq.trophy ? '<i class="fa-solid fa-trophy"></i>' : ''}<span>${eq.letter} • ${eq.label}</span>`;
}

function renderSubmissionsAdmin(mat, opts = {}) {
  const compactHeader = Boolean(opts && opts.compactHeader);
  const subs = mat.submissions || [];
  if (Number(mat.evaluation_enabled) !== 1 && !subs.length) return '';
  const expectedStudents = (studentsCache || []).filter(s => {
    const inGroup = (s.group_ids || []).includes(Number(mat.group_id)) || Number(s.group_id) === Number(mat.group_id);
    if (!inGroup) return false;
    if (mat.target_student_id) {
      return Number(s.id) === Number(mat.target_student_id);
    }
    if (mat.category === 'Particulares' && mat.target_grade && mat.target_grade !== 'Todos') {
      const sg = (s.grade || '').trim();
      if (sg && sg !== mat.target_grade) return false;
    }
    return true;
  });
  const submittedIds = new Set(subs.map(sb => Number(sb.student_id)));
  const pendingStudents = expectedStudents.filter(s => !submittedIds.has(Number(s.id)));

  if (!subs.length && !pendingStudents.length) return '';

  const teacherFiles = mat.files || [];
  const hasTeacherRef = buildTeacherReferenceItems(mat).length > 0;

  const teacherMaterialBlockHtml = `
    <div class="pb-4 border-b border-[#d2dce8] space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="font-mono-tech text-[11px] font-semibold text-[#475569]">MATERIAL DE REFERENCIA ENVIADO</span>
        ${mat.external_url ? `
          <a href="${escapeHtml(mat.external_url)}" target="_blank" rel="noopener"
            class="text-[#0058c4] hover:underline text-xs font-semibold">
            <i class="fa-solid fa-arrow-up-right-from-square mr-1"></i>Enlace externo
          </a>
        ` : ''}
      </div>

      ${teacherFiles.length ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${teacherFiles.map(tf => {
            const fUrl = `/intranet/api/files/${tf.file_name}?token=${token}`;
            const cleanOrig = cleanDisplayName(tf.original_name || 'Material.pdf');
            const dlUrl = `${fUrl}&download=1&name=${encodeURIComponent(cleanOrig)}`;
            const safeFn = String(tf.file_name || '').replace(/'/g, "\\'");
            const isPdf = tf.file_type === 'pdf' || /\.pdf$/i.test(cleanOrig);
            const isImg = tf.file_type === 'image' || /\.(jpg|jpeg|png|webp|gif)$/i.test(cleanOrig);

            if (isPdf || isImg) {
              return `
                <div class="px-3.5 py-2.5 rounded-xl bg-white border border-[#d2dce8] flex items-center justify-between gap-3">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <i class="fa-solid ${isPdf ? 'fa-file-pdf text-red-700' : 'fa-image text-[#0062d6]'} text-sm shrink-0"></i>
                    <p class="text-xs font-semibold text-[#0b1120] truncate">${escapeHtml(cleanOrig)}</p>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="openTeacherMaterialViewer(${mat.id}, '${safeFn}')"
                      class="btn-interactive px-3 py-1.5 rounded-full bg-[#0b1120] hover:bg-[#0062d6] text-white text-[11px] font-semibold">
                      Ver ${isPdf ? 'PDF' : 'imagen'}
                    </button>
                    <a href="${dlUrl}" download="${escapeHtml(cleanOrig)}"
                      class="w-7 h-7 rounded-full border border-[#d2dce8] bg-white hover:bg-[#eef2f8] text-[#0b1120] text-[11px] inline-flex items-center justify-center" title="Descargar">
                      <i class="fa-solid fa-download"></i>
                    </a>
                  </div>
                </div>
              `;
            }
            return renderAttachmentAdmin(tf, mat.id);
          }).join('')}
        </div>
      ` : '<p class="text-xs text-[#475569]">Solo indicaciones de texto (sin archivo adjunto).</p>'}
    </div>
  `;

  return `
    <div class="space-y-4">
      ${!compactHeader ? `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#d2dce8]">
        <p class="font-display text-xs font-bold text-[#0b1120]">Control de Entregas</p>
        <div class="dc-stat-bar font-mono-tech">
          <span class="dc-stat-cell font-semibold text-emerald-700">${subs.length} entregaron</span>
          <span class="dc-stat-cell font-semibold text-[#475569]">${pendingStudents.length} faltan</span>
        </div>
      </div>` : ''}

      ${teacherMaterialBlockHtml}

      ${subs.length ? `
        <div class="space-y-3">
          <span class="font-mono-tech text-[11px] font-semibold text-[#475569] block">ENTREGAS RECIBIDAS (${subs.length})</span>
          ${subs.map(sb => {
            const sFiles = getSubmissionNormalizedFiles(sb);
            const scoreVal = (sb.grade_score !== null && sb.grade_score !== undefined) ? sb.grade_score : '';
            const eq = getGradeEquivalence(scoreVal);
            const subDateStr = sb.submitted_at
              ? new Date(sb.submitted_at.replace(' ', 'T')).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
              : '';
            const marksCount = countAdminSubmissionMarks(sb.annotations_json);

            const evidenceCardsHtml = sFiles.map((sf, idx) => {
              const fUrl = `/intranet/api/files/${sf.file_name}?token=${token}`;
              const cleanN = cleanDisplayName(sf.original_name || `Evidencia ${idx + 1}`);
              const isPdf = sf.file_type === 'pdf' || /\.pdf$/i.test(cleanN);
              const isVideo = sf.file_type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(cleanN);
              if (isVideo) {
                return `
                  <div class="w-full sm:w-[270px] rounded-xl bg-[#f8fafd] border border-[#d2dce8] p-2 space-y-1.5">
                    <video src="${fUrl}" controls playsinline preload="metadata" class="w-full aspect-video rounded-lg bg-black"></video>
                    <div class="flex items-center justify-between gap-2 px-1">
                      <span class="text-xs font-semibold text-[#0b1120] truncate">${escapeHtml(cleanN)}</span>
                      <a href="${fUrl}" download="${escapeHtml(cleanN)}" class="text-[11px] font-bold text-[#0058c4] shrink-0">Descargar</a>
                    </div>
                  </div>
                `;
              }
              if (isPdf) {
                return `
                  <button type="button" onclick="openSubmissionStudio(${mat.id}, ${sb.id}, ${idx}, false)"
                    class="card-interactive flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#f8fafd] hover:bg-white border border-[#d2dce8] text-left max-w-[230px]">
                    <i class="fa-solid fa-file-pdf text-red-700 text-base shrink-0"></i>
                    <div class="min-w-0">
                      <span class="block font-mono-tech text-[11px] font-semibold text-[#475569]">PDF ${idx + 1}</span>
                      <p class="text-xs font-semibold text-[#0b1120] truncate">${escapeHtml(cleanN)}</p>
                    </div>
                  </button>
                `;
              }
              return `
                <button type="button" onclick="openSubmissionStudio(${mat.id}, ${sb.id}, ${idx}, false)"
                  class="card-interactive flex items-center gap-2.5 p-1.5 pr-3 rounded-xl bg-[#f8fafd] hover:bg-white border border-[#d2dce8] text-left max-w-[230px]">
                  <img src="${fUrl}" alt="${escapeHtml(cleanN)}" loading="lazy" class="sub-evidence-thumb">
                  <div class="min-w-0">
                    <span class="block font-mono-tech text-[11px] font-semibold text-[#0058c4]">Foto ${idx + 1}</span>
                    <p class="text-xs font-semibold text-[#0b1120] truncate">${escapeHtml(cleanN)}</p>
                  </div>
                </button>
              `;
            }).join('');

            return `
              <div class="p-4 rounded-xl bg-white border border-[#d2dce8] space-y-3 text-xs">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-[#d2dce8]">
                  <div class="space-y-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-display text-sm font-bold text-[#0b1120]">${escapeHtml(sb.student_name || 'Estudiante')}</span>
                      <span class="font-mono-tech text-[11px] font-bold ${scoreVal !== '' ? 'text-emerald-700' : 'text-rose-700'}">
                        ${scoreVal !== '' ? `${scoreVal}/20` : 'POR CALIFICAR'}
                      </span>
                      ${marksCount > 0 ? `<span class="font-mono-tech text-[11px] font-semibold text-[#475569]">· ${marksCount} marca(s)</span>` : ''}
                    </div>
                    <p class="font-mono-tech text-[11px] text-[#475569]">
                      ${escapeHtml(sb.student_grade || 'General')} · ${sFiles.length} archivo(s)${subDateStr ? ` · ${subDateStr}` : ''}
                    </p>
                  </div>

                  <button type="button" onclick="openSubmissionStudio(${mat.id}, ${sb.id}, 0, true)"
                    class="btn-interactive w-full sm:w-auto justify-center px-4 py-2 rounded-full bg-[#0062d6] hover:bg-[#0049a3] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0">
                    <i class="fa-solid fa-pen-to-square"></i>
                    <span>${hasTeacherRef ? 'Corregir / Comparar PDF' : 'Abrir estudio y calificar'}</span>
                  </button>
                </div>

                <div class="flex flex-wrap items-center gap-2">${evidenceCardsHtml}</div>

                <div class="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 pt-2.5 border-t border-[#d2dce8]">
                  <div class="flex items-center gap-1.5 bg-[#f8fafd] border border-[#d2dce8] rounded-lg px-2.5 py-1.5">
                    <span class="text-[11px] font-semibold text-[#475569]">Nota (0-20):</span>
                    <input type="number" id="gradeScore-${sb.id}" min="0" max="20" step="0.5" value="${scoreVal}" placeholder="0 - 20"
                      oninput="updateGradePreviewBadge(${sb.id})"
                      class="w-16 bg-transparent font-mono-tech text-xs font-bold text-[#0b1120] focus:outline-none">
                  </div>
                  <span id="gradeEquivBadge-${sb.id}" class="px-3 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 ${eq.badgeClass}">
                    ${eq.trophy ? '<i class="fa-solid fa-trophy"></i>' : ''}<span>${eq.letter} • ${eq.label}</span>
                  </span>
                  <input type="text" id="gradeFeedback-${sb.id}" value="${(sb.feedback || '').replace(/"/g, '&quot;')}"
                    placeholder="Observación o retroalimentación..."
                    class="flex-1 min-w-[160px] bg-[#f8fafd] border border-[#d2dce8] rounded-lg px-3 py-1.5 text-xs text-[#0b1120]">
                  <button type="button" onclick="saveSubmissionGrade(${sb.id})"
                    class="btn-interactive px-4 py-2 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shrink-0">
                    Guardar Nota
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : '<p class="text-xs text-[#475569] py-2">Ningún estudiante ha enviado su evidencia todavía.</p>'}

      ${pendingStudents.length ? `
        <div class="pt-3 border-t border-[#d2dce8] space-y-2">
          <span class="font-mono-tech text-[11px] font-semibold text-[#475569] block">FALTAN POR ENTREGAR (${pendingStudents.length})</span>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto aurora-scroll pr-1">
            ${pendingStudents.map(ps => `
              <div class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white border border-[#d2dce8] text-xs">
                <div class="min-w-0">
                  <p class="font-semibold text-[#0b1120] truncate">${ps.full_name}</p>
                  <span class="font-mono-tech text-[11px] text-[#475569]">${isMusicStudent(ps) ? (ps.instrument || 'Música') : (ps.grade || 'Matemáticas')}</span>
                </div>
                <button type="button" onclick="openStudentDetailModal(${ps.id})"
                  class="btn-interactive shrink-0 px-3 py-1 rounded-full bg-[#eef2f8] hover:bg-[#dde6f2] text-xs font-semibold text-[#0b1120]">
                  Ver perfil
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : (subs.length ? '<div class="p-3 rounded-xl bg-emerald-500/10 text-emerald-800 text-xs font-semibold text-center"><i class="fa-solid fa-circle-check mr-1.5"></i>Todos los alumnos de este grupo ya entregaron.</div>' : '')}
    </div>
  `;
}

async function saveSubmissionGrade(subId) {
  const scoreEl = document.getElementById(`gradeScore-${subId}`);
  const fbEl = document.getElementById(`gradeFeedback-${subId}`);
  const grade_score = parseFloat(scoreEl.value);
  if (isNaN(grade_score) || grade_score < 0 || grade_score > 20) {
    showToast('Ingresa una nota válida entre 0 y 20', "error");
    return;
  }

  const res = await fetch(`/intranet/api/admin/submissions/${subId}/grade`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ grade_score, feedback: fbEl.value })
  });

  if (res.ok) {
    const data = await res.json().catch(() => ({}));
    showToast(data.wa_queued ? 'Calificación guardada y enviada al WhatsApp del apoderado' : 'Calificación guardada', "success");
    loadMaterials();
  } else {
    const d = await res.json();
    showToast(d.error || 'Error al guardar nota', "error");
  }
}

function renderConsultasAdmin(mat) {
  const consultas = mat.consultas || [];
  if (!consultas.length) return `<div id="consultasContainer-${mat.id}"></div>`;

  const byStudent = {};
  consultas.forEach(c => {
    if (!byStudent[c.student_id]) {
      byStudent[c.student_id] = { student_name: c.student_name || 'Estudiante', messages: [] };
    }
    byStudent[c.student_id].messages.push(c);
  });

  return `
    <div id="consultasContainer-${mat.id}" class="pt-3 border-t border-black/[0.07] space-y-3">
      <p class="text-xs font-bold text-[#0071e3]"><i class="fa-solid fa-comments mr-1.5"></i>Consultas en vivo (${Object.keys(byStudent).length})</p>
      ${Object.entries(byStudent).map(([stuId, thread]) => `
        <div class="p-3 rounded-xl bg-[#0071e3]/[0.05] border border-[#0071e3]/15 space-y-2">
          <p class="text-[11px] font-bold text-[#1d1d1f]">Alumno: ${thread.student_name}</p>
          <div class="space-y-1.5">
            ${thread.messages.map(msg => {
              const isStaff = msg.sender_role === 'admin' || msg.sender_role === 'teacher';
              return `
                <div class="text-xs p-2 rounded-lg ${isStaff ? 'bg-emerald-500/15 text-emerald-950 ml-4' : 'bg-white text-[#1d1d1f]'}">
                  <span class="font-bold text-[10px] block text-[#6e6e73]">${msg.sender_name}:</span>
                  <span>${msg.content}</span>
                </div>
              `;
            }).join('')}
          </div>
          <div class="flex gap-1.5 pt-1">
            <input type="text" id="replyInput-${mat.id}-${stuId}" onkeydown="if(event.key==='Enter'){event.preventDefault();replyStudentConsulta(${mat.id}, ${stuId});}"
              placeholder="Responder a ${thread.student_name}..."
              class="flex-1 bg-white border border-black/10 rounded-lg px-2.5 py-1.5 text-xs">
            <button type="button" onclick="replyStudentConsulta(${mat.id}, ${stuId})"
              class="px-3 py-1.5 rounded-lg bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-semibold">
              Responder
            </button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

async function replyStudentConsulta(materialId, studentId) {
  const input = document.getElementById(`replyInput-${materialId}-${studentId}`);
  const content = input.value.trim();
  if (!content) return;

  input.value = '';
  const res = await fetch(`/intranet/api/admin/materials/${materialId}/reply`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ student_id: studentId, content })
  });
  if (res.ok) {
    const created = await res.json();
    appendRealtimeAdminConsulta(created);
  }
}

function appendRealtimeAdminConsulta(msg) {
  const mat = materialsCache.find(m => Number(m.id) === Number(msg.material_id));
  if (!mat) return;
  if (!mat.consultas) mat.consultas = [];
  if (mat.consultas.some(c => Number(c.id) === Number(msg.id))) return;

  mat.consultas.push(msg);
  const container = document.getElementById(`consultasContainer-${mat.id}`);
  if (container) {
    container.outerHTML = renderConsultasAdmin(mat);
  }

  if (msg.sender_role === 'student' && document.getElementById('panel-materiales').classList.contains('hidden')) {
    const uDot = document.getElementById('unreadChatDot');
    if (uDot) uDot.classList.remove('hidden');
    const mDot = document.getElementById('mobileUnreadDot');
    if (mDot) mDot.classList.remove('hidden');
    const dDot = document.getElementById('drawerUnreadChatDot');
    if (dDot) dDot.classList.remove('hidden');
  }
}

let adminSseSource = null;
let adminSseRetryMs = 3000;
let adminSseTimer = null;

function setAdminLiveBadge(state) {
  const el = document.getElementById('liveAdminBadge');
  if (!el) return;
  el.classList.remove('hidden');
  if (state === 'live') {
    el.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400/15 text-emerald-300 border border-emerald-400/25 text-[10px] font-semibold';
    el.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> En vivo';
  } else {
    el.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/25 text-[10px] font-semibold';
    el.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span> Reconectando...';
  }
}

function initAdminRealtimeChat() {
  if (adminSseSource) {
    adminSseSource.close();
    adminSseSource = null;
  }
  if (adminSseTimer) {
    clearTimeout(adminSseTimer);
    adminSseTimer = null;
  }

  const evtSource = new EventSource(`/intranet/api/chat/stream?token=${encodeURIComponent(token)}`);
  adminSseSource = evtSource;

  evtSource.onopen = () => {
    adminSseRetryMs = 3000;
    setAdminLiveBadge('live');
  };

  evtSource.onerror = () => {
    setAdminLiveBadge('reconnecting');
    evtSource.close();
    if (adminSseSource === evtSource) adminSseSource = null;
    const wait = adminSseRetryMs;
    adminSseRetryMs = Math.min(adminSseRetryMs * 2, 30000);
    adminSseTimer = setTimeout(initAdminRealtimeChat, wait);
  };

  evtSource.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === 'chat_message' && payload.message) {
        appendRealtimeAdminConsulta(payload.message);
      } else if (payload.type === 'notification' && payload.notification) {
        if (typeof adminNotificationsCache !== 'undefined') {
          adminNotificationsCache.unshift(payload.notification);
          updateAdminNotifBadges(adminNotificationsCache.filter(n => !n.is_read).length);
          renderAdminNotificationsList();
        }
      } else if (payload.type === 'student_dm_audit' && payload.message) {
        if (typeof onAdminAuditMessageEvent === 'function') {
          onAdminAuditMessageEvent(payload.message);
        }
      } else if (payload.type === 'staff_dm' && payload.message) {
        if (typeof onStaffDmEvent === 'function') {
          onStaffDmEvent(payload.message);
        }
      }
    } catch {}
  };
}

window.addEventListener('online', () => {
  if (!adminSseSource) {
    adminSseRetryMs = 3000;
    initAdminRealtimeChat();
  }
});

const selectedAdminMatInstrument = {};

function getYtEmbed(url) {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function selectAdminInstrument(matId, label) {
  selectedAdminMatInstrument[matId] = label;
  const mat = materialsCache.find(item => Number(item.id) === Number(matId));
  if (!mat) return;
  const stageEl = document.getElementById(`adminSolStage-${matId}`);
  const sideEl = document.getElementById(`adminSolSidebar-${matId}`);
  if (stageEl) stageEl.innerHTML = renderAdminSolStage(mat, label);
  if (sideEl) sideEl.innerHTML = renderAdminSolSidebar(mat, label);
}

function renderAdminSolSidebar(m, activeLabel) {
  const files = m.files || [];
  const labels = Array.from(new Set(files.map(f => f.label || 'General (Canción completa)')));
  if (!labels.length) labels.push('General (Canción completa)');

  return `
    <div class="space-y-2">
      <span class="block font-mono-tech text-[11px] font-semibold text-[#475569]">INSTRUMENTO / PARTE</span>
      <div class="flex flex-row lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
        ${labels.map(lbl => {
          const isAct = lbl === activeLabel;
          return `
            <button type="button" onclick="selectAdminInstrument(${m.id}, '${lbl.replace(/'/g, "\'")}')"
              class="shrink-0 text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-between gap-2 ${
                isAct
                  ? 'bg-[#0b1120] text-white'
                  : 'bg-[#eef2f8] hover:bg-[#dde6f2] text-[#0b1120]'
              }">
              <span class="truncate">${lbl}</span>
              <i class="fa-solid fa-chevron-right text-[10px] opacity-60 hidden lg:inline"></i>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderAdminSolStage(m, activeLabel) {
  const ytEmbed = getYtEmbed(m.external_url);
  const matchingFiles = (m.files || []).filter(f => (f.label || 'General (Canción completa)') === activeLabel);

  return `
    <div class="space-y-4">
      ${ytEmbed ? `
        <div class="aspect-video w-full rounded-xl overflow-hidden bg-black">
          <iframe src="${ytEmbed}" class="w-full h-full border-0" allowfullscreen></iframe>
        </div>
      ` : (m.external_url ? `
        <a href="${m.external_url}" target="_blank"
          class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-red-600/10 text-red-700 hover:bg-red-600/20 text-xs font-semibold transition">
          <i class="fa-brands fa-youtube"></i> Abrir enlace de referencia
        </a>
      ` : '')}

      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-tech text-[11px] font-semibold text-[#0b1120] truncate">${escapeHtml(activeLabel)}</span>
          <span class="font-mono-tech text-[11px] text-[#475569] shrink-0">${matchingFiles.length} archivo(s)</span>
        </div>
        ${matchingFiles.length
          ? `<div class="dc-file-index">${matchingFiles.map(f => renderAttachmentAdmin(f, m.id, { hideLabel: true })).join('')}</div>`
          : '<p class="text-xs text-[#475569] py-2 border-t border-[#d2dce8]">Sin archivos asignados a esta sección aún.</p>'
        }
      </div>
    </div>
  `;
}

let selectedAdminMaterialId = null;
const adminMaterialInnerTab = {};

function selectAdminMaterial(matId) {
  selectedAdminMaterialId = matId ? Number(matId) : null;
  renderMaterialsFiltered();
  const listEl = document.getElementById('materialsList');
  if (listEl) {
    listEl.classList.remove('card-reveal-enter');
    void listEl.offsetWidth;
    listEl.classList.add('card-reveal-enter');
  }
}

function setAdminMaterialInnerTab(matId, tabKey) {
  adminMaterialInnerTab[matId] = tabKey;
  ['material', 'entregas', 'consultas'].forEach(k => {
    const panel = document.getElementById(`adminMatTabPanel-${matId}-${k}`);
    if (panel) {
      if (k === tabKey) {
        panel.classList.remove('hidden', 'section-enter');
        void panel.offsetWidth;
        panel.classList.add('section-enter');
      } else {
        panel.classList.add('hidden');
        panel.classList.remove('section-enter');
      }
    }
    const btn = document.getElementById(`adminMatTabBtn-${matId}-${k}`);
    if (btn) {
      btn.className = (k === tabKey) ? 'dc-editorial-tab is-active' : 'dc-editorial-tab';
    }
  });
}

function selectClassroomCard(groupId, pushHistory = true) {
  selectedClassroomCardId = groupId ? Number(groupId) : null;
  selectedAdminMaterialId = null;
  const cardsGrid = document.getElementById('classroomCardsGrid');
  const listEl = document.getElementById('materialsList');
  const backBtn = document.getElementById('btnBackToClassroomCards');
  const titleEl = document.getElementById('classroomHeaderTitle');
  const metaEl = document.getElementById('classroomHeaderMeta');

  if (selectedClassroomCardId) {
    const grp = groupsCache.find(g => Number(g.id) === Number(selectedClassroomCardId));
    if (grp) {
      renderMaterialGroupChecklist([grp.id]);
    }
    titleEl.innerText = grp ? grp.name : 'Aula seleccionada';
    if (grp && window.DcUX) DcUX.pushRecent('aula', grp.id, grp.name);
    metaEl.innerText = grp
      ? `${grp.category} • ${grp.student_count || 0} alumno(s)${grp.schedule ? ` • ${grp.schedule}` : ''}`
      : '';
    if (cardsGrid) cardsGrid.classList.add('hidden');
    if (listEl) {
      listEl.classList.remove('hidden', 'card-reveal-enter');
      void listEl.offsetWidth;
      listEl.classList.add('card-reveal-enter');
    }
    if (backBtn) backBtn.classList.remove('hidden');
    renderMaterialsFiltered();
  } else {
    titleEl.innerText = 'Clases y Subgrupos';
    metaEl.innerText = 'Presiona una tarjeta de clase para ver sus materiales, entregas y consultas.';
    if (cardsGrid) cardsGrid.classList.remove('hidden');
    if (listEl) listEl.classList.add('hidden');
    if (backBtn) backBtn.classList.add('hidden');
    renderClassroomCards();
  }
  syncAdminUrl(pushHistory);
}

function renderClassroomCards() {
  const grid = document.getElementById('classroomCardsGrid');
  if (!grid) return;

  if (!groupsCache.length) {
    grid.innerHTML = '<p class="col-span-full text-xs text-[#475569] text-center py-8">Crea primero un grupo o subgrupo en "Subgrupos y Alumnado".</p>';
    return;
  }

  grid.innerHTML = groupsCache.map(g => {
    const countMats = materialsCache.filter(m => Number(m.group_id) === Number(g.id)).length;
    const isSol = g.category === 'Sol Music';
    return `
      <button type="button" onclick="selectClassroomCard(${g.id})"
        class="card-interactive text-left p-5 rounded-xl bg-white border border-[#d2dce8] flex flex-col justify-between gap-3.5">
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono-tech text-[11px] font-semibold ${isSol ? 'text-amber-700' : 'text-[#0058c4]'}">${(g.category || 'Particulares').toUpperCase()}</span>
            <span class="font-mono-tech text-[11px] font-semibold text-[#475569]">${countMats} tema(s)</span>
          </div>
          <h3 class="font-display text-sm sm:text-base font-bold text-[#0b1120] leading-snug break-words">${g.name}</h3>
          ${g.schedule ? `<p class="text-xs text-[#0058c4] font-medium"><i class="fa-regular fa-clock mr-1"></i>${g.schedule}</p>` : ''}
          ${g.description ? `<p class="text-xs text-[#475569] line-clamp-2">${g.description}</p>` : ''}
        </div>
        <div class="pt-3 border-t border-[#d2dce8] flex items-center justify-between text-xs font-bold text-[#0b1120]">
          <span>Abrir materiales de la clase</span>
          <i class="fa-solid fa-arrow-right text-[11px] text-[#0062d6]"></i>
        </div>
      </button>
    `;
  }).join('');
}

async function loadMaterials() {
  const res = await fetch('/intranet/api/admin/materials', { headers: authHeaders() });
  materialsCache = await res.json();
  renderClassroomCards();
  if (selectedClassroomCardId) {
    renderMaterialsFiltered();
  }
  renderGlobalSubmissionsPanel();
}

const expandedGlobalSubMat = {};

function toggleGlobalSubCard(matId) {
  expandedGlobalSubMat[matId] = !expandedGlobalSubMat[matId];
  const body = document.getElementById(`globalSubBody-${matId}`);
  const chev = document.getElementById(`globalSubChev-${matId}`);
  if (body) body.classList.toggle('hidden', !expandedGlobalSubMat[matId]);
  if (chev) chev.classList.toggle('rotate-180', Boolean(expandedGlobalSubMat[matId]));
}

function renderGlobalSubmissionsPanel() {
  const container = document.getElementById('globalSubmissionsContainer');
  if (!container) return;

  const q = (document.getElementById('entregasSearchInput')?.value || '').trim().toLowerCase();
  const statusFilter = document.getElementById('entregasStatusFilter')?.value || 'all';

  let ungradedTotal = 0;
  const enriched = (materialsCache || [])
    .filter(m => Number(m.evaluation_enabled) === 1 || (m.submissions && m.submissions.length > 0))
    .map(m => {
      const subs = m.submissions || [];
      const expected = (studentsCache || []).filter(s => {
        const inGroup = (s.group_ids || []).includes(Number(m.group_id)) || Number(s.group_id) === Number(m.group_id);
        if (!inGroup) return false;
        if (m.target_student_id) {
          return Number(s.id) === Number(m.target_student_id);
        }
        if (m.category === 'Particulares' && m.target_grade && m.target_grade !== 'Todos') {
          const sg = (s.grade || '').trim();
          if (sg && sg !== m.target_grade) return false;
        }
        return true;
      });
      const submittedIds = new Set(subs.map(sb => Number(sb.student_id)));
      const pendingCount = expected.filter(s => !submittedIds.has(Number(s.id))).length;
      const ungradedCount = subs.filter(sb => sb.grade_score === null || sb.grade_score === undefined).length;
      ungradedTotal += ungradedCount;
      return { mat: m, subs, pendingCount, ungradedCount };
    });

  const badgeText = ungradedTotal > 9 ? '9+' : String(ungradedTotal);
  ['entregasPendingBadge', 'drawerEntregasBadge', 'mobileEntregasBadge'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.innerText = badgeText;
      el.classList.toggle('hidden', ungradedTotal === 0);
    }
  });

  const filtered = enriched.filter(item => {
    if (statusFilter === 'ungraded' && item.ungradedCount === 0) return false;
    if (statusFilter === 'pending' && item.pendingCount === 0) return false;
    if (q) {
      const haystack = `${item.mat.title} ${item.mat.group_name || ''} ${item.subs.map(s => s.student_name).join(' ')}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    container.innerHTML = '<p class="text-xs text-[#475569] text-center py-8">No hay actividades que coincidan con este filtro.</p>';
    return;
  }

  container.innerHTML = filtered.map(({ mat, subs, pendingCount, ungradedCount }) => {
    if (expandedGlobalSubMat[mat.id] === undefined && ungradedCount > 0) {
      expandedGlobalSubMat[mat.id] = true;
    }
    const isOpen = Boolean(expandedGlobalSubMat[mat.id]);
    const isSol = (mat.publish_format === 'music') || (!mat.publish_format && mat.category === 'Sol Music');
    const teacherFilesCount = (mat.files || []).length;
    return `
      <div class="rounded-xl bg-white border border-[#d2dce8] overflow-hidden">
        <button type="button" onclick="toggleGlobalSubCard(${mat.id})"
          class="w-full p-4 sm:p-5 text-left hover:bg-[#f8fafd] transition flex flex-col gap-3">
          <div class="flex items-start justify-between gap-3 w-full">
            <div class="min-w-0 space-y-1.5 flex-1">
              <div class="font-mono-tech text-[11px] text-[#475569] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span class="font-semibold ${isSol ? 'text-amber-700' : 'text-[#0058c4]'}">${escapeHtml(mat.group_name || 'Aula')}</span>
                ${mat.target_grade ? `<span>· ${escapeHtml(mat.target_grade)}</span>` : ''}
                ${teacherFilesCount ? `<span>· ${teacherFilesCount} archivo(s)</span>` : ''}
              </div>
              <h4 class="font-display text-base sm:text-lg font-bold text-[#0b1120] leading-snug break-words">${escapeHtml(mat.title)}</h4>
            </div>
            <i id="globalSubChev-${mat.id}" class="fa-solid fa-chevron-down text-xs text-[#475569] shrink-0 mt-1 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}"></i>
          </div>

          <div class="dc-stat-bar font-mono-tech">
            ${ungradedCount ? `<span class="dc-stat-cell font-bold text-rose-700">${ungradedCount} por calificar</span>` : ''}
            <span class="dc-stat-cell font-semibold text-emerald-700">${subs.length} entregaron</span>
            <span class="dc-stat-cell font-semibold text-[#475569]">${pendingCount} faltan</span>
          </div>
        </button>

        <div id="globalSubBody-${mat.id}" class="${isOpen ? 'section-enter' : 'hidden'} p-4 sm:p-5 border-t border-[#d2dce8] bg-[#f8fafd]">
          ${renderSubmissionsAdmin(mat, { compactHeader: true }) || '<p class="text-xs text-[#475569] text-center py-4">Sin alumnos asignados.</p>'}
        </div>
      </div>
    `;
  }).join('');
}

function openPublishMaterialModal() {
  if (selectedClassroomCardId) {
    renderMaterialGroupChecklist([selectedClassroomCardId]);
  } else {
    renderMaterialGroupChecklist();
  }
  document.getElementById('publishMaterialModal').classList.remove('hidden');
}

function closePublishMaterialModal() {
  document.getElementById('publishMaterialModal').classList.add('hidden');
}

function renderMaterialsFiltered() {
  const gid = selectedClassroomCardId;
  const filteredMats = gid
    ? materialsCache.filter(m => Number(m.group_id) === Number(gid))
    : materialsCache;

  const listContainer = document.getElementById('materialsList');
  if (!filteredMats.length) {
    selectedAdminMaterialId = null;
    listContainer.innerHTML = '<div class="glass-bento p-8 text-center"><p class="text-xs text-[#6e6e73]">No hay materiales publicados en esta aula todavía.</p></div>';
    return;
  }

  const activeMat = selectedAdminMaterialId
    ? filteredMats.find(m => Number(m.id) === Number(selectedAdminMaterialId))
    : null;

  if (!activeMat) {
    selectedAdminMaterialId = null;
    listContainer.innerHTML = `
      <div class="section-enter grid grid-cols-1 md:grid-cols-2 gap-3.5">
        ${filteredMats.map((m, idx) => {
          const isSol = (m.publish_format === 'music') || (!m.publish_format && m.category === 'Sol Music');
          const filesCount = (m.files || []).length;
          const subsCount = (m.submissions || []).length;
          const notesCount = (m.notes || []).length;
          return `
            <div onclick="selectAdminMaterial(${m.id})" role="button" tabindex="0"
              class="card-interactive cursor-pointer text-left p-4 sm:p-5 rounded-xl bg-white border border-[#d2dce8] flex flex-col justify-between gap-3.5">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="font-mono-tech text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#475569]">
                    <span class="font-semibold ${isSol ? 'text-amber-700' : 'text-[#0058c4]'}">TEMA ${filteredMats.length - idx}</span>
                    ${m.target_grade ? `<span>· ${escapeHtml(m.target_grade)}</span>` : ''}
                    ${m.target_student_name ? `<span class="text-[#0b1120] font-semibold">· Solo: ${escapeHtml(m.target_student_name)}</span>` : ''}
                  </div>
                  <h4 class="font-display text-sm sm:text-base font-bold text-[#0b1120] break-words leading-snug">${m.title}</h4>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" onclick="event.stopPropagation(); openEditMaterialModal(${m.id})"
                    class="btn-interactive w-8 h-8 rounded-lg border border-[#d2dce8] bg-white hover:bg-[#eef2f8] text-[#0058c4] text-xs inline-flex items-center justify-center" title="Editar material">
                    <i class="fa-solid fa-pen-to-square"></i>
                  </button>
                  <button type="button" onclick="event.stopPropagation(); deleteMaterial(${m.id})"
                    class="btn-interactive w-8 h-8 rounded-lg border border-[#d2dce8] bg-white hover:bg-red-50 text-red-600 text-xs inline-flex items-center justify-center" title="Eliminar">
                    <i class="fa-solid fa-trash"></i>
                  </button>
                </div>
              </div>

              <div class="pt-2.5 border-t border-[#d2dce8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                <div class="flex flex-wrap items-center gap-3 font-mono-tech text-[11px]">
                  <span>${filesCount} archivo(s)</span>
                  ${subsCount ? `<span class="text-emerald-700 font-semibold">${subsCount} entrega(s)</span>` : ''}
                  ${notesCount ? `<span class="text-[#0058c4] font-semibold">${notesCount} consulta(s)</span>` : ''}
                </div>
                <span class="font-bold text-[#0b1120] inline-flex items-center gap-1">Abrir <i class="fa-solid fa-arrow-right text-[10px] text-[#0062d6]"></i></span>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
    return;
  }

  const m = activeMat;
  const isSol = (m.publish_format === 'music') || (!m.publish_format && m.category === 'Sol Music');
  const files = m.files || [];
  const subsCount = (m.submissions || []).length;
  const notesCount = (m.notes || []).length;
  const activeInnerTab = adminMaterialInnerTab[m.id] || 'material';
  const labels = Array.from(new Set(files.map(f => f.label || 'General (Canción completa)')));
  const defaultLbl = selectedAdminMatInstrument[m.id]
    || (labels[0] || 'General (Canción completa)');
  selectedAdminMatInstrument[m.id] = defaultLbl;

  const bodyContent = isSol
    ? (labels.length > 1
      ? `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
          <div class="lg:col-span-8" id="adminSolStage-${m.id}">
            ${renderAdminSolStage(m, defaultLbl)}
          </div>
          <div class="lg:col-span-4" id="adminSolSidebar-${m.id}">
            ${renderAdminSolSidebar(m, defaultLbl)}
          </div>
        </div>
      `
      : `
        <div class="pt-1">
          <div id="adminSolStage-${m.id}">
            ${renderAdminSolStage(m, defaultLbl)}
          </div>
          <div id="adminSolSidebar-${m.id}" class="hidden"></div>
        </div>
      `)
    : `
      ${m.external_url ? `
        <div class="pb-2">
          <a href="${m.external_url}" target="_blank"
            class="btn-interactive inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-red-600/10 text-red-700 hover:bg-red-600/20 text-xs font-semibold">
            <i class="fa-brands fa-youtube"></i> Ver video / enlace de referencia
          </a>
        </div>` : ''}
      ${files.length ? `<div class="dc-file-index">${files.map(f => renderAttachmentAdmin(f, m.id)).join('')}</div>` : '<p class="text-xs text-[#475569] py-4 text-center">No hay archivos adjuntos en este tema.</p>'}
    `;

  listContainer.innerHTML = `
    <div class="section-enter glass-bento p-4 sm:p-6 space-y-5">
      <!-- Barra superior de navegación y acciones -->
      <div class="flex items-center justify-between gap-2 pb-3.5 border-b border-[#d2dce8]">
        <button type="button" onclick="selectAdminMaterial(null)"
          class="btn-interactive px-3.5 py-2 rounded-full bg-[#eef2f8] hover:bg-[#dde6f2] text-[#0b1120] text-xs font-semibold shrink-0 inline-flex items-center gap-1.5">
          <i class="fa-solid fa-arrow-left text-[11px]"></i>
          <span>Todos los temas</span>
        </button>

        <div class="flex items-center gap-2 shrink-0">
          <button type="button" onclick="openEditMaterialModal(${m.id})"
            class="btn-interactive px-3.5 py-2 rounded-full border border-[#d2dce8] bg-white hover:bg-[#eef2f8] text-[#0b1120] text-xs font-semibold inline-flex items-center gap-1.5">
            <i class="fa-solid fa-pen-to-square text-[#0062d6]"></i>
            <span>Editar</span>
          </button>
          <button type="button" onclick="deleteMaterial(${m.id})"
            class="btn-interactive px-3.5 py-2 rounded-full border border-[#d2dce8] bg-white hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1.5" title="Eliminar">
            <i class="fa-solid fa-trash"></i>
            <span>Eliminar</span>
          </button>
        </div>
      </div>

      <!-- Cabecera Editorial a Todo el Ancho -->
      <div class="space-y-1.5">
        <div class="font-mono-tech text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#475569]">
          <span class="font-semibold text-[#0058c4]">${escapeHtml((m.category || 'Particulares').toUpperCase())} · ${escapeHtml(m.group_name || 'General')}</span>
          ${m.target_grade ? `<span>· ${escapeHtml(m.target_grade)}</span>` : ''}
          ${m.target_student_name ? `<span class="font-semibold text-[#0b1120]">· Solo: ${escapeHtml(m.target_student_name)}</span>` : ''}
        </div>
        <h4 class="font-display text-xl sm:text-2xl font-extrabold text-[#0b1120] leading-tight break-words">${m.title}</h4>
        ${m.description ? `<p class="text-xs sm:text-sm text-[#475569] leading-relaxed">${m.description}</p>` : ''}
      </div>

      <!-- Tabs planos editoriales con subrayado activo -->
      ${(() => {
        const showEntregasTab = Number(m.evaluation_enabled) === 1 || subsCount > 0;
        const safeActiveTab = (!showEntregasTab && activeInnerTab === 'entregas') ? 'material' : activeInnerTab;
        return `
      <div class="dc-editorial-tab-bar">
        <button type="button" id="adminMatTabBtn-${m.id}-material" onclick="setAdminMaterialInnerTab(${m.id}, 'material')"
          class="${safeActiveTab === 'material' ? 'dc-editorial-tab is-active' : 'dc-editorial-tab'}">
          <i class="fa-solid ${isSol ? 'fa-music' : 'fa-folder-open'} text-[#0062d6]"></i>
          <span>Material y Pistas</span>
        </button>
        ${showEntregasTab ? `
        <button type="button" id="adminMatTabBtn-${m.id}-entregas" onclick="setAdminMaterialInnerTab(${m.id}, 'entregas')"
          class="${safeActiveTab === 'entregas' ? 'dc-editorial-tab is-active' : 'dc-editorial-tab'}">
          <i class="fa-solid fa-clipboard-check text-emerald-700"></i>
          <span>Entregas</span>
          ${subsCount ? `<span class="font-mono-tech text-[11px] font-bold text-emerald-700">(${subsCount})</span>` : ''}
        </button>
        ` : ''}
        <button type="button" id="adminMatTabBtn-${m.id}-consultas" onclick="setAdminMaterialInnerTab(${m.id}, 'consultas')"
          class="${safeActiveTab === 'consultas' ? 'dc-editorial-tab is-active' : 'dc-editorial-tab'}">
          <i class="fa-regular fa-comments text-[#0062d6]"></i>
          <span>Consultas</span>
          ${notesCount ? `<span class="font-mono-tech text-[11px] font-bold text-[#0058c4]">(${notesCount})</span>` : ''}
        </button>
      </div>

      <div id="adminMatTabPanel-${m.id}-material" class="${safeActiveTab === 'material' ? 'section-enter' : 'hidden'} space-y-3">
        ${bodyContent}
      </div>

      ${showEntregasTab ? `
      <div id="adminMatTabPanel-${m.id}-entregas" class="${safeActiveTab === 'entregas' ? 'section-enter' : 'hidden'}">
        ${renderSubmissionsAdmin(m) || '<p class="text-xs text-[#475569] py-6 text-center">Ningún estudiante ha enviado entregas en este tema todavía.</p>'}
      </div>
      ` : ''}

      <div id="adminMatTabPanel-${m.id}-consultas" class="${safeActiveTab === 'consultas' ? 'section-enter' : 'hidden'}">
        ${renderConsultasAdmin(m) || '<p class="text-xs text-[#475569] py-6 text-center">No hay consultas de estudiantes en este tema todavía.</p>'}
      </div>
        `;
      })()}
    </div>
  `;
}

let editDeletedFileIds = [];

function uploadFormDataWithProgress(url, method, formData, { wrapId, barId, labelId }) {
  return new Promise((resolve) => {
    const wrap = document.getElementById(wrapId);
    const bar = document.getElementById(barId);
    const lbl = document.getElementById(labelId);
    if (wrap) wrap.classList.remove('hidden');
    if (bar) bar.style.width = '0%';
    if (lbl) lbl.innerText = 'Subiendo archivos... 0%';

    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        if (bar) bar.style.width = `${pct}%`;
        if (lbl) {
          lbl.innerText = pct >= 99
            ? 'Procesando en el servidor...'
            : `Subiendo archivos... ${pct}%`;
        }
      }
    };

    const finish = (ok, status, data) => {
      if (bar && ok) bar.style.width = '100%';
      if (wrap) wrap.classList.add('hidden');
      resolve({ ok, status, data });
    };

    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
      if (xhr.status === 413) {
        data = { error: 'El video supera el límite de tamaño del servidor (Nginx client_max_body_size).' };
      }
      finish(xhr.status >= 200 && xhr.status < 300, xhr.status, data);
    };

    xhr.onerror = () => {
      finish(false, 0, { error: 'Error de conexión al subir el archivo. Verifica tu internet.' });
    };

    xhr.send(formData);
  });
}

function addEditFileRow(defaultLabel = '1ra Guitarra') {
  const container = document.getElementById('editNewFileRows');
  const row = document.createElement('div');
  row.className = 'edit-new-file-row bg-white p-2 rounded-xl border border-black/10 flex flex-col sm:flex-row sm:items-center gap-2';
  const opts = [...INSTRUMENT_OPTIONS, ...CLASSROOM_LABEL_OPTIONS].map(o => `<option value="${o}" ${o === defaultLabel ? 'selected' : ''}>${o}</option>`).join('');
  row.innerHTML = `
    <select class="edit-new-label bg-[#f5f5f7] border border-black/10 rounded-lg px-2.5 py-1.5 text-xs font-semibold sm:w-44 shrink-0">${opts}</select>
    <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.mp3,.wav,.ogg,.m4a,.mp4,.mov,.webm,.m4v,.doc,.docx,.zip,.gpx" class="edit-new-input flex-1 text-xs">
    <button type="button" onclick="this.parentElement.remove()" class="text-red-500 px-2 py-1 text-xs"><i class="fa-solid fa-xmark"></i></button>
  `;
  container.appendChild(row);
}

function openEditMaterialModal(matId) {
  const mat = materialsCache.find(item => Number(item.id) === Number(matId));
  if (!mat) return;

  editDeletedFileIds = [];
  document.getElementById('editMatId').value = mat.id;
  document.getElementById('editMatTitle').value = mat.title || '';
  document.getElementById('editMatUrl').value = mat.external_url || '';
  document.getElementById('editMatDesc').value = mat.description || '';
  const editGradeSel = document.getElementById('editMatTargetGrade');
  if (editGradeSel) editGradeSel.value = mat.target_grade || 'Todos';
  if (typeof populateTargetStudentSelect === 'function') {
    populateTargetStudentSelect('editMatTargetStudent', [mat.group_id], mat.target_student_id || '');
  }
  const editEvalCb = document.getElementById('editMatEvalEnabled');
  if (editEvalCb) editEvalCb.checked = Number(mat.evaluation_enabled) === 1;
  document.getElementById('editNewFileRows').innerHTML = '';

  const listEl = document.getElementById('editExistingFilesList');
  const files = mat.files || [];
  if (!files.length) {
    listEl.innerHTML = '<p class="text-xs text-[#6e6e73]">No hay archivos adjuntos en esta publicación.</p>';
  } else {
    listEl.innerHTML = files.map(f => {
      const allLabels = Array.from(new Set([...INSTRUMENT_OPTIONS, ...CLASSROOM_LABEL_OPTIONS, f.label].filter(Boolean)));
      const opts = allLabels.map(o => `<option value="${o}" ${o === f.label ? 'selected' : ''}>${o}</option>`).join('');
      return `
        <div id="existingFileRow-${f.id}" class="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-xl border border-black/10 text-xs">
          <select data-file-id="${f.id}" class="edit-existing-label bg-[#f5f5f7] border border-black/10 rounded-lg px-2 py-1 text-xs font-semibold">${opts}</select>
          <span class="flex-1 truncate font-medium text-[#1d1d1f]">${cleanDisplayName(f.original_name)}</span>
          <button type="button" onclick="markExistingFileDelete(${f.id})" class="text-red-600 hover:bg-red-50 px-2 py-1 rounded-lg text-xs" title="Quitar archivo">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      `;
    }).join('');
  }

  document.getElementById('editMaterialModal').classList.remove('hidden');
}

function markExistingFileDelete(fileId) {
  if (!editDeletedFileIds.includes(fileId)) editDeletedFileIds.push(fileId);
  const row = document.getElementById(`existingFileRow-${fileId}`);
  if (row) row.remove();
}

function closeEditMaterialModal() {
  document.getElementById('editMaterialModal').classList.add('hidden');
}

document.getElementById('editMaterialForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const matId = document.getElementById('editMatId').value;
  const btn = document.getElementById('btnSaveEditMat');
  btn.disabled = true;
  btn.innerText = 'Guardando...';

  const formData = new FormData();
  const origMat = materialsCache.find(item => Number(item.id) === Number(matId));
  formData.append('title', document.getElementById('editMatTitle').value);
  formData.append('external_url', document.getElementById('editMatUrl').value);
  formData.append('description', document.getElementById('editMatDesc').value);
  formData.append('target_grade', document.getElementById('editMatTargetGrade')?.value || 'Todos');
  formData.append('target_student_id', document.getElementById('editMatTargetStudent')?.value || '');
  const editEvalCb = document.getElementById('editMatEvalEnabled');
  formData.append('evaluation_enabled', editEvalCb && editEvalCb.checked ? '1' : '0');
  if (origMat) {
    formData.append('publish_format', origMat.publish_format || (origMat.category === 'Sol Music' ? 'music' : 'classroom'));
  }
  formData.append('deleted_file_ids', JSON.stringify(editDeletedFileIds));

  const updatedMeta = [];
  document.querySelectorAll('.edit-existing-label').forEach(sel => {
    const fid = Number(sel.dataset.fileId);
    if (!editDeletedFileIds.includes(fid)) {
      updatedMeta.push({ id: fid, label: sel.value });
    }
  });
  formData.append('updated_files_meta', JSON.stringify(updatedMeta));

  const newLabels = [];
  let hasNewFiles = false;
  document.querySelectorAll('.edit-new-file-row').forEach(row => {
    const inp = row.querySelector('.edit-new-input');
    const sel = row.querySelector('.edit-new-label');
    if (inp && inp.files && inp.files.length > 0) {
      hasNewFiles = true;
      Array.from(inp.files).forEach(file => {
        formData.append('files', file);
        newLabels.push(sel.value);
      });
    }
  });
  formData.append('labels', JSON.stringify(newLabels));

  const res = hasNewFiles
    ? await uploadFormDataWithProgress(`/intranet/api/admin/materials/${matId}`, 'PUT', formData, {
        wrapId: 'editMatUploadProgressWrap',
        barId: 'editMatUploadProgressBar',
        labelId: 'editMatUploadProgressLabel'
      })
    : await fetch(`/intranet/api/admin/materials/${matId}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      }).then(async r => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) }));

  btn.disabled = false;
  btn.innerText = 'Guardar Cambios';
  if (res.ok) {
    showToast('Cambios guardados correctamente', 'success');
    closeEditMaterialModal();
    loadMaterials();
  } else {
    showToast((res.data && res.data.error) || 'Error guardando los cambios', "error");
  }
});


document.getElementById('materialForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const checkedGroups = Array.from(document.querySelectorAll('input[name="matGroupCheck"]:checked')).map(cb => Number(cb.value));
  if (!checkedGroups.length) {
    showToast('Selecciona al menos un aula o subgrupo destino.', "error");
    return;
  }

  const btn = document.getElementById('btnUploadMat');
  btn.disabled = true;
  btn.innerText = 'Subiendo archivos...';

  const formData = new FormData();
  formData.append('group_id', String(checkedGroups[0]));
  formData.append('group_ids', JSON.stringify(checkedGroups));
  formData.append('title', document.getElementById('matTitle').value);
  formData.append('description', document.getElementById('matDesc').value);
  const pubFmt = document.getElementById('matFormatSelect')?.value || 'music';
  const evalChecked = pubFmt === 'classroom' && document.getElementById('matEvalEnabled')?.checked;
  const notifyWaChecked = Boolean(document.getElementById('matNotifyWa')?.checked);
  formData.append('publish_format', pubFmt);
  formData.append('evaluation_enabled', evalChecked ? '1' : '0');
  formData.append('notify_whatsapp', notifyWaChecked ? '1' : '0');
  formData.append('target_grade', document.getElementById('matTargetGrade')?.value || 'Todos');
  formData.append('target_student_id', document.getElementById('matTargetStudent')?.value || '');
  formData.append('external_url', document.getElementById('matUrl').value);

  const labels = [];
  let hasUploadFiles = false;
  document.querySelectorAll('.file-upload-row').forEach(row => {
    const fileInput = row.querySelector('.file-input-item');
    const labelSelect = row.querySelector('.file-label-select');
    if (fileInput && fileInput.files && fileInput.files.length > 0) {
      hasUploadFiles = true;
      Array.from(fileInput.files).forEach(file => {
        formData.append('files', file);
        labels.push(labelSelect.value);
      });
    }
  });
  formData.append('labels', JSON.stringify(labels));

  const res = hasUploadFiles
    ? await uploadFormDataWithProgress('/intranet/api/admin/materials', 'POST', formData, {
        wrapId: 'matUploadProgressWrap',
        barId: 'matUploadProgressBar',
        labelId: 'matUploadProgressLabel'
      })
    : await fetch('/intranet/api/admin/materials', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      }).then(async r => ({ ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) }));

  btn.disabled = false;
  btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i><span>Publicar Material en el Aula</span>';
  if (res.ok) {
    const pubData = res.data || {};
    if (pubData.wa_enabled) {
      showToast('Material publicado y notificación enviada por WhatsApp al apoderado', 'success');
    } else {
      showToast('Material publicado correctamente', 'success');
    }
    document.getElementById('materialForm').reset();
    document.getElementById('fileRowsContainer').innerHTML = '';
    addFileRow('General (Canción completa)');
    addFileRow('1ra Guitarra');
    renderMaterialGroupChecklist(selectedClassroomCardId ? [selectedClassroomCardId] : null);
    closePublishMaterialModal();
    loadMaterials();
  } else {
    showToast((res.data && res.data.error) || 'Error al publicar el material', "error");
  }
});


async function deleteMaterial(id) {
  if (!confirm('¿Eliminar este material y todos sus archivos adjuntos?')) return;
  await fetch(`/intranet/api/admin/materials/${id}`, { method: 'DELETE', headers: authHeaders() });
  loadMaterials();
}


loadAllData().then(initAdminRealtimeChat);

