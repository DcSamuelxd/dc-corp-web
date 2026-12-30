(function () {
  'use strict';

  var DEFAULT_SECTIONS = ['Filarmónico', 'Rock', 'Andino', 'Ensayos y Clases', 'Recitales'];
  var allPhotos = [];
  var activeFilter = 'Todas';
  var dragSourceId = null;

  function getHeaders(extra) {
    var t = localStorage.getItem('dc_token');
    var h = t ? { Authorization: 'Bearer ' + t } : {};
    if (extra) {
      Object.keys(extra).forEach(function (k) { h[k] = extra[k]; });
    }
    return h;
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function notify(msg, type) {
    if (typeof showToast === 'function') showToast(msg, type || 'info');
    else alert(msg);
  }

  function getSectionsList() {
    var list = DEFAULT_SECTIONS.slice();
    allPhotos.forEach(function (p) {
      if (p.section && list.indexOf(p.section) === -1) list.push(p.section);
    });
    return list;
  }

  function persistOrder() {
    var items = allPhotos.map(function (p, idx) {
      p.sort_order = idx + 1;
      return { id: p.id, sort_order: idx + 1 };
    });
    return fetch('/intranet/api/admin/solmusic/gallery/reorder', {
      method: 'PUT',
      headers: getHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ items: items })
    })
      .then(function (r) {
        if (!r.ok) throw new Error('Error guardando orden');
        notify('Orden de la galería actualizado', 'success');
      })
      .catch(function () {
        notify('No se pudo guardar el nuevo orden', 'error');
        loadGalleryList();
      });
  }

  function movePhoto(id, delta) {
    var visible = getVisiblePhotos();
    var vIdx = visible.findIndex(function (p) { return Number(p.id) === Number(id); });
    var targetVIdx = vIdx + delta;
    if (vIdx === -1 || targetVIdx < 0 || targetVIdx >= visible.length) return;

    var aId = Number(visible[vIdx].id);
    var bId = Number(visible[targetVIdx].id);
    var aIdx = allPhotos.findIndex(function (p) { return Number(p.id) === aId; });
    var bIdx = allPhotos.findIndex(function (p) { return Number(p.id) === bId; });
    if (aIdx === -1 || bIdx === -1) return;

    var temp = allPhotos[aIdx];
    allPhotos[aIdx] = allPhotos[bIdx];
    allPhotos[bIdx] = temp;

    renderGalleryUI();
    persistOrder();
  }

  function dropPhoto(sourceId, targetId) {
    if (!sourceId || !targetId || Number(sourceId) === Number(targetId)) return;
    var sIdx = allPhotos.findIndex(function (p) { return Number(p.id) === Number(sourceId); });
    var tIdx = allPhotos.findIndex(function (p) { return Number(p.id) === Number(targetId); });
    if (sIdx === -1 || tIdx === -1) return;

    var moved = allPhotos.splice(sIdx, 1)[0];
    allPhotos.splice(tIdx, 0, moved);
    renderGalleryUI();
    persistOrder();
  }

  function getVisiblePhotos() {
    if (activeFilter === 'Todas') return allPhotos.slice();
    return allPhotos.filter(function (p) { return (p.section || 'Filarmónico') === activeFilter; });
  }

  function renderGalleryUI() {
    var grid = document.getElementById('smGalAdminGrid');
    var filtersEl = document.getElementById('smGalAdminFilters');
    var datalist = document.getElementById('smGalSectionsList');
    if (!grid) return;

    var sections = getSectionsList();
    if (datalist) {
      datalist.innerHTML = sections.map(function (s) {
        return '<option value="' + esc(s) + '"></option>';
      }).join('');
    }

    if (activeFilter !== 'Todas' && sections.indexOf(activeFilter) === -1) {
      activeFilter = 'Todas';
    }

    if (filtersEl) {
      var filterTabs = ['Todas'].concat(sections.filter(function (s) {
        return allPhotos.some(function (p) { return (p.section || 'Filarmónico') === s; });
      }));
      filtersEl.innerHTML = filterTabs.map(function (sec) {
        var count = sec === 'Todas'
          ? allPhotos.length
          : allPhotos.filter(function (p) { return (p.section || 'Filarmónico') === sec; }).length;
        var active = sec === activeFilter;
        return (
          '<button type="button" data-gal-filter="' + esc(sec) + '" class="px-3 py-1.5 rounded-full text-[11px] font-semibold border transition ' +
            (active
              ? 'bg-[#020873] text-white border-[#020873]'
              : 'bg-white text-[#1d1d1f] border-black/10 hover:border-[#0511F2]') +
          '">' + esc(sec) + ' (' + count + ')</button>'
        );
      }).join('');

      filtersEl.querySelectorAll('[data-gal-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeFilter = btn.getAttribute('data-gal-filter') || 'Todas';
          renderGalleryUI();
        });
      });
    }

    var visible = getVisiblePhotos();
    if (!visible.length) {
      grid.innerHTML = '<p class="text-xs text-[#64748b] col-span-full py-6 text-center">No hay fotos en este ensamble todavía. Sube una foto arriba.</p>';
      return;
    }

    grid.innerHTML = visible.map(function (p, i) {
      var secOptions = sections.map(function (sec) {
        return '<option value="' + esc(sec) + '"' + (sec === (p.section || 'Filarmónico') ? ' selected' : '') + '>' + esc(sec) + '</option>';
      }).join('');
      return (
        '<div draggable="true" data-gal-card="' + p.id + '" class="rounded-xl overflow-hidden border border-black/10 bg-white shadow-sm flex flex-col cursor-grab active:cursor-grabbing hover:border-[#0511F2]/50 transition">' +
          '<div class="relative aspect-[4/3] bg-[#080D0A]">' +
            '<img src="' + esc(p.url) + '" alt="' + esc(p.title || p.section) + '" class="w-full h-full object-cover pointer-events-none">' +
            '<span class="absolute left-2 top-2 px-2 py-0.5 rounded-full bg-[#080D0A]/85 text-[#BFDBFE] text-[10px] font-bold border border-white/15">#' + (i + 1) + ' · ' + esc(p.section || 'Sol Music') + '</span>' +
          '</div>' +
          '<div class="p-2.5 space-y-2">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span class="text-[11px] font-semibold text-[#080D0A] truncate">' + esc(p.title || 'Sin título') + '</span>' +
              '<div class="flex items-center gap-1 shrink-0">' +
                '<button type="button" data-move-prev="' + p.id + '" ' + (i === 0 ? 'disabled ' : '') + 'class="w-7 h-7 rounded-lg bg-[#0511F2]/10 hover:bg-[#0511F2]/20 disabled:opacity-30 text-[#020873] flex items-center justify-center text-[11px]" title="Mover antes">' +
                  '<i class="fa-solid fa-arrow-left"></i>' +
                '</button>' +
                '<button type="button" data-move-next="' + p.id + '" ' + (i === visible.length - 1 ? 'disabled ' : '') + 'class="w-7 h-7 rounded-lg bg-[#0511F2]/10 hover:bg-[#0511F2]/20 disabled:opacity-30 text-[#020873] flex items-center justify-center text-[11px]" title="Mover después">' +
                  '<i class="fa-solid fa-arrow-right"></i>' +
                '</button>' +
                '<button type="button" data-del-gal="' + p.id + '" class="w-7 h-7 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 flex items-center justify-center text-xs" title="Eliminar foto">' +
                  '<i class="fa-solid fa-trash"></i>' +
                '</button>' +
              '</div>' +
            '</div>' +
            '<select data-sec-change="' + p.id + '" aria-label="Cambiar ensamble" class="w-full bg-[#F2F2F2] border border-black/10 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#020873] focus:outline-none focus:border-[#0511F2]">' +
              secOptions +
            '</select>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    grid.querySelectorAll('[data-move-prev]').forEach(function (btn) {
      btn.addEventListener('click', function () { movePhoto(btn.getAttribute('data-move-prev'), -1); });
    });
    grid.querySelectorAll('[data-move-next]').forEach(function (btn) {
      btn.addEventListener('click', function () { movePhoto(btn.getAttribute('data-move-next'), 1); });
    });

    grid.querySelectorAll('[data-sec-change]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var id = sel.getAttribute('data-sec-change');
        var newSec = sel.value;
        fetch('/intranet/api/admin/solmusic/gallery/' + id, {
          method: 'PATCH',
          headers: getHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ section: newSec })
        })
          .then(function (r) {
            if (!r.ok) throw new Error('err');
            var found = allPhotos.find(function (p) { return Number(p.id) === Number(id); });
            if (found) found.section = newSec;
            notify('Ensamble actualizado a ' + newSec, 'success');
            renderGalleryUI();
          })
          .catch(function () {
            notify('No se pudo cambiar el ensamble', 'error');
            loadGalleryList();
          });
      });
    });

    grid.querySelectorAll('[data-del-gal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-del-gal');
        if (!confirm('¿Eliminar esta foto de la galería web de Sol Music?')) return;
        fetch('/intranet/api/admin/solmusic/gallery/' + id, {
          method: 'DELETE',
          headers: getHeaders()
        })
          .then(function (r) {
            if (r.ok) { notify('Foto eliminada de la galería', 'success'); loadGalleryList(); }
            else notify('No se pudo eliminar la foto', 'error');
          })
          .catch(function () { notify('Error de red al eliminar foto', 'error'); });
      });
    });

    grid.querySelectorAll('[data-gal-card]').forEach(function (card) {
      card.addEventListener('dragstart', function (e) {
        dragSourceId = card.getAttribute('data-gal-card');
        card.classList.add('opacity-50');
        if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
      });
      card.addEventListener('dragend', function () {
        card.classList.remove('opacity-50');
        dragSourceId = null;
        grid.querySelectorAll('[data-gal-card]').forEach(function (c) {
          c.classList.remove('ring-2', 'ring-[#0511F2]');
        });
      });
      card.addEventListener('dragover', function (e) {
        e.preventDefault();
        if (dragSourceId && dragSourceId !== card.getAttribute('data-gal-card')) {
          card.classList.add('ring-2', 'ring-[#0511F2]');
        }
      });
      card.addEventListener('dragleave', function () {
        card.classList.remove('ring-2', 'ring-[#0511F2]');
      });
      card.addEventListener('drop', function (e) {
        e.preventDefault();
        card.classList.remove('ring-2', 'ring-[#0511F2]');
        var targetId = card.getAttribute('data-gal-card');
        if (dragSourceId && targetId) dropPhoto(dragSourceId, targetId);
      });
    });
  }

  function loadGalleryList() {
    var grid = document.getElementById('smGalAdminGrid');
    if (!grid) return;

    grid.innerHTML = '<p class="text-xs text-[#64748b] col-span-full py-4 text-center">Cargando fotos...</p>';
    fetch('/intranet/api/public/solmusic/gallery', { headers: getHeaders() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        allPhotos = data && Array.isArray(data.photos) ? data.photos : [];
        renderGalleryUI();
      })
      .catch(function () {
        grid.innerHTML = '<p class="text-xs text-red-600 col-span-full py-4 text-center">No se pudo cargar la galería.</p>';
      });
  }

  window.openSolMusicGalleryModal = function () {
    var modal = document.getElementById('solmusicGalleryModal');
    if (!modal) return;
    modal.classList.remove('hidden');
    loadGalleryList();
  };

  window.closeSolMusicGalleryModal = function () {
    var modal = document.getElementById('solmusicGalleryModal');
    if (modal) modal.classList.add('hidden');
  };

  function init() {
    var form = document.getElementById('smGalUploadForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fileInp = document.getElementById('smGalPhotoInput');
      var secInp = document.getElementById('smGalSectionInput');
      var titleInp = document.getElementById('smGalTitleInput');
      var submitBtn = document.getElementById('smGalSubmitBtn');

      if (!fileInp || !fileInp.files || !fileInp.files[0]) {
        notify('Selecciona una imagen para subir', 'error');
        return;
      }

      var fd = new FormData();
      fd.append('photo', fileInp.files[0]);
      fd.append('section', (secInp && secInp.value.trim()) || 'Filarmónico');
      fd.append('title', (titleInp && titleInp.value.trim()) || '');

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Subiendo...'; }
      fetch('/intranet/api/admin/solmusic/gallery', {
        method: 'POST',
        headers: getHeaders(),
        body: fd
      })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; });
        })
        .then(function (res) {
          if (res.ok) {
            notify('Foto publicada en la galería web de Sol Music', 'success');
            fileInp.value = '';
            if (titleInp) titleInp.value = '';
            loadGalleryList();
          } else {
            notify(res.d.error || 'Error subiendo la foto', 'error');
          }
        })
        .catch(function () { notify('Error de conexión al subir la foto', 'error'); })
        .finally(function () {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = '+ Publicar en Galería'; }
        });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
