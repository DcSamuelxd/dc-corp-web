(function () {
  'use strict';

  var NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

  var PRESETS = {
    guitarra: {
      label: 'Guitarra',
      notes: [
        { name: 'E2 (6ta)', freq: 82.41 },
        { name: 'A2 (5ta)', freq: 110.00 },
        { name: 'D3 (4ta)', freq: 146.83 },
        { name: 'G3 (3ra)', freq: 196.00 },
        { name: 'B3 (2da)', freq: 246.94 },
        { name: 'E4 (1ra)', freq: 329.63 }
      ]
    },
    violin: {
      label: 'Violín',
      notes: [
        { name: 'G3 (4ta)', freq: 196.00 },
        { name: 'D4 (3ra)', freq: 293.66 },
        { name: 'A4 (2da)', freq: 440.00 },
        { name: 'E5 (1ra)', freq: 659.25 }
      ]
    },
    ukelele: {
      label: 'Ukelele',
      notes: [
        { name: 'G4 (4ta)', freq: 392.00 },
        { name: 'C4 (3ra)', freq: 261.63 },
        { name: 'E4 (2da)', freq: 329.63 },
        { name: 'A4 (1ra)', freq: 440.00 }
      ]
    },
    bajo: {
      label: 'Bajo',
      notes: [
        { name: 'E1 (4ta)', freq: 41.20 },
        { name: 'A1 (3ra)', freq: 55.00 },
        { name: 'D2 (2da)', freq: 73.42 },
        { name: 'G2 (1ra)', freq: 98.00 }
      ]
    },
    charango: {
      label: 'Charango',
      notes: [
        { name: 'G4', freq: 392.00 },
        { name: 'C5', freq: 523.25 },
        { name: 'E5/E4', freq: 329.63 },
        { name: 'A4', freq: 440.00 },
        { name: 'E5', freq: 659.25 }
      ]
    },
    diapason: {
      label: 'La 440',
      notes: [
        { name: 'A4 · 440Hz', freq: 440.00 },
        { name: 'C4 · Do', freq: 261.63 },
        { name: 'D4 · Re', freq: 293.66 },
        { name: 'E4 · Mi', freq: 329.63 },
        { name: 'G4 · Sol', freq: 392.00 }
      ]
    }
  };

  var localCtx = null;
  var sustainOsc = null;
  var sustainGain = null;
  var micStream = null;
  var micAnalyser = null;
  var micRaf = null;
  var micRunning = false;

  function getCtx() {
    if (typeof audioCtx !== 'undefined' && audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    }
    if (!localCtx) localCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (localCtx.state === 'suspended') localCtx.resume();
    return localCtx;
  }

  function stopSustainTone() {
    if (sustainOsc) {
      try { sustainOsc.stop(); sustainOsc.disconnect(); } catch {}
      sustainOsc = null;
    }
    if (sustainGain) {
      try { sustainGain.disconnect(); } catch {}
      sustainGain = null;
    }
    var stopBtn = document.getElementById('tunerStopToneBtn');
    if (stopBtn) stopBtn.classList.add('hidden');
  }

  function playTunerNote(freq, label) {
    var ctx = getCtx();
    var continuousEl = document.getElementById('tunerContinuousToggle');
    var continuous = Boolean(continuousEl && continuousEl.checked);
    stopSustainTone();

    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.24, ctx.currentTime + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    var noteEl = document.getElementById('tunerLiveNote');
    var hzEl = document.getElementById('tunerLiveHz');
    if (noteEl && label) noteEl.textContent = label.split(' ')[0];
    if (hzEl) hzEl.textContent = freq.toFixed(1) + ' Hz';

    if (continuous) {
      sustainOsc = osc;
      sustainGain = gain;
      var stopBtn = document.getElementById('tunerStopToneBtn');
      if (stopBtn) stopBtn.classList.remove('hidden');
    } else {
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.4);
      osc.stop(ctx.currentTime + 2.45);
    }
  }

  function renderPresetButtons(presetKey) {
    var wrap = document.getElementById('tunerPresetNotes');
    if (!wrap) return;
    var preset = PRESETS[presetKey] || PRESETS.guitarra;
    wrap.innerHTML = preset.notes.map(function (n) {
      return '<button type="button" data-freq="' + n.freq + '" data-label="' + n.name + '" ' +
        'class="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-500/20 border border-black/10 text-[11px] font-bold transition">' +
        n.name + '</button>';
    }).join('');
    wrap.querySelectorAll('button[data-freq]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        playTunerNote(Number(btn.getAttribute('data-freq')), btn.getAttribute('data-label'));
      });
    });
  }

  function autoCorrelate(buf, sampleRate) {
    var size = buf.length;
    var rms = 0;
    for (var i = 0; i < size; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / size);
    if (rms < 0.015) return -1;

    var r1 = 0, r2 = size - 1, thres = 0.2;
    for (var j = 0; j < size / 2; j++) {
      if (Math.abs(buf[j]) < thres) { r1 = j; break; }
    }
    for (var k = 1; k < size / 2; k++) {
      if (Math.abs(buf[size - k]) < thres) { r2 = size - k; break; }
    }
    buf = buf.slice(r1, r2);
    size = buf.length;
    if (size < 32) return -1;

    var c = new Array(size).fill(0);
    for (var m = 0; m < size; m++) {
      for (var n = 0; n < size - m; n++) {
        c[m] += buf[n] * buf[n + m];
      }
    }
    var d = 0;
    while (d < size - 1 && c[d] > c[d + 1]) d++;
    var maxval = -1, maxpos = -1;
    for (var p = d; p < size; p++) {
      if (c[p] > maxval) { maxval = c[p]; maxpos = p; }
    }
    if (maxpos <= 0) return -1;
    return sampleRate / maxpos;
  }

  function stopMicTuner() {
    micRunning = false;
    if (micRaf) { cancelAnimationFrame(micRaf); micRaf = null; }
    if (micStream) {
      micStream.getTracks().forEach(function (t) { t.stop(); });
      micStream = null;
    }
    micAnalyser = null;
    var btn = document.getElementById('tunerMicBtn');
    if (btn) {
      btn.innerHTML = '<i class="fa-solid fa-microphone"></i><span>Afinador en vivo</span>';
      btn.classList.remove('bg-emerald-600', 'hover:bg-emerald-700');
      btn.classList.add('bg-amber-600', 'hover:bg-amber-700');
    }
    var meter = document.getElementById('tunerMeterWrap');
    if (meter) meter.classList.add('hidden');
  }

  function updateMicPitch() {
    if (!micRunning || !micAnalyser) return;
    var ctx = getCtx();
    var buf = new Float32Array(micAnalyser.fftSize);
    micAnalyser.getFloatTimeDomainData(buf);
    var freq = autoCorrelate(buf, ctx.sampleRate);

    var noteEl = document.getElementById('tunerLiveNote');
    var hzEl = document.getElementById('tunerLiveHz');
    var centsEl = document.getElementById('tunerLiveCents');
    var needleEl = document.getElementById('tunerNeedle');

    if (freq > 35 && freq < 1400) {
      var midi = 12 * (Math.log(freq / 440) / Math.log(2)) + 69;
      var nearest = Math.round(midi);
      var noteName = NOTE_NAMES[((nearest % 12) + 12) % 12];
      var octave = Math.floor(nearest / 12) - 1;
      var idealFreq = 440 * Math.pow(2, (nearest - 69) / 12);
      var cents = Math.round(1200 * Math.log(freq / idealFreq) / Math.log(2));
      var clamped = Math.max(-50, Math.min(50, cents));

      if (noteEl) noteEl.textContent = noteName + octave;
      if (hzEl) hzEl.textContent = freq.toFixed(1) + ' Hz';
      if (centsEl) {
        if (Math.abs(cents) <= 5) {
          centsEl.textContent = 'En tono';
          centsEl.className = 'text-[11px] font-bold text-emerald-600';
        } else {
          centsEl.textContent = (cents > 0 ? '+' : '') + cents + ' cents';
          centsEl.className = 'text-[11px] font-bold text-amber-600';
        }
      }
      if (needleEl) {
        needleEl.style.left = (50 + clamped) + '%';
        needleEl.style.background = Math.abs(cents) <= 5 ? '#10B981' : '#F59E0B';
      }
    }
    micRaf = requestAnimationFrame(updateMicPitch);
  }

  function toggleMicTuner() {
    if (micRunning) { stopMicTuner(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert('Tu navegador no permite acceso al micrófono para el afinador en vivo.');
      return;
    }
    stopSustainTone();
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(function (stream) {
        var ctx = getCtx();
        micStream = stream;
        var source = ctx.createMediaStreamSource(stream);
        micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = 2048;
        source.connect(micAnalyser);
        micRunning = true;

        var btn = document.getElementById('tunerMicBtn');
        if (btn) {
          btn.innerHTML = '<i class="fa-solid fa-stop"></i><span>Detener afinador</span>';
          btn.classList.remove('bg-amber-600', 'hover:bg-amber-700');
          btn.classList.add('bg-emerald-600', 'hover:bg-emerald-700');
        }
        var meter = document.getElementById('tunerMeterWrap');
        if (meter) meter.classList.remove('hidden');
        updateMicPitch();
      })
      .catch(function () {
        alert('No se pudo activar el micrófono. Revisa los permisos del navegador.');
      });
  }

  function toggleRehearsalFocus() {
    var active = document.body.classList.toggle('rehearsal-focus-mode');
    var btn = document.getElementById('btnRehearsalFocus');
    if (btn) {
      btn.innerHTML = active
        ? '<i class="fa-solid fa-compress"></i><span>Salir de Modo Ensayo</span>'
        : '<i class="fa-solid fa-expand"></i><span>Modo Ensayo</span>';
    }
    var drawer = document.getElementById('metronomeDrawer');
    if (active && drawer && drawer.classList.contains('hidden')) {
      var metroBtn = document.getElementById('btnMetronomeDrawer');
      if (metroBtn && !metroBtn.classList.contains('hidden')) {
        drawer.classList.remove('hidden');
      }
    }
  }

  window.toggleRehearsalFocus = toggleRehearsalFocus;

  function init() {
    var presetSel = document.getElementById('tunerInstrumentSelect');
    if (presetSel) {
      presetSel.addEventListener('change', function () {
        renderPresetButtons(presetSel.value);
      });
      renderPresetButtons(presetSel.value || 'guitarra');
    }
    var stopBtn = document.getElementById('tunerStopToneBtn');
    if (stopBtn) stopBtn.addEventListener('click', stopSustainTone);

    var micBtn = document.getElementById('tunerMicBtn');
    if (micBtn) micBtn.addEventListener('click', toggleMicTuner);

    var focusBtn = document.getElementById('btnRehearsalFocus');
    if (focusBtn) focusBtn.addEventListener('click', toggleRehearsalFocus);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
