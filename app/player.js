/**
 * player.js — Audio Playback Engine for Musicly
 *
 * Wraps the browser's built-in `Audio` object and manages:
 * - Playback state (play, pause, seek, time/duration)
 * - Queue management (play list, add to queue, remove, clear upcoming)
 * - Shuffle mode (non-repeating shuffled traversal order)
 * - Repeat modes ('off' -> 'all' -> 'one')
 */
(function (global) {
  'use strict';

  const Musicly = (global.Musicly = global.Musicly || {});

  const audio = new Audio();
  audio.preload = 'metadata';

  const listeners = new Set();
  const errorListeners = new Set();

  const state = {
    queue: [],
    currentIndex: -1,
    isPlaying: false,
    isLoading: false,
    currentTime: 0,
    duration: 0,
    shuffle: false,
    repeat: 'off', // 'off' | 'all' | 'one'
  };

  // Stores an ordered list of queue indices used when shuffle is enabled
  let shuffleOrder = [];
  let shufflePos = -1;

  /** Rebuild the shuffled traversal order, keeping currentIndex first. */
  function rebuildShuffleOrder() {
    const indices = state.queue.map((_, idx) => idx);
    if (indices.length === 0) {
      shuffleOrder = [];
      shufflePos = -1;
      return;
    }

    const current = state.currentIndex >= 0 ? state.currentIndex : 0;
    const rest = indices.filter((idx) => idx !== current);

    // Fisher-Yates shuffle for remaining indices
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }

    shuffleOrder = [current, ...rest];
    shufflePos = 0;
  }

  /** Return the currently active track object, or null. */
  function getCurrentTrack() {
    if (state.currentIndex < 0 || state.currentIndex >= state.queue.length) {
      return null;
    }
    return state.queue[state.currentIndex];
  }

  /** Emit a state snapshot to all UI subscribers. */
  function notify() {
    const snapshot = getState();
    listeners.forEach((fn) => fn(snapshot));
  }

  function notifyError(message) {
    errorListeners.forEach((fn) => fn(message));
  }

  /** Return a safe read-only snapshot of player state. */
  function getState() {
    return {
      ...state,
      queue: state.queue.slice(),
      currentTrack: getCurrentTrack(),
    };
  }

  /** Load a track at `index` into the Audio object and optionally start playing. */
  function loadIndex(index, autoPlay = true) {
    if (index < 0 || index >= state.queue.length) return;

    state.currentIndex = index;
    const track = state.queue[index];

    if (state.shuffle) {
      const foundPos = shuffleOrder.indexOf(index);
      if (foundPos !== -1) {
        shufflePos = foundPos;
      } else {
        rebuildShuffleOrder();
      }
    }

    state.currentTime = 0;
    state.duration = track.duration || 0;
    state.isLoading = true;

    audio.src = track.audioUrl;
    audio.load();
    updateMediaSession(track);
    notify();

    if (autoPlay) {
      play();
    }
  }

  /** Start or resume playback. */
  function play() {
    if (!getCurrentTrack()) return;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => {
        // Ignore AbortError caused by quickly switching tracks
        if (err && err.name === 'AbortError') return;
        state.isPlaying = false;
        state.isLoading = false;
        notify();
        notifyError('Could not play audio. Check your connection or audio URL.');
      });
    }
  }

  /** Pause playback. */
  function pause() {
    audio.pause();
  }

  /** Toggle between play and pause. */
  function togglePlayPause() {
    if (!getCurrentTrack()) return;
    if (state.isPlaying) {
      pause();
    } else {
      play();
    }
  }

  /**
   * Play a track and optionally replace the queue with `trackList`.
   * Pass `{ shuffle: true }` to start playing a list shuffled.
   */
  function playTrack(track, trackList, options = {}) {
    if (!track) return;

    const list = Array.isArray(trackList) && trackList.length > 0 ? trackList.slice() : [track];
    let targetIndex = list.findIndex((t) => t.id === track.id);
    if (targetIndex === -1) {
      list.unshift(track);
      targetIndex = 0;
    }

    state.queue = list;
    state.currentIndex = targetIndex;

    if (typeof options.shuffle === 'boolean') {
      state.shuffle = options.shuffle;
    }
    if (state.shuffle) {
      rebuildShuffleOrder();
    }

    loadIndex(targetIndex, true);
  }

  /** Jump directly to a specific index in the current queue. */
  function playQueueIndex(index) {
    loadIndex(index, true);
  }

  /** Add a track to the end of the queue (starts playing if queue was empty). */
  function addToQueue(track) {
    if (!track) return;

    if (state.queue.length === 0) {
      playTrack(track, [track]);
      return;
    }

    state.queue.push({ ...track });
    if (state.shuffle) {
      shuffleOrder.push(state.queue.length - 1);
    }
    notify();
  }

  /** Remove a track from the queue by index. */
  function removeFromQueue(index) {
    if (index < 0 || index >= state.queue.length) return;

    const removingCurrent = index === state.currentIndex;
    state.queue.splice(index, 1);

    if (state.queue.length === 0) {
      audio.pause();
      audio.removeAttribute('src');
      state.currentIndex = -1;
      state.isPlaying = false;
      state.isLoading = false;
      state.currentTime = 0;
      state.duration = 0;
      shuffleOrder = [];
      shufflePos = -1;
      notify();
      return;
    }

    if (index < state.currentIndex) {
      state.currentIndex -= 1;
    } else if (removingCurrent) {
      const nextIdx = Math.min(index, state.queue.length - 1);
      if (state.shuffle) rebuildShuffleOrder();
      loadIndex(nextIdx, state.isPlaying);
      return;
    }

    if (state.shuffle) rebuildShuffleOrder();
    notify();
  }

  /** Remove all tracks except the currently playing track. */
  function clearUpcoming() {
    const current = getCurrentTrack();
    if (!current) {
      state.queue = [];
      state.currentIndex = -1;
    } else {
      state.queue = [current];
      state.currentIndex = 0;
    }
    if (state.shuffle) rebuildShuffleOrder();
    notify();
  }

  /** Move to the next track respecting shuffle and repeat settings. */
  function next(options = {}) {
    if (state.queue.length === 0) return;

    if (state.shuffle) {
      if (shufflePos + 1 < shuffleOrder.length) {
        shufflePos += 1;
        loadIndex(shuffleOrder[shufflePos], true);
      } else if (state.repeat === 'all' || !options.fromEnded) {
        rebuildShuffleOrder();
        shufflePos = shuffleOrder.length > 1 ? 1 : 0;
        loadIndex(shuffleOrder[shufflePos], true);
      } else {
        stopAtEnd();
      }
      return;
    }

    if (state.currentIndex + 1 < state.queue.length) {
      loadIndex(state.currentIndex + 1, true);
    } else if (state.repeat === 'all' || !options.fromEnded) {
      loadIndex(0, true);
    } else {
      stopAtEnd();
    }
  }

  /** Restart current track if > 3s in, otherwise move to previous track. */
  function previous() {
    if (state.queue.length === 0) return;

    if (audio.currentTime > 3) {
      seek(0);
      return;
    }

    if (state.shuffle) {
      if (shufflePos > 0) {
        shufflePos -= 1;
        loadIndex(shuffleOrder[shufflePos], true);
      } else {
        seek(0);
      }
      return;
    }

    if (state.currentIndex > 0) {
      loadIndex(state.currentIndex - 1, true);
    } else if (state.repeat === 'all') {
      loadIndex(state.queue.length - 1, true);
    } else {
      seek(0);
    }
  }

  /** Stop cleanly when the queue finishes with repeat set to 'off'. */
  function stopAtEnd() {
    audio.pause();
    audio.currentTime = 0;
    state.isPlaying = false;
    state.currentTime = 0;
    notify();
  }

  /** Seek to a specific position in seconds. */
  function seek(seconds) {
    if (!getCurrentTrack()) return;
    const max = state.duration || audio.duration || 0;
    const clamped = Math.max(0, Math.min(seconds, max || 0));
    audio.currentTime = clamped;
    state.currentTime = clamped;
    notify();
  }

  /** Toggle shuffle mode on/off. */
  function toggleShuffle() {
    state.shuffle = !state.shuffle;
    if (state.shuffle) {
      rebuildShuffleOrder();
    }
    notify();
    return state.shuffle;
  }

  /** Cycle repeat mode: 'off' -> 'all' -> 'one' -> 'off'. */
  function cycleRepeat() {
    const order = ['off', 'all', 'one'];
    const nextIdx = (order.indexOf(state.repeat) + 1) % order.length;
    state.repeat = order[nextIdx];
    notify();
    return state.repeat;
  }

  /** Sync browser Media Session metadata & hardware controls if supported. */
  function updateMediaSession(track) {
    if (!('mediaSession' in navigator) || !track) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || 'Musicly',
      });
      navigator.mediaSession.setActionHandler('play', play);
      navigator.mediaSession.setActionHandler('pause', pause);
      navigator.mediaSession.setActionHandler('previoustrack', previous);
      navigator.mediaSession.setActionHandler('nexttrack', () => next());
    } catch (_) {
      // Ignore unsupported MediaSession handlers
    }
  }

  // Wire browser Audio element events
  audio.addEventListener('play', () => {
    state.isPlaying = true;
    state.isLoading = false;
    notify();
  });

  audio.addEventListener('pause', () => {
    state.isPlaying = false;
    notify();
  });

  audio.addEventListener('waiting', () => {
    state.isLoading = true;
    notify();
  });

  audio.addEventListener('canplay', () => {
    state.isLoading = false;
    notify();
  });

  audio.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      state.duration = audio.duration;
      notify();
    }
  });

  audio.addEventListener('timeupdate', () => {
    state.currentTime = audio.currentTime || 0;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      state.duration = audio.duration;
    }
    notify();
  });

  audio.addEventListener('ended', () => {
    if (state.repeat === 'one') {
      audio.currentTime = 0;
      play();
    } else {
      next({ fromEnded: true });
    }
  });

  audio.addEventListener('error', () => {
    state.isPlaying = false;
    state.isLoading = false;
    notify();
    if (getCurrentTrack()) {
      notifyError('Unable to stream this track right now.');
    }
  });

  /** Subscribe to player state updates. Immediately invokes listener once. */
  function subscribe(fn) {
    listeners.add(fn);
    fn(getState());
    return () => listeners.delete(fn);
  }

  /** Subscribe to playback error messages. */
  function onError(fn) {
    errorListeners.add(fn);
    return () => errorListeners.delete(fn);
  }

  Musicly.Player = {
    playTrack,
    playQueueIndex,
    addToQueue,
    removeFromQueue,
    clearUpcoming,
    togglePlayPause,
    play,
    pause,
    next,
    previous,
    seek,
    toggleShuffle,
    cycleRepeat,
    getState,
    subscribe,
    onError,
  };
})(window);
