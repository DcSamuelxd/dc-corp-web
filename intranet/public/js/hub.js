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

document.addEventListener('DOMContentLoaded', async () => {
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
  } catch {}

  await loadWebProjectsCatalog();
});

let hubWebProjects = [];

async function loadWebProjectsCatalog() {
  try {
    const res = await fetch('/intranet/api/admin/web-projects', {
      headers: { Authorization: `Bearer ${hubToken}` }
    });
    if (!res.ok) return;
    const data = await res.json();
    hubWebProjects = Array.isArray(data.projects) ? data.projects : [];
    const statEl = document.getElementById('hubWebProjectsStats');
    if (statEl) {
      const inRev = hubWebProjects.filter(p => String(p.status || '').toLowerCase().includes('revis')).length;
      statEl.textContent = `${hubWebProjects.length} maqueta(s)${inRev ? ` • ${inRev} en revisión` : ''}`;
    }
    renderWebProjectsList();
  } catch {}
}

function openWebProjectsModal() {
  document.getElementById('webProjectsModal').classList.remove('hidden');
  loadWebProjectsCatalog();
}

function closeWebProjectsModal() {
  document.getElementById('webProjectsModal').classList.add('hidden');
}

function resetWebProjectForm() {
  document.getElementById('webProjectForm')?.reset();
  document.getElementById('wpEditOriginalCode').value = '';
  document.getElementById('wpFormTitle').innerHTML = '<i class="fa-solid fa-plus-circle mr-1.5 text-purple-600"></i>Registrar nueva maqueta';
  document.getElementById('wpCancelEditBtn').classList.add('hidden');
  document.getElementById('wpSubmitBtn').textContent = 'Guardar Maqueta';
}

function editWebProject(code) {
  const p = hubWebProjects.find(item => String(item.code) === String(code));
  if (!p) return;
  document.getElementById('wpEditOriginalCode').value = p.code;
  document.getElementById('wpCode').value = p.code || '';
  document.getElementById('wpClientName').value = p.clientName || '';
  document.getElementById('wpStatus').value = p.status || 'En revisión';
  document.getElementById('wpProjectTitle').value = p.projectTitle || '';
  document.getElementById('wpPreviewPath').value = p.previewPath || '';
  document.getElementById('wpVersion').value = p.version || '';
  document.getElementById('wpProdUrl').value = p.productionUrl || '';
  document.getElementById('wpNotes').value = p.notes || '';
  document.getElementById('wpFormTitle').innerHTML = `<i class="fa-solid fa-pen-to-square mr-1.5 text-purple-600"></i>Editando: ${p.code}`;
  document.getElementById('wpCancelEditBtn').classList.remove('hidden');
  document.getElementById('wpSubmitBtn').textContent = 'Actualizar Maqueta';
}

async function deleteWebProject(code) {
  if (!confirm(`¿Quitar la maqueta "${code}" de la lista? (Los archivos de su carpeta no se borran)`)) return;
  await fetch(`/intranet/api/admin/web-projects/${encodeURIComponent(code)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${hubToken}` }
  });
  await loadWebProjectsCatalog();
}

function copyWebText(text, btnEl) {
  navigator.clipboard.writeText(text).then(() => {
    if (!btnEl) return;
    const orig = btnEl.innerHTML;
    btnEl.innerHTML = '<i class="fa-solid fa-check"></i> Copiado';
    setTimeout(() => { btnEl.innerHTML = orig; }, 1600);
  });
}

function renderWebProjectsList() {
  const container = document.getElementById('webProjectsList');
  if (!container) return;
  if (!hubWebProjects.length) {
    container.innerHTML = '<p class="text-xs text-[#6e6e73] text-center py-6">Aún no hay maquetas registradas. Agrega la primera arriba.</p>';
    return;
  }

  const origin = window.location.origin;
  container.innerHTML = hubWebProjects.map(p => {
    const directUrl = `${origin}/proyectos/?code=${encodeURIComponent(p.code)}`;
    const stLower = String(p.status || '').toLowerCase();
    const badgeCls = stLower.includes('migr')
      ? 'bg-emerald-500/15 text-emerald-800'
      : (stLower.includes('aprob') ? 'bg-sky-500/15 text-sky-800' : 'bg-amber-500/15 text-amber-800');
    const waText = `Hola, ya está lista la maqueta borrador de tu página web (*${p.clientName}*).\n\nEnlace directo: ${directUrl}\nCódigo de cliente: *${p.code}*\n\nPuedes revisarla en PC y celular y decirme si deseas algún cambio.`;

    return `
      <div class="p-4 rounded-2xl bg-white/95 border border-black/[0.07] shadow-sm space-y-3">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="px-2.5 py-0.5 rounded-lg bg-purple-600 text-white font-mono text-[11px] font-bold">${p.code}</span>
              <span class="px-2 py-0.5 rounded-full ${badgeCls} text-[10px] font-bold">${p.status || 'En revisión'}</span>
              ${p.version ? `<span class="px-2 py-0.5 rounded-full bg-black/5 text-[#6e6e73] text-[10px] font-semibold">${p.version}</span>` : ''}
            </div>
            <h4 class="text-sm font-bold text-[#1d1d1f] mt-1">${p.clientName}</h4>
            <p class="text-xs text-[#6e6e73]">${p.projectTitle || ''} • Carpeta: <code class="font-mono text-[#0071e3]">${p.previewPath || ''}</code></p>
            ${p.productionUrl ? `<p class="text-[11px] text-emerald-700 font-semibold mt-0.5"><i class="fa-solid fa-globe mr-1"></i>Producción: <a href="${p.productionUrl}" target="_blank" class="underline">${p.productionUrl}</a></p>` : ''}
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" onclick="editWebProject('${p.code.replace(/'/g, "\\'")}')" class="px-2.5 py-1.5 rounded-lg bg-[#0071e3]/10 hover:bg-[#0071e3]/20 text-[#0071e3] text-[11px] font-semibold" title="Editar">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button type="button" onclick="deleteWebProject('${p.code.replace(/'/g, "\\'")}')" class="px-2.5 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 text-[11px] font-semibold" title="Quitar">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.06]">
          <a href="/proyectos/?code=${encodeURIComponent(p.code)}" target="_blank" rel="noopener noreferrer"
            class="px-3 py-1.5 rounded-full bg-[#1d1d1f] hover:bg-black text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition">
            <i class="fa-solid fa-eye"></i> Abrir Maqueta
          </a>
          <button type="button" onclick="copyWebText('${p.code.replace(/'/g, "\\'")}', this)"
            class="px-3 py-1.5 rounded-full bg-black/5 hover:bg-black/10 text-[#1d1d1f] text-[11px] font-semibold inline-flex items-center gap-1.5 transition">
            <i class="fa-regular fa-copy"></i> Copiar Código
          </button>
          <button type="button" onclick="copyWebText('${directUrl.replace(/'/g, "\\'")}', this)"
            class="px-3 py-1.5 rounded-full bg-[#0071e3]/10 hover:bg-[#0071e3]/20 text-[#0071e3] text-[11px] font-semibold inline-flex items-center gap-1.5 transition">
            <i class="fa-solid fa-link"></i> Copiar Enlace
          </button>
          <a href="https://wa.me/?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener noreferrer"
            class="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition">
            <i class="fa-brands fa-whatsapp"></i> Enviar por WA
          </a>
        </div>
      </div>
    `;
  }).join('');
}

document.getElementById('webProjectForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const origCode = document.getElementById('wpEditOriginalCode').value;
  const payload = {
    code: document.getElementById('wpCode').value.trim().toUpperCase(),
    clientName: document.getElementById('wpClientName').value.trim(),
    status: document.getElementById('wpStatus').value,
    projectTitle: document.getElementById('wpProjectTitle').value.trim(),
    previewPath: document.getElementById('wpPreviewPath').value.trim(),
    version: document.getElementById('wpVersion').value.trim(),
    productionUrl: document.getElementById('wpProdUrl').value.trim(),
    notes: document.getElementById('wpNotes').value.trim()
  };

  const url = origCode
    ? `/intranet/api/admin/web-projects/${encodeURIComponent(origCode)}`
    : '/intranet/api/admin/web-projects';
  const method = origCode ? 'PUT' : 'POST';

  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${hubToken}`
    },
    body: JSON.stringify(payload)
  });

  if (res.ok) {
    resetWebProjectForm();
    await loadWebProjectsCatalog();
  } else {
    const err = await res.json().catch(() => ({}));
    alert(err.error || 'No se pudo guardar la maqueta');
  }
});
