/* Veille : affiche les fiches de fiches.json et les sources de sources.json. */
(function () {
  'use strict';

  var AXES = { attaquants: 'Attaquants', defenseurs: 'Défenseurs', developpeurs: 'Développeurs' };

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function dateFr(iso, options) {
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? esc(iso) : d.toLocaleDateString('fr-FR', options || { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function lienSur(url) { return /^https?:\/\//i.test(url) ? url : '#'; }

  function carte(f) {
    var axe = AXES[f.axe] ? f.axe : 'developpeurs';
    return '<article class="fiche" data-axe="' + axe + '">' +
      '<div class="fiche__meta"><span class="fiche__axe">' + AXES[axe] + '</span>' +
      '<time datetime="' + esc(f.date) + '">' + dateFr(f.date) + '</time>' +
      '<span>' + esc(f.source) + '</span></div>' +
      '<h3 class="fiche__title"><a href="' + esc(lienSur(f.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(f.titre) + '</a></h3>' +
      (f.resume ? '<p class="fiche__block"><span class="fiche__label">Résumé</span>' + esc(f.resume) + '</p>' : '') +
      (f.avis ? '<p class="fiche__block fiche__block--avis"><span class="fiche__label">Mon avis</span>' + esc(f.avis) + '</p>' : '') +
      '</article>';
  }

  function afficherFiches(data) {
    var toutes = (data.fiches || []).filter(function (f) { return f && f.titre && f.date; })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    var contexte = toutes.filter(function (f) { return f.contexte; });
    var fiches = toutes.filter(function (f) { return !f.contexte; });

    $('[data-liste="contexte"]').innerHTML = contexte.map(carte).join('');
    $('#contexte').hidden = !contexte.length;

    var liste = $('[data-liste="fiches"]');
    liste.innerHTML = fiches.map(carte).join('');
    $('#fiches .empty').hidden = fiches.length > 0;

    // Compteurs
    $('[data-stat="fiches"]').textContent = fiches.length;
    $('[data-stat="maj"]').textContent = fiches.length ? dateFr(fiches[0].date, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
    Object.keys(AXES).forEach(function (axe) {
      $('[data-count="' + axe + '"]').textContent = fiches.filter(function (f) { return f.axe === axe; }).length;
    });

    // Filtres par axe
    var boutons = $$('.filter');
    boutons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filtre = btn.getAttribute('data-filtre');
        boutons.forEach(function (b) { b.setAttribute('aria-selected', String(b === btn)); });
        var visibles = 0;
        $$('.fiche', liste).forEach(function (el) {
          var ok = filtre === 'tous' || el.getAttribute('data-axe') === filtre;
          el.hidden = !ok;
          if (ok) visibles++;
        });
        var vide = $('#fiches .empty');
        vide.hidden = visibles > 0;
        vide.textContent = fiches.length ? 'Pas encore de fiche dans cet axe.' : 'Les premières fiches arrivent bientôt.';
      });
    });
  }

  function afficherSources(data) {
    var sources = data.sources || [];
    ['fr', 'en'].forEach(function (lang) {
      $('[data-sources="' + lang + '"]').innerHTML = sources
        .filter(function (s) { return s.langue === lang; })
        .map(function (s) { return '<li>' + esc(s.nom) + '</li>'; }).join('');
    });
    $('[data-stat="sources"]').textContent = sources.length;
  }

  function charger(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(url + ' : HTTP ' + r.status);
      return r.json();
    });
  }

  charger('fiches.json').then(afficherFiches).catch(function (e) {
    console.error(e);
    var vide = $('#fiches .empty');
    vide.hidden = false;
    vide.textContent = 'Impossible de charger les fiches pour le moment.';
  });
  charger('sources.json').then(afficherSources).catch(function (e) { console.error(e); });

  // Apparition au défilement
  var blocs = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); obs.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    blocs.forEach(function (b) { obs.observe(b); });
  } else {
    blocs.forEach(function (b) { b.classList.add('is-in'); });
  }
})();
