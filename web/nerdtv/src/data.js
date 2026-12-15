// NerdTV catalog: movies, scheduled channels, live streams and music.
//
// Every title here is free to stream:
// - Open movies: Blender Foundation films under Creative Commons Attribution (credit shown on each).
// - Classics: films from the NerdTV public-domain rights review (Nov 2026 batch, see
//   nerdtv-player/catalog/RIGHTS-PD-BATCH-2026-11.md). Only "published + cleared-pending-counsel"
//   titles are included. Silent films play muted, because archive uploads often add modern music.
//   Not legal advice: counsel still signs off before paid marketing.
// All videos stream from the Internet Archive. Durations are exact (measured with ffprobe), because
// the scheduled channels use them to stay in sync.

const ia = (id, file) => `https://archive.org/download/${id}/${encodeURIComponent(file)}`;
const asset = (p) => `./${p}`;

const CC_BY = 'Blender Foundation · CC BY 3.0';
const PD = 'Public domain · via Internet Archive';
const DATED =
  'Made in an earlier era, this film shows attitudes and stereotypes that were wrong then and are wrong now. NerdTV presents it unedited for its history.';

const film = (o) => ({ kind: 'video', source: 'catalog', ...o, id: 'v-' + o.id });

export const VIDEOS = [
  // Open movies
  film({ id: 'sintel', title: 'Sintel', category: 'Fantasy', year: 2010, duration: 888, featured: true,
    desc: 'A lone warrior searches a harsh world for the small dragon she once befriended. A Blender Foundation open movie.',
    src: ia('Sintel', 'sintel-2048-stereo.mp4'), thumb: asset('stills/sintel.jpg'), credit: CC_BY,
    tags: ['animation', 'open movie'] }),
  film({ id: 'tearsofsteel', title: 'Tears of Steel', category: 'Sci-Fi', year: 2012, duration: 734, featured: true,
    desc: 'A band of scientists and soldiers try to save the world from killer robots in an Amsterdam of the near future.',
    src: ia('Tears-of-Steel', 'tears_of_steel_720p.mp4'), thumb: asset('stills/tears-of-steel.jpg'), credit: CC_BY,
    tags: ['live action', 'vfx', 'open movie'] }),
  film({ id: 'bigbuckbunny', title: 'Big Buck Bunny', category: 'Animation', year: 2008, duration: 596, featured: true,
    desc: 'A giant, gentle rabbit takes revenge on three bullying rodents. The classic Blender open movie.',
    src: ia('BigBuckBunny_124', 'Content/big_buck_bunny_720p_surround.mp4'), thumb: asset('stills/big-buck-bunny.jpg'),
    credit: CC_BY, tags: ['animation', 'comedy', 'open movie'] }),
  film({ id: 'elephantsdream', title: 'Elephants Dream', category: 'Sci-Fi', year: 2006, duration: 654,
    desc: "Two strange characters explore a capricious and seemingly infinite machine. The world's first open movie.",
    src: ia('ElephantsDream', 'ed_hd.mp4'), thumb: asset('stills/elephants-dream.jpg'), credit: 'Blender Foundation · CC BY 2.5',
    tags: ['animation', 'surreal', 'open movie'] }),

  // Silent era
  film({ id: 'trip-moon', title: 'A Trip to the Moon', category: 'Silent Era', year: 1902, duration: 772, silent: true,
    featured: true, desc: 'Georges Méliès launches a team of astronomers to the Moon in the most famous early science-fiction film ever made.',
    src: ia('ATripToTheMoonGeorgeMelies', 'A Trip to the Moon-George Méliès.mp4'), thumb: asset('posters/trip-moon.jpg'),
    credit: PD, tags: ['sci-fi', 'silent', 'france'] }),
  film({ id: 'frankenstein-1910', title: 'Frankenstein', category: 'Silent Era', year: 1910, duration: 761, silent: true,
    advisory: 'Frightening scenes.',
    desc: "Edison Studios' first screen Frankenstein: a young scientist builds a creature out of a bubbling cauldron.",
    src: ia('Frankenstein_1910', 'Frankenstein_1910_Silent_Movie.mp4'), thumb: asset('posters/frankenstein-1910.jpg'),
    credit: PD, tags: ['horror', 'silent'] }),
  film({ id: 'airship-destroyer', title: 'The Airship Destroyer', category: 'Silent Era', year: 1909, duration: 402, silent: true,
    desc: 'Enemy airships bomb England until an inventor fights back with a radio-guided torpedo. Imagined years before World War I.',
    src: ia('WalterR.BoothsTheAirshipDestroyer1909', 'AirshipDestroyer1909-muet_512kb.mp4'),
    thumb: asset('posters/airship-destroyer.jpg'), credit: PD, tags: ['sci-fi', 'silent', 'uk'] }),
  film({ id: 'corbett-courtney', title: 'Corbett and Courtney Before the Kinetograph', category: 'Silent Era', year: 1894,
    duration: 51, silent: true,
    desc: "A boxing match staged for Thomas Edison's camera in 1894. One of the oldest sports films that still exists.",
    src: ia('corbett-and-courtney-before-the-kinetograph-1894', 'Corbett and Courtney Before the Kinetograph (1894).mp4'),
    thumb: asset('posters/corbett-courtney.jpg'), credit: PD, tags: ['sports', 'silent'] }),

  // Classic cartoons
  film({ id: 'gertie', title: 'Gertie the Dinosaur', category: 'Classic Cartoons', year: 1914, duration: 739, silent: true,
    desc: "Winsor McCay's hand-drawn dinosaur performs tricks on command, the first animated character with a personality.",
    src: ia('Gertie', 'GertietheDinosaur_512kb.mp4'), thumb: asset('posters/gertie.jpg'), credit: PD,
    tags: ['animation', 'silent'] }),
  film({ id: 'tantalizing-fly', title: 'The Tantalizing Fly', category: 'Classic Cartoons', year: 1919, duration: 219,
    silent: true, desc: "Out of the Inkwell: Max Fleischer's clown climbs off the drawing board to chase a fly around the real studio.",
    src: ia('Fleischer_The_Tantalizing_Fly_1919', 'Tantalizing_Fly_1919_512kb.mp4'), thumb: asset('posters/tantalizing-fly.jpg'),
    credit: PD, tags: ['animation', 'silent'] }),
  film({ id: 'feline-follies', title: 'Feline Follies', category: 'Classic Cartoons', year: 1919, duration: 255, silent: true,
    desc: 'The very first appearance of the cartoon cat who became Felix, courting a sweetheart across the rooftops.',
    src: ia('FelixTheCat-FelineFollies1919', 'FelixTheCat-1919-FelineFollies_512kb.mp4'), thumb: asset('posters/feline-follies.jpg'),
    credit: PD, tags: ['animation', 'silent'] }),
  film({ id: 'felix-hollywood', title: 'Felix in Hollywood', category: 'Classic Cartoons', year: 1923, duration: 689, silent: true,
    desc: 'The cartoon cat heads to Hollywood and runs into caricatures of the biggest stars of the silent era.',
    src: ia('Felix_inHollywood_NoAudio', 'Felix_inHollywood_NoAudio_512kb.mp4'), thumb: asset('posters/felix-hollywood.jpg'),
    credit: PD, tags: ['animation', 'silent'] }),
  film({ id: 'steamboat-willie', title: 'Steamboat Willie', category: 'Classic Cartoons', year: 1928, duration: 461,
    desc: 'The 1928 sound cartoon that made synchronized music and sound effects the heart of animation.',
    src: ia('steamboat-willie_1928', 'steamboat-willie_1928.ia.mp4'), thumb: asset('posters/steamboat-willie.jpg'),
    credit: PD, tags: ['animation', 'sound'] }),
  film({ id: 'gallopin-gaucho', title: "The Gallopin' Gaucho", category: 'Classic Cartoons', year: 1928, duration: 388,
    advisory: DATED, desc: 'A swashbuckling cartoon adventure on the Argentine pampas, with a daring rescue on a runaway rhea.',
    src: ia('TheGallopinGaucho', "The Gallopin' Gaucho.mp4"), thumb: asset('posters/gallopin-gaucho.jpg'), credit: PD,
    tags: ['animation', 'sound'] }),
  film({ id: 'plane-crazy', title: 'Plane Crazy', category: 'Classic Cartoons', year: 1929, duration: 360, advisory: DATED,
    desc: 'Inspired by Lindbergh, a barnyard inventor builds his own airplane and takes it on a wild first flight.',
    src: ia('PlaneCrazy_201511', 'Plane Crazy.mp4'), thumb: asset('posters/plane-crazy.jpg'), credit: PD,
    tags: ['animation', 'sound'] }),
  film({ id: 'skeleton-dance', title: 'The Skeleton Dance', category: 'Classic Cartoons', year: 1929, duration: 331,
    advisory: 'Frightening scenes.',
    desc: 'Skeletons climb out of their graves at midnight and dance in time to the music. The first Silly Symphony.',
    src: ia('the-skeleton-dance_1929', 'the-skeleton-dance_1929.ia.mp4'), thumb: asset('posters/skeleton-dance.jpg'),
    credit: PD, tags: ['animation', 'horror', 'sound'] }),
  film({ id: 'fiddlesticks', title: 'Fiddlesticks', category: 'Classic Cartoons', year: 1930, duration: 372,
    desc: "Ub Iwerks' Flip the Frog throws a dance party in one of the first sound cartoons made in color.",
    src: ia('FLIP_FROG-FIDDLESTICKS', 'FLIP_FROG-FIDDLESTICKS_DVD_512kb.mp4'), thumb: asset('posters/fiddlesticks.jpg'),
    credit: PD, tags: ['animation', 'sound'] }),
  film({ id: 'cactus-kid', title: 'The Cactus Kid', category: 'Classic Cartoons', year: 1930, duration: 446, advisory: DATED,
    desc: 'A 1930 cartoon western set in a desert cantina. Public domain in the US since January 1, 2026.',
    src: ia('the-cactus-kid_1930', 'the-cactus-kid_1930.ia.mp4'), thumb: asset('posters/cactus-kid.jpg'), credit: PD,
    tags: ['animation', 'sound'] }),
];

export const CATEGORIES = ['All', 'Fantasy', 'Sci-Fi', 'Animation', 'Silent Era', 'Classic Cartoons', 'Uploads'];
export const UPLOAD_CATEGORIES = ['Uploads', 'Fantasy', 'Sci-Fi', 'Animation', 'Silent Era', 'Classic Cartoons'];

const byId = (id) => VIDEOS.find((v) => v.id === id);
const pick = (...ids) => ids.map((id) => byId('v-' + id));

export const CHANNELS = [
  { id: 'c-open', num: 1, name: 'NerdTV Open Movies', type: 'sim', color: '#38f2c0', tag: 'Movies', offset: 0,
    items: pick('sintel', 'tearsofsteel', 'bigbuckbunny', 'elephantsdream') },
  { id: 'c-scifi', num: 2, name: 'Sci-Fi 24/7', type: 'sim', color: '#8b7bff', tag: 'Sci-Fi', offset: 1200,
    items: pick('tearsofsteel', 'trip-moon', 'elephantsdream', 'airship-destroyer') },
  { id: 'c-anim', num: 3, name: 'Animation Station', type: 'sim', color: '#ff8a5b', tag: 'Animation', offset: 400,
    items: pick('bigbuckbunny', 'sintel', 'elephantsdream') },
  { id: 'c-toons', num: 4, name: 'Cartoon Vault', type: 'sim', color: '#ffd24a', tag: 'Cartoons', offset: 0,
    items: pick('gertie', 'tantalizing-fly', 'feline-follies', 'steamboat-willie', 'felix-hollywood', 'skeleton-dance',
      'fiddlesticks', 'plane-crazy', 'gallopin-gaucho', 'cactus-kid') },
  { id: 'c-silent', num: 5, name: 'Silent Cinema', type: 'sim', color: '#c9b38a', tag: 'Silent', offset: 300,
    items: pick('trip-moon', 'corbett-courtney', 'frankenstein-1910', 'airship-destroyer') },
  { id: 'c-nasa', num: 6, name: 'NASA TV', type: 'hls', color: '#4aa8ff', tag: 'Science',
    src: 'https://ntv1.akamaized.net/hls/live/2014075/NASA-NTV1-HLS/master.m3u8',
    desc: 'Live from NASA: missions, launches, and science.' },
  { id: 'c-bipbop', num: 7, name: 'Apple BipBop', type: 'hls', color: '#9be15d', tag: 'Test',
    src: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_ts/master.m3u8',
    desc: "Apple's reference HLS stream (useful to check live playback)." },
];

// Where a scheduled channel is right now. Everyone shares the wall clock, so everyone sees the same thing.
export function schedule(channel, now = Date.now(), n = 4) {
  const items = channel.items || [];
  const total = items.reduce((s, i) => s + (i.duration || 0), 0);
  if (!items.length || !total) return null;
  const pos = (((now / 1000 + (channel.offset || 0)) % total) + total) % total;
  let start = 0;
  let i = 0;
  for (; i < items.length && !(pos < start + items[i].duration); i++) start += items[i].duration;
  i = Math.min(i, items.length - 1);
  const offset = pos - start;
  const item = items[i];
  const startMs = now - offset * 1000;
  const next = [];
  let t = startMs + item.duration * 1000;
  for (let k = 1; k <= n; k++) {
    const it = items[(i + k) % items.length];
    next.push({ item: it, startMs: t, endMs: t + it.duration * 1000 });
    t += it.duration * 1000;
  }
  return { item, offset, startMs, endMs: startMs + item.duration * 1000, next };
}

const SONG = 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-';
const track = (n, title, category, duration) => ({
  id: 'm-' + n, kind: 'audio', source: 'catalog', title, artist: 'SoundHelix', album: 'Algorithmic Sessions',
  category, duration, src: SONG + n + '.mp3',
});

export const TRACKS = [
  track(1, 'Neon Lattice', 'Electronic', 372),
  track(2, 'Quiet Compiler', 'Ambient', 425),
  track(3, 'Stack Overflow Blues', 'Electronic', 344),
  track(4, 'Packet Loss', 'Electronic', 305),
  track(5, 'Midnight Cron', 'Chill', 291),
  track(6, 'Silicon Sunrise', 'Chill', 342),
  track(7, 'Garbage Collection', 'Ambient', 372),
  track(8, 'Kernel Panic Waltz', 'Electronic', 356),
  track(9, 'Binary Lullaby', 'Ambient', 308),
  track(10, 'Merge Conflict', 'Electronic', 330),
];
