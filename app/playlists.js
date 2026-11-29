/**
 * playlists.js — Playlist Management & localStorage Persistence
 *
 * Stores user playlists in browser localStorage so they persist across reloads.
 * Each playlist stores lightweight track snapshots so playlists still display
 * even if a remote source is temporarily offline.
 */
(function (global) {
  'use strict';

  const Musicly = (global.Musicly = global.Musicly || {});
  const STORAGE_KEY = 'musicly_playlists_v1';
  const listeners = new Set();

  let playlists = loadFromStorage();

  /** Generate a simple unique ID for a new playlist. */
  function createId() {
    return 'pl_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
  }

  /** Load playlists from localStorage or seed starter playlists on first run. */
  function loadFromStorage() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (err) {
      console.warn('Could not read playlists from localStorage:', err);
    }

    // Seed starter playlists only on first run
    const samples = (Musicly.Sources && Musicly.Sources.SAMPLE_TRACKS) || [];
    const starter = [
      {
        id: 'pl_favorites',
        name: 'Favorites',
        createdAt: Date.now(),
        tracks: samples.slice(0, 2),
      },
      {
        id: 'pl_chill',
        name: 'Late Night Focus',
        createdAt: Date.now() + 1,
        tracks: samples.slice(3, 6),
      },
    ];
    saveToStorage(starter);
    return starter;
  }

  /** Persist playlists array to localStorage. */
  function saveToStorage(data) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn('Could not save playlists to localStorage:', err);
    }
  }

  /** Notify subscribed UI listeners after any state change. */
  function notify() {
    saveToStorage(playlists);
    const snapshot = getAll();
    listeners.forEach((fn) => fn(snapshot));
  }

  /** Return all playlists (shallow-cloned for safety). */
  function getAll() {
    return playlists.map((pl) => ({
      ...pl,
      tracks: pl.tracks.slice(),
    }));
  }

  /** Find a single playlist by ID. */
  function getById(id) {
    const found = playlists.find((pl) => pl.id === id);
    return found ? { ...found, tracks: found.tracks.slice() } : null;
  }

  /** Create a new playlist and return it. */
  function create(name) {
    const cleanName = (name || '').trim();
    if (!cleanName) return null;

    const newPlaylist = {
      id: createId(),
      name: cleanName,
      createdAt: Date.now(),
      tracks: [],
    };
    playlists.unshift(newPlaylist);
    notify();
    return { ...newPlaylist, tracks: [] };
  }

  /** Rename an existing playlist. */
  function rename(id, newName) {
    const cleanName = (newName || '').trim();
    if (!cleanName) return false;

    const target = playlists.find((pl) => pl.id === id);
    if (!target) return false;

    target.name = cleanName;
    notify();
    return true;
  }

  /** Delete a playlist by ID. */
  function remove(id) {
    const prevLength = playlists.length;
    playlists = playlists.filter((pl) => pl.id !== id);
    if (playlists.length === prevLength) return false;

    notify();
    return true;
  }

  /** Add a track to a playlist, avoiding duplicates by track ID. */
  function addTrack(playlistId, track) {
    const target = playlists.find((pl) => pl.id === playlistId);
    if (!target || !track) return { added: false, reason: 'invalid' };

    const exists = target.tracks.some((t) => t.id === track.id);
    if (exists) {
      return { added: false, reason: 'duplicate', playlistName: target.name };
    }

    target.tracks.push({ ...track });
    notify();
    return { added: true, playlistName: target.name };
  }

  /** Remove a track from a playlist by track ID. */
  function removeTrack(playlistId, trackId) {
    const target = playlists.find((pl) => pl.id === playlistId);
    if (!target) return false;

    const prevLength = target.tracks.length;
    target.tracks = target.tracks.filter((t) => t.id !== trackId);
    if (target.tracks.length === prevLength) return false;

    notify();
    return true;
  }

  /** Subscribe to playlist changes. Returns an unsubscribe function. */
  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  Musicly.Playlists = {
    getAll,
    getById,
    create,
    rename,
    remove,
    addTrack,
    removeTrack,
    subscribe,
  };
})(window);
