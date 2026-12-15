(function (global) {
  function splitTextNodes(element, mode) {
    const tokens = [];

    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        if (!text || !text.trim()) return;

        const fragment = document.createDocumentFragment();
        const parts = text.split(/(\s+)/);

        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            fragment.appendChild(document.createTextNode(part));
            return;
          }

          if (mode === 'chars') {
            const wordWrap = document.createElement('span');
            wordWrap.style.display = 'inline-block';
            wordWrap.style.whiteSpace = 'nowrap';

            Array.from(part).forEach((char) => {
              const mask = document.createElement('span');
              mask.className = 'split-mask';
              const inner = document.createElement('span');
              inner.className = 'split-token';
              inner.textContent = char;
              mask.appendChild(inner);
              wordWrap.appendChild(mask);
              tokens.push(inner);
            });

            fragment.appendChild(wordWrap);
          } else {
            const mask = document.createElement('span');
            mask.className = 'split-mask';
            const inner = document.createElement('span');
            inner.className = 'split-token';
            inner.textContent = part;
            mask.appendChild(inner);
            fragment.appendChild(mask);
            tokens.push(inner);
          }
        });

        node.parentNode.replaceChild(fragment, node);
      } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'BR') {
        Array.from(node.childNodes).forEach(walk);
      }
    }

    Array.from(element.childNodes).forEach(walk);
    return tokens;
  }

  function initFloatingNav(gsap, ScrollTrigger) {
    const nav = document.getElementById('floating-nav');
    if (!nav) return;

    ScrollTrigger.create({
      start: 90,
      onEnter: () => nav.classList.add('is-scrolled'),
      onLeaveBack: () => nav.classList.remove('is-scrolled'),
    });
  }

  function initHeroAnimations(gsap) {
    const heroTitle = document.querySelector('.hero-title[data-split]');
    const heroLead = document.querySelector('.hero-lead[data-split]');
    const heroStagger = document.querySelectorAll('[data-stagger-hero]');
    const heroImg = document.querySelector('.hero-bg-img');

    const titleTokens = heroTitle ? splitTextNodes(heroTitle, 'chars') : [];
    const leadTokens = heroLead ? splitTextNodes(heroLead, 'words') : [];

    const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });

    if (heroImg) {
      tl.from(heroImg, { scale: 1.12, duration: 1.8, ease: 'power3.out' }, 0);
    }

    if (titleTokens.length) {
      tl.from(
        titleTokens,
        { yPercent: 115, opacity: 0, duration: 1.05, stagger: 0.018 },
        0.15
      );
    }

    if (leadTokens.length) {
      tl.from(
        leadTokens,
        { yPercent: 110, opacity: 0, duration: 0.85, stagger: 0.022 },
        0.45
      );
    }

    if (heroStagger.length) {
      tl.from(
        heroStagger,
        { y: 20, opacity: 0, duration: 0.85, stagger: 0.12 },
        0.35
      );
    }

    // Cinematic hero image scaling & gentle content lift on scroll
    if (heroImg) {
      gsap.to(heroImg, {
        scale: 1.2,
        yPercent: 9,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    }

    gsap.to('.hero-inner', {
      y: -48,
      opacity: 0.15,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom top',
        scrub: true,
      },
    });
  }

  function initScrollReveals(gsap) {
    document.querySelectorAll('[data-split]:not(.hero-title):not(.hero-lead)').forEach((el) => {
      const mode = el.dataset.split === 'chars' ? 'chars' : 'words';
      const tokens = splitTextNodes(el, mode);
      if (!tokens.length) return;

      gsap.from(tokens, {
        yPercent: 112,
        opacity: 0,
        duration: 0.95,
        stagger: mode === 'chars' ? 0.016 : 0.04,
        ease: 'power4.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 86%',
          once: true,
        },
      });
    });

    document.querySelectorAll('[data-reveal-item]').forEach((el) => {
      gsap.from(el, {
        y: 18,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: el,
          start: 'top 90%',
          once: true,
        },
      });
    });

    document.querySelectorAll('[data-stagger-group]').forEach((group) => {
      const children = group.querySelectorAll('[data-stagger-child]');
      if (!children.length) return;

      gsap.from(children, {
        y: 18,
        opacity: 0,
        duration: 0.8,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: group,
          start: 'top 88%',
          once: true,
        },
      });
    });
  }

  function playConfirmationReveal(container) {
    if (!container || typeof global.gsap === 'undefined') return;
    global.gsap.fromTo(
      container,
      { y: 26, opacity: 0, scale: 0.98 },
      { y: 0, opacity: 1, scale: 1, duration: 0.85, ease: 'power3.out' }
    );
  }

  function animateLedgerCards(grid) {
    if (!grid || typeof global.gsap === 'undefined') return;
    const cards = grid.querySelectorAll('.pass-card');
    if (!cards.length) return;

    global.gsap.fromTo(
      cards,
      { y: 24, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: 'power3.out', overwrite: true }
    );
  }

  function initAnimations() {
    if (
      typeof global.gsap === 'undefined' ||
      typeof global.ScrollTrigger === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const { gsap, ScrollTrigger } = global;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    initFloatingNav(gsap, ScrollTrigger);
    initHeroAnimations(gsap);
    initScrollReveals(gsap);
    ScrollTrigger.refresh();
    window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  }

  global.TPassAnimations = {
    initAnimations,
    playConfirmationReveal,
    animateLedgerCards,
  };
})(window);
