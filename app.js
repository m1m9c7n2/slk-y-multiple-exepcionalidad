/* ==========================================================================
   MENTES DIVERSAS, REALIDADES EXPANDIDAS - Lógica Interactiva (app.js)
   - Barra de navegación adaptativa (.hero-stage / .is-scrolled) y menú móvil accesible
   - Zoom y parallax suave ligado al scroll en el Hero y subpáginas (GPU + rAF)
   - Pestañas WAI-ARIA reutilizables con teclado y deep-linking (?tab=, ?informe=)
   - Checklists de Ajustes Razonables con persistencia localStorage, reinicio e impresión
   - Filtro en tiempo real de la Matriz Comparativa 3e (14 dimensiones)
   - Lightbox modal con focus trap y restauración de foco
   - Fachadas YouTube unificadas con fallback de miniatura en JS
   - Explorador de bibliografía científica (16 categorías / 91 fuentes) con ?cat=
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const urlParams = new URLSearchParams(window.location.search);

  /* ------------------------------------------------------------------------
     1. BARRA DE NAVEGACIÓN (.hero-stage / .is-scrolled) Y MENÚ MÓVIL
     ------------------------------------------------------------------------ */
  const portalNavbar = document.getElementById('portal-navbar');
  const hamburgerBtn = document.getElementById('hamburger-btn');
  const portalNavLinks = document.getElementById('portal-nav-links');

  function updateNavbarVisibility() {
    if (!portalNavbar) return;
    if (portalNavbar.classList.contains('subpage-navbar')) {
      portalNavbar.classList.add('is-scrolled');
      return;
    }
    portalNavbar.classList.toggle('is-scrolled', window.scrollY > 48);
  }

  window.addEventListener('scroll', updateNavbarVisibility, { passive: true });
  updateNavbarVisibility();

  function closeMobileNav(restoreFocus = false) {
    if (!portalNavLinks || !portalNavLinks.classList.contains('nav-open')) return;
    portalNavLinks.classList.remove('nav-open');
    if (hamburgerBtn) {
      hamburgerBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus) {
        hamburgerBtn.focus();
      }
    }
  }

  if (hamburgerBtn && portalNavLinks) {
    hamburgerBtn.addEventListener('click', () => {
      const expanded = portalNavLinks.classList.toggle('nav-open');
      hamburgerBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    });

    portalNavLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => closeMobileNav(false));
    });

    document.addEventListener('click', (e) => {
      if (
        portalNavLinks.classList.contains('nav-open') &&
        portalNavbar &&
        !portalNavbar.contains(e.target)
      ) {
        closeMobileNav(false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     1B. HERO PRINCIPAL Y CABECERAS DE SUBPÁGINAS: ZOOM Y PARALLAX AL SCROLLEAR
         Controlado por requestAnimationFrame y variables CSS (.hero-stage / .subpage-hero)
     ------------------------------------------------------------------------ */
  const heroStage = document.querySelector('.hero-stage, .subpage-hero');

  if (heroStage) {
    let heroRafId = null;

    function resetHeroScrollMotion() {
      heroStage.style.setProperty('--hero-scroll-scale', '1');
      heroStage.style.setProperty('--hero-scroll-y', '0px');
    }

    function updateHeroScrollMotion() {
      heroRafId = null;
      if (reducedMotion.matches) {
        resetHeroScrollMotion();
        return;
      }

      const heroHeight = heroStage.offsetHeight || window.innerHeight || 1;
      const scrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
      const progress = Math.min(1, Math.max(0, scrollY / heroHeight));

      const scale = 1 + progress * 0.12;
      const maxShift = Math.min(44, heroHeight * 0.05);
      const translateY = progress * maxShift;

      heroStage.style.setProperty('--hero-scroll-scale', scale.toFixed(4));
      heroStage.style.setProperty('--hero-scroll-y', `${translateY.toFixed(2)}px`);
    }

    function requestHeroMotionFrame() {
      if (reducedMotion.matches) {
        resetHeroScrollMotion();
        return;
      }
      if (heroRafId === null) {
        heroRafId = window.requestAnimationFrame(updateHeroScrollMotion);
      }
    }

    window.addEventListener('scroll', requestHeroMotionFrame, { passive: true });
    window.addEventListener('resize', requestHeroMotionFrame, { passive: true });

    if (typeof reducedMotion.addEventListener === 'function') {
      reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) {
          if (heroRafId !== null) {
            window.cancelAnimationFrame(heroRafId);
            heroRafId = null;
          }
          resetHeroScrollMotion();
        } else {
          requestHeroMotionFrame();
        }
      });
    }

    updateHeroScrollMotion();
  }

  /* ------------------------------------------------------------------------
     2. PESTAÑAS WAI-ARIA REUTILIZABLES (GUÍAS POR ROL E INFORMES SLK)
        Deep-linking por parámetros URL (?tab=, ?informe=) y teclado completo
     ------------------------------------------------------------------------ */
  function initAccessibleTabs({
    tabSelector,
    panelSelector,
    targetAttr,
    panelIdPrefix = '',
    urlParam,
    scrollContainerId
  }) {
    const tabs = Array.from(document.querySelectorAll(tabSelector));
    const panels = Array.from(document.querySelectorAll(panelSelector));

    if (tabs.length === 0 || panels.length === 0) {
      return null;
    }

    function activate(targetValue, { moveFocus = false, shouldScroll = false } = {}) {
      const matchedTab = tabs.find((tab) => tab.getAttribute(targetAttr) === targetValue);
      if (!matchedTab) return false;

      tabs.forEach((tab) => {
        const isSelected = tab === matchedTab;
        tab.classList.toggle('active', isSelected);
        tab.setAttribute('aria-selected', isSelected ? 'true' : 'false');
        tab.setAttribute('tabindex', isSelected ? '0' : '-1');
      });

      const expectedPanelId = `${panelIdPrefix}${targetValue}`;
      panels.forEach((panel) => {
        const isMatch = panel.id === expectedPanelId;
        panel.classList.toggle('active', isMatch);
        panel.hidden = !isMatch;
      });

      if (moveFocus) {
        matchedTab.focus();
      }

      if (shouldScroll && scrollContainerId) {
        const containerEl = document.getElementById(scrollContainerId);
        if (containerEl) {
          containerEl.scrollIntoView({
            behavior: reducedMotion.matches ? 'auto' : 'smooth',
            block: 'start'
          });
        }
      }

      return true;
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => {
        const targetValue = tab.getAttribute(targetAttr);
        if (targetValue) {
          activate(targetValue);
        }
      });

      tab.addEventListener('keydown', (e) => {
        let nextIndex = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          nextIndex = (index + 1) % tabs.length;
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          nextIndex = (index - 1 + tabs.length) % tabs.length;
        } else if (e.key === 'Home') {
          nextIndex = 0;
        } else if (e.key === 'End') {
          nextIndex = tabs.length - 1;
        }

        if (nextIndex !== null) {
          e.preventDefault();
          const targetValue = tabs[nextIndex].getAttribute(targetAttr);
          if (targetValue) {
            activate(targetValue, { moveFocus: true });
          }
        }
      });
    });

    if (urlParam) {
      const requestedTarget = urlParams.get(urlParam);
      if (requestedTarget) {
        activate(requestedTarget, { shouldScroll: true });
      }
    }

    return { activate };
  }

  initAccessibleTabs({
    tabSelector: '.tools-tab-btn',
    panelSelector: '.tools-panel',
    targetAttr: 'data-tools-target',
    panelIdPrefix: '',
    urlParam: 'tab',
    scrollContainerId: 'guias-practicas'
  });

  initAccessibleTabs({
    tabSelector: '.report-tab-btn',
    panelSelector: '.report-panel',
    targetAttr: 'data-report-target',
    panelIdPrefix: 'report-',
    urlParam: 'informe',
    scrollContainerId: 'informes-slk'
  });

  /* ------------------------------------------------------------------------
     3. BUSCADOR EN TIEMPO REAL PARA LA TABLA COMPARATIVA 3e (14 DIMENSIONES)
     ------------------------------------------------------------------------ */
  const search3eInput = document.getElementById('search-3e-table');
  const table3eRows = document.querySelectorAll('#table-3e-comparative tbody tr');

  if (search3eInput && table3eRows.length > 0) {
    search3eInput.addEventListener('input', () => {
      const query = search3eInput.value.trim().toLowerCase();
      table3eRows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        row.hidden = !text.includes(query);
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. CHECKLISTS DE AJUSTES RAZONABLES (PERSISTENCIA, REINICIO E IMPRESIÓN)
     ------------------------------------------------------------------------ */
  const CHECKLIST_STORAGE_KEY = 'md_ajustes_checklists_v1';
  const checklistInputs = Array.from(
    document.querySelectorAll('input[type="checkbox"][data-check-id]')
  );
  const checklistStatusEl = document.getElementById('checklist-status');
  const checklistResetBtn = document.getElementById('checklist-reset-btn');
  const checklistPrintBtn = document.getElementById('checklist-print-btn');

  if (checklistInputs.length > 0) {
    function loadChecklistState() {
      try {
        const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
      } catch (_err) {
        return {};
      }
    }

    function saveChecklistState() {
      const state = {};
      checklistInputs.forEach((input) => {
        const id = input.getAttribute('data-check-id');
        if (id) {
          state[id] = input.checked;
        }
      });
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(state));
      } catch (_err) {
        // Modo privado estricto o almacenamiento no disponible
      }
    }

    function updateChecklistStatus(customSuffix) {
      if (!checklistStatusEl) return;
      const checkedCount = checklistInputs.filter((input) => input.checked).length;
      const total = checklistInputs.length;
      const suffix =
        customSuffix || '(guardado automático en este navegador)';
      checklistStatusEl.textContent = `${checkedCount} de ${total} apoyos seleccionados ${suffix}`;
    }

    const savedState = loadChecklistState();
    checklistInputs.forEach((input) => {
      const id = input.getAttribute('data-check-id');
      if (id && typeof savedState[id] === 'boolean') {
        input.checked = savedState[id];
      }

      input.addEventListener('change', () => {
        saveChecklistState();
        updateChecklistStatus();
      });
    });

    updateChecklistStatus();

    if (checklistResetBtn) {
      checklistResetBtn.addEventListener('click', () => {
        checklistInputs.forEach((input) => {
          input.checked = false;
        });
        try {
          window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
        } catch (_err) {
          // Modo privado estricto o almacenamiento no disponible
        }
        updateChecklistStatus('(selección reiniciada)');
      });
    }

    if (checklistPrintBtn) {
      checklistPrintBtn.addEventListener('click', () => {
        window.print();
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. LIGHTBOX MODAL CON FOCUS TRAP Y RESTAURACIÓN DE FOCO
     ------------------------------------------------------------------------ */
  const lightboxModal = document.getElementById('lightbox-modal');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxClose = document.getElementById('lightbox-close');
  const lightboxTriggers = document.querySelectorAll('[data-lightbox]');
  let lastLightboxTrigger = null;

  function getLightboxFocusables() {
    if (!lightboxModal) return [];
    return Array.from(
      lightboxModal.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => !el.disabled && el.offsetParent !== null);
  }

  function openLightbox(src, alt, triggerEl) {
    if (!lightboxModal || !lightboxImg) return;
    lastLightboxTrigger = triggerEl || document.activeElement;
    lightboxImg.src = src;
    lightboxImg.alt = alt || 'Infografía ampliada';
    lightboxModal.classList.add('is-open');
    lightboxModal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (lightboxClose) {
      lightboxClose.focus();
    }
  }

  function closeLightbox() {
    if (!lightboxModal || !lightboxModal.classList.contains('is-open')) return;
    lightboxModal.classList.remove('is-open');
    lightboxModal.setAttribute('aria-hidden', 'true');
    if (lightboxImg) {
      lightboxImg.removeAttribute('src');
      lightboxImg.alt = '';
    }
    document.body.style.overflow = '';
    if (lastLightboxTrigger && typeof lastLightboxTrigger.focus === 'function') {
      lastLightboxTrigger.focus();
    }
    lastLightboxTrigger = null;
  }

  lightboxTriggers.forEach((img) => {
    img.addEventListener('click', () => {
      openLightbox(img.src, img.alt, img);
    });
    img.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(img.src, img.alt, img);
      }
    });
  });

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }

  if (lightboxModal) {
    lightboxModal.addEventListener('click', (e) => {
      if (e.target === lightboxModal) {
        closeLightbox();
      }
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (lightboxModal && lightboxModal.classList.contains('is-open')) {
        closeLightbox();
      } else if (portalNavLinks && portalNavLinks.classList.contains('nav-open')) {
        closeMobileNav(true);
      }
      return;
    }

    if (e.key === 'Tab' && lightboxModal && lightboxModal.classList.contains('is-open')) {
      const focusables = getLightboxFocusables();
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = focusables[0];
      const lastEl = focusables[focusables.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === firstEl || !lightboxModal.contains(document.activeElement)) {
          e.preventDefault();
          lastEl.focus();
        }
      } else if (document.activeElement === lastEl || !lightboxModal.contains(document.activeElement)) {
        e.preventDefault();
        firstEl.focus();
      }
    }
  });

  /* ------------------------------------------------------------------------
     6. FACHADAS YOUTUBE UNIFICADAS (FALLBACK DE MINIATURA EN JS, SIN ONERROR)
     ------------------------------------------------------------------------ */
  const ytFacades = document.querySelectorAll('.yt-smart-Facade');
  const isHttpProtocol =
    window.location.protocol === 'http:' || window.location.protocol === 'https:';

  ytFacades.forEach((facade) => {
    const videoId = facade.getAttribute('data-yt-id');
    const videoTitle = facade.getAttribute('data-yt-title') || 'Video explicativo';
    const badgeEl = facade.querySelector('.yt-play-badge');
    const posterImg = facade.querySelector('img.yt-poster');

    if (posterImg) {
      const applyFallback = () => {
        const fallback = posterImg.getAttribute('data-fallback-poster');
        if (fallback && posterImg.getAttribute('src') !== fallback) {
          posterImg.src = fallback;
        }
      };
      posterImg.addEventListener('error', applyFallback, { once: true });
      if (posterImg.complete && posterImg.naturalWidth === 0) {
        applyFallback();
      }
    }

    if (badgeEl && !isHttpProtocol) {
      badgeEl.textContent = '▶ Abrir y reproducir en YouTube ↗';
    }

    function activateVideo() {
      if (!videoId) return;
      if (isHttpProtocol) {
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
        iframe.title = videoTitle;
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        iframe.setAttribute(
          'allow',
          'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
        );
        iframe.allowFullscreen = true;
        iframe.tabIndex = 0;
        facade.innerHTML = '';
        facade.appendChild(iframe);
        iframe.focus();
      } else {
        window.open(
          `https://www.youtube.com/watch?v=${videoId}`,
          '_blank',
          'noopener,noreferrer'
        );
      }
    }

    facade.addEventListener('click', activateVideo);
    facade.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activateVideo();
      }
    });
  });

  /* ------------------------------------------------------------------------
     7. EXPLORADOR DE BIBLIOGRAFÍA CIENTÍFICA (16 CATEGORÍAS / 91 FUENTES)
        Deep-linking por ?cat=<id> y filtrado exclusivo por [data-biblio-filter]
     ------------------------------------------------------------------------ */
  const biblioData = [
    {
      id: '2e-3e',
      category: 'Doble y Múltiple Excepcionalidad (2e / 3e)',
      items: [
        { ref: 'Foley Nicpon, M. et al. (2011). Investigación empírica de la doble excepcionalidad: ¿Dónde hemos estado y hacia dónde vamos? Gifted Child Quarterly, 56(4), 215–230.', desc: 'Revisión de 20 años de literatura empírica sobre doble excepcionalidad (2e). DOI: 10.1177/0016986212466365', url: 'https://doi.org/10.1177/0016986212466365' },
        { ref: 'Baum, S. M., Schader, R. M. & Owen, S. V. (2017). To Be Gifted and Learning Disabled: Strength-Based Strategies for Helping Twice-Exceptional Students. Prufrock Press.', desc: 'Estrategias pedagógicas basadas en fortalezas para estudiantes 2e con TEA/TDAH.', url: 'https://www.corwin.com/books/twice-exceptional-special-pops-226616' },
        { ref: 'Rizzo, L. y col. (2025). Estudiantes dos veces excepcionales: una revisión sistemática para delinear perfiles cognitivos y necesidades educativas. Frontiers in Education, 10, 1696805.', desc: 'Confirma el patrón de baja velocidad de procesamiento en estudiantes 2e.', url: 'https://www.frontiersin.org/journals/education/articles/10.3389/feduc.2025.1696805/full' },
        { ref: 'Assouline, S. G., Nicpon, M. F. & Huber, H. J. (2006). El impacto de las vulnerabilidades y fortalezas en las experiencias académicas de estudiantes doblemente excepcionales. Professional School Counseling, 10(1), 14–24.', desc: 'Define las vulnerabilidades y fortalezas del perfil doblemente excepcional.', url: 'https://doi.org/10.5330/prsc.10.1.y0677616t5j15511' },
        { ref: 'Foley Nicpon, M. (2016). El desarrollo social y emocional de niños dos veces excepcionales. En M. Neihart et al. (Eds.), El desarrollo social y emocional de los niños superdotados.', desc: 'Revisión integral del desarrollo socioemocional de niños 2e.', url: 'https://scholar.google.com/scholar?q=Foley+Nicpon+2016+twice+exceptional' },
        { ref: 'Foley Nicpon, M. y Kim, H. (2018). Identificación y prestación de servicios basados en evidencia para niños dos veces excepcionales.', desc: 'Guía para identificación e intervención basada en evidencia en 2e.', url: 'https://scholar.google.com/scholar?q=Foley+Nicpon+Kim+2018+twice+exceptional' }
      ]
    },
    {
      id: 'tea-dsm5',
      category: 'TEA Nivel 1 según DSM-5',
      items: [
        { ref: 'Asociación Estadounidense de Psiquiatría (2013/2022). Manual diagnóstico y estadístico de los trastornos mentales (5ª ed., texto rev. DSM-5-TR).', desc: 'Fuente primaria de criterios DSM-5 y niveles de severidad en el Espectro Autista.', url: 'https://www.autismspeaks.org/autism-diagnostic-criteria-dsm-5' },
        { ref: 'Organización Mundial de la Salud (OMS) (2023). Autismo: hoja informativa.', desc: 'Definición epidemiológica global del TEA (1 en 127 personas).', url: 'https://www.who.int/news-room/fact-sheets/detail/autism-spectrum-disorders' },
        { ref: 'CDC (2025). Pruebas clínicas y diagnóstico del trastorno del espectro autista: niveles del DSM-5.', desc: 'Descripción operativa de niveles de severidad y necesidades de apoyo.', url: 'https://www.cdc.gov/autism/hcp/diagnosis/index.html' },
        { ref: 'Rosen, N. E., Lord, C. & Volkmar, F. R. (2021). The Diagnosis of Autism: From Kanner to DSM-III to DSM-5 and Beyond. Journal of Autism and Developmental Disorders, 51, 4253–4270.', desc: 'Revisión histórica; contextualiza el ex-Síndrome de Asperger como TEA Nivel 1.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8531066' },
        { ref: 'Barahona-Corrêa, J. B. & Filipe, C. N. (2016). Una historia concisa del síndrome de Asperger. Frontiers in Psychology, 6, 2024.', desc: 'Historia del Síndrome de Asperger y su transición a TEA Nivel 1.', url: 'https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2015.02024/full' },
        { ref: 'Lee, P. F. y cols. (2015). Abordaje del trastorno del espectro autista: utilizando los nuevos criterios diagnósticos del DSM-V. Pediatría y Neonatology, 56(6), 383–390.', desc: 'Guía clínica operativa para aplicar criterios DSM-5.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4430056' }
      ]
    },
    {
      id: 'tdah-dsm5',
      category: 'TDAH según DSM-5',
      items: [
        { ref: 'Asociación Estadounidense de Psiquiatría (2013/2022). DSM-5 — Trastorno por Déficit de Atención/Hiperactividad.', desc: 'Criterios diagnósticos oficiales y presentaciones clínicas.', url: 'https://www.ncbi.nlm.nih.gov/books/NBK519712/table/ch3.t3/' },
        { ref: 'Epstein, J. N. & Loren, R. E. A. (2013). Cambios en la definición del TDAH en el DSM-5: sutiles pero importantes. Neuropsychiatry, 3(5), 455–458.', desc: 'Analiza los cambios clave entre DSM-IV y DSM-5. DOI: 10.2217/npy.13.59', url: 'https://doi.org/10.2217/npy.13.59' },
        { ref: 'NIMH. Trastorno por déficit de atención e hiperactividad (TDAH).', desc: 'Descripción oficial del Instituto Nacional de Salud Mental.', url: 'https://www.nimh.nih.gov/health/topics/attention-deficit-hyperactivity-disorder-adhd' },
        { ref: 'Ayano, G., Yohannes, K. y Abraham, L. (2023). La prevalencia global del trastorno por déficit de atención con hiperactividad en niños y adolescentes. Journal of Affective Disorders, 345, 1038–1047.', desc: 'Prevalencia global aproximada del 8% en niños y adolescentes.', url: 'https://pubmed.ncbi.nlm.nih.gov/37495084' },
        { ref: 'Popit, S. et al. (2024). Prevalencia del TDAH: una revisión sistemática y metaanálisis. European Psychiatry.', desc: 'Revisión sistemática sobre prevalencia de TDAH en adultos.', url: 'https://www.cambridge.org/core/journals/european-psychiatry/article/prevalence-of-attentiondeficit-hyperactivity-disorder-adhd-systematic-review-and-metaanalysis/CBC560705C72C55848087632C13DBD37' }
      ]
    },
    {
      id: 'aacc-dabrowski',
      category: 'Altas Capacidades: Asincronía y Modelo de Dabrowski',
      items: [
        { ref: 'Grupo Columbus (1991). Superdotación: la visión desde dentro.', desc: 'Definición canónica de altas capacidades como "desarrollo asíncrono".', url: 'https://www.davidsongifted.org/gifted-blog/giftedness-the-view-from-within' },
        { ref: 'Silverman, L. K. (2023). ¡Todavía dotado después de todos estos años!', desc: 'Reflexión actualizada sobre desarrollo asíncrono y sobreexcitabilidades.', url: 'https://www.bvgt.org/wp-content/uploads/2023/04/Still-Gifted-After-All-These-Years.pdf' },
        { ref: 'Renzulli, J. S. y Reis, S. M. (2018). La concepción de los tres anillos de la superdotación.', desc: 'Modelo de los tres anillos: capacidad superior, creatividad y compromiso con la tarea.', url: 'https://gifted.uconn.edu/schoolwide-enrichment-model/tres-ring_conception_of_giftedness' },
        { ref: 'Terman, L. M. (1925). Estudios genéticos del genio. Stanford University Press.', desc: 'Estudio longitudinal pionero sobre altas capacidades.', url: 'https://scholar.google.com/scholar?q=Terman+1925+Genetic+Studies+of+Genius' },
        { ref: 'Mendaglio, S. (Ed.) (2008). La teoría de la desintegración positiva de Dabrowski. Great Potential Press.', desc: 'Compilación de referencia sobre la Teoría de la Desintegración Positiva.', url: 'https://scholar.google.com/scholar?q=Mendaglio+2008+Dabrowski' },
        { ref: 'Lind, S. (2000). Overexcitability and the Highly Gifted Child. Davidson Institute.', desc: 'Las cinco sobreexcitabilidades aplicadas a la infancia y adolescencia.', url: 'https://www.davidsongifted.org/gifted-blog/overexcitability-and-the-highly-gifted-child' },
        { ref: 'Silverman, L. K. — Gifted Development Center.', desc: 'Centro fundado por Linda Silverman; recursos sobre aprendizaje visual-espacial y 2e.', url: 'https://gifteddevelopment.org' }
      ]
    },
    {
      id: 'comorb-tea-tdah',
      category: 'Comorbilidad TEA + TDAH (AuDHD)',
      items: [
        { ref: 'Rong, Y. y col. (2021). Prevalencia del TDAH en el TEA: una revisión sistemática y un metanálisis. Research in Autism Spectrum Disorders, 151, 101859.', desc: 'Prevalencia de TDAH en personas con TEA ≈ 38,5%.', url: 'https://www.sciencedirect.com/science/article/abs/pii/S1750946721000349' },
        { ref: 'Al Ghamdi, K. y col. (2024). Comorbilidad entre TDAH y TEA: una revisión.', desc: 'Confirma prevalencia entre 50% y 70% según metaanálisis clínicos recientes.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10983102' },
        { ref: 'Canals, J. et al. (2024). Prevalencia de comorbilidad de autismo y TDAH en una muestra de población general. Autism Research.', desc: 'Estudio poblacional: 32,8% de niños con TEA presentan TDAH concomitante.', url: 'https://onlinelibrary.wiley.com/doi/full/10.1002/aur.3146' },
        { ref: 'Ramtekkar, U. P. (2017). Cambios en el DSM-5 en el TDAH y el TEA: Implicaciones para la comorbilidad.', desc: 'Documenta la eliminación del criterio de exclusión mutua, permitiendo el diagnóstico dual TEA + TDAH.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5575584' },
        { ref: 'Petruzzelli, M. G. et al. (2025). Una actualización sobre la comorbilidad del TDAH y el TEA. Expert Review of Neurotherapeutics.', desc: 'Actualización neurobiológica y clínica reciente.', url: 'https://www.tandfonline.com/doi/full/10.1080/14737175.2025.2599856' }
      ]
    },
    {
      id: 'comorb-aacc-tea',
      category: 'Comorbilidad Altas Capacidades + TEA',
      items: [
        { ref: 'Boschi, A. et al. (2016). From High Intellectual Potential to Asperger Syndrome: Evidence of a Single Dynamic Entity.', desc: 'Analiza el solapamiento entre alto potencial intelectual y Asperger / TEA Nivel 1.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5071629' },
        { ref: 'Burger-Veltmeijer, A. E. J. & Houtveen, A. M. (2011). The co-occurrence of intellectual giftedness and Autism Spectrum Disorders. High Ability Studies, 21(2), 155–170.', desc: 'Sistematiza la dificultad del diagnóstico diferencial entre AACC y TEA.', url: 'https://doi.org/10.1080/13598139.2010.525340' },
        { ref: 'Assouline, S. G., Foley Nicpon, M. y Doobay, A. (2009). Perfil de estudiantes con síndrome de Asperger y altas capacidades: análisis comparativo. Gifted Child Quarterly, 53(2), 89–105.', desc: 'Estudio psicométrico comparativo entre superdotación, TEA y comorbilidad.', url: 'https://doi.org/10.1177/0016986208330565' }
      ]
    },
    {
      id: 'comorb-aacc-tdah',
      category: 'Comorbilidad Altas Capacidades + TDAH',
      items: [
        { ref: 'François-Sévigny, J. et al. (2022). Diferencias en las percepciones de padres y profesores sobre el comportamiento de niños superdotados.', desc: 'Analiza conductas de alta capacidad que se confunden con TDAH y viceversa. (Enlace a portada de PubMed Central; buscar por autor y título).', url: 'https://pmc.ncbi.nlm.nih.gov', isPortalRoot: true },
        { ref: 'Bailey, S. (2011). Una exploración de la relación entre la superdotación y el diagnóstico de TDAH.', desc: 'Solapamiento conductual y criterios para el diagnóstico dual. (Enlace a portada de Davidson Institute; buscar por autor y título).', url: 'https://www.davidsongifted.org', isPortalRoot: true },
        { ref: 'Child Mind Institute (2025). Niños doblemente excepcionales: superdotados y con dificultades.', desc: 'Explica el enmascaramiento bidireccional entre alta capacidad y TDAH.', url: 'https://childmind.org/article/twice-exceptional-kids-both-gifted-and-challenged' }
      ]
    },
    {
      id: 'rias',
      category: 'RIAS (Escalas de Evaluación Intelectual de Reynolds)',
      items: [
        { ref: 'Reynolds, C. R. y Kamphaus, R. W. (2003/2015). Manual Profesional RIAS/RIAS-2. PAR, Inc.', desc: 'Manual oficial; describe los subtests de razonamiento verbal y conceptual sin sesgo de velocidad motora.', url: 'https://www.parinc.com/products/RIAS-2-NU' },
        { ref: 'Reynolds, C. R. (2012). Las escalas de evaluación intelectual de Reynolds y el RIST. En Evaluación intelectual contemporánea (3.ª ed.). Guilford Press.', desc: 'Propiedades psicométricas con consistencia interna > .90.', url: 'https://psycnet.apa.org/record/2012-09043-016' },
        { ref: 'Edwards, O. W. y Paulin, R. V. (2007). Reevaluación de la RIAS: una revisión. Journal of Psychoeducational Assessment, 25(3), 284–294.', desc: 'Validación independiente de las escalas RIAS.', url: 'https://eric.ed.gov/?id=EJ803254' },
        { ref: 'McNicholas, P. J. y cols. (2017). Una revisión del RIAS-2. Journal of Psychoeducational Assessment.', desc: 'Revisión técnica de las cuatro subpruebas principales del RIAS-2.', url: 'https://eric.ed.gov/?id=EJ1139968' },
        { ref: 'Rozek, C. J. (2024). La validez de constructo del RIAS-2. Eastern Illinois University.', desc: 'Validez de constructo con fuerte validez convergente respecto a WASI-II.', url: 'https://thekeep.eiu.edu/theses/5024' },
        { ref: 'NIH / NINDS Common Data Elements. RIAS-2 — Informe CDE.', desc: 'Ficha técnica oficial NIH con consistencia interna superior a .90.', url: 'https://cde-fe.ninds.nih.gov/ninds/noc-report/F3103' }
      ]
    },
    {
      id: 'sdmt',
      category: 'SDMT (Prueba de Modalidades de Dígitos y Símbolos)',
      items: [
        { ref: 'Smith, A. (1982). Prueba de Modalidades de Dígitos y Símbolos (SDMT). Manual (Revisado). Western Psychological Services.', desc: 'Manual original del SDMT para evaluar velocidad de procesamiento y sustitución visomotora/oral.', url: 'https://eprovide.mapi-trust.org/instruments/symbol-digit-modalities-test' },
        { ref: 'Sheridan, L. K. et al. (2006). Normative SDMT performance in a nationally representative sample. The Clinical Neuropsychologist, 21(1), 23–35.', desc: 'Datos normativos poblacionales del SDMT.', url: 'https://academic.oup.com/acn/article-abstract/21/1/23/2776' },
        { ref: 'Benedict, R. H. B. et al. (2017). Validez del SDMT como medida de rendimiento cognitivo. Multiple Sclerosis Journal, 23(5), 721–733.', desc: 'Confirma la sensibilidad del SDMT a la velocidad de procesamiento y fatiga cognitiva.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5405816' },
        { ref: 'Kiely, K. M. et al. (2014). El SDMT: datos normativos de una gran muestra australiana representativa a nivel nacional.', desc: 'Normas poblacionales a gran escala para el SDMT.', url: 'https://digitalcollections.anu.edu.au/bitstreams/86926e55-1503-43fd-b621-05b4969855b4/download' },
        { ref: 'Strober, L. B. (2020). Datos normativos del SDMT – Versión oral. Multiple Sclerosis and Related Disorders, 46, 102514.', desc: 'Datos normativos de la versión oral sin componente grafomotor.', url: 'https://www.sciencedirect.com/science/article/pii/S2211034820302303' },
        { ref: 'Ryan, J. y col. (2020). Datos normativos para el SDMT en personas mayores que viven en comunidades.', desc: 'Normas de referencia adicionales.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7504980' }
      ]
    },
    {
      id: 'discrepancia',
      category: 'Patrón Discrepancial: Alto CI / Baja Velocidad de Procesamiento',
      items: [
        { ref: 'Silverman, L. K. — Gifted Development Center. Noticias importantes para niños superdotados evaluados en el WISC-V.', desc: 'Documenta las marcadas caídas en Velocidad de Procesamiento en niños y jóvenes 2e.', url: 'https://gifteddevelopment.org/newsletter/newsofwisc-v' },
        { ref: 'Lovett, B. J. y Lewandowski, L. J. (2026). Uso del WISC-V para la identificación de superdotados y dos veces excepcionales. SAGE Open.', desc: 'Analiza cómo la baja velocidad de procesamiento deprime artificialmente el CI Total en perfiles 2e.', url: 'https://journals.sagepub.com/doi/10.1177/21582440261426072' },
        { ref: 'Warne, R. T. (2021). Una discrepancia entre la velocidad de procesamiento y el razonamiento verbal en una gran muestra longitudinal. medRxiv.', desc: 'Documenta el espectro de discrepancia cognitiva que define el perfil 2e.', url: 'https://www.medrxiv.org/content/10.1101/2021.11.02.21265802v1.full.pdf' },
        { ref: 'Davidson Academy. Comprender el desarrollo asincrónico en estudiantes superdotados.', desc: 'Explicación aplicada del desarrollo asíncrono.', url: 'https://www.davidsonacademy.unr.edu/blog/understanding-asynchronous-development-in-gifted-students' }
      ]
    },
    {
      id: 'slk-clinica',
      category: 'Síndrome de Landau-Kleffner (SLK / LKS)',
      items: [
        { ref: 'Muzio, M. R. et al. (2023). Síndrome de Landau-Kleffner. StatPearls, NCBI Bookshelf.', desc: 'Revisión clínica integral del Síndrome de Landau-Kleffner.', url: 'https://www.ncbi.nlm.nih.gov/books/NBK547745' },
        { ref: 'Pearl, P. L. y col. (2001). El síndrome de Landau-Kleffner.', desc: 'Revisión clínica del LKS como afasia epiléptica adquirida.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC320814' },
        { ref: 'Mikati, M. A. & Shamseddine, A. N. (2005). Manejo del síndrome de Landau-Kleffner. Journal of Child Neurology, 20(5), 412–422.', desc: 'Estrategias de manejo farmacológico, fonoaudiológico y neuropsicológico del LKS.', url: 'https://pubmed.ncbi.nlm.nih.gov/16356025' },
        { ref: 'Morrell, F. y col. (1995). Síndrome de Landau-Kleffner: Tratamiento con transección subpial múltiple. Brain, 118(6), 1529–1546.', desc: 'Abordaje quirúrgico en casos de LKS refractario.', url: 'https://pubmed.ncbi.nlm.nih.gov/8595482' },
        { ref: 'Mouridsen, S. E. (1995). El síndrome de Landau-Kleffner: una revisión. European Child & Adolescent Psychiatry, 4(4), 223–228.', desc: 'Evolución clínica, pronóstico a largo plazo y hallazgos en el EEG.', url: 'https://pubmed.ncbi.nlm.nih.gov/8608387' },
        { ref: 'Jeste, S. S. y Tuchman, R. (2015). Trastorno del espectro autista y epilepsia: ¿dos caras de la misma moneda?', desc: 'Diferencia la regresión autística temprana de la regresión afásica del LKS.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4648708' },
        { ref: 'Murugesan, B. G. y cols. (2020). Diagnóstico diferencial del síndrome de Landau-Kleffner versus el trastorno del espectro autista.', desc: 'Pautas de diagnóstico diferencial entre LKS y TEA.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7445094' },
        { ref: 'Stefanatos, G. A. (2011). Changing perspectives on Landau-Kleffner syndrome. The Clinical Neuropsychologist, 25(6), 963–988.', desc: 'Perspectivas neuropsicológicas sobre el procesamiento auditivo y las secuelas del SLK.', url: 'https://doi.org/10.1080/13854046.2011.614779' },
        { ref: 'Deonna, T., & Roulet-Perez, E. (2010). Early-onset acquired epileptic aphasia (Landau–Kleffner syndrome, LKS) and regressive autistic disorders with epileptic EEG abnormalities. Brain and Development, 32(9), 746–752.', desc: 'Intersección entre afasia epiléptica adquirida y regresiones del desarrollo.', url: 'https://doi.org/10.1016/j.braindev.2010.06.011' },
        { ref: 'Nickels, K., & Wirrell, E. (2008). Electrical status epilepticus in sleep. Seminars in Pediatric Neurology, 15(2), 50–60.', desc: 'Análisis del estado epiléptico eléctrico durante el sueño lento (ESES / CSWS).', url: 'https://doi.org/10.1016/j.spen.2008.03.002' }
      ]
    },
    {
      id: 'doodling-multisensorial',
      category: 'Dibujo (Doodling), Memoria de Trabajo y Aprendizaje Multisensorial en SLK',
      items: [
        { ref: 'Andrade, J. (2010). What does doodling do? Applied Cognitive Psychology, 24(1), 100–106.', desc: 'Demuestra que el garabateo durante la escucha monótona incrementa la retención de información en un 29% al estabilizar la Red por Defecto (DMN).', url: 'https://doi.org/10.1002/acp.1561' },
        { ref: 'Shams, L., & Seitz, A. R. (2008). Benefits of multisensory learning. Trends in Cognitive Sciences, 12(11), 411–417.', desc: 'Fundamenta la codificación redundante visual, auditiva y táctil para compensar la fatiga auditiva.', url: 'https://doi.org/10.1016/j.tics.2008.07.006' },
        { ref: 'Goswami, U. (2006). Neuroscience and education: from research to practice? Nature Reviews Neuroscience, 7(5), 406–413.', desc: 'Puente entre la neurociencia cognitiva y las adaptaciones pedagógicas en el aula.', url: 'https://doi.org/10.1038/nrn1907' },
        { ref: 'Armstrong, T. (2012). Neurodiversity in the classroom: Strength-based strategies to help students with special needs succeed in school and life. ASCD Publications.', desc: 'Estrategias pedagógicas basadas en fortalezas y aprovechamiento del hiperfoco.', url: 'https://www.ascd.org/books/neurodiversity-in-the-classroom' },
        { ref: 'Arciniegas, D. B., Anderson, C. A., & Filley, C. M. (2013). Behavioral Neurology & Neuropsychiatry. Cambridge University Press.', desc: 'Tratado sobre redes neurofuncionales, atención, lenguaje y funciones ejecutivas.', url: 'https://doi.org/10.1017/CBO9781139016919' }
      ]
    },
    {
      id: 'cuidadores',
      category: 'Estrés del Cuidador y Dinámica Familiar en Neurodesarrollo',
      items: [
        { ref: 'Szlamka, Z. y col. (2024). Empoderamiento centrado en el cuidador para familias que crían niños autistas en Argentina. Autism.', desc: 'Estudio específico sobre empoderamiento y apoyo a cuidadores de niños neurodivergentes en Argentina.', url: 'https://journals.sagepub.com/doi/10.1177/13623613241238254' },
        { ref: 'Siracusano, M. et al. (2021). Estrés de los padres y discapacidad en los hijos: una instantánea durante la COVID-19.', desc: 'Documenta el estrés parental crónico en cuidadores de hijos con desafíos del desarrollo.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8391692' },
        { ref: 'Davidsson, M. et al. (2025). The Associations of Parental Factors and Child Psychosocial Functioning in NDD. Journal of Child and Family Studies.', desc: 'Confirma mayores niveles de exigencia y estrés parental en trastornos del neurodesarrollo.', url: 'https://link.springer.com/article/10.1007/s10826-025-03042-x' },
        { ref: 'Maridal, H. K. et al. (2021). Angustia psicológica entre cuidadores de niños con trastornos del neurodesarrollo.', desc: 'Asocia la falta de apoyo al cuidador con mayor vulnerabilidad a la ansiedad y el agotamiento.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7967590' },
        { ref: 'Ahmad, M. H. y cols. (2026). El impacto emocional y psicológico en las familias que crían niños con discapacidades.', desc: 'Revisa los desafíos emocionales y sociales sostenidos del núcleo familiar.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12967497' },
        { ref: 'Sevgi, G. et al. (2024). Investigating the caregiving loading and stress of mothers of children with disabilities.', desc: 'Cuantifica la sobrecarga del rol cuidador primario.', url: 'https://www.sciencedirect.com/science/article/abs/pii/S0882596324002021' },
        { ref: 'Balbo, N. & Arpino, B. (2026). The Double Challenges of Single Parents Raising Children with Disabilities. European Journal of Population.', desc: 'Analiza la doble carga en hogares monoparentales.', url: 'https://link.springer.com/article/10.1007/s10680-026-09767-9' },
        { ref: 'Child Mind Institute. Caregiver Burnout: Why Self-Care Is Essential.', desc: 'Guía práctica para prevenir el síndrome del cuidador quemado.', url: 'https://childmind.org/article/fighting-caregiver-burnout-special-needs-kids' }
      ]
    },
    {
      id: 'apoyos-escolares-laborales',
      category: 'Apoyos Escolares y Laborales para TEA, TDAH y SLK',
      items: [
        { ref: 'Centro IRIS, Universidad de Vanderbilt. Trastorno del espectro autista: prácticas basadas en evidencia.', desc: 'Prácticas pedagógicas basadas en evidencia para la inclusión escolar.', url: 'https://iris.peabody.vanderbilt.edu/module/asd2/cresource/q1/p02' },
        { ref: 'Yegencik, B. et al. (2025). Ensayos controlados aleatorios en escuelas para el TDAH y el autismo.', desc: 'Metaanálisis de intervenciones escolares efectivas.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12318974' },
        { ref: 'Chacko, A. et al. (2024). Improving the efficacy and effectiveness of evidence-based behavioral parent training (BPT). npj Mental Health Research.', desc: 'Intervenciones familiares y conductuales basadas en evidencia.', url: 'https://www.nature.com/articles/s41398-024-02890-3' },
        { ref: 'Kates, M. S. y cols. (2025). Intervenciones escolares para el TDAH. Education Sciences, 15(9), 1225.', desc: 'Adaptaciones de aula y funciones ejecutivas para TDAH.', url: 'https://www.mdpi.com/2227-7102/15/9/1225' },
        { ref: 'Lauder, K. y col. (2022). Una revisión sistemática de intervenciones para apoyar a adultos con TDAH en el trabajo.', desc: 'Revisión de ajustes razonables en el ámbito laboral.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9443814' },
        { ref: 'Job Accommodation Network (JAN). TDAH: adaptaciones en el lugar de trabajo.', desc: 'Catálogo exhaustivo de ajustes razonables laborales.', url: 'https://askjan.org/disabilities/Attention-Deficit-Hyperactivity-Disorder-AD-HD.cfm' },
        { ref: 'Nicholas, D. B. et al. (2025). Adaptaciones en el lugar de trabajo y resultados laborales entre personas autistas.', desc: 'Demuestra cómo los ajustes ambientales mejoran la retención de talento y productividad.', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12805453' },
        { ref: 'Hotez, E. et al. (2025). Un enfoque en el que todos ganan para las adaptaciones en el lugar de trabajo para empleados autistas. SAGE.', desc: 'Diseño universal y ajustes razonables en organizaciones.', url: 'https://journals.sagepub.com/doi/10.1177/10519815251344883' }
      ]
    },
    {
      id: 'leyes-argentina',
      category: 'Marco Legal en Argentina (Leyes Nacionales y CUD)',
      items: [
        { ref: 'Ley 27.043 (2014). Abordaje integral e interdisciplinario de personas con Trastornos del Espectro Autista (TEA).', desc: 'Declara de interés nacional el abordaje integral, investigación clínica y epidemiológica, detección temprana y cobertura obligatoria por obras sociales y prepagas.', url: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/240000-244999/240452/norma.htm' },
        { ref: 'Ley 26.816 (2011). Régimen Federal de Empleo Protegido para Personas con Discapacidad.', desc: 'Promueve el desarrollo laboral y la inclusión en el trabajo.', url: 'https://servicios.infoleg.gob.ar/infolegInternet/anexos/205000-209999/207088/norma.htm' },
        { ref: 'Ley 24.901 (1997). Sistema de Prestaciones Básicas en Habilitación y Rehabilitación Integral a favor de las Personas con Discapacidad.', desc: 'Establece la cobertura integral de terapias, escolaridad, apoyo a la integración e interdisciplina.', url: 'https://servicios.infoleg.gob.ar/infolegInternet/verNorma.do?id=47677' },
        { ref: 'Ley 26.378 (2008). Convención sobre los Derechos de las Personas con Discapacidad (ONU).', desc: 'Incorpora con jerarquía constitucional la Convención de la ONU y la obligatoriedad de los Ajustes Razonables.', url: 'https://servicios.infoleg.gob.ar/infolegInternet/verNorma.do?id=141317' },
        { ref: 'Certificado Único de Discapacidad (CUD) — Argentina.gob.ar.', desc: 'Documento público válido en todo el país que permite ejercer derechos y acceder a prestaciones de salud, transporte y asignaciones.', url: 'https://www.argentina.gob.ar/servicio/como-obtener-el-certificado-unico-de-discapacidad-cud' }
      ]
    },
    {
      id: 'asociaciones-argentina',
      category: 'Asociaciones Civiles y Redes de Apoyo en Argentina',
      items: [
        { ref: 'APAdeA — Asociación Argentina de Padres de Autistas.', desc: 'Referente nacional en autismo desde 1994. Orientación familiar, legal y comunitaria. Tel: 0810 345 2508.', url: 'https://apadea.org.ar' },
        { ref: 'PANAACEA — Programa Argentino para Niños, Adolescentes y Adultos con Condiciones del Espectro Autista.', desc: 'Organización sin fines de lucro dedicada a la toma de conciencia, capacitación (+35 cursos certificados) e investigación.', url: 'https://www.panaacea.org' },
        { ref: 'Asociación Asperger Argentina.', desc: 'Trabaja desde 2003 acompañando a personas y familias dentro del perfil Asperger / TEA Nivel 1.', url: 'https://asperger.org.ar/asperger-cea' },
        { ref: 'TGD Padres TEA — Grupo Promotor.', desc: 'Red federal de padres y familias autoconvocadas por la inclusión y los derechos en neurodesarrollo.', url: 'https://tgd-padres.com.ar/index.html' }
      ]
    }
  ];

  const biblioContainer = document.getElementById('biblio-accordion-container');
  const biblioSearchInput = document.getElementById('biblio-search-input');
  const biblioFilterChips = Array.from(document.querySelectorAll('[data-biblio-filter]'));
  const biblioToggleAllBtn = document.getElementById('biblio-toggle-all');
  let activeBiblioCategory = 'all';
  let allExpanded = false;

  function renderBibliography() {
    if (!biblioContainer) return;
    const query = biblioSearchInput ? biblioSearchInput.value.trim().toLowerCase() : '';
    biblioContainer.innerHTML = '';

    let totalRenderedGroups = 0;

    biblioData.forEach((group, idx) => {
      if (activeBiblioCategory !== 'all' && group.id !== activeBiblioCategory) return;

      const filteredItems = group.items.filter((item) => {
        if (!query) return true;
        return (
          item.ref.toLowerCase().includes(query) ||
          item.desc.toLowerCase().includes(query) ||
          group.category.toLowerCase().includes(query)
        );
      });

      if (filteredItems.length === 0) return;

      totalRenderedGroups += 1;

      const details = document.createElement('details');
      details.className = 'biblio-category';
      details.id = `biblio-cat-${group.id}`;
      if (idx === 0 || query !== '' || activeBiblioCategory !== 'all' || allExpanded) {
        details.open = true;
      }

      const summary = document.createElement('summary');
      const titleSpan = document.createElement('span');
      titleSpan.textContent = group.category;
      const countSpan = document.createElement('span');
      countSpan.className = 'biblio-count';
      countSpan.textContent = `${filteredItems.length} ${filteredItems.length === 1 ? 'fuente' : 'fuentes'}`;
      summary.appendChild(titleSpan);
      summary.appendChild(countSpan);
      details.appendChild(summary);

      const body = document.createElement('div');
      body.className = 'biblio-category-body';

      filteredItems.forEach((item) => {
        const div = document.createElement('div');
        div.className = 'biblio-item';

        const refWrap = document.createElement('div');
        const refStrong = document.createElement('strong');
        refStrong.textContent = item.ref;
        refWrap.appendChild(refStrong);

        const descDiv = document.createElement('div');
        descDiv.className = 'biblio-desc';
        descDiv.textContent = item.desc;

        const linkEl = document.createElement('a');
        linkEl.href = item.url;
        linkEl.target = '_blank';
        linkEl.rel = 'noopener noreferrer';
        linkEl.textContent = item.isPortalRoot
          ? 'Ir al repositorio institucional (buscar referencia) ↗'
          : 'Consultar fuente oficial / DOI ↗';

        div.appendChild(refWrap);
        div.appendChild(descDiv);
        div.appendChild(linkEl);
        body.appendChild(div);
      });

      details.appendChild(body);
      biblioContainer.appendChild(details);
    });

    if (totalRenderedGroups === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'text-center-prose';
      emptyMsg.textContent = 'No se encontraron fuentes que coincidan con tu búsqueda.';
      biblioContainer.appendChild(emptyMsg);
    }
  }

  function setBiblioCategory(categoryId, shouldScroll = false) {
    const matchedChip = biblioFilterChips.find(
      (chip) => chip.getAttribute('data-biblio-filter') === categoryId
    );
    if (!matchedChip) return false;

    activeBiblioCategory = categoryId;
    biblioFilterChips.forEach((chip) => {
      const isSelected = chip === matchedChip;
      chip.classList.toggle('active', isSelected);
      chip.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });

    renderBibliography();

    if (shouldScroll) {
      const biblioSection = document.getElementById('bibliografia-cientifica');
      if (biblioSection) {
        biblioSection.scrollIntoView({
          behavior: reducedMotion.matches ? 'auto' : 'smooth',
          block: 'start'
        });
      }
    }

    return true;
  }

  if (biblioSearchInput) {
    biblioSearchInput.addEventListener('input', renderBibliography);
  }

  biblioFilterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const targetCat = chip.getAttribute('data-biblio-filter') || 'all';
      setBiblioCategory(targetCat, false);
    });
  });

  if (biblioToggleAllBtn) {
    biblioToggleAllBtn.addEventListener('click', () => {
      allExpanded = !allExpanded;
      biblioToggleAllBtn.textContent = allExpanded
        ? 'Contraer categorías'
        : 'Expandir todas las categorías';
      renderBibliography();
    });
  }

  if (biblioContainer) {
    const requestedCat = urlParams.get('cat');
    if (!requestedCat || !setBiblioCategory(requestedCat, true)) {
      renderBibliography();
    }
  }

  /* ------------------------------------------------------------------------
     8. MÓDULO PODCAST (slk.html): FAVORITOS, ENLACE ANCLA Y POSICIÓN DE AUDIO
     ------------------------------------------------------------------------ */
  const podcastAudio = document.getElementById('podcast-slk-audio');
  const podcastFavBtn = document.getElementById('podcast-fav-btn');
  const podcastFavFeedback = document.getElementById('podcast-fav-feedback');
  const PODCAST_FAV_KEY = 'md_podcast_valproato_fav_v1';
  const PODCAST_TIME_KEY = 'md_podcast_valproato_time_v1';

  if (podcastFavBtn) {
    function readFavState() {
      try {
        return window.localStorage.getItem(PODCAST_FAV_KEY) === 'true';
      } catch (_err) {
        return false;
      }
    }

    function writeFavState(saved) {
      try {
        if (saved) {
          window.localStorage.setItem(PODCAST_FAV_KEY, 'true');
        } else {
          window.localStorage.removeItem(PODCAST_FAV_KEY);
        }
      } catch (_err) {
        // Modo privado estricto o almacenamiento no disponible
      }
    }

    function applyFavButtonUI(saved) {
      podcastFavBtn.classList.toggle('is-saved', saved);
      podcastFavBtn.setAttribute('aria-pressed', saved ? 'true' : 'false');
      podcastFavBtn.textContent = saved ? 'Guardado en favoritos' : 'Guardar en favoritos';
    }

    let isPodcastFav = readFavState();
    applyFavButtonUI(isPodcastFav);

    podcastFavBtn.addEventListener('click', () => {
      isPodcastFav = !isPodcastFav;
      writeFavState(isPodcastFav);
      applyFavButtonUI(isPodcastFav);

      if (!isPodcastFav) {
        if (podcastFavFeedback) {
          podcastFavFeedback.textContent = 'Quitado de favoritos en este navegador.';
        }
        return;
      }

      const episodeUrl = `${window.location.href.split('#')[0]}#episodio-valproico`;
      const bookmarkHint = 'Presioná Cmd+D (Mac) o Ctrl+D (Windows) para guardarlo en tus marcadores.';

      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard
          .writeText(episodeUrl)
          .then(() => {
            if (podcastFavFeedback) {
              podcastFavFeedback.textContent = `Enlace #episodio-valproico copiado. ${bookmarkHint}`;
            }
          })
          .catch(() => {
            if (podcastFavFeedback) {
              podcastFavFeedback.textContent = `Guardado en este navegador (#episodio-valproico). ${bookmarkHint}`;
            }
          });
      } else if (podcastFavFeedback) {
        podcastFavFeedback.textContent = `Guardado en este navegador (#episodio-valproico). ${bookmarkHint}`;
      }
    });
  }

  if (podcastAudio) {
    let lastSavedSecond = -1;

    podcastAudio.addEventListener('loadedmetadata', () => {
      try {
        const rawTime = window.localStorage.getItem(PODCAST_TIME_KEY);
        const savedTime = rawTime ? Number.parseFloat(rawTime) : 0;
        if (
          Number.isFinite(savedTime) &&
          savedTime > 0 &&
          (!Number.isFinite(podcastAudio.duration) || savedTime < podcastAudio.duration - 2)
        ) {
          podcastAudio.currentTime = savedTime;
          lastSavedSecond = Math.floor(savedTime);
        }
      } catch (_err) {
        // Modo privado estricto o almacenamiento no disponible
      }
    });

    function saveAudioProgress(force = false) {
      const current = podcastAudio.currentTime;
      if (!Number.isFinite(current) || current <= 0) return;
      const wholeSecond = Math.floor(current);
      if (!force && Math.abs(wholeSecond - lastSavedSecond) < 2) return;
      lastSavedSecond = wholeSecond;
      try {
        window.localStorage.setItem(PODCAST_TIME_KEY, current.toFixed(1));
      } catch (_err) {
        // Modo privado estricto o almacenamiento no disponible
      }
    }

    podcastAudio.addEventListener('timeupdate', () => saveAudioProgress(false));
    podcastAudio.addEventListener('pause', () => saveAudioProgress(true));
    podcastAudio.addEventListener('ended', () => {
      lastSavedSecond = -1;
      try {
        window.localStorage.removeItem(PODCAST_TIME_KEY);
      } catch (_err) {
        // Modo privado estricto o almacenamiento no disponible
      }
    });
  }
});
