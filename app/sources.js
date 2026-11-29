/**
 * sources.js — Plug-in Audio Source Layer for Musicly
 *
 * Every audio provider (Sample URLs, Jamendo, Audius, Local Files, etc.)
 * registers itself using `Musicly.Sources.register(provider)`.
 *
 * Standard Track object shape:
 * {
 *   id: string,         // Unique across all sources, e.g. "sample:1"
 *   source: string,     // Provider id, e.g. "sample", "jamendo", "audius", "local"
 *   sourceLabel: string,// Display name of source
 *   title: string,
 *   artist: string,
 *   album: string,
 *   genre: string,
 *   duration: number,   // Seconds (0 if unknown until loaded)
 *   audioUrl: string,   // Playable stream URL or blob: URL
 *   artwork: {
 *     bg1: string,      // Primary gradient color
 *     bg2: string,      // Secondary gradient color
 *     imageUrl?: string // Optional real cover image URL
 *   }
 * }
 */
(function (global) {
  'use strict';

  const Musicly = (global.Musicly = global.Musicly || {});
  const providers = new Map();

  // Built-in free sample tracks (SoundHelix public test MP3s)
  const SAMPLE_TRACKS = [
    {
      id: 'sample:1',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Midnight Horizon',
      artist: 'SoundHelix',
      album: 'Electronic Sessions',
      genre: 'Electronic',
      duration: 372,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
      artwork: { bg1: '#7c5cff', bg2: '#22d3ee' },
    },
    {
      id: 'sample:2',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Neon Drift',
      artist: 'SoundHelix',
      album: 'Synthscapes',
      genre: 'Synthwave',
      duration: 425,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
      artwork: { bg1: '#ec4899', bg2: '#8b5cf6' },
    },
    {
      id: 'sample:3',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Coastal Pulse',
      artist: 'SoundHelix',
      album: 'Ambient Waves',
      genre: 'Ambient',
      duration: 344,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
      artwork: { bg1: '#0ea5e9', bg2: '#10b981' },
    },
    {
      id: 'sample:4',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Solaris Echo',
      artist: 'SoundHelix',
      album: 'Deep Orbit',
      genre: 'Chill',
      duration: 302,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
      artwork: { bg1: '#f59e0b', bg2: '#ef4444' },
    },
    {
      id: 'sample:5',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Velvet Tempo',
      artist: 'SoundHelix',
      album: 'Late Night Focus',
      genre: 'Chill',
      duration: 353,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
      artwork: { bg1: '#6366f1', bg2: '#14b8a6' },
    },
    {
      id: 'sample:6',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Cybernetic Rain',
      artist: 'SoundHelix',
      album: 'Electronic Sessions',
      genre: 'Electronic',
      duration: 280,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
      artwork: { bg1: '#3b82f6', bg2: '#a855f7' },
    },
    {
      id: 'sample:7',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Aurora Static',
      artist: 'SoundHelix',
      album: 'Synthscapes',
      genre: 'Synthwave',
      duration: 420,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
      artwork: { bg1: '#10b981', bg2: '#06b6d4' },
    },
    {
      id: 'sample:8',
      source: 'sample',
      sourceLabel: 'Sample Library',
      title: 'Glass Skyline',
      artist: 'SoundHelix',
      album: 'Ambient Waves',
      genre: 'Ambient',
      duration: 325,
      audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
      artwork: { bg1: '#f43f5e', bg2: '#fb923c' },
    },
  ];

  /**
   * Register a source provider plug-in.
   * Required provider properties:
   * - id: string
   * - label: string
   * - getTracks(): Promise<Track[]> | Track[]
   * - search(query): Promise<Track[]> | Track[]
   */
  function register(provider) {
    if (!provider || !provider.id) {
      throw new Error('Source provider must have an "id".');
    }
    providers.set(provider.id, provider);
  }

  /** Return metadata for all registered providers. */
  function getProviders() {
    return Array.from(providers.values()).map((p) => ({
      id: p.id,
      label: p.label || p.id,
    }));
  }

  /** Fetch and merge tracks from all registered sources. */
  async function getAllTracks() {
    const lists = await Promise.all(
      Array.from(providers.values()).map((p) => Promise.resolve(p.getTracks()))
    );
    return lists.flat();
  }

  /** Search tracks across all registered sources, optionally filtered by genre. */
  async function searchTracks(query, genre) {
    const q = (query || '').trim().toLowerCase();
    const g = (genre || 'All').trim();

    let results;
    if (!q) {
      results = await getAllTracks();
    } else {
      const lists = await Promise.all(
        Array.from(providers.values()).map((p) => Promise.resolve(p.search(q)))
      );
      results = lists.flat();
    }

    if (g && g !== 'All') {
      results = results.filter((t) => (t.genre || '').toLowerCase() === g.toLowerCase());
    }
    return results;
  }

  /** Collect unique genre names from available tracks. */
  async function getGenres() {
    const tracks = await getAllTracks();
    const genres = new Set(['All']);
    tracks.forEach((t) => {
      if (t.genre) genres.add(t.genre);
    });
    return Array.from(genres);
  }

  /** Look up a single track by ID across loaded tracks. */
  async function getTrackById(id) {
    const tracks = await getAllTracks();
    return tracks.find((t) => t.id === id) || null;
  }

  // Register the default Sample Audio provider
  register({
    id: 'sample',
    label: 'Sample Library',
    getTracks() {
      return SAMPLE_TRACKS.slice();
    },
    search(query) {
      const q = query.toLowerCase();
      return SAMPLE_TRACKS.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q) ||
          t.genre.toLowerCase().includes(q)
      );
    },
  });

  /* --------------------------------------------------------------------------
   * Future Plug-In Examples (Jamendo, Audius, Local Files)
   * Uncomment and fill in API keys / file input hooks when ready:
   *
   * 1) Jamendo:
   * register({
   *   id: 'jamendo',
   *   label: 'Jamendo',
   *   async getTracks() { ... fetch('https://api.jamendo.com/v3.0/tracks/...') ... },
   *   async search(q)   { ... }
   * });
   *
   * 2) Audius:
   * register({
   *   id: 'audius',
   *   label: 'Audius',
   *   async getTracks() { ... fetch('https://discoveryprovider.audius.co/v1/tracks/trending') ... },
   *   async search(q)   { ... fetch('https://discoveryprovider.audius.co/v1/tracks/search?query=...') ... }
   * });
   *
   * 3) Local Files:
   * Create tracks with `audioUrl: URL.createObjectURL(file)` and register a 'local' provider.
   * -------------------------------------------------------------------------- */

  Musicly.Sources = {
    register,
    getProviders,
    getAllTracks,
    searchTracks,
    getGenres,
    getTrackById,
    SAMPLE_TRACKS,
  };
})(window);
