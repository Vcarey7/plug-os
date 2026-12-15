// NerdTV catalog.
//
// CLASSICS are real, playable films from the NerdTV public-domain rights review (Nov 18, 2026 batch,
// nerdtv-player/catalog/RIGHTS-PD-BATCH-2026-11.md). Each one points at the exact Internet Archive
// copy that was reviewed. Films the review ships silent play muted, because archive uploads often
// add modern music. Only titles marked published AND cleared-pending-counsel are here; titles still
// marked needs-more-research are left out. Not legal advice: counsel still signs off before paid
// marketing.
//
// ORIGINALS are NerdTV's own shows. They show as "Coming soon" until an episode file exists; set
// videoUrl on an item to make it playable. A JSON feed in this same shape can replace everything:
// set VITE_CONTENT_URL at build time.

export const CHANNELS = [
  { id: 'all', label: 'All' }, { id: 'classics', label: 'Classics' }, { id: 'anime', label: 'Anime' },
  { id: 'horror', label: 'Horror' }, { id: 'gaming', label: 'Gaming' }, { id: 'music', label: 'Music' },
  { id: 'news', label: 'The Brief' }, { id: 'breakdown', label: 'Breakdown' },
];

const ia = (id, file) => `https://archive.org/download/${id}/${encodeURIComponent(file)}`;
const poster = name => `./posters/${name}.jpg`;
const DATED = 'Made in an earlier era, this film shows attitudes and stereotypes that were wrong then and are wrong now. NerdTV presents it unedited for its history.';

const classic = (o) => ({
  channel: 'classics', episode: String(o.year), duration: o.silent ? 'Silent' : 'Sound', isNew: false, plugGated: false,
  credit: 'via Internet Archive', tags: o.tags, ...o,
});

export const CLASSICS = [
  classic({ id: 'trip-moon', title: 'A Trip to the Moon', year: 1902, silent: true, thumb: poster('trip-moon'),
    videoUrl: ia('ATripToTheMoonGeorgeMelies', 'A Trip to the Moon-George Méliès.mp4'),
    desc: 'Georges Méliès launches a team of astronomers to the Moon in the most famous early science-fiction film ever made.',
    tags: ['Sci-Fi', 'Silent', 'France'] }),
  classic({ id: 'frankenstein-1910', title: 'Frankenstein', year: 1910, silent: true, thumb: poster('frankenstein-1910'),
    videoUrl: ia('Frankenstein_1910', 'Frankenstein_1910_Silent_Movie.mp4'), advisory: 'Frightening scenes.',
    desc: "Edison Studios' first screen Frankenstein: a young scientist builds a creature out of a bubbling cauldron.",
    tags: ['Horror', 'Silent'] }),
  classic({ id: 'gertie', title: 'Gertie the Dinosaur', year: 1914, silent: true, thumb: poster('gertie'),
    videoUrl: ia('Gertie', 'GertietheDinosaur_512kb.mp4'),
    desc: "Winsor McCay's hand-drawn dinosaur performs tricks on command, the first animated character with a personality.",
    tags: ['Animation', 'Silent'] }),
  classic({ id: 'airship-destroyer', title: 'The Airship Destroyer', year: 1909, silent: true, thumb: poster('airship-destroyer'),
    videoUrl: ia('WalterR.BoothsTheAirshipDestroyer1909', 'AirshipDestroyer1909-muet_512kb.mp4'),
    desc: 'Enemy airships bomb England until an inventor fights back with a radio-guided torpedo. Imagined years before World War I.',
    tags: ['Sci-Fi', 'Silent', 'UK'] }),
  classic({ id: 'tantalizing-fly', title: 'The Tantalizing Fly', year: 1919, silent: true, thumb: poster('tantalizing-fly'),
    videoUrl: ia('Fleischer_The_Tantalizing_Fly_1919', 'Tantalizing_Fly_1919_512kb.mp4'),
    desc: "Out of the Inkwell: Max Fleischer's clown climbs off the drawing board to chase a fly around the real studio.",
    tags: ['Animation', 'Silent'] }),
  classic({ id: 'feline-follies', title: 'Feline Follies', year: 1919, silent: true, thumb: poster('feline-follies'),
    videoUrl: ia('FelixTheCat-FelineFollies1919', 'FelixTheCat-1919-FelineFollies_512kb.mp4'),
    desc: "The very first appearance of the cartoon cat who became Felix, courting a sweetheart across the rooftops.",
    tags: ['Animation', 'Silent'] }),
  classic({ id: 'felix-hollywood', title: 'Felix in Hollywood', year: 1923, silent: true, thumb: poster('felix-hollywood'),
    videoUrl: ia('Felix_inHollywood_NoAudio', 'Felix_inHollywood_NoAudio_512kb.mp4'),
    desc: 'The cartoon cat heads to Hollywood and runs into caricatures of the biggest stars of the silent era.',
    tags: ['Animation', 'Silent'] }),
  classic({ id: 'corbett-courtney', title: 'Corbett and Courtney Before the Kinetograph', year: 1894, silent: true, thumb: poster('corbett-courtney'),
    videoUrl: ia('corbett-and-courtney-before-the-kinetograph-1894', 'Corbett and Courtney Before the Kinetograph (1894).mp4'),
    desc: 'A boxing match staged for Thomas Edison\'s camera in 1894. One of the oldest sports films that still exists.',
    tags: ['Sports', 'Silent'] }),
  classic({ id: 'steamboat-willie', title: 'Steamboat Willie', year: 1928, thumb: poster('steamboat-willie'),
    videoUrl: ia('steamboat-willie_1928', 'steamboat-willie_1928.ia.mp4'),
    desc: 'The 1928 sound cartoon that made synchronized music and sound effects the heart of animation.',
    tags: ['Animation', 'Sound'] }),
  classic({ id: 'skeleton-dance', title: 'The Skeleton Dance', year: 1929, thumb: poster('skeleton-dance'),
    videoUrl: ia('the-skeleton-dance_1929', 'the-skeleton-dance_1929.ia.mp4'), advisory: 'Frightening scenes.',
    desc: 'Skeletons climb out of their graves at midnight and dance in time to the music. The first Silly Symphony.',
    tags: ['Animation', 'Horror', 'Sound'] }),
  classic({ id: 'fiddlesticks', title: 'Fiddlesticks', year: 1930, thumb: poster('fiddlesticks'),
    videoUrl: ia('FLIP_FROG-FIDDLESTICKS', 'FLIP_FROG-FIDDLESTICKS_DVD_512kb.mp4'),
    desc: "Ub Iwerks' Flip the Frog throws a dance party in one of the first sound cartoons made in color.",
    tags: ['Animation', 'Sound'] }),
  classic({ id: 'plane-crazy', title: 'Plane Crazy', year: 1929, thumb: poster('plane-crazy'),
    videoUrl: ia('PlaneCrazy_201511', 'Plane Crazy.mp4'), advisory: DATED,
    desc: 'Inspired by Lindbergh, a barnyard inventor builds his own airplane and takes it on a wild first flight.',
    tags: ['Animation', 'Sound'] }),
  classic({ id: 'gallopin-gaucho', title: "The Gallopin' Gaucho", year: 1928, thumb: poster('gallopin-gaucho'),
    videoUrl: ia('TheGallopinGaucho', "The Gallopin' Gaucho.mp4"), advisory: DATED,
    desc: 'A swashbuckling cartoon adventure on the Argentine pampas, with a daring rescue on a runaway rhea.',
    tags: ['Animation', 'Sound'] }),
  classic({ id: 'cactus-kid', title: 'The Cactus Kid', year: 1930, thumb: poster('cactus-kid'),
    videoUrl: ia('the-cactus-kid_1930', 'the-cactus-kid_1930.ia.mp4'), advisory: DATED,
    desc: 'A 1930 cartoon western set in a desert cantina. Public domain in the US since January 1, 2026.',
    tags: ['Animation', 'Sound'] }),
];

const img = id => `https://images.unsplash.com/${id}?w=800&q=80`;
const original = o => ({ comingSoon: true, isNew: true, credit: 'NerdTV Original', ...o });

export const ORIGINALS = [
  original({ id: 'kaiju-rising', channel: 'anime', title: 'Kaiju Rising', episode: 'S1 E1', duration: '24 min', plugGated: false,
    desc: 'A lone mech pilot finds ancient kaiju DNA under the ocean floor, and the corporation that put it there.',
    thumb: img('photo-1578632767115-351597cf2477'), tags: ['Mecha', 'Action', 'Original'] }),
  original({ id: 'hollow-frequency', channel: 'horror', title: 'The Hollow Frequency', episode: 'S1 E1', duration: '18 min', plugGated: false,
    desc: "Strange signals are cutting into teen radio broadcasts. The kids who tune in don't come back the same.",
    thumb: img('photo-1509347528160-9a9e33742cdb'), tags: ['YA Horror', 'Supernatural', 'Original'] }),
  original({ id: 'nerd-brief', channel: 'news', title: 'The Nerd Brief', episode: 'Daily', duration: '5 min', plugGated: false,
    desc: 'Five minutes on everything happening in gaming, tech and nerd culture. New every morning.',
    thumb: img('photo-1550745165-9bc0b252726f'), tags: ['News', 'Daily'] }),
  original({ id: 'speedrun-saints', channel: 'gaming', title: 'Speedrun Saints', episode: 'S1 E3', duration: '22 min', plugGated: false,
    desc: 'Inside the crews breaking world records, frame by frame.',
    thumb: img('photo-1542751371-adc38448a05e'), tags: ['Esports', 'Docuseries'] }),
  original({ id: 'after-hours', channel: 'music', title: 'After Hours', episode: 'Live Set', duration: '45 min', plugGated: true,
    desc: 'Late-night sets from independent hip-hop and lo-fi artists, recorded live.',
    thumb: img('photo-1493225457124-a3eb161ffa5f'), tags: ['Hip Hop', 'Live'] }),
  original({ id: 'glitch-girl', channel: 'anime', title: 'Glitch Girl Origins', episode: 'S1 E1', duration: '26 min', plugGated: true,
    desc: 'She was born inside a corrupted save file. Now the file wants her back.',
    thumb: img('photo-1534447677768-be436bb09401'), tags: ['Cyberpunk', 'Original'] }),
  original({ id: 'breakdown-ownership', channel: 'breakdown', title: 'The Breakdown: Tokenized Ownership', episode: 'E4', duration: '14 min', plugGated: false,
    desc: 'What owning a piece of a creator economy actually means, explained without the hype.',
    thumb: img('photo-1639762681485-074b7f938ba0'), tags: ['Web3', 'Education'] }),
  original({ id: 'the-void', channel: 'horror', title: 'The Void', episode: 'Pilot', duration: '20 min', plugGated: false,
    desc: 'A town erased from every map. One girl remembers it.',
    thumb: img('photo-1518709268805-4e9042af9f23'), tags: ['Anthology', 'Original'] }),
  original({ id: 'blood-of-kings', channel: 'horror', title: 'Blood of Kings', episode: 'The First Blood', duration: 'Trailer', plugGated: false,
    desc: 'The first trailer from the Immortal Dark Universe. Coming soon to NerdTV.',
    thumb: img('photo-1519074069444-1ba4fff66d16'), tags: ['Dark Fantasy', 'Original'] }),
];

export const SAMPLE_CONTENT = [...CLASSICS, ...ORIGINALS];

export const TICKER = [
  'Now streaming: 14 restored classics from 1894 to 1930', 'NerdTV Originals are coming soon',
  'Kaiju Rising and The Hollow Frequency are in production', 'Watch-to-earn $PLUG is coming to Polygon',
  'Creators: book airtime slots on NerdTV',
];
