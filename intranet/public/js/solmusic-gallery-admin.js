(function () {
  'use strict';

  function getHeaders() {
    var t = localStorage.getItem('dc_token');
    return t ? { Authorization: 'Bearer ' + t } : {};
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

  function loadGalleryList() {
    var grid = document.getElementById('smGalAdminGrid');
    var datalist = document.getElementById('smGalSectionsList');
    if (!grid) return;

    grid.innerHTML = '<p class="text-xs text-[#64748b] col-span-full py-4 text-center">Cargando fotos...</p>';
    fetch('/intranet/api/public/solmusic/gallery', { headers: getHeaders() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var photos = data && Array.isArray(data.photos) ? data.photos : [];
        var sections = ['Filarmónico', 'Rock', 'Andino', 'Recitales', 'Ensayos'];
        if (data && Array.isArray(data.sections)) {
          data.sections.forEach(function (s) {
            if (s && sections.indexOf(s) === -1) sections.push(s);
          });
        }
        if (datalist) {
          datalist.innerHTML = sections.map(function (s) {
            return '<option value="' + esc(s) + '"></option>';
          }).join('');
        }

        if (!photos.length) {
          grid.innerHTML = '<p class="text-xs text-[#64748b] col-span-full py-6 text-center">Aún no hay fotos subidas. La web muestra la foto oficial de la Filarmónica por defecto.</p>';
          return;
        }

        grid.innerHTML = photos.map(function (p) {
          return (
            '<div class="rounded-xl overflow-hidden border border-black/10 bg-white shadow-sm flex flex-col">' +
              '<div class="relative aspect-[4/3] bg-[#121110]">' +
                '<img src="' + esc(p.url) + '" alt="' + esc(p.title || p.section) + '" class="w-full h-full object-cover">' +
                '<span class="absolute left-2 top-2 px-2 py-0.5 rounded-full bg-black/75 text-amber-300 text-[10px] font-bold">' + esc(p.section || 'Sol Music') + '</span>' +
              '</div>' +
              '<div class="p-2.5 flex items-center justify-between gap-2">' +
                '<span class="text-[11px] font-semibold text-[#0b1120] truncate">' + esc(p.title || 'Sin descripción') + '</span>' +
                '<button type="button" data-del-gal="' + p.id + '" class="shrink-0 w-7 h-7 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 flex items-center justify-center text-xs" title="Eliminar foto">' +
                  '<i class="fa-solid fa-trash"></i>' +
                '</button>' +
              '</div>' +
            '</div>'
          );
        }).join('');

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
