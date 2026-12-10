(function () {
  function safeIcons() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    } catch {
      // ignore icon errors
    }
  }

  const CYCLES = {
    anual: {
      title: 'Anual San Marcos (UNMSM)',
      badge: 'Preparación Integral · Mañana y Tarde',
      desc: 'Formación completa desde cero para postulantes a Medicina, Ingenierías, Derecho y Ciencias Sociales con simulacros semanales tipo DECO.',
      schedule: 'Lunes a Sábado · 8:00 a.m. – 1:30 p.m. / 3:00 p.m. – 8:00 p.m.',
      courses: ['Habilidad Verbal & Matemática', 'Álgebra, Geometría, Trigonometría', 'Física, Química y Biología', 'Historia, Geografía, Economía y Cívica']
    },
    uni: {
      title: 'Semestral UNI / Ingeniería',
      badge: 'Alto Nivel · Enfoque Ciencias Exactas',
      desc: 'Entrenamiento intensivo en Matemática y Ciencias con seminarios de problemas tipo examen de admisión UNI y Callao.',
      schedule: 'Lunes a Sábado · 8:00 a.m. – 2:00 p.m.',
      courses: ['Aritmética, Álgebra, Geometría y Trigonometría Avanzada', 'Física y Química UNI', 'Aptitud Académica y Humanidades']
    },
    repaso: {
      title: 'Repaso Intensivo',
      badge: 'Recta Final · Full Simulacros',
      desc: 'Maratones de resolución, bancos de preguntas recientes y seguimiento personalizado de puntaje por área.',
      schedule: 'Lunes a Sábado · Turno Mañana / Tarde',
      courses: ['Simulacros Semanales Cronometrados', 'Seminarios de Repaso por Área', 'Tutoría y Diagnóstico de Errores']
    },
    escolar: {
      title: 'Ciclo Escolar / Pre-Cadete',
      badge: 'Base Sólida · 3°, 4° y 5° Secundaria',
      desc: 'Reforzamiento escolar de alto rendimiento y preparación temprana para universidades nacionales, FF.AA. y PNP.',
      schedule: 'Lunes a Viernes · 3:30 p.m. – 7:30 p.m.',
      courses: ['Razonamiento Matemático y Verbal', 'Matemática y Ciencias Base', 'Cultura General y Preparación Física (Pre-Cadete)']
    }
  };

  function renderCycle(key) {
    const c = CYCLES[key] || CYCLES.anual;
    const box = document.getElementById('cycleDetailBox');
    if (!box) return;
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;margin-bottom:14px;">
        <div>
          <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:var(--crimson-soft);color:var(--crimson);font-size:12px;font-weight:700;margin-bottom:8px;">${c.badge}</span>
          <h3 style="margin:0;font-size:22px;">${c.title}</h3>
        </div>
        <a href="https://wa.me/51992507489?text=${encodeURIComponent('Hola MI LUCHA, deseo información del ciclo ' + c.title)}" target="_blank" rel="noopener" class="btn-cta">Consultar Vacantes</a>
      </div>
      <p style="margin:0 0 14px;color:var(--ink-muted);">${c.desc}</p>
      <p style="margin:0 0 14px;font-size:14px;"><strong>Horario:</strong> ${c.schedule}</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">
        ${c.courses.map((cr) => `<div style="padding:10px 12px;border-radius:12px;background:var(--arch-gray);font-size:13.5px;font-weight:600;">✓ ${cr}</div>`).join('')}
      </div>
    `;
  }

  document.querySelectorAll('.cycle-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cycle-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderCycle(btn.dataset.cycle);
    });
  });

  function updateSimulator() {
    const careerSel = document.getElementById('simCareer');
    const slider = document.getElementById('simScore');
    const out = document.getElementById('simResult');
    if (!careerSel || !slider || !out) return;

    const target = Number(careerSel.value);
    const current = Number(slider.value);
    document.getElementById('simCurrentLabel').textContent = `${current} pts`;
    const gap = Math.max(0, target - current);
    const plan = gap === 0
      ? '¡Ya superas el puntaje referencial! Recomendado: Repaso Intensivo.'
      : gap <= 250
        ? 'Brecha corta: Recomendado Ciclo Repaso Intensivo + Simulacros DECO.'
        : 'Base integral: Recomendado Ciclo Anual San Marcos o Semestral UNI.';

    out.innerHTML = `
      <div class="mono" style="font-size:13px;color:#a1a1aa;margin-bottom:6px;">META REFERENCIAL: ${target} PTS</div>
      <div style="font-size:32px;font-weight:800;color:${gap === 0 ? '#34d399' : '#fbbf24'};margin-bottom:8px;">
        ${gap === 0 ? '¡Objetivo Alcanzado!' : `Te faltan ${gap} pts`}
      </div>
      <p style="margin:0;font-size:14.5px;color:#e4e4e7;">${plan}</p>
    `;
  }

  const careerSel = document.getElementById('simCareer');
  const slider = document.getElementById('simScore');
  if (careerSel) careerSel.addEventListener('change', updateSimulator);
  if (slider) slider.addEventListener('input', updateSimulator);

  renderCycle('anual');
  updateSimulator();
  safeIcons();
})();
