const { db } = require('./db');
const { broadcastToUser } = require('./sse');
const { isWhatsAppReadyForQueue, enqueueWhatsAppMessage, normalizePeruPhone } = require('./whatsapp');

function formatSpanishNamesList(names) {
  const uniq = Array.from(new Set((names || []).map(n => String(n || '').trim()).filter(Boolean)));
  if (!uniq.length) return '';
  if (uniq.length === 1) return uniq[0];
  if (uniq.length === 2) return `${uniq[0]} y ${uniq[1]}`;
  return `${uniq.slice(0, -1).join(', ')} y ${uniq[uniq.length - 1]}`;
}

function getSiblingsByGuardianPhone(rawPhone, cb) {
  const normTarget = normalizePeruPhone(rawPhone);
  if (!normTarget) return cb([]);
  db.all(
    `SELECT id, full_name, whatsapp FROM users WHERE role = 'student' AND TRIM(COALESCE(whatsapp, '')) != '' ORDER BY full_name ASC`,
    [],
    (err, rows) => {
      if (err || !rows) return cb([]);
      const matches = rows.filter(r => normalizePeruPhone(r.whatsapp) === normTarget);
      cb(matches);
    }
  );
}

function createNotification({ userId, type = 'info', title, message, linkHash = '', referenceId = null }, cb) {
  if (!userId || !title || !message) {
    if (cb) cb();
    return;
  }
  db.run(
    `INSERT INTO notifications (user_id, type, title, message, link_hash, reference_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [Number(userId), type, title, message, linkHash, referenceId],
    function (err) {
      if (!err) {
        const notif = {
          id: this.lastID,
          user_id: Number(userId),
          type,
          title,
          message,
          link_hash: linkHash,
          reference_id: referenceId,
          is_read: 0,
          created_at: new Date().toISOString()
        };
        broadcastToUser(userId, { type: 'notification', notification: notif });
      }
      if (cb) cb(err);
    }
  );
}

function notifyAnnouncement({ title, message, targetCategory, senderName, senderRole }) {
  const cleanMsg = String(message || '').trim().slice(0, 140);
  const notifTitle = `Aviso: ${title}`;
  const notifBody = `${senderName}: ${cleanMsg}`;

  if (targetCategory === 'Solo Profesores' || targetCategory === 'Profesores y Alumnos') {
    db.all(`SELECT id FROM users WHERE role = 'teacher'`, [], (err, teachers) => {
      (teachers || []).forEach(t => {
        createNotification({
          userId: t.id,
          type: 'announcement',
          title: notifTitle,
          message: notifBody,
          linkHash: '#avisos'
        });
      });
    });
  }

  if (targetCategory === 'Solo Profesores') return;

  // Notificar a estudiantes según modalidad
  let sql = `SELECT DISTINCT u.id FROM users u
             LEFT JOIN student_groups sg ON sg.student_id = u.id
             LEFT JOIN groups g ON g.id = COALESCE(sg.group_id, u.group_id)
             WHERE u.role = 'student'`;
  const params = [];

  if (targetCategory === 'Sol Music' || targetCategory === 'Particulares') {
    sql += ` AND g.category = ?`;
    params.push(targetCategory);
  }

  db.all(sql, params, (err, students) => {
    (students || []).forEach(s => {
      createNotification({
        userId: s.id,
        type: 'announcement',
        title: notifTitle,
        message: notifBody,
        linkHash: '#materiales'
      });
    });
  });
}

// Buffer corto (1.5s) para agrupar en un solo WhatsApp si se publica una tarea a hermanos o varios subgrupos a la vez
const pendingNewMaterialBatches = new Map();

function flushGuardianNewMaterialBatch(normPhone) {
  const batch = pendingNewMaterialBatches.get(normPhone);
  if (!batch || !batch.items.length) return;
  pendingNewMaterialBatches.delete(normPhone);

  if (!isWhatsAppReadyForQueue()) return;

  getSiblingsByGuardianPhone(normPhone, (siblings) => {
    const allSiblingNames = siblings.map(s => s.full_name);
    const greetingNames = allSiblingNames.length > 1
      ? ` (apoderado de *${formatSpanishNamesList(allSiblingNames)}*)`
      : '';

    const allSolMusic = batch.items.every(it => it.category === 'Sol Music');
    const anyTask = batch.items.some(it => it.isTask);
    const headerTitle = allSolMusic
      ? (anyTask ? '🎵 *SOL MUSIC · Nueva Actividad Publicada*' : '🎵 *SOL MUSIC · Nuevo Material de Estudio*')
      : (anyTask ? '📚 *DC CORP · Nueva Tarea Publicada*' : '📚 *DC CORP · Nuevo Material Publicado*');

    if (batch.items.length === 1) {
      const it = batch.items[0];
      const cleanDesc = String(it.description || '').trim().slice(0, 240);
      let waMsg =
        `${headerTitle}\n\n` +
        `Estimado padre/madre de familia${greetingNames}, le informamos que se ha publicado ${it.isTask ? 'una nueva tarea' : 'nuevo material'} para *${it.studentName}*:\n\n` +
        `📘 *${it.isTask ? 'Tarea' : 'Tema'}:* ${it.title}${it.groupName ? ` (${it.groupName})` : ''}`;
      if (cleanDesc) {
        waMsg += `\n📝 *Indicaciones:* ${cleanDesc}`;
      }
      waMsg += it.isTask
        ? `\n\nPor favor, recordar subir la foto o archivo de su entrega ingresando a la intranet.`
        : `\n\nYa se encuentra disponible para revisión y práctica en la intranet.`;
      enqueueWhatsAppMessage(normPhone, waMsg, 'tareas');
      return;
    }

    const byStudent = new Map();
    batch.items.forEach(it => {
      if (!byStudent.has(it.studentId)) {
        byStudent.set(it.studentId, { studentName: it.studentName, list: [] });
      }
      byStudent.get(it.studentId).list.push(it);
    });
    const stuGroups = Array.from(byStudent.values());
    const targetNames = formatSpanishNamesList(stuGroups.map(g => g.studentName));

    let waMsg =
      `${headerTitle}\n\n` +
      `Estimado padre/madre de familia${greetingNames}, le informamos que se han publicado nuevas actividades para *${targetNames}*:\n`;

    stuGroups.forEach(sg => {
      waMsg += `\n👤 *${sg.studentName}*`;
      sg.list.forEach(it => {
        const cleanDesc = String(it.description || '').trim().slice(0, 180);
        waMsg += `\n• *${it.title}*${it.groupName ? ` (${it.groupName})` : ''}`;
        if (cleanDesc) waMsg += `\n  _${cleanDesc}_`;
      });
      waMsg += `\n`;
    });

    waMsg += anyTask
      ? `\nPor favor, recordar subir las fotos o archivos de sus entregas ingresando a la intranet.`
      : `\nYa se encuentran disponibles en la intranet.`;
    enqueueWhatsAppMessage(normPhone, waMsg, 'tareas');
  });
}

function notifyNewMaterial({ groupId, materialId, title, description = '', targetGrade, targetStudentId = null, evaluationEnabled, notifyWhatsapp }) {
  const shouldSendWa = notifyWhatsapp !== undefined ? Boolean(notifyWhatsapp) : Boolean(evaluationEnabled);
  const specificStuId = Number(targetStudentId) > 0 ? Number(targetStudentId) : null;

  db.get(`SELECT name, category FROM groups WHERE id = ?`, [groupId], (err, grp) => {
    if (err || !grp) return;
    db.all(
      `SELECT DISTINCT u.id, u.full_name, u.grade, u.whatsapp FROM users u
       LEFT JOIN student_groups sg ON sg.student_id = u.id
       WHERE u.role = 'student' AND (sg.group_id = ? OR u.group_id = ?)`,
      [groupId, groupId],
      (err2, students) => {
        (students || []).forEach(s => {
          if (specificStuId && Number(s.id) !== specificStuId) return;
          if (!specificStuId && grp.category === 'Particulares' && targetGrade && targetGrade !== 'Todos') {
            const stuGrade = (s.grade || '').trim();
            if (stuGrade && stuGrade !== targetGrade) return;
          }
          createNotification({
            userId: s.id,
            type: 'new_task',
            title: evaluationEnabled ? `Nueva tarea: ${title}` : `Nuevo material: ${title}`,
            message: `Publicado en ${grp.name}${evaluationEnabled ? ' • Recuerda subir tu entrega.' : ''}`,
            linkHash: `#materiales/tema/${materialId}`,
            referenceId: materialId
          });

          if (shouldSendWa && isWhatsAppReadyForQueue()) {
            const normPhone = normalizePeruPhone(s.whatsapp);
            if (!normPhone) return;

            let batch = pendingNewMaterialBatches.get(normPhone);
            if (!batch) {
              batch = { items: [], timer: null };
              pendingNewMaterialBatches.set(normPhone, batch);
            } else if (batch.timer) {
              clearTimeout(batch.timer);
            }

            const dedupKey = `${s.id}:${materialId}`;
            if (!batch.items.some(x => x.dedupKey === dedupKey)) {
              batch.items.push({
                dedupKey,
                studentId: s.id,
                studentName: s.full_name || 'Estudiante',
                materialId,
                title,
                description,
                groupName: grp.name || '',
                category: grp.category || 'Particulares',
                isTask: Boolean(evaluationEnabled)
              });
            }

            batch.timer = setTimeout(() => flushGuardianNewMaterialBatch(normPhone), 1500);
          }
        });
      }
    );
  });
}

function notifySubmission({ materialId, studentId, studentName, filesCount = 1, isUpdate = false }, cb) {
  db.get(
    `SELECT m.id, m.title, m.group_id, g.name AS group_name, g.category
     FROM materials m LEFT JOIN groups g ON g.id = m.group_id WHERE m.id = ?`,
    [materialId],
    (err, mat) => {
      if (err || !mat) {
        if (cb) cb({ waQueued: false });
        return;
      }
      const roleFilter = mat.category === 'Sol Music' ? `role IN ('admin', 'teacher')` : `role = 'admin'`;
      db.all(`SELECT id FROM users WHERE ${roleFilter}`, [], (err2, staffRows) => {
        (staffRows || []).forEach(staff => {
          createNotification({
            userId: staff.id,
            type: 'submission',
            title: `Entrega recibida: ${studentName}`,
            message: `${isUpdate ? 'Actualizó' : 'Subió'} su tarea en "${mat.title}" (${mat.group_name || 'Aula'})`,
            linkHash: `#materiales/aula/${mat.group_id}`,
            referenceId: mat.id
          });
        });
      });

      db.get(`SELECT full_name, whatsapp FROM users WHERE id = ?`, [studentId], (errStu, stuRow) => {
        if (errStu || !stuRow) {
          if (cb) cb({ waQueued: false });
          return;
        }
        const normPhone = normalizePeruPhone(stuRow.whatsapp);
        if (!normPhone || !isWhatsAppReadyForQueue()) {
          if (cb) cb({ waQueued: false });
          return;
        }

        getSiblingsByGuardianPhone(normPhone, (siblings) => {
          const allSiblingNames = siblings.map(s => s.full_name);
          const greetingNames = allSiblingNames.length > 1
            ? ` (apoderado de *${formatSpanishNamesList(allSiblingNames)}*)`
            : '';
          const finalStudentName = stuRow.full_name || studentName || 'Estudiante';
          const isSol = mat.category === 'Sol Music';
          const header = isSol
            ? '🎵 *SOL MUSIC · Entrega de Actividad Recibida*'
            : '📤 *DC CORP · Entrega de Tarea Recibida*';
          const actionVerb = isUpdate ? 'acaba de actualizar su entrega' : 'acaba de subir su entrega';
          const totalFiles = Math.max(1, Number(filesCount) || 1);

          const waMsg =
            `${header}\n\n` +
            `Estimado padre/madre de familia${greetingNames}, le informamos que *${finalStudentName}* ${actionVerb} en la intranet:\n\n` +
            `📘 *Actividad:* ${mat.title}${mat.group_name ? ` (${mat.group_name})` : ''}\n` +
            `📎 *Evidencia enviada:* ${totalFiles} archivo(s)\n\n` +
            `Le notificaremos por este medio en cuanto el docente revise y califique su tarea.`;

          const queued = enqueueWhatsAppMessage(normPhone, waMsg, 'tareas');
          if (cb) cb({ waQueued: Boolean(queued) });
        });
      });
    }
  );
}

function gradeEquivalenceLabel(score) {
  const n = parseFloat(score);
  if (n >= 18) return 'AD — Logro destacado';
  if (n >= 14) return 'A — Logro esperado';
  if (n >= 11) return 'B — En proceso';
  return 'C — En inicio';
}

// Buffer corto (5s) para agrupar en un solo WhatsApp si se califica a dos hermanos seguidos
const pendingGradeBatches = new Map();

function flushGuardianGradeBatch(normPhone) {
  const batch = pendingGradeBatches.get(normPhone);
  if (!batch || !batch.items.length) return;
  pendingGradeBatches.delete(normPhone);

  if (!isWhatsAppReadyForQueue()) return;

  const allSiblingNames = batch.allSiblingNames || [];
  const greetingNames = allSiblingNames.length > 1
    ? ` (apoderado de *${formatSpanishNamesList(allSiblingNames)}*)`
    : '';

  if (batch.items.length === 1) {
    const it = batch.items[0];
    const eqText = gradeEquivalenceLabel(it.gradeScore);
    let waMsg =
      `✅ *DC CORP · Evaluación de Tarea*\n\n` +
      `Estimado padre/madre de familia${greetingNames}, le informamos que se ha revisado y calificado la entrega de *${it.studentName}*:\n\n` +
      `📘 *Actividad:* ${it.title}${it.groupName ? ` (${it.groupName})` : ''}\n` +
      `🏆 *Calificación:* *${it.gradeScore} / 20* (${eqText})`;

    if (it.feedback) waMsg += `\n💬 *Observación del docente:* ${it.feedback}`;
    if (it.hasVisualAnnotations) {
      waMsg += `\n🖍 *Corrección visual:* El docente encerró y señaló observaciones directamente sobre la hoja entregada.`;
    }
    waMsg += `\n\nPuede revisar el detalle ingresando al portal del estudiante en la intranet DC CORP.`;
    enqueueWhatsAppMessage(normPhone, waMsg, 'tareas');
    return;
  }

  // Varios alumnos/entregas del mismo apoderado calificados juntos
  const evaluatedNames = formatSpanishNamesList(batch.items.map(x => x.studentName));
  let waMsg =
    `✅ *DC CORP · Evaluaciones de Tareas*\n\n` +
    `Estimado padre/madre de familia${greetingNames}, le informamos las calificaciones de *${evaluatedNames}*:\n`;

  batch.items.forEach((it) => {
    const eqText = gradeEquivalenceLabel(it.gradeScore);
    waMsg +=
      `\n👤 *${it.studentName}*\n` +
      `• *Actividad:* ${it.title}${it.groupName ? ` (${it.groupName})` : ''}\n` +
      `• *Nota:* *${it.gradeScore} / 20* (${eqText})`;
    if (it.feedback) waMsg += `\n• *Observación:* ${it.feedback}`;
    if (it.hasVisualAnnotations) waMsg += `\n• 🖍 Incluye correcciones marcadas sobre su hoja.`;
    waMsg += `\n`;
  });

  waMsg += `\nPueden revisar las hojas corregidas ingresando a la intranet DC CORP.`;
  enqueueWhatsAppMessage(normPhone, waMsg, 'tareas');
}

function notifyGrade({ submissionId, gradeScore, feedback = '', hasVisualAnnotations = false }, cb) {
  db.get(
    `SELECT s.student_id, s.material_id, m.title, g.name AS group_name,
            u.full_name AS student_name, u.whatsapp
     FROM submissions s
     INNER JOIN materials m ON m.id = s.material_id
     LEFT JOIN groups g ON g.id = m.group_id
     LEFT JOIN users u ON u.id = s.student_id
     WHERE s.id = ?`,
    [submissionId],
    (err, row) => {
      if (err || !row) {
        if (cb) cb({ waQueued: false });
        return;
      }

      const visualNote = hasVisualAnnotations ? ' Incluye correcciones marcadas sobre tu hoja.' : '';
      createNotification({
        userId: row.student_id,
        type: 'grade',
        title: `Tarea calificada: ${gradeScore}/20`,
        message: `Tu entrega en "${row.title}" fue evaluada.${visualNote}`,
        linkHash: `#materiales/tema/${row.material_id}`,
        referenceId: row.material_id
      });

      const normPhone = normalizePeruPhone(row.whatsapp);
      if (!normPhone || !isWhatsAppReadyForQueue()) {
        if (cb) cb({ waQueued: false });
        return;
      }

      getSiblingsByGuardianPhone(normPhone, (siblings) => {
        const allSiblingNames = siblings.map(s => s.full_name);
        let batch = pendingGradeBatches.get(normPhone);
        if (!batch) {
          batch = { items: [], allSiblingNames, timer: null };
          pendingGradeBatches.set(normPhone, batch);
        } else {
          batch.allSiblingNames = allSiblingNames;
          if (batch.timer) clearTimeout(batch.timer);
        }

        // Reemplazar si reedita la nota de la misma entrega dentro de la ventana
        const existingIdx = batch.items.findIndex(x => x.submissionId === submissionId);
        const itemPayload = {
          submissionId,
          studentName: row.student_name || 'Estudiante',
          title: row.title,
          groupName: row.group_name || '',
          gradeScore,
          feedback: String(feedback || '').trim(),
          hasVisualAnnotations: Boolean(hasVisualAnnotations)
        };
        if (existingIdx >= 0) batch.items[existingIdx] = itemPayload;
        else batch.items.push(itemPayload);

        const waitMs = allSiblingNames.length > 1 ? 5000 : 800;
        batch.timer = setTimeout(() => flushGuardianGradeBatch(normPhone), waitMs);
        if (cb) cb({ waQueued: true });
      });
    }
  );
}

function runPendingTaskReminders() {
  db.all(
    `SELECT m.id AS material_id, m.title, m.group_id, m.target_grade, m.target_student_id, g.name AS group_name, g.category
     FROM materials m
     INNER JOIN groups g ON g.id = m.group_id
     WHERE m.evaluation_enabled = 1
       AND m.created_at >= datetime('now', '-30 days')
       AND m.created_at <= datetime('now', '-12 hours')`,
    [],
    (err, mats) => {
      if (err || !mats || !mats.length) return;
      mats.forEach(m => {
        db.all(
          `SELECT DISTINCT u.id, u.grade
           FROM users u
           LEFT JOIN student_groups sg ON sg.student_id = u.id
           WHERE u.role = 'student'
             AND (sg.group_id = ? OR u.group_id = ?)
             AND NOT EXISTS (
               SELECT 1 FROM submissions s WHERE s.material_id = ? AND s.student_id = u.id
             )
             AND NOT EXISTS (
               SELECT 1 FROM notifications n
               WHERE n.user_id = u.id
                 AND n.type = 'task_reminder'
                 AND n.reference_id = ?
                 AND n.created_at >= datetime('now', '-12 hours')
             )`,
          [m.group_id, m.group_id, m.material_id, m.material_id],
          (err2, pendingStudents) => {
            if (err2 || !pendingStudents) return;
            pendingStudents.forEach(s => {
              if (m.target_student_id && Number(s.id) !== Number(m.target_student_id)) return;
              if (!m.target_student_id && m.category === 'Particulares' && m.target_grade && m.target_grade !== 'Todos') {
                const stuGrade = (s.grade || '').trim();
                if (stuGrade && stuGrade !== m.target_grade) return;
              }
              createNotification({
                userId: s.id,
                type: 'task_reminder',
                title: `Recordatorio de tarea: ${m.title}`,
                message: `Aún tienes pendiente entregar esta actividad en ${m.group_name}.`,
                linkHash: `#materiales/tema/${m.material_id}`,
                referenceId: m.material_id
              });
            });
          }
        );
      });
    }
  );
}

function runParentWhatsAppReminders(manualTrigger = false, cb) {
  if (!isWhatsAppReadyForQueue()) {
    if (cb) cb({ ok: false, reason: 'WhatsApp no conectado', queued: 0 });
    return;
  }

  const ageClause = manualTrigger ? '' : `AND m.created_at <= datetime('now', '-12 hours')`;
  const cooldown = manualTrigger ? '-2 hours' : '-24 hours';

  db.all(
    `SELECT m.id AS material_id, m.title, m.group_id, m.target_grade, m.target_student_id, g.name AS group_name
     FROM materials m
     INNER JOIN groups g ON g.id = m.group_id
     WHERE m.evaluation_enabled = 1
       AND g.category = 'Particulares'
       AND m.created_at >= datetime('now', '-30 days')
       ${ageClause}`,
    [],
    (err, mats) => {
      if (err || !mats || !mats.length) {
        if (cb) cb({ ok: true, queued: 0 });
        return;
      }

      db.all(
        `SELECT id, full_name, whatsapp FROM users WHERE role = 'student' AND TRIM(COALESCE(whatsapp, '')) != '' ORDER BY full_name ASC`,
        [],
        (errAllStu, allStudentsWithWa) => {
          const allSiblingsByPhone = new Map();
          (allStudentsWithWa || []).forEach(st => {
            const np = normalizePeruPhone(st.whatsapp);
            if (!np) return;
            if (!allSiblingsByPhone.has(np)) allSiblingsByPhone.set(np, []);
            if (!allSiblingsByPhone.get(np).includes(st.full_name)) {
              allSiblingsByPhone.get(np).push(st.full_name);
            }
          });

          // Agrupar todas las tareas pendientes por teléfono del apoderado
          const pendingByPhone = new Map();
          let pendingQueries = mats.length;

          mats.forEach(m => {
            db.all(
              `SELECT DISTINCT u.id, u.full_name, u.grade, u.whatsapp
               FROM users u
               LEFT JOIN student_groups sg ON sg.student_id = u.id
               WHERE u.role = 'student'
                 AND TRIM(COALESCE(u.whatsapp, '')) != ''
                 AND (sg.group_id = ? OR u.group_id = ?)
                 AND NOT EXISTS (
                   SELECT 1 FROM submissions s WHERE s.material_id = ? AND s.student_id = u.id
                 )
                 AND NOT EXISTS (
                   SELECT 1 FROM notifications n
                   WHERE n.user_id = u.id
                     AND n.type = 'wa_parent_reminder'
                     AND n.reference_id = ?
                     AND n.created_at >= datetime('now', '${cooldown}')
                 )`,
              [m.group_id, m.group_id, m.material_id, m.material_id],
              (err2, students) => {
                if (!err2 && students && students.length) {
                  students.forEach(s => {
                    if (m.target_student_id && Number(s.id) !== Number(m.target_student_id)) return;
                    if (!m.target_student_id && m.target_grade && m.target_grade !== 'Todos') {
                      const stuGrade = (s.grade || '').trim();
                      if (stuGrade && stuGrade !== m.target_grade) return;
                    }
                    const normP = normalizePeruPhone(s.whatsapp);
                    if (!normP) return;
                    if (!pendingByPhone.has(normP)) {
                      pendingByPhone.set(normP, new Map());
                    }
                    const stuMap = pendingByPhone.get(normP);
                    if (!stuMap.has(s.id)) {
                      stuMap.set(s.id, { studentId: s.id, studentName: s.full_name, tasks: [] });
                    }
                    stuMap.get(s.id).tasks.push(m);
                  });
                }

                pendingQueries--;
                if (pendingQueries === 0) {
                  let queued = 0;
                  pendingByPhone.forEach((stuMap, normPhone) => {
                    const stuEntries = Array.from(stuMap.values());
                    if (!stuEntries.length) return;

                    const registeredSiblings = allSiblingsByPhone.get(normPhone) || stuEntries.map(e => e.studentName);
                    const hasMultipleSiblings = registeredSiblings.length > 1;
                    const siblingsGreeting = hasMultipleSiblings
                      ? ` (apoderado de *${formatSpanishNamesList(registeredSiblings)}*)`
                      : '';

                    let text = '';
                    if (stuEntries.length === 1) {
                      const entry = stuEntries[0];
                      const taskLines = entry.tasks.map(t => `• *${t.title}* (${t.group_name})`).join('\n');
                      text =
                        `📚 *DC CORP · Recordatorio de Tarea*\n\n` +
                        `Estimado padre/madre de familia${siblingsGreeting}, le recordamos que *${entry.studentName}* aún tiene pendiente subir su entrega de:\n` +
                        `${taskLines}\n\n` +
                        `Por favor, subir la foto o archivo ingresando a la intranet. ¡Muchas gracias!`;
                    } else {
                      const pendingNames = formatSpanishNamesList(stuEntries.map(e => e.studentName));
                      const blocks = stuEntries.map(entry => {
                        const taskLines = entry.tasks.map(t => `  • *${t.title}* (${t.group_name})`).join('\n');
                        return `👤 *${entry.studentName}:*\n${taskLines}`;
                      }).join('\n\n');
                      text =
                        `📚 *DC CORP · Recordatorio de Tareas*\n\n` +
                        `Estimado padre/madre de familia${siblingsGreeting}, le recordamos las entregas pendientes de *${pendingNames}*:\n\n` +
                        `${blocks}\n\n` +
                        `Por favor, subir las fotos o archivos ingresando a la intranet. ¡Muchas gracias!`;
                    }

                    if (enqueueWhatsAppMessage(normPhone, text, 'tareas')) {
                      queued++;
                      stuEntries.forEach(entry => {
                        entry.tasks.forEach(t => {
                          db.run(
                            `INSERT INTO notifications (user_id, type, title, message, link_hash, reference_id, is_read)
                             VALUES (?, 'wa_parent_reminder', ?, ?, ?, ?, 1)`,
                            [entry.studentId, `WhatsApp enviado (${t.title})`, `Recordatorio enviado a ${normPhone}`, `#materiales/tema/${t.material_id}`, t.material_id]
                          );
                        });
                      });
                    }
                  });

                  if (cb) cb({ ok: true, queued });
                }
              }
            );
          });
        }
      );
    }
  );
}

let reminderTimerStarted = false;
function startReminderScheduler() {
  if (reminderTimerStarted) return;
  reminderTimerStarted = true;
  setTimeout(() => {
    runPendingTaskReminders();
    runParentWhatsAppReminders(false);
  }, 10000);
  setInterval(() => {
    runPendingTaskReminders();
    runParentWhatsAppReminders(false);
  }, 30 * 60 * 1000);
}

module.exports = {
  formatSpanishNamesList,
  getSiblingsByGuardianPhone,
  createNotification,
  notifyAnnouncement,
  notifyNewMaterial,
  notifySubmission,
  notifyGrade,
  runPendingTaskReminders,
  runParentWhatsAppReminders,
  startReminderScheduler
};
