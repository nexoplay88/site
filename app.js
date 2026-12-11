(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl = value => { try { const u = new URL(value, location.href); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const moviePath = i => `#/filme/${i}`;
  const seriesPath = i => `#/serie/${i}`;
  const watchPath = (type, i, s, e) => `#/assistir/${type}/${i}${type === 'serie' ? `/${s}/${e}` : ''}`;
  const store = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const state = { movies: [], series: [], favorites: store('nexoplay:favorites', []), progress: store('nexoplay:progress', {}), query: '', gridLimit: 48, season: 0, featured: 0, loaded: false, error: '' };
  let toastTimer, videoSaveTimer;

  function image(url, alt, className, eager = false) {
    const src = safeUrl(url);
    return src ? `<img class="${className}" src="${esc(src)}" alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>` : '';
  }
  function title(item) { return String(item?.title || 'Sem título'); }
  function key(type, item) { return type + ':' + (item.cinemeta_id || norm(item.title)); }
  function isFavorite(type, item) { return state.favorites.includes(key(type, item)); }
  function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('visible'), 3000); }
  function countLabel() { $('footerCount').textContent = `${state.movies.length} filmes · ${state.series.length} séries`; }
  function releaseOf(item) {
    const explicit = String(item.released || item.release_date || '');
    const match = explicit.match(/^((?:19|20)\d{2})-\d{2}-\d{2}/);
    const oldTitleGuess = !item.cinemeta_id && /^\s*(?:19|20)\d{2}\s*$/.test(title(item)) && match?.[1] === title(item).trim();
    if (match && +match[1] <= new Date().getFullYear() + 1 && !oldTitleGuess) return explicit.slice(0, 10);
    const year = String(item.year || item.releaseInfo || '').match(/\b(?:19|20)\d{2}\b/);
    return year && +year[0] <= new Date().getFullYear() + 1 ? year[0] + '-01-01' : '';
  }
  function latestFirst(items) {
    return items.sort((a, b) => (+b.added_order || 0) - (+a.added_order || 0) ||
      String(b.added_at || '').localeCompare(String(a.added_at || '')));
  }
  function parse(data) {
    if (!data || !Array.isArray(data.movies) || !Array.isArray(data.series)) throw Error('O arquivo não está no formato catalogo-m3u-v2 exportado pelo aplicativo.');
    state.movies = latestFirst(data.movies.filter(x => x && typeof x.title === 'string' && safeUrl(x.url)));
    state.series = latestFirst(data.series.filter(x => x && typeof x.title === 'string' && Array.isArray(x.seasons)).map(x => ({ ...x, seasons: x.seasons.map(s => ({ ...s, episodes: Array.isArray(s.episodes) ? s.episodes.filter(e => e && safeUrl(e.url)) : [] })).filter(s => s.episodes.length) })).filter(x => x.seasons.length));
    state.loaded = true; state.error = ''; countLabel(); render();
  }
  async function loadCatalog() {
    try {
      const response = await fetch('./catalogo.json', { cache: 'no-store' });
      if (!response.ok) throw Error(`catalogo.json não encontrado (HTTP ${response.status})`);
      parse(await response.json());
    } catch (error) { state.error = error.message; render(); }
  }
  function svgPlay() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z" fill="currentColor" stroke="none"/></svg>'; }
  function svgPlus(active) { return active ? '✓' : '+'; }
  function card(type, item, index) {
    const path = type === 'filme' ? moviePath(index) : seriesPath(index);
    const poster = image(item.poster || item.logo, '', 'poster-cover');
    const episodes = type === 'serie' ? item.seasons.reduce((n, s) => n + s.episodes.length, 0) : 0;
    return `<a class="poster-card" href="${path}" aria-label="Abrir ${type === 'filme' ? 'filme' : 'série'} ${esc(title(item))}"><div class="poster-image"><div class="poster-fallback">${esc(title(item))}</div>${poster}<div class="poster-overlay"><span class="play-round">▶</span></div></div><h3 title="${esc(title(item))}">${esc(title(item))}</h3><p>${type === 'serie' ? `${episodes} episódio${episodes === 1 ? '' : 's'}` : esc(releaseOf(item).slice(0,4) || 'Filme')}</p></a>`;
  }
  function savedCard(type, item, index, remove) {
    return `<div class="saved-card">${card(type,item,index)}<button class="remove-saved" data-remove-${remove}="${type}:${index}" aria-label="Remover ${esc(title(item))} ${remove === 'progress' ? 'de Continuar assistindo' : 'dos Favoritos'}">Remover</button></div>`;
  }
  function rail(label, type, indexes, href, remove = '') {
    if (!indexes.length) return '';
    const arr = type === 'filme' ? state.movies : state.series;
    return `<section class="section"><div class="section-head"><h2>${esc(label)}</h2><a href="${href}">Ver todos →</a></div><div class="rail">${indexes.slice(0, 22).map(i => remove ? savedCard(type, arr[i], i, remove) : card(type, arr[i], i)).join('')}</div></section>`;
  }
  function hero() {
    const candidates = [ ...state.movies.map((item, i) => ({type:'filme', item, i})), ...state.series.map((item, i) => ({type:'serie', item, i})) ].filter(x => safeUrl(x.item.background));
    const all = candidates.length ? candidates.slice(0, 5) : [ ...state.movies.map((item, i) => ({type:'filme',item,i})), ...state.series.map((item,i) => ({type:'serie',item,i})) ].slice(0, 5);
    const selected = all[state.featured % all.length];
    if (!selected) return '';
    const {type, item, i} = selected;
    const path = type === 'filme' ? moviePath(i) : seriesPath(i);
    const play = type === 'filme' ? watchPath('filme', i) : watchPath('serie', i, 0, 0);
    return `<section class="hero">${image(item.background || item.poster, '', 'hero-art', true)}<div class="hero-content"><div class="eyebrow">EM DESTAQUE · ${type === 'filme' ? 'FILME' : 'SÉRIE'}</div><h1>${esc(title(item))}</h1><div class="hero-meta"><span class="pill">HD</span>${releaseOf(item) ? `<span>${esc(releaseOf(item).slice(0,4))}</span>` : ''}<span>${type === 'serie' ? `${item.seasons.length} temporada${item.seasons.length === 1 ? '' : 's'}` : 'Filme'}</span></div><p>${esc(item.description || (type === 'serie' ? 'Escolha a temporada e continue a história.' : 'Aperte o play e aproveite a sessão.'))}</p><div class="hero-actions"><a class="btn primary" href="${play}">${svgPlay()} Assistir agora</a><a class="btn outline" href="${path}">ⓘ &nbsp; Mais detalhes</a></div>${all.length > 1 ? `<div class="hero-dots" aria-label="Destaques">${all.map((_, n) => `<button data-feature="${n}" class="${n === state.featured % all.length ? 'active' : ''}" aria-label="Destaque ${n+1}"></button>`).join('')}</div>` : ''}</div></section>`;
  }
  function home() {
    if (!state.movies.length && !state.series.length) return empty('O catálogo está vazio', 'Exporte os conteúdos testados no aplicativo e coloque catalogo.json junto dos arquivos do site.');
    const movies = state.movies.map((_, i) => i), series = state.series.map((_, i) => i);
    const favoritesMovies = movies.filter(i => isFavorite('filme', state.movies[i]));
    const favoritesSeries = series.filter(i => isFavorite('serie', state.series[i]));
    const seen = new Set();
    const continueCards = Object.values(state.progress).sort((a,b) => b.updated - a.updated).map(entry => {
      const type = entry.identity?.startsWith('filme:') ? 'filme' : 'serie';
      const arr = type === 'filme' ? state.movies : state.series;
      const index = arr.findIndex(item => key(type,item) === entry.identity);
      if (index < 0 || seen.has(entry.identity)) return '';
      seen.add(entry.identity);
      return savedCard(type, arr[index], index, 'progress');
    }).filter(Boolean).slice(0, 22).join('');
    const starter = !continueCards && !favoritesMovies.length && !favoritesSeries.length ?
      '<div class="empty"><h2>Sua home começa aqui</h2><p>Escolha algo para assistir ou adicione títulos aos favoritos.</p><div class="home-links"><a class="btn primary" href="#filmes">Explorar filmes</a><a class="btn outline" href="#series">Explorar séries</a></div></div>' : '';
    return `<div class="content page home-page">${starter}${continueCards ? `<section class="section"><div class="section-head"><h2>Continue assistindo</h2></div><div class="rail">${continueCards}</div></section>` : ''}${rail('Favoritos · Filmes', 'filme', favoritesMovies, '#minha-lista', 'favorite')}${rail('Favoritos · Séries', 'serie', favoritesSeries, '#minha-lista', 'favorite')}</div>`;
  }
  function empty(head, text, action = true) { return `<div class="content page"><div class="empty"><h2>${esc(head)}</h2><p>${esc(text)}</p>${action ? '<button class="btn primary" data-load-file>Carregar um JSON neste dispositivo</button>' : ''}</div></div>`; }
  function catalog(type, favoritesOnly = false) {
    const arr = type === 'filme' ? state.movies : state.series;
    const indexes = arr.map((_, i) => i).filter(i => !favoritesOnly || isFavorite(type, arr[i])).filter(i => !state.query || norm(title(arr[i])).includes(norm(state.query)));
    const label = favoritesOnly ? (type === 'filme' ? 'Filmes salvos' : 'Séries salvas') : (type === 'filme' ? 'Filmes' : 'Séries');
    if (!indexes.length) return `<section class="section"><h2>${label}</h2><p class="muted">${state.query ? 'Nenhum título corresponde à busca.' : 'Nenhum título aqui ainda.'}</p></section>`;
    return `<section class="section"><div class="section-head"><h2>${label} <small class="muted">(${indexes.length})</small></h2></div><div class="grid">${indexes.slice(0, state.gridLimit).map(i => favoritesOnly ? savedCard(type, arr[i], i, 'favorite') : card(type, arr[i], i)).join('')}</div>${indexes.length > state.gridLimit ? '<button class="btn outline load-more" data-more>Carregar mais</button>' : ''}</section>`;
  }
  function listing(route) {
    const mine = route === 'minha-lista', search = route === 'buscar';
    const titleText = search ? `Resultados para “${state.query}”` : mine ? 'Minha lista' : route === 'filmes' ? 'Todos os filmes' : 'Todas as séries';
    return `<div class="content page"><div class="page-head"><div><div class="eyebrow">NEXOPLAY · CATÁLOGO</div><h1 class="page-title">${esc(titleText)}</h1><p class="page-subtitle">Escolha o que assistir hoje.</p></div></div>${route === 'filmes' ? catalog('filme') : route === 'series' ? catalog('serie') : catalog('filme', mine) + catalog('serie', mine)}</div>`;
  }
  function episodeCard(episode, seriesIndex, seasonIndex, episodeIndex) {
    const show = state.series[seriesIndex];
    const season = show.seasons[seasonIndex];
    const number = episode.number ?? episodeIndex + 1;
    const thumb = image(episode.thumbnail || show.background || show.poster, '', 'episode-image');
    return `<a class="episode-card" href="${watchPath('serie',seriesIndex,seasonIndex,episodeIndex)}"><div class="episode-thumb">${thumb || '<div class="episode-image"></div>'}<span class="episode-thumb-play">▶</span></div><div class="episode-copy"><span class="episode-kicker">TEMPORADA ${esc(season.number ?? seasonIndex+1)} · EPISÓDIO ${esc(number)}</span><h3>${esc(episode.title || `Episódio ${number}`)}</h3><p>${esc(episode.description || 'Assista a este episódio da série.')}</p></div><span class="episode-arrow" aria-hidden="true">→</span></a>`;
  }
  function detail(type, index) {
    const item = type === 'filme' ? state.movies[index] : state.series[index];
    if (!item) return empty('Título não encontrado', 'Volte ao início e escolha outro conteúdo.', false);
    const seasons = type === 'serie' ? item.seasons : [];
    const seasonIndex = Math.min(state.season, seasons.length-1);
    const watch = type === 'filme' ? watchPath(type,index) : watchPath(type,index,Math.max(0,seasonIndex),0);
    const poster = image(item.poster || item.background, title(item), 'detail-poster') || '<div class="detail-poster"></div>';
    const year = releaseOf(item).slice(0,4);
    const description = item.description || (type === 'serie' ? 'Escolha uma temporada e um episódio para assistir.' : 'Sinopse não disponível para este filme.');
    return `<div class="detail"><div class="detail-banner">${image(item.background || item.poster, '', 'detail-backdrop', true)}</div><div class="detail-layout">${poster}<div class="detail-info"><div class="eyebrow">NEXO PLAY · ${type === 'filme' ? 'FILME' : 'SÉRIE'}</div><h1 class="detail-title">${esc(title(item))}</h1><div class="detail-meta">${year ? `<span>${esc(year)}</span>` : ''}<span>${type === 'serie' ? `${seasons.length} temporada${seasons.length === 1 ? '' : 's'}` : 'Filme'}</span>${item.source ? `<span>Fonte: ${esc(item.source)}</span>` : ''}</div><div class="detail-actions"><a class="btn primary" href="${watch}">${svgPlay()} ${type === 'filme' ? 'Assistir filme' : 'Começar série'}</a><button class="btn outline" data-favorite="${type}:${index}">${svgPlus(isFavorite(type,item))} ${isFavorite(type,item) ? 'Na minha lista' : 'Minha lista'}</button></div><section class="synopsis"><h2>Sinopse</h2><p>${esc(description)}</p></section></div></div>${type === 'serie' ? `<section class="episode-section"><div class="section-head"><div><span class="eyebrow">EXPLORE A HISTÓRIA</span><h2>Temporadas e episódios</h2></div><select class="filter-select season-select" id="seasonSelect" aria-label="Selecionar temporada">${seasons.map((season,i) => `<option value="${i}" ${i === seasonIndex ? 'selected' : ''}>${season.number ? `Temporada ${esc(season.number)}` : 'Temporada não identificada'}</option>`).join('')}</select></div><div class="episodes">${seasons[seasonIndex]?.episodes.map((episode,i) => episodeCard(episode,index,seasonIndex,i)).join('') || '<p class="muted">Nenhum episódio nesta temporada.</p>'}</div></section>` : ''}</div>`;
  }
  function player(type, index, seasonIndex, episodeIndex) {
    const item = type === 'filme' ? state.movies[index] : state.series[index];
    const episode = type === 'serie' ? item?.seasons?.[seasonIndex]?.episodes?.[episodeIndex] : null;
    const url = safeUrl(type === 'filme' ? item?.url : episode?.url);
    if (!item || !url) return empty('Vídeo indisponível', 'O link não está neste catálogo.', false);
    const label = type === 'serie' ? `${title(item)} · T${item.seasons[seasonIndex].number ?? 0} E${episode.number ?? episodeIndex+1}` : title(item);
    const back = type === 'filme' ? moviePath(index) : seriesPath(index);
    const next = type === 'serie' ? item.seasons[seasonIndex].episodes[episodeIndex+1] ? watchPath(type,index,seasonIndex,episodeIndex+1) : item.seasons[seasonIndex+1]?.episodes?.length ? watchPath(type,index,seasonIndex+1,0) : '' : '';
    const httpNote = url.startsWith('http:') && location.protocol === 'https:' ? 'Este link usa HTTP. O navegador pode bloquear sua reprodução em um site HTTPS; tente abrir o link externamente.' : 'Se o vídeo não abrir, o link temporário pode ter expirado. Teste-o novamente no aplicativo e exporte um catálogo atualizado.';
    return `<div class="player-page"><div class="player-head"><a class="btn outline" href="${back}" aria-label="Voltar aos detalhes">← Voltar</a><h1>${esc(label)}</h1></div><div class="player-frame"><video id="videoPlayer" controls playsinline autoplay preload="metadata" poster="${esc(safeUrl(episode?.thumbnail || item.background || item.poster))}" src="${esc(url)}">Seu navegador não suporta a reprodução deste vídeo.</video></div><div class="player-tools"><button class="btn outline" data-copy-url>Copiar link</button><a class="btn outline" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir externamente ↗</a>${next ? `<a class="btn primary" href="${next}">Próximo episódio →</a>` : ''}</div><p class="player-message" id="playerMessage">${esc(httpNote)}</p></div>`;
  }
  function routeParts() { return decodeURIComponent(location.hash.replace(/^#\/?/, '') || 'inicio').split('/'); }
  function render() {
    const parts = routeParts(), route = parts[0];
    document.querySelectorAll('[data-nav]').forEach(el => el.classList.toggle('active', el.dataset.nav === (route === 'filme' ? 'filmes' : route === 'serie' ? 'series' : route)));
    $('siteHeader').classList.toggle('scrolled', window.scrollY > 24 || route !== 'inicio');
    if (!state.loaded) { $('main').innerHTML = empty('Seu catálogo ainda não está aqui', `${state.error || 'Coloque catalogo.json na mesma pasta de index.html.'} Você pode abrir um JSON local para conferir o visual antes de publicar.`); return; }
    if (route === 'inicio') $('main').innerHTML = home();
    else if (['filmes','series','minha-lista','buscar'].includes(route)) $('main').innerHTML = listing(route);
    else if (route === 'filme' || route === 'serie') $('main').innerHTML = detail(route, +parts[1]);
    else if (route === 'assistir') $('main').innerHTML = player(parts[1],+parts[2],+parts[3],+parts[4]);
    else $('main').innerHTML = empty('Página não encontrada', 'Volte ao início e escolha um filme ou série.', false);
    bindPlayer(parts);
    document.title = (route === 'filme' || route === 'serie' ? title((route === 'filme' ? state.movies : state.series)[+parts[1]]) + ' · ' : '') + 'NexoPlay';
  }
  function bindPlayer(parts) {
    const video = $('videoPlayer'); if (!video) return;
    const type = parts[1], item = (type === 'filme' ? state.movies : state.series)[+parts[2]];
    const identity = key(type,item);
    const season = type === 'serie' ? item.seasons[+parts[3]] : null;
    const episode = season?.episodes[+parts[4]];
    const id = identity + (season ? `:${season.number ?? 0}:${episode.number ?? +parts[4]+1}` : '');
    video.addEventListener('loadedmetadata', () => { const entry = state.progress[id]; if (entry && entry.time > 10 && video.duration > entry.time + 20) video.currentTime = entry.time; });
    video.addEventListener('timeupdate', () => { const now = Date.now(); if (now - videoSaveTimer < 4000) return; videoSaveTimer = now; state.progress[id] = {identity,time:video.currentTime,updated:now}; save('nexoplay:progress',state.progress); });
    video.addEventListener('ended', () => { delete state.progress[id]; save('nexoplay:progress',state.progress); });
    video.addEventListener('error', () => { $('playerMessage').textContent = 'Não foi possível reproduzir este link aqui. Ele pode ter expirado, estar bloqueado pelo servidor ou usar um formato incompatível. Use “Abrir externamente” ou teste de novo no aplicativo.'; });
  }
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-feature],[data-more],[data-favorite],[data-remove-favorite],[data-remove-progress],[data-copy-url],[data-load-file]'); if (!button) return;
    if (button.dataset.feature !== undefined) { state.featured = +button.dataset.feature; render(); }
    if (button.hasAttribute('data-more')) { state.gridLimit += 48; render(); }
    if (button.dataset.favorite) { const [type, index] = button.dataset.favorite.split(':'); const item = (type === 'filme' ? state.movies : state.series)[+index]; const value = key(type,item); state.favorites = isFavorite(type,item) ? state.favorites.filter(x => x !== value) : [...state.favorites,value]; save('nexoplay:favorites',state.favorites); render(); toast(isFavorite(type,item) ? 'Adicionado à minha lista' : 'Removido da minha lista'); }
    if (button.dataset.removeFavorite) { const [type, index] = button.dataset.removeFavorite.split(':'); const item = (type === 'filme' ? state.movies : state.series)[+index]; state.favorites = state.favorites.filter(x => x !== key(type,item)); save('nexoplay:favorites',state.favorites); render(); toast('Removido dos favoritos'); }
    if (button.dataset.removeProgress) { const [type, index] = button.dataset.removeProgress.split(':'); const item = (type === 'filme' ? state.movies : state.series)[+index]; const identity = key(type,item); for (const [id, entry] of Object.entries(state.progress)) if (entry.identity === identity) delete state.progress[id]; save('nexoplay:progress',state.progress); render(); toast('Removido de Continuar assistindo'); }
    if (button.hasAttribute('data-copy-url')) { const video = $('videoPlayer'); try { await navigator.clipboard.writeText(video.src); toast('Link copiado'); } catch { window.prompt('Copie o link:',video.src); } }
    if (button.hasAttribute('data-load-file')) $('localFile').click();
  });
  $('localFile').addEventListener('change', async event => { const file = event.target.files?.[0]; if (!file) return; try { parse(JSON.parse(await file.text())); toast('Catálogo carregado neste dispositivo'); } catch (error) { toast(error.message); } });
  $('searchToggle').addEventListener('click', () => { $('searchPanel').hidden = false; $('searchInput').focus(); });
  $('searchClose').addEventListener('click', () => { $('searchPanel').hidden = true; $('searchInput').value = ''; state.query = ''; if (location.hash === '#buscar') location.hash = '#inicio'; });
  $('searchInput').addEventListener('input', event => { state.query = event.target.value.trim(); state.gridLimit = 48; if (location.hash !== '#buscar') location.hash = '#buscar'; else render(); });
  document.querySelectorAll('[data-nav]').forEach(link => link.addEventListener('click', () => { state.query = ''; $('searchInput').value = ''; $('searchPanel').hidden = true; }));
  $('avatarButton').addEventListener('click', () => toast(`${state.movies.length} filmes e ${state.series.length} séries no catálogo`));
  document.addEventListener('change', event => { if (event.target.id === 'seasonSelect') { state.season = +event.target.value; render(); } });
  document.addEventListener('error', event => { if (event.target.tagName === 'IMG') event.target.style.display = 'none'; }, true);
  window.addEventListener('hashchange', () => { state.gridLimit = 48; if (!location.hash.startsWith('#/serie/')) state.season = 0; render(); window.scrollTo({top:0,behavior:'instant'}); });
  window.addEventListener('scroll', () => $('siteHeader').classList.toggle('scrolled',window.scrollY > 24), {passive:true});
  loadCatalog();
})();
