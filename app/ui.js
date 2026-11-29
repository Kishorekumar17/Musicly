/**
 * ui.js — UI Controller & DOM Rendering for Musicly
 *
 * Connects `Sources`, `Playlists`, and `Player` to index.html.
 * Handles screen navigation, track lists, playlist modals,
 * mini-player bar, and the full-screen Now Playing + Queue view.
 */
(function (global) {
  'use strict';

  const Musicly = (global.Musicly = global.Musicly || {});
  const { Sources, Playlists, Player } = Musicly;

  // Local UI state
  const uiState = {
    activeScreen: 'home', // 'home' | 'search' | 'library'
    selectedPlaylistId: null,
    searchQuery: '',
    selectedGenre: 'All',
    allTracks: [],
    searchResults: [],
    pendingTrackForPlaylist: null,
    playlistFormMode: 'create', // 'create' | 'rename'
    editingPlaylistId: null,
    deletingPlaylistId: null,
    isSeekingMini: false,
    isSeekingNp: false,
    toastTimer: null,
  };

  // Cached DOM references
  const dom = {};

  function cacheDom() {
    const ids = [
      'home-greeting',
      'home-featured-grid',
      'home-track-count',
      'home-track-list',
      'btn-shuffle-all-home',
      'search-input',
      'btn-clear-search',
      'search-genre-chips',
      'search-results-heading',
      'search-results-count',
      'search-results-list',
      'search-empty-state',
      'library-overview',
      'library-detail',
      'library-playlist-grid',
      'library-empty-state',
      'btn-new-playlist',
      'btn-back-to-library',
      'btn-rename-playlist',
      'btn-delete-playlist',
      'playlist-detail-art',
      'playlist-detail-name',
      'playlist-detail-meta',
      'btn-play-playlist',
      'btn-shuffle-playlist',
      'playlist-detail-tracks',
      'playlist-detail-empty',
      'mini-player',
      'mini-progress-slider',
      'mini-art',
      'mini-title',
      'mini-artist',
      'btn-open-now-playing',
      'mini-btn-prev',
      'mini-btn-play',
      'mini-btn-next',
      'screen-now-playing',
      'np-backdrop',
      'btn-close-now-playing',
      'btn-toggle-queue',
      'btn-open-queue-header',
      'np-source-tag',
      'np-artwork',
      'np-title',
      'np-artist',
      'np-btn-add-playlist',
      'np-progress-slider',
      'np-current-time',
      'np-duration',
      'np-btn-shuffle',
      'np-btn-prev',
      'np-btn-play',
      'np-btn-next',
      'np-btn-repeat',
      'np-repeat-badge',
      'np-queue-list',
      'np-queue-empty',
      'btn-clear-queue',
      'modal-playlist-form',
      'modal-playlist-title',
      'playlist-form',
      'playlist-name-input',
      'btn-cancel-playlist-form',
      'modal-delete-playlist',
      'modal-delete-message',
      'btn-cancel-delete',
      'btn-confirm-delete',
      'modal-add-to-playlist',
      'modal-add-track-label',
      'add-to-playlist-list',
      'btn-close-add-modal',
      'btn-quick-create-and-add',
      'sidebar-source-badge',
      'toast',
    ];
    ids.forEach((id) => {
      dom[id] = document.getElementById(id);
    });

    dom.screens = {
      home: document.getElementById('screen-home'),
      search: document.getElementById('screen-search'),
      library: document.getElementById('screen-library'),
    };
    dom.navButtons = document.querySelectorAll('[data-screen]');
  }

  /* ========================================================================
     Formatting & Artwork Helpers
     ======================================================================== */

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Build crisp inline artwork markup using gradient colors or an imageUrl. */
  function renderArtworkHtml(artwork, label) {
    if (artwork && artwork.imageUrl) {
      return `<img src="${escapeHtml(artwork.imageUrl)}" alt="${escapeHtml(label)}" style="width:100%;height:100%;object-fit:cover;display:block;" />`;
    }
    const bg1 = (artwork && artwork.bg1) || '#7c5cff';
    const bg2 = (artwork && artwork.bg2) || '#22d3ee';
    return `
      <div style="width:100%;height:100%;display:grid;place-items:center;background:linear-gradient(135deg, ${escapeHtml(bg1)}, ${escapeHtml(bg2)});">
        <svg viewBox="0 0 24 24" width="42%" height="42%" fill="none" stroke="rgba(255,255,255,0.9)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      </div>
    `;
  }

  function renderPlaylistArtHtml(playlist) {
    const firstTrack = playlist.tracks && playlist.tracks[0];
    if (firstTrack) {
      return renderArtworkHtml(firstTrack.artwork, playlist.name);
    }
    return `
      <div style="width:100%;height:100%;display:grid;place-items:center;background:linear-gradient(135deg, #252b42, #161a29);">
        <svg viewBox="0 0 24 24" width="38%" height="38%" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      </div>
    `;
  }

  function showToast(message) {
    if (!dom.toast) return;
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    clearTimeout(uiState.toastTimer);
    uiState.toastTimer = setTimeout(() => {
      dom.toast.hidden = true;
    }, 2400);
  }

  function updateGreeting() {
    const hour = new Date().getHours();
    let text = 'Good evening';
    if (hour < 12) text = 'Good morning';
    else if (hour < 18) text = 'Good afternoon';
    dom['home-greeting'].textContent = text;
  }

  /* ========================================================================
     Navigation & Screen Switching
     ======================================================================== */

  function switchScreen(screenName) {
    if (!dom.screens[screenName]) return;
    uiState.activeScreen = screenName;

    Object.entries(dom.screens).forEach(([key, el]) => {
      const isActive = key === screenName;
      el.classList.toggle('active', isActive);
      el.hidden = !isActive;
    });

    dom.navButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.screen === screenName);
    });

    if (screenName === 'library') {
      renderLibrary();
    }
  }

  function openNowPlaying(showQueueTab = false) {
    dom['screen-now-playing'].hidden = false;
    dom['screen-now-playing'].classList.toggle('show-queue', showQueueTab);
    dom['btn-toggle-queue'].classList.toggle('is-active', showQueueTab);
  }

  function closeNowPlaying() {
    dom['screen-now-playing'].hidden = true;
    dom['screen-now-playing'].classList.remove('show-queue');
    dom['btn-toggle-queue'].classList.remove('is-active');
  }

  /* ========================================================================
     Shared Track List Renderer
     ======================================================================== */

  /**
   * Render a list of tracks into `container`.
   * Options:
   * - contextList: Track[] passed as queue when playing a track
   * - playlistId: string (when inside a playlist detail view, shows Remove button)
   */
  function renderTrackList(container, tracks, options = {}) {
    const currentTrack = Player.getState().currentTrack;
    const contextList = options.contextList || tracks;
    const playlistId = options.playlistId || null;

    container.innerHTML = '';

    tracks.forEach((track) => {
      const isPlayingTrack = currentTrack && currentTrack.id === track.id;
      const row = document.createElement('div');
      row.className = 'track-row' + (isPlayingTrack ? ' is-playing' : '');
      row.dataset.trackId = track.id;

      const secondaryAction = playlistId
        ? `<button class="icon-btn" data-action="remove-from-playlist" type="button" aria-label="Remove ${escapeHtml(track.title)} from playlist" title="Remove from playlist">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12h14" />
            </svg>
          </button>`
        : `<button class="icon-btn" data-action="add-playlist" type="button" aria-label="Add ${escapeHtml(track.title)} to playlist" title="Add to playlist">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 5v14" />
              <path d="M5 12h14" />
            </svg>
          </button>`;

      row.innerHTML = `
        <button class="track-play-area" data-action="play" type="button">
          <div class="track-art">${renderArtworkHtml(track.artwork, track.title)}</div>
          <div class="track-info">
            <span class="track-title">${escapeHtml(track.title)}</span>
            <span class="track-sub">${escapeHtml(track.artist)} • ${escapeHtml(track.genre || track.album)}</span>
          </div>
        </button>
        <span class="track-duration">${formatTime(track.duration)}</span>
        <div class="track-actions">
          <button class="icon-btn" data-action="add-queue" type="button" aria-label="Add ${escapeHtml(track.title)} to queue" title="Add to queue">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 6h12" />
              <path d="M3 12h12" />
              <path d="M3 18h8" />
              <path d="M19 14v6" />
              <path d="M16 17h6" />
            </svg>
          </button>
          ${secondaryAction}
        </div>
      `;

      row.querySelector('[data-action="play"]').addEventListener('click', () => {
        Player.playTrack(track, contextList);
      });

      row.querySelector('[data-action="add-queue"]').addEventListener('click', () => {
        Player.addToQueue(track);
        showToast(`Added "${track.title}" to queue`);
      });

      if (playlistId) {
        row.querySelector('[data-action="remove-from-playlist"]').addEventListener('click', () => {
          Playlists.removeTrack(playlistId, track.id);
          showToast(`Removed "${track.title}"`);
        });
      } else {
        row.querySelector('[data-action="add-playlist"]').addEventListener('click', () => {
          openAddToPlaylistModal(track);
        });
      }

      container.appendChild(row);
    });
  }

  /* ========================================================================
     Home Screen
     ======================================================================== */

  function renderHome() {
    const tracks = uiState.allTracks;
    dom['home-track-count'].textContent = `${tracks.length} ${tracks.length === 1 ? 'song' : 'songs'}`;

    // Featured top 4 cards
    const featured = tracks.slice(0, 4);
    dom['home-featured-grid'].innerHTML = '';
    featured.forEach((track) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'feature-card';
      card.innerHTML = `
        <div class="feature-card-art">${renderArtworkHtml(track.artwork, track.title)}</div>
        <div class="feature-card-title">${escapeHtml(track.title)}</div>
        <div class="feature-card-sub">${escapeHtml(track.artist)}</div>
      `;
      card.addEventListener('click', () => {
        Player.playTrack(track, tracks);
      });
      dom['home-featured-grid'].appendChild(card);
    });

    renderTrackList(dom['home-track-list'], tracks, { contextList: tracks });
  }

  /* ========================================================================
     Search Screen
     ======================================================================== */

  async function renderGenreChips() {
    const genres = await Sources.getGenres();
    dom['search-genre-chips'].innerHTML = '';

    genres.forEach((genre) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (uiState.selectedGenre === genre ? ' active' : '');
      btn.textContent = genre;
      btn.addEventListener('click', () => {
        uiState.selectedGenre = genre;
        renderGenreChips();
        runSearch();
      });
      dom['search-genre-chips'].appendChild(btn);
    });
  }

  async function runSearch() {
    const query = uiState.searchQuery;
    const genre = uiState.selectedGenre;
    dom['btn-clear-search'].hidden = query.length === 0;

    const results = await Sources.searchTracks(query, genre);
    uiState.searchResults = results;

    dom['search-results-heading'].textContent = query ? `Results for "${query}"` : genre === 'All' ? 'All Tracks' : genre;
    dom['search-results-count'].textContent = `${results.length} ${results.length === 1 ? 'result' : 'results'}`;

    dom['search-empty-state'].hidden = results.length > 0;
    renderTrackList(dom['search-results-list'], results, { contextList: results });
  }

  /* ========================================================================
     Library & Playlists Screen
     ======================================================================== */

  function renderLibrary() {
    if (uiState.selectedPlaylistId) {
      const playlist = Playlists.getById(uiState.selectedPlaylistId);
      if (playlist) {
        renderPlaylistDetail(playlist);
        return;
      }
      uiState.selectedPlaylistId = null;
    }

    dom['library-overview'].hidden = false;
    dom['library-detail'].hidden = true;

    const playlists = Playlists.getAll();
    dom['library-empty-state'].hidden = playlists.length > 0;
    dom['library-playlist-grid'].innerHTML = '';

    playlists.forEach((pl) => {
      const card = document.createElement('div');
      card.className = 'playlist-card';
      const countLabel = `${pl.tracks.length} ${pl.tracks.length === 1 ? 'song' : 'songs'}`;

      card.innerHTML = `
        <button class="playlist-card-open" type="button">
          <div class="playlist-cover">${renderPlaylistArtHtml(pl)}</div>
          <div class="playlist-card-name">${escapeHtml(pl.name)}</div>
        </button>
        <div class="playlist-card-footer">
          <span class="playlist-card-meta">${countLabel}</span>
          <button class="icon-btn" data-action="play-pl" type="button" aria-label="Play ${escapeHtml(pl.name)}" title="Play playlist">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        </div>
      `;

      card.querySelector('.playlist-card-open').addEventListener('click', () => {
        uiState.selectedPlaylistId = pl.id;
        renderLibrary();
      });

      card.querySelector('[data-action="play-pl"]').addEventListener('click', () => {
        if (pl.tracks.length === 0) {
          showToast('Playlist is empty');
          return;
        }
        Player.playTrack(pl.tracks[0], pl.tracks);
      });

      dom['library-playlist-grid'].appendChild(card);
    });
  }

  function renderPlaylistDetail(playlist) {
    dom['library-overview'].hidden = true;
    dom['library-detail'].hidden = false;

    dom['playlist-detail-art'].innerHTML = renderPlaylistArtHtml(playlist);
    dom['playlist-detail-name'].textContent = playlist.name;
    const countLabel = `${playlist.tracks.length} ${playlist.tracks.length === 1 ? 'song' : 'songs'}`;
    dom['playlist-detail-meta'].textContent = countLabel;

    dom['playlist-detail-empty'].hidden = playlist.tracks.length > 0;
    renderTrackList(dom['playlist-detail-tracks'], playlist.tracks, {
      contextList: playlist.tracks,
      playlistId: playlist.id,
    });
  }

  /* ========================================================================
     Modals: Create/Rename, Delete, Add-to-Playlist
     ======================================================================== */

  function openPlaylistFormModal(mode, playlistId = null) {
    uiState.playlistFormMode = mode;
    uiState.editingPlaylistId = playlistId;

    if (mode === 'rename' && playlistId) {
      const existing = Playlists.getById(playlistId);
      dom['modal-playlist-title'].textContent = 'Rename Playlist';
      dom['playlist-name-input'].value = existing ? existing.name : '';
    } else {
      dom['modal-playlist-title'].textContent = 'New Playlist';
      dom['playlist-name-input'].value = '';
    }

    dom['modal-playlist-form'].hidden = false;
    setTimeout(() => dom['playlist-name-input'].focus(), 20);
  }

  function closePlaylistFormModal() {
    dom['modal-playlist-form'].hidden = true;
    uiState.editingPlaylistId = null;
    uiState.pendingTrackForPlaylist = null;
  }

  function openDeleteModal(playlistId) {
    const playlist = Playlists.getById(playlistId);
    if (!playlist) return;

    uiState.deletingPlaylistId = playlistId;
    dom['modal-delete-message'].textContent = `Delete "${playlist.name}"? This only removes the playlist, not the songs.`;
    dom['modal-delete-playlist'].hidden = false;
  }

  function closeDeleteModal() {
    dom['modal-delete-playlist'].hidden = true;
    uiState.deletingPlaylistId = null;
  }

  function openAddToPlaylistModal(track) {
    if (!track) {
      showToast('Select a song first');
      return;
    }
    uiState.pendingTrackForPlaylist = track;
    dom['modal-add-track-label'].textContent = `${track.title} — ${track.artist}`;
    renderAddToPlaylistPicker();
    dom['modal-add-to-playlist'].hidden = false;
  }

  function closeAddToPlaylistModal() {
    dom['modal-add-to-playlist'].hidden = true;
    uiState.pendingTrackForPlaylist = null;
  }

  function renderAddToPlaylistPicker() {
    const playlists = Playlists.getAll();
    const track = uiState.pendingTrackForPlaylist;
    dom['add-to-playlist-list'].innerHTML = '';

    if (playlists.length === 0) {
      dom['add-to-playlist-list'].innerHTML = '<p class="empty-subtitle">No playlists yet. Create one below.</p>';
      return;
    }

    playlists.forEach((pl) => {
      const alreadyIn = track && pl.tracks.some((t) => t.id === track.id);
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'picker-item';
      item.innerHTML = `
        <span>${escapeHtml(pl.name)}</span>
        <span class="picker-item-sub">${alreadyIn ? 'Added ✓' : `${pl.tracks.length} songs`}</span>
      `;
      item.addEventListener('click', () => {
        if (!track) return;
        const result = Playlists.addTrack(pl.id, track);
        closeAddToPlaylistModal();
        if (result.added) {
          showToast(`Added to "${result.playlistName}"`);
        } else if (result.reason === 'duplicate') {
          showToast(`Already in "${result.playlistName}"`);
        }
      });
      dom['add-to-playlist-list'].appendChild(item);
    });
  }

  /* ========================================================================
     Player UI Sync (Mini-Player, Now Playing, Queue)
     ======================================================================== */

  function updateSliderVisual(slider, current, duration) {
    const max = duration > 0 ? duration : 100;
    const val = duration > 0 ? Math.min(current, max) : 0;
    const pct = max > 0 ? (val / max) * 100 : 0;
    slider.max = String(max);
    slider.value = String(val);
    slider.style.setProperty('--progress', `${pct.toFixed(2)}%`);
  }

  function updatePlayButtons(isPlaying) {
    [dom['mini-btn-play'], dom['np-btn-play']].forEach((btn) => {
      btn.classList.toggle('is-playing', Boolean(isPlaying));
      btn.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
      btn.setAttribute('aria-pressed', String(Boolean(isPlaying)));
    });
  }

  function renderQueue(playerState) {
    const { queue, currentIndex } = playerState;
    dom['np-queue-empty'].hidden = queue.length > 0;
    dom['np-queue-list'].innerHTML = '';

    queue.forEach((track, idx) => {
      const isCurrent = idx === currentIndex;
      const row = document.createElement('div');
      row.className = 'queue-row' + (isCurrent ? ' is-current' : '');

      row.innerHTML = `
        <button class="queue-select-btn" type="button">
          <span class="queue-index">${isCurrent ? '▶' : idx + 1}</span>
          <div class="track-info">
            <span class="track-title">${escapeHtml(track.title)}</span>
            <span class="track-sub">${escapeHtml(track.artist)}</span>
          </div>
        </button>
        <button class="icon-btn" data-action="remove-q" type="button" aria-label="Remove from queue" title="Remove">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      `;

      row.querySelector('.queue-select-btn').addEventListener('click', () => {
        Player.playQueueIndex(idx);
      });

      row.querySelector('[data-action="remove-q"]').addEventListener('click', () => {
        Player.removeFromQueue(idx);
      });

      dom['np-queue-list'].appendChild(row);
    });
  }

  let lastRenderedTrackId = null;
  let lastQueueSignature = '';

  function syncPlayerUI(playerState) {
    const track = playerState.currentTrack;

    updatePlayButtons(playerState.isPlaying);

    // Update Shuffle & Repeat buttons
    dom['np-btn-shuffle'].classList.toggle('is-active', playerState.shuffle);
    dom['np-btn-shuffle'].setAttribute('aria-pressed', String(playerState.shuffle));

    const repeatActive = playerState.repeat !== 'off';
    dom['np-btn-repeat'].classList.toggle('is-active', repeatActive);
    dom['np-repeat-badge'].hidden = playerState.repeat !== 'one';
    dom['np-btn-repeat'].setAttribute('aria-label', `Repeat mode: ${playerState.repeat}`);

    // Update Track Info & Artwork when active track changes
    const trackId = track ? track.id : null;
    if (trackId !== lastRenderedTrackId) {
      lastRenderedTrackId = trackId;

      if (track) {
        dom['mini-title'].textContent = track.title;
        dom['mini-artist'].textContent = track.artist;
        dom['mini-art'].innerHTML = renderArtworkHtml(track.artwork, track.title);

        dom['np-title'].textContent = track.title;
        dom['np-artist'].textContent = `${track.artist}${track.album ? ' • ' + track.album : ''}`;
        dom['np-artwork'].innerHTML = renderArtworkHtml(track.artwork, track.title);
        dom['np-source-tag'].textContent = track.sourceLabel || track.source || 'Audio';

        const bg1 = (track.artwork && track.artwork.bg1) || '#7c5cff';
        dom['np-backdrop'].style.background = `radial-gradient(circle at 50% 22%, ${bg1}55, transparent 62%)`;
      } else {
        dom['mini-title'].textContent = 'Select a song';
        dom['mini-artist'].textContent = 'Musicly';
        dom['mini-art'].innerHTML = renderArtworkHtml(null, 'Musicly');

        dom['np-title'].textContent = 'No track selected';
        dom['np-artist'].textContent = 'Pick a song to start listening';
        dom['np-artwork'].innerHTML = renderArtworkHtml(null, 'Musicly');
        dom['np-source-tag'].textContent = 'Sample Library';
      }

      // Highlight active track across visible lists
      document.querySelectorAll('.track-row').forEach((row) => {
        row.classList.toggle('is-playing', Boolean(trackId && row.dataset.trackId === trackId));
      });
    }

    // Update Time & Sliders (skip while user is dragging)
    const duration = playerState.duration || 0;
    const current = playerState.currentTime || 0;

    if (!uiState.isSeekingMini) {
      updateSliderVisual(dom['mini-progress-slider'], current, duration);
    }
    if (!uiState.isSeekingNp) {
      updateSliderVisual(dom['np-progress-slider'], current, duration);
      dom['np-current-time'].textContent = formatTime(current);
    }
    dom['np-duration'].textContent = formatTime(duration);

    // Re-render queue only when queue contents or currentIndex change
    const sig = `${playerState.currentIndex}|${playerState.queue.map((t) => t.id).join(',')}`;
    if (sig !== lastQueueSignature) {
      lastQueueSignature = sig;
      renderQueue(playerState);
    }
  }

  /* ========================================================================
     Event Wiring
     ======================================================================== */

  function bindProgressSlider(slider, seekingKey, updateTimeLabel) {
    slider.addEventListener('pointerdown', () => {
      uiState[seekingKey] = true;
    });
    slider.addEventListener('input', () => {
      uiState[seekingKey] = true;
      const val = Number(slider.value);
      const max = Number(slider.max) || 100;
      slider.style.setProperty('--progress', `${((val / max) * 100).toFixed(2)}%`);
      if (updateTimeLabel) {
        dom['np-current-time'].textContent = formatTime(val);
      }
    });
    const commitSeek = () => {
      if (!uiState[seekingKey]) return;
      uiState[seekingKey] = false;
      Player.seek(Number(slider.value));
    };
    slider.addEventListener('change', commitSeek);
    slider.addEventListener('pointerup', commitSeek);
    slider.addEventListener('pointercancel', commitSeek);
  }

  function bindEvents() {
    // Navigation tabs (mobile & desktop)
    dom.navButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.screen === 'library' && uiState.activeScreen === 'library') {
          uiState.selectedPlaylistId = null;
        }
        switchScreen(btn.dataset.screen);
      });
    });

    // Home Shuffle All
    dom['btn-shuffle-all-home'].addEventListener('click', () => {
      if (uiState.allTracks.length === 0) return;
      const randomIndex = Math.floor(Math.random() * uiState.allTracks.length);
      Player.playTrack(uiState.allTracks[randomIndex], uiState.allTracks, { shuffle: true });
    });

    // Search input & clear
    dom['search-input'].addEventListener('input', (e) => {
      uiState.searchQuery = e.target.value;
      runSearch();
    });
    dom['btn-clear-search'].addEventListener('click', () => {
      uiState.searchQuery = '';
      dom['search-input'].value = '';
      runSearch();
      dom['search-input'].focus();
    });

    // Library & Playlist Detail actions
    dom['btn-new-playlist'].addEventListener('click', () => openPlaylistFormModal('create'));
    dom['btn-back-to-library'].addEventListener('click', () => {
      uiState.selectedPlaylistId = null;
      renderLibrary();
    });
    dom['btn-rename-playlist'].addEventListener('click', () => {
      if (uiState.selectedPlaylistId) {
        openPlaylistFormModal('rename', uiState.selectedPlaylistId);
      }
    });
    dom['btn-delete-playlist'].addEventListener('click', () => {
      if (uiState.selectedPlaylistId) {
        openDeleteModal(uiState.selectedPlaylistId);
      }
    });
    dom['btn-play-playlist'].addEventListener('click', () => {
      const pl = Playlists.getById(uiState.selectedPlaylistId);
      if (!pl || pl.tracks.length === 0) {
        showToast('Add some songs to play this playlist');
        return;
      }
      Player.playTrack(pl.tracks[0], pl.tracks, { shuffle: false });
    });
    dom['btn-shuffle-playlist'].addEventListener('click', () => {
      const pl = Playlists.getById(uiState.selectedPlaylistId);
      if (!pl || pl.tracks.length === 0) {
        showToast('Add some songs to shuffle this playlist');
        return;
      }
      const idx = Math.floor(Math.random() * pl.tracks.length);
      Player.playTrack(pl.tracks[idx], pl.tracks, { shuffle: true });
    });

    // Mini-player & Now Playing controls
    dom['btn-open-now-playing'].addEventListener('click', () => openNowPlaying(false));
    dom['btn-open-queue-header'].addEventListener('click', () => openNowPlaying(true));
    dom['btn-close-now-playing'].addEventListener('click', closeNowPlaying);
    dom['btn-toggle-queue'].addEventListener('click', () => {
      const showing = dom['screen-now-playing'].classList.toggle('show-queue');
      dom['btn-toggle-queue'].classList.toggle('is-active', showing);
    });

    dom['mini-btn-play'].addEventListener('click', Player.togglePlayPause);
    dom['mini-btn-prev'].addEventListener('click', Player.previous);
    dom['mini-btn-next'].addEventListener('click', () => Player.next());

    dom['np-btn-play'].addEventListener('click', Player.togglePlayPause);
    dom['np-btn-prev'].addEventListener('click', Player.previous);
    dom['np-btn-next'].addEventListener('click', () => Player.next());
    dom['np-btn-shuffle'].addEventListener('click', Player.toggleShuffle);
    dom['np-btn-repeat'].addEventListener('click', Player.cycleRepeat);
    dom['np-btn-add-playlist'].addEventListener('click', () => {
      openAddToPlaylistModal(Player.getState().currentTrack);
    });
    dom['btn-clear-queue'].addEventListener('click', () => {
      Player.clearUpcoming();
      showToast('Cleared upcoming queue');
    });

    bindProgressSlider(dom['mini-progress-slider'], 'isSeekingMini', false);
    bindProgressSlider(dom['np-progress-slider'], 'isSeekingNp', true);

    // Playlist Create/Rename Form Modal
    dom['btn-cancel-playlist-form'].addEventListener('click', closePlaylistFormModal);
    dom['modal-playlist-form'].addEventListener('click', (e) => {
      if (e.target === dom['modal-playlist-form']) closePlaylistFormModal();
    });
    dom['playlist-form'].addEventListener('submit', (e) => {
      e.preventDefault();
      const name = dom['playlist-name-input'].value.trim();
      if (!name) return;

      if (uiState.playlistFormMode === 'rename' && uiState.editingPlaylistId) {
        Playlists.rename(uiState.editingPlaylistId, name);
        showToast(`Renamed to "${name}"`);
        closePlaylistFormModal();
      } else {
        const pendingTrack = uiState.pendingTrackForPlaylist;
        const created = Playlists.create(name);
        closePlaylistFormModal();
        if (created && pendingTrack) {
          Playlists.addTrack(created.id, pendingTrack);
          showToast(`Created "${created.name}" and added song`);
        } else if (created) {
          showToast(`Created "${created.name}"`);
        }
      }
    });

    // Delete Playlist Modal
    dom['btn-cancel-delete'].addEventListener('click', closeDeleteModal);
    dom['modal-delete-playlist'].addEventListener('click', (e) => {
      if (e.target === dom['modal-delete-playlist']) closeDeleteModal();
    });
    dom['btn-confirm-delete'].addEventListener('click', () => {
      if (uiState.deletingPlaylistId) {
        Playlists.remove(uiState.deletingPlaylistId);
        if (uiState.selectedPlaylistId === uiState.deletingPlaylistId) {
          uiState.selectedPlaylistId = null;
        }
        showToast('Playlist deleted');
      }
      closeDeleteModal();
    });

    // Add to Playlist Modal
    dom['btn-close-add-modal'].addEventListener('click', closeAddToPlaylistModal);
    dom['modal-add-to-playlist'].addEventListener('click', (e) => {
      if (e.target === dom['modal-add-to-playlist']) closeAddToPlaylistModal();
    });
    dom['btn-quick-create-and-add'].addEventListener('click', () => {
      const pending = uiState.pendingTrackForPlaylist;
      dom['modal-add-to-playlist'].hidden = true;
      uiState.pendingTrackForPlaylist = pending;
      openPlaylistFormModal('create');
    });

    // Escape key closes active modal or Now Playing overlay
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!dom['modal-playlist-form'].hidden) closePlaylistFormModal();
      else if (!dom['modal-delete-playlist'].hidden) closeDeleteModal();
      else if (!dom['modal-add-to-playlist'].hidden) closeAddToPlaylistModal();
      else if (!dom['screen-now-playing'].hidden) closeNowPlaying();
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */

  async function init() {
    cacheDom();
    updateGreeting();
    bindEvents();

    // Update sidebar active source badge
    const providers = Sources.getProviders().map((p) => p.label).join(', ');
    dom['sidebar-source-badge'].textContent = `Source: ${providers}`;

    // Load initial tracks from Sources plug-in layer
    uiState.allTracks = await Sources.getAllTracks();
    renderHome();
    await renderGenreChips();
    await runSearch();
    renderLibrary();

    // Reactive subscriptions
    Playlists.subscribe(() => {
      if (uiState.activeScreen === 'library') {
        renderLibrary();
      }
      if (!dom['modal-add-to-playlist'].hidden) {
        renderAddToPlaylistPicker();
      }
    });

    Player.subscribe(syncPlayerUI);
    Player.onError((msg) => showToast(msg));
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
