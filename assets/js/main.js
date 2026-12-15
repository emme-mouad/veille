/* Veille : construit le schéma (theme.json), les articles (fiches.json) et les sources (sources.json). */
(function () {
  'use strict';

  var ICONES = {
    attaquants: '<path d="M12 3 4 6v6c0 4.4 3.4 8.3 8 9 4.6-.7 8-4.6 8-9V6l-8-3z"/><path d="M9 9l6 6m0-6-6 6"/>',
    defenseurs: '<path d="M12 3 4 6v6c0 4.4 3.4 8.3 8 9 4.6-.7 8-4.6 8-9V6l-8-3z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    developpeurs: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4M13.5 5l-3 14"/>'
  };

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Comparaison sans accents ni majuscules, pour la recherche.
  function simple(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  function dateFr(iso, options) {
    var d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? esc(iso) : d.toLocaleDateString('fr-FR', options || { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function lienSur(url) { return /^https?:\/\//i.test(url) ? url : '#'; }
  function pluriel(n, mot) { return n + ' ' + mot + (n > 1 ? 's' : ''); }

  // ---------- Schéma ----------

  function afficherSchema(theme, articles) {
    $('[data-schema]').innerHTML = theme.axes.map(function (axe) {
      var deLAxe = articles.filter(function (a) { return a.axe === axe.id; });
      var parties = axe.parties.map(function (p) {
        var liste = deLAxe.filter(function (a) { return a.partie === p.id; });
        return '<li class="partie' + (liste.length ? '' : ' partie--vide') + '"><h4 class="partie__nom">' + esc(p.nom) + '</h4>' +
          (liste.length ? '<ul class="partie__articles">' + liste.map(function (a) {
            return '<li><a href="#' + a.id + '">' + esc(a.titre) + '</a></li>';
          }).join('') + '</ul>' : '') + '</li>';
      }).join('');
      return '<section class="branche" data-axe="' + esc(axe.id) + '">' +
        '<div class="branche__tete"><span class="branche__icone" aria-hidden="true"><svg class="icon" width="22" height="22" viewBox="0 0 24 24">' + (ICONES[axe.id] || '') + '</svg></span>' +
        '<h3 class="branche__titre">' + esc(axe.titre) + '</h3>' +
        '<p>' + esc(axe.description) + '</p>' +
        '<p class="branche__total"><b>' + deLAxe.length + '</b> article' + (deLAxe.length > 1 ? 's' : '') + '</p></div>' +
        '<ul class="parties">' + parties + '</ul></section>';
    }).join('');
  }

  // ---------- Articles ----------

  function carte(a, theme) {
    var axe = theme.axes.filter(function (x) { return x.id === a.axe; })[0] || { id: '', nom: 'Autre', parties: [] };
    var partie = axe.parties.filter(function (p) { return p.id === a.partie; })[0];
    return '<article class="fiche" id="' + a.id + '" data-axe="' + esc(axe.id) + '">' +
      '<div class="fiche__meta"><span class="fiche__axe">' + esc(axe.nom) + '</span>' +
      (partie ? '<span>' + esc(partie.nom) + '</span>' : '') +
      '<time datetime="' + esc(a.date) + '">' + dateFr(a.date) + '</time>' +
      '<span>' + esc(a.source) + (a.langue === 'en' ? ' (en anglais)' : '') + '</span></div>' +
      '<h3 class="fiche__title"><a href="' + esc(lienSur(a.url)) + '" target="_blank" rel="noopener noreferrer">' + esc(a.titre) + '</a></h3>' +
      (a.resume ? '<p class="fiche__block"><span class="fiche__label">Résumé</span>' + esc(a.resume) + '</p>' : '') +
      (a.avis ? '<p class="fiche__block fiche__block--avis"><span class="fiche__label">Mon avis</span>' + esc(a.avis) + '</p>' : '') +
      ((a.motsCles || []).length ? '<ul class="fiche__mots">' + a.motsCles.map(function (m) {
        return '<li><button type="button" data-mot="' + esc(m) + '">' + esc(m) + '</button></li>';
      }).join('') + '</ul>' : '') +
      '</article>';
  }

  function afficherArticles(theme, tous) {
    var contexte = tous.filter(function (a) { return a.contexte; });
    var articles = tous.filter(function (a) { return !a.contexte; });

    $('[data-liste="contexte"]').innerHTML = contexte.map(function (a) { return carte(a, theme); }).join('');
    $('#contexte').hidden = !contexte.length;

    $('[data-liste="articles"]').innerHTML = articles.map(function (a) { return carte(a, theme); }).join('');
    $('[data-stat="articles"]').textContent = articles.length;
    $('[data-stat="maj"]').textContent = articles.length ? dateFr(articles[0].date, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

    var vide = $('[data-vide]');
    vide.hidden = articles.length > 0;
    if (!articles.length) return;

    // Filtres : axe, mois et recherche se combinent.
    var etat = { axe: '', mois: '', texte: '' };
    var filtres = $('[data-filtres]'), recherche = $('[data-recherche]'), mois = $('[data-mois]');
    filtres.hidden = false;
    $('[data-outils]').hidden = false;

    filtres.innerHTML = [{ id: '', nom: 'Tous' }].concat(theme.axes).map(function (x) {
      return '<button type="button" class="filter" aria-pressed="' + (x.id === '') + '" data-filtre="' + esc(x.id) + '">' + esc(x.nom) + '</button>';
    }).join('');

    articles.map(function (a) { return a.date.slice(0, 7); })
      .filter(function (m, i, t) { return t.indexOf(m) === i; })
      .forEach(function (m) {
        var o = document.createElement('option');
        o.value = m;
        o.textContent = dateFr(m + '-01', { month: 'long', year: 'numeric' });
        mois.appendChild(o);
      });

    var index = articles.map(function (a) {
      return simple([a.titre, a.source, a.resume, a.avis, (a.motsCles || []).join(' ')].join(' '));
    });

    function appliquer() {
      var mots = simple(etat.texte).split(/\s+/).filter(Boolean), n = 0;
      articles.forEach(function (a, i) {
        var ok = (!etat.axe || a.axe === etat.axe) && (!etat.mois || a.date.slice(0, 7) === etat.mois) &&
          mots.every(function (m) { return index[i].indexOf(m) !== -1; });
        document.getElementById(a.id).hidden = !ok;
        if (ok) n++;
      });
      $$('.filter', filtres).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-filtre') === etat.axe)); });
      $('[data-total]').textContent = pluriel(n, 'article');
      vide.hidden = n > 0;
      vide.textContent = 'Aucun article ne correspond à ces filtres.';
    }

    filtres.addEventListener('click', function (e) {
      var b = e.target.closest('.filter');
      if (b) { etat.axe = b.getAttribute('data-filtre'); appliquer(); }
    });
    mois.addEventListener('change', function () { etat.mois = mois.value; appliquer(); });
    recherche.addEventListener('input', function () { etat.texte = recherche.value; appliquer(); });
    $('[data-liste="articles"]').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mot]');
      if (b) { recherche.value = etat.texte = b.getAttribute('data-mot'); appliquer(); }
    });

    // Depuis le schéma : on enlève les filtres pour que l'article visé soit toujours visible.
    $('[data-schema]').addEventListener('click', function (e) {
      if (!e.target.closest('a')) return;
      etat = { axe: '', mois: '', texte: '' };
      recherche.value = ''; mois.value = '';
      appliquer();
    });

    appliquer();
  }

  // ---------- Sources ----------

  function afficherSources(data) {
    var sources = data.sources || [];
    ['fr', 'en'].forEach(function (lang) {
      $('[data-sources="' + lang + '"]').innerHTML = sources
        .filter(function (s) { return s.langue === lang; })
        .map(function (s) { return '<li>' + esc(s.nom) + '</li>'; }).join('');
    });
    $$('[data-stat="sources"]').forEach(function (el) { el.textContent = sources.length; });
  }

  // ---------- Chargement ----------

  function charger(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(url + ' : HTTP ' + r.status);
      return r.json();
    });
  }

  Promise.all([charger('theme.json'), charger('fiches.json')]).then(function (r) {
    var theme = r[0];
    var tous = (r[1].fiches || [])
      .filter(function (a) { return a && a.titre && a.date; })
      .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    tous.forEach(function (a, i) { a.id = 'article-' + (tous.length - i); });
    afficherSchema(theme, tous);
    afficherArticles(theme, tous);
  }).catch(function (e) {
    console.error(e);
    var vide = $('[data-vide]');
    vide.hidden = false;
    vide.textContent = 'Impossible de charger les articles pour le moment.';
  });
  charger('sources.json').then(afficherSources).catch(function (e) { console.error(e); });

  // Le lien « Synthèse » du menu apparaît quand la section est publiée.
  $('.topbar__nav a[href="#synthese"]').hidden = $('#synthese').hidden;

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
