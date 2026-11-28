const STATION_API =
  'https://artemis.streamerr.co/api/nowplaying/nodirbest_radio';

const DEFAULT_COVER =
  'https://nodirbestradio.com/images/cover.jpg';

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=15'
    }
  });

const normalize = s =>
  String(s || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

async function artwork(artist, title) {
  if (!artist || !title) return null;

  try {
    const url =
      'https://itunes.apple.com/search?term=' +
      encodeURIComponent(`${artist} ${title}`) +
      '&entity=song&limit=20';

    const r = await fetch(url, {
      signal: AbortSignal.timeout(6500)
    });

    if (!r.ok) return null;

    const data = await r.json();

    const a = normalize(artist);
    const t = normalize(title);

    const match = (data.results || []).find(x => {
      const xa = normalize(x.artistName);
      const xt = normalize(x.trackName);

      return (
        x.artworkUrl100 &&
        xa &&
        xt &&
        (xa === a || xa.includes(a) || a.includes(xa)) &&
        (xt === t || xt.includes(t) || t.includes(xt))
      );
    });

    return match
      ? match.artworkUrl100.replace(
          /100x100bb|100x100/g,
          '600x600bb'
        )
      : null;
  } catch {
    return null;
  }
}

function extractArt(song) {
  return (
    song?.art ||
    song?.artwork ||
    song?.image ||
    song?.cover ||
    null
  );
}

export async function onRequestGet() {
  try {
    const r = await fetch(STATION_API, {
      headers: {
        Accept: 'application/json'
      },
      signal: AbortSignal.timeout(9000)
    });

    if (!r.ok) {
      throw new Error(`Station API HTTP ${r.status}`);
    }

    const d = await r.json();

    const current = d.now_playing?.song || {};

    const artist = current.artist || '';
    const song = current.title || '';

    const next = d.playing_next?.song || null;

    const nextArtist = next?.artist || '';
    const nextTitle = next?.title || '';

    const [itunesCurrent, itunesNext] =
      await Promise.all([
        artwork(artist, song),
        next
          ? artwork(nextArtist, nextTitle)
          : Promise.resolve(null)
      ]);

    const currentCover =
      itunesCurrent ||
      extractArt(current) ||
      DEFAULT_COVER;

    const nextCover =
      itunesNext ||
      extractArt(next) ||
      DEFAULT_COVER;

    return json({
      artist,
      song,

      image: currentCover,

      playedAt:
        d.now_playing?.played_at || null,

      duration:
        d.now_playing?.duration || null,

      isOnline:
        d.is_online ?? null,

      next_song: next
        ? {
            title: nextTitle,
            artist: nextArtist,
            image: nextCover
          }
        : null
    });

  } catch (e) {
    return json({
      artist: null,
      song: null,
      image: DEFAULT_COVER,
      playedAt: null,
      duration: null,
      isOnline: null,
      next_song: {
        title: 'Coming up soon',
        artist: 'Stay tuned',
        image: DEFAULT_COVER
      },
      error: e.message
    });
  }
}
