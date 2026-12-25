const express = require("express");
const { db, verifyGroupAccess } = require("../lib/db");
const { authMiddleware, staffOnly, resolveSectorScope } = require("../lib/auth");
const { isWhatsAppReadyForQueue, enqueueWhatsAppMessage, normalizePeruPhone } = require("../lib/whatsapp");
const { formatSpanishNamesList } = require("../lib/notifications");

const router = express.Router();

function formatNowLima() {
  try {
    return new Date().toLocaleTimeString('es-PE', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch {
    return new Date().toTimeString().slice(0, 5);
  }
}

function formatDateDMY(isoDate) {
  const parts = String(isoDate || '').split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return String(isoDate || '');
}

function parseParticularesNote(rawNote) {
  const clean = String(rawNote || '').trim();
  if (!clean) return { hoursToday: '', topicNote: '' };

  const leadMatch = clean.match(/^(\d+(?:[.,]\d+)?\s*(?:horas?|hrs?|h)(?:\s*\d+\s*min(?:utos?)?)?)(?:\s*(?:[—\-–:|]|•)\s*(.*))?$/i);
  if (leadMatch) {
    return {
      hoursToday: leadMatch[1].trim(),
      topicNote: String(leadMatch[2] || '').trim()
    };
  }

  const anyMatch = clean.match(/\b(\d+(?:[.,]\d+)?\s*(?:horas?|hrs?|h))\b/i);
  if (anyMatch) {
    const hoursToday = anyMatch[1].trim();
    const rest = clean
      .replace(anyMatch[0], '')
      .replace(/^[\s—\-–:|•]+|[\s—\-–:|•]+$/g, '')
      .trim();
    return { hoursToday, topicNote: rest };
  }

  return { hoursToday: '', topicNote: clean };
}

function buildAttendanceStatusLabel(status, sessionType) {
  if (sessionType === 'Reforzamiento' || status === 'Reforzamiento') return 'Reforzamiento';
  if (sessionType === 'Recuperacion') {
    return status && status !== 'Presente' ? `${status} (Recuperación)` : 'Presente (Recuperación)';
  }
  return status || 'Presente';
}

function sendAttendanceGuardianWhatsApp({ studentId, groupId, date, status = 'Presente', sessionType = 'Regular', note = '', timeStr = '', mode = 'attendance' }, cb) {
  db.get(
    `SELECT u.full_name, u.whatsapp, g.name AS group_name, g.category
     FROM users u, groups g
     WHERE u.id = ? AND g.id = ?`,
    [studentId, groupId],
    (err, row) => {
      if (err || !row || !String(row.whatsapp || '').trim()) {
        if (cb) cb({ queued: false, reason: !row?.whatsapp ? 'Sin número de apoderado' : 'Datos no encontrados' });
        return;
      }
      if (!isWhatsAppReadyForQueue()) {
        if (cb) cb({ queued: false, reason: 'WhatsApp no conectado' });
        return;
      }

      const normP = normalizePeruPhone(row.whatsapp);
      if (!normP) {
        if (cb) cb({ queued: false, reason: 'Número de WhatsApp inválido' });
        return;
      }

      db.all(
        `SELECT full_name, whatsapp FROM users WHERE role = 'student' AND TRIM(COALESCE(whatsapp, '')) != '' ORDER BY full_name ASC`,
        [],
        (eSib, allStu) => {
          const sibs = (allStu || []).filter(x => normalizePeruPhone(x.whatsapp) === normP).map(x => x.full_name);
          const sibTag = sibs.length > 1 ? ` (apoderado de *${formatSpanishNamesList(sibs)}*)` : '';
          const prettyDate = formatDateDMY(date);
          const statusLabel = buildAttendanceStatusLabel(status, sessionType);
          const isSolMusic = row.category === 'Sol Music';
          let msg = '';

          if (isSolMusic) {
            const cleanNote = String(note || '').trim();
            if (mode === 'exit') {
              msg =
                `🎵 *SOL MUSIC · Aviso de Salida*\n\n` +
                `Estimado padre/madre de familia${sibTag}, le informamos que *${row.full_name}* ha *finalizado su clase y salido* de *${row.group_name}*.\n` +
                `• *Fecha:* ${prettyDate}\n` +
                `• *Hora de salida:* *${timeStr}*\n\n` +
                `¡Gracias por su confianza! — *Sol Music*`;
            } else if (status === 'Falta') {
              msg =
                `🎵 *SOL MUSIC · Aviso de Inasistencia*\n\n` +
                `Estimado padre/madre de familia${sibTag}, le informamos que *${row.full_name}* registró *Falta* en su clase de *${row.group_name}*.\n` +
                `• *Fecha:* ${prettyDate}` +
                `${cleanNote ? `\n• *Observación:* ${cleanNote}` : ''}\n\n` +
                `— *Sol Music*`;
            } else {
              msg =
                `🎵 *SOL MUSIC · Registro de Asistencia*\n\n` +
                `Estimado padre/madre de familia${sibTag}, le informamos que *${row.full_name}* registró asistencia (*${statusLabel}*) en *${row.group_name}*.\n` +
                `• *Fecha:* ${prettyDate}` +
                `${timeStr ? `\n• *Hora de llegada:* *${timeStr}*` : ''}` +
                `${cleanNote ? `\n• *Observación:* ${cleanNote}` : ''}\n\n` +
                `— *Sol Music*`;
            }
          } else {
            // Modalidad Particulares: solo asistencia y tiempo/hora llevado hoy (sin histórico ni contador de 8 clases)
            const { hoursToday, topicNote } = parseParticularesNote(note);
            if (mode === 'exit') {
              msg =
                `📋 *DC CORP · Aviso de Salida*\n\n` +
                `Estimado padre/madre de familia${sibTag}, le informamos que *${row.full_name}* ha finalizado su clase en *${row.group_name}*.\n` +
                `• *Fecha:* ${prettyDate}\n` +
                `• *Hora de salida:* *${timeStr}*` +
                `${hoursToday ? `\n• *Tiempo de clase llevado hoy:* *${hoursToday}*${topicNote ? ` (${topicNote})` : ''}` : (topicNote ? `\n• *Detalle:* ${topicNote}` : '')}`;
            } else if (status === 'Falta') {
              msg =
                `📋 *DC CORP · Aviso de Inasistencia*\n\n` +
                `Estimado padre/madre de familia${sibTag}, le informamos que *${row.full_name}* registró *Falta* el día de hoy en *${row.group_name}*.\n` +
                `• *Fecha:* ${prettyDate}` +
                `${topicNote ? `\n• *Observación:* ${topicNote}` : ''}`;
            } else {
              msg =
                `📋 *DC CORP · Registro de Asistencia*\n\n` +
                `Estimado padre/madre de familia${sibTag}, le informamos la asistencia de *${row.full_name}*:\n\n` +
                `• *Aula:* ${row.group_name}\n` +
                `• *Fecha:* ${prettyDate}${timeStr ? ` (${timeStr})` : ''}\n` +
                `• *Asistencia:* *${statusLabel}*` +
                `${hoursToday ? `\n• *Tiempo de clase llevado hoy:* *${hoursToday}*${topicNote ? ` (${topicNote})` : ''}` : (topicNote ? `\n• *Tema / Observación:* ${topicNote}` : '')}`;
            }
          }

          const queued = enqueueWhatsAppMessage(normP, msg, 'tareas');
          if (cb) cb({ queued, to: normP });
        }
      );
    }
  );
}

// ================= ASISTENCIA SEMANAL GRÁFICA (SOPORTE MÚLTIPLES SUBGRUPOS) =================
router.get('/intranet/api/admin/weekly-attendance', authMiddleware, staffOnly, (req, res) => {
  const { group_id, start_date, end_date } = req.query;
  if (!group_id || !start_date || !end_date) {
    return res.status(400).json({ error: 'Falta grupo o rango de semana' });
  }
  const monthPrefix = start_date.slice(0, 7);

  verifyGroupAccess(req.user, group_id, (allowed) => {
    if (!allowed) return res.status(403).json({ error: 'No tienes permiso sobre este grupo' });

    db.all(
      `SELECT DISTINCT u.id AS student_id, u.code, u.full_name, u.schedule, u.monthly_quota, u.avatar_file, u.instrument,
              (SELECT COUNT(*) FROM attendance a2
               WHERE a2.student_id = u.id
                 AND a2.session_type IN ('Regular', 'Recuperacion')
                 AND substr(a2.date, 1, 7) = ?
                 AND a2.status IN ('Presente', 'Tardanza', 'Justificado')) AS used_this_month,
              (SELECT COUNT(*) FROM attendance a3
               WHERE a3.student_id = u.id
                 AND a3.session_type = 'Reforzamiento'
                 AND substr(a3.date, 1, 7) = ?) AS ref_this_month
       FROM users u
       LEFT JOIN student_groups sg ON sg.student_id = u.id
       WHERE u.role = 'student' AND (sg.group_id = ? OR u.group_id = ?)
       ORDER BY u.full_name ASC`,
      [monthPrefix, monthPrefix, group_id, group_id],
      (err, students) => {
        if (!students || !students.length) return res.json({ students: [], records: [] });

        db.all(
          `SELECT id, student_id, date, status, note, session_type, arrival_time, departure_time, recorded_by_name
           FROM attendance
           WHERE group_id = ? AND date >= ? AND date <= ?`,
          [group_id, start_date, end_date],
          (err2, records) => {
            res.json({ students, records: records || [] });
          }
        );
      }
    );
  });
});

router.post('/intranet/api/admin/attendance/cell', authMiddleware, staffOnly, (req, res) => {
  const { student_id, group_id, date, status, session_type, arrival_time, note, notify_arrival, notify_whatsapp } = req.body;
  if (!student_id || !group_id || !date) {
    return res.status(400).json({ error: 'Datos incompletos' });
  }
  const sType = ['Regular', 'Recuperacion', 'Reforzamiento'].includes(session_type) ? session_type : 'Regular';

  verifyGroupAccess(req.user, group_id, (allowed) => {
    if (!allowed) return res.status(403).json({ error: 'No tienes permiso sobre este grupo' });

    if (!status || status === 'Clear') {
      db.run(
        `DELETE FROM attendance WHERE student_id = ? AND date = ? AND session_type = ?`,
        [student_id, date, sType],
        (err) => {
          if (err) return res.status(500).json({ error: 'Error limpiando registro' });
          res.json({ ok: true, deleted: true });
        }
      );
      return;
    }

    const isEntranceStatus = ['Presente', 'Tardanza', 'Reforzamiento'].includes(status);
    const shouldNotifyWa = notify_whatsapp !== false && notify_arrival !== false;
    const finalArrival = (isEntranceStatus && !arrival_time) ? formatNowLima() : (arrival_time || '');
    const cleanNote = String(note || '').trim();

    db.run(
      `INSERT INTO attendance (student_id, group_id, date, status, note, session_type, arrival_time, recorded_by_id, recorded_by_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(student_id, date, session_type) DO UPDATE SET
         status = excluded.status,
         note = excluded.note,
         group_id = excluded.group_id,
         arrival_time = CASE WHEN excluded.arrival_time != '' THEN excluded.arrival_time ELSE attendance.arrival_time END,
         recorded_by_id = excluded.recorded_by_id,
         recorded_by_name = excluded.recorded_by_name`,
      [
        student_id,
        group_id,
        date,
        status,
        cleanNote,
        sType,
        finalArrival,
        req.user.id,
        req.user.full_name
      ],
      function (err) {
        if (err) return res.status(500).json({ error: 'Error guardando asistencia' });
        if (shouldNotifyWa) {
          sendAttendanceGuardianWhatsApp(
            {
              studentId: student_id,
              groupId: group_id,
              date,
              status,
              sessionType: sType,
              note: cleanNote,
              timeStr: isEntranceStatus ? finalArrival : '',
              mode: 'attendance'
            },
            (waRes) => res.json({ ok: true, recorded_by_name: req.user.full_name, arrival_time: finalArrival, wa: waRes })
          );
          return;
        }
        res.json({ ok: true, recorded_by_name: req.user.full_name, arrival_time: finalArrival });
      }
    );
  });
});

router.post('/intranet/api/admin/attendance/notify-exit', authMiddleware, staffOnly, (req, res) => {
  const { student_id, group_id, date, session_type } = req.body;
  if (!student_id || !group_id || !date) {
    return res.status(400).json({ error: 'Datos incompletos' });
  }
  const sType = ['Regular', 'Recuperacion', 'Reforzamiento'].includes(session_type) ? session_type : 'Regular';
  const exitTime = formatNowLima();

  verifyGroupAccess(req.user, group_id, (allowed) => {
    if (!allowed) return res.status(403).json({ error: 'No tienes permiso sobre este grupo' });

    db.run(
      `INSERT INTO attendance (student_id, group_id, date, status, note, session_type, departure_time, recorded_by_id, recorded_by_name)
       VALUES (?, ?, ?, 'Presente', '', ?, ?, ?, ?)
       ON CONFLICT(student_id, date, session_type) DO UPDATE SET
         departure_time = excluded.departure_time,
         recorded_by_id = excluded.recorded_by_id,
         recorded_by_name = excluded.recorded_by_name`,
      [student_id, group_id, date, sType, exitTime, req.user.id, req.user.full_name],
      (err) => {
        if (err) return res.status(500).json({ error: 'Error registrando salida' });
        db.get(
          `SELECT note FROM attendance WHERE student_id = ? AND date = ? AND session_type = ?`,
          [student_id, date, sType],
          (eNote, recRow) => {
            sendAttendanceGuardianWhatsApp(
              {
                studentId: student_id,
                groupId: group_id,
                date,
                sessionType: sType,
                note: (recRow && recRow.note) || '',
                timeStr: exitTime,
                mode: 'exit'
              },
              (waRes) => res.json({ ok: true, departure_time: exitTime, wa: waRes })
            );
          }
        );
      }
    );
  });
});

// ================= RESUMEN DIARIO PARA EXPORTAR EN IMAGEN =================
router.get('/intranet/api/admin/daily-summary', authMiddleware, staffOnly, (req, res) => {
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  const monthPrefix = date.slice(0, 7);
  const scope = resolveSectorScope(req);

  let sql = `SELECT a.id, a.student_id, a.group_id, a.date, a.status, a.note, a.session_type, a.arrival_time, a.recorded_by_name,
              u.full_name AS student_name, u.code AS student_code, u.schedule, u.monthly_quota,
              g.name AS group_name, g.category, g.sector,
              (SELECT COUNT(*) FROM attendance a2
               WHERE a2.student_id = u.id
                 AND a2.session_type IN ('Regular', 'Recuperacion')
                 AND substr(a2.date, 1, 7) = ?
                 AND a2.status IN ('Presente', 'Tardanza', 'Justificado')) AS used_this_month
       FROM attendance a
       INNER JOIN users u ON a.student_id = u.id
       LEFT JOIN groups g ON a.group_id = g.id
       WHERE a.date = ?`;
  const params = [monthPrefix, date];

  if (req.user.role === 'admin') {
    if (scope.sector !== 'all') {
      sql += ` AND COALESCE(g.sector, 'aurea') = ?`;
      params.push(scope.sector);
    }
    sql += ` ORDER BY g.category ASC, g.name ASC, u.full_name ASC`;
  } else {
    sql += ` AND (LOWER(COALESCE(g.category, '')) = 'sol music' OR COALESCE(g.sector, '') = 'solmusic')
             ORDER BY g.name ASC, u.full_name ASC`;
  }

  db.all(sql, params, (err, rows) => res.json({ date, records: rows || [] }));
});

// ================= ALERTAS DE FALTAS REITERADAS DEL MES =================
router.get('/intranet/api/admin/absence-alerts', authMiddleware, staffOnly, (req, res) => {
  const now = new Date();
  const monthPrefix = req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month))
    ? String(req.query.month)
    : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const scope = resolveSectorScope(req);

  let sql = `SELECT a.student_id, u.full_name, u.code,
                    COALESCE(g.name, 'Sin grupo') AS group_name,
                    COALESCE(g.sede, COALESCE(u.sede, 'todas')) AS sede,
                    COUNT(*) AS falta_count,
                    MAX(a.date) AS last_falta_date
             FROM attendance a
             INNER JOIN users u ON u.id = a.student_id
             LEFT JOIN groups g ON g.id = a.group_id
             WHERE a.status = 'Falta'
               AND substr(a.date, 1, 7) = ?`;
  const params = [monthPrefix];

  if (req.user.role === 'admin') {
    if (scope.sector !== 'all') {
      sql += ` AND COALESCE(g.sector, COALESCE(u.sector, 'aurea')) = ?`;
      params.push(scope.sector);
    }
  } else {
    sql += ` AND (LOWER(COALESCE(g.category, '')) = 'sol music' OR COALESCE(g.sector, COALESCE(u.sector, '')) = 'solmusic')`;
  }

  sql += ` GROUP BY a.student_id
           HAVING COUNT(*) >= 2
           ORDER BY falta_count DESC, last_falta_date DESC
           LIMIT 12`;

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error cargando alertas' });
    res.json({ month: monthPrefix, alerts: rows || [] });
  });
});

module.exports = router;
