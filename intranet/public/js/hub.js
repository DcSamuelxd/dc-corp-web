const hubToken = localStorage.getItem('dc_token');
const hubRole = localStorage.getItem('dc_role');
const hubName = localStorage.getItem('dc_name') || 'Administrador';

if (!hubToken) {
  window.location.replace('/intranet');
} else if (hubRole === 'teacher') {
  window.location.replace('/intranet/panel');
} else if (hubRole !== 'admin') {
  window.location.replace('/intranet/estudiante');
}

function logoutHub() {
  localStorage.clear();
  window.location.href = '/intranet';
}

function initHubVignetteFlip() {
  const portal = document.getElementById('hubExpandPortal');
  const codeEl = document.getElementById('hubExpandCode');
  const titleEl = document.getElementById('hubExpandTitle');
  if (!portal) return;

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.hub-vignette[href]').forEach(card => {
    card.addEventListener('click', (e) => {
      if (prefersReduced || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      const targetUrl = card.getAttribute('href');
      if (!targetUrl) return;

      const theme = card.getAttribute('data-hub-theme') || 'edu';
      const code = card.getAttribute('data-hub-code') || '';
      const title = card.getAttribute('data-hub-title') || '';

      portal.setAttribute('data-theme', theme);
      if (codeEl) codeEl.textContent = code;
      if (titleEl) titleEl.textContent = title;

      const rect = card.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;
      portal.style.setProperty('--clip-top', `${Math.max(0, Math.round(rect.top))}px`);
      portal.style.setProperty('--clip-right', `${Math.max(0, Math.round(vw - rect.right))}px`);
      portal.style.setProperty('--clip-bottom', `${Math.max(0, Math.round(vh - rect.bottom))}px`);
      portal.style.setProperty('--clip-left', `${Math.max(0, Math.round(rect.left))}px`);
      portal.style.setProperty('--clip-radius', '14px');

      portal.classList.remove('is-hidden', 'is-open');
      void portal.offsetWidth;
      requestAnimationFrame(() => {
        portal.classList.add('is-open');
      });

      setTimeout(() => {
        window.location.href = targetUrl;
      }, 310);
    });
  });

  window.addEventListener('pageshow', () => {
    portal.classList.remove('is-open');
    portal.classList.add('is-hidden');
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  initHubVignetteFlip();
  const nameEl = document.getElementById('hubAdminName');
  if (nameEl) nameEl.textContent = hubName;

  try {
    const res = await fetch('/intranet/api/admin/hub-summary', {
      headers: { Authorization: `Bearer ${hubToken}` }
    });
    if (res.status === 401 || res.status === 403) {
      logoutHub();
      return;
    }
    const d = await res.json();

    const eduEl = document.getElementById('hubEduStats');
    if (eduEl) {
      eduEl.textContent = `${d.students_count || 0} alumnos${d.ungraded_count ? ` • ${d.ungraded_count} por revisar` : ''}`;
    }

    const tiEl = document.getElementById('hubTiStats');
    if (tiEl) {
      tiEl.textContent = `${d.ti_orders_count || 0} trabajos • ${d.ti_invoices_count || 0} recibos`;
    }

    const webEl = document.getElementById('hubWebProjectsStats');
    if (webEl) {
      const totalWeb = d.web_projects_count || 0;
      const revWeb = d.web_review_count || 0;
      webEl.textContent = `${totalWeb} maqueta(s)${revWeb ? ` • ${revWeb} activas` : ''}`;
    }

    const badge = document.getElementById('hubWaBadge');
    const waFoot = document.getElementById('hubWaFooterText');
    if (badge) {
      if (d.wa_status === 'connected') {
        badge.textContent = `● Conectado${d.wa_phone ? ' +' + d.wa_phone : ''}`;
        badge.className = 'px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold';
      } else if (d.wa_status === 'qr') {
        badge.textContent = '● Esperando QR';
        badge.className = 'px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold';
      } else {
        badge.textContent = '● Desconectado';
        badge.className = 'px-2.5 py-1 rounded-full bg-slate-200/80 text-slate-700 text-[10px] font-bold';
      }
    }
    if (waFoot && Number(d.wa_unread_count) > 0) {
      waFoot.textContent = `Abrir Centro (${d.wa_unread_count} sin leer)`;
    }

    const advEl = document.getElementById('hubAdvisoriesStats');
    if (advEl) {
      try {
        const advRes = await fetch('/intranet/api/advisories', {
          headers: { Authorization: `Bearer ${hubToken}` }
        });
        if (advRes.ok) {
          const rows = await advRes.json();
          const activeCount = rows.filter(r => r.status !== 'Entregado').length;
          advEl.textContent = `${rows.length} asesoría(s) • ${activeCount} en curso`;
        } else {
          advEl.textContent = '0 asesorías';
        }
      } catch {
        advEl.textContent = '0 asesorías';
      }
    }
  } catch {}
});
