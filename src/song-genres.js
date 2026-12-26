// The kinds of song that there are in the book, and the ids of those of each kind.

const GENRES = {
  Bluegrass: `banks-of-the-ohio bill-cheatham blackberry-blossom boil-them-cabbage-down bury-me-beneath-the-willow cripple-creek
    john-henry man-of-constant-sorrow nine-hundred-miles old-joe-clark ragtime-annie red-haired-boy salt-creek shady-grove
    wildwood-flower worried-man-blues`,
  Christmas: `angels-we-have-heard-on-high away-in-a-manger deck-the-halls go-tell-it-on-the-mountain good-king-wenceslas
    hark-the-herald-angels-sing jingle-bells joy-to-the-world o-christmas-tree o-come-all-ye-faithful silent-night the-first-noel
    we-wish-you-a-merry-christmas what-child-is-this`,
  Classical: 'ave-maria brahms-lullaby can-can canon-in-d minuet-in-g ode-to-joy prelude-in-c',
  'Fiddle Tunes': `angeline-the-baker arkansas-traveler camptown-hornpipe cluck-old-hen
    liberty liza-jane sailors-hornpipe soldiers-joy turkey-in-the-straw`,
  Flamenco: 'los-cuatro-muleros malaguena',
  'Folk, American': `aura-lee battle-hymn-of-the-republic beautiful-dreamer black-is-the-color-of-my-true-loves-hair buffalo-gals camptown-races
    clementine down-in-the-valley fair-harvard happy-birthday home-on-the-range house-of-the-rising-sun ive-been-working-on-the-railroad
    oh-susanna on-top-of-old-smoky polly-wolly-doodle red-river-valley shell-be-comin-round-the-mountain
    shenandoah shortnin-bread streets-of-laredo the-star-spangled-banner yankee-doodle yankee-doodle-dandy`,
  'Folk, British and Irish': `auld-lang-syne barbara-allen danny-boy drunken-sailor flow-gently-sweet-afton for-hes-a-jolly-good-fellow greensleeves
    loch-lomond molly-malone my-bonnie-lies-over-the-ocean scarborough-fair the-ash-grove the-blue-bells-of-scotland the-water-is-wide
    whiskey-in-the-jar ye-banks-and-braes`,
  'Hymns and Spirituals': `amazing-grace be-thou-my-vision joyful-joyful-we-adore-thee kumbaya michael-row-the-boat-ashore
    swing-low-sweet-chariot wayfaring-stranger when-the-saints-go-marching-in`,
  Indonesian: 'burung-kakatua ladrang-bima-kurda rasa-sayange',
  Japanese: 'gonbe-ga-tanemaku kojo-no-tsuki sakura',
  'Nursery Rhymes': `are-you-sleeping baa-baa-black-sheep bingo frere-jacques hickory-dickory-dock london-bridge-is-falling-down
    mary-had-a-little-lamb old-macdonald-had-a-farm pop-goes-the-weasel row-row-row-your-boat skip-to-my-lou the-wheels-on-the-bus
    this-old-man three-blind-mice twinkle`,
  'Reggae and Caribbean': 'hill-and-gully-rider linstead-market sloop-john-b',
  Spanish: 'cielito-lindo la-bamba la-cucaracha la-paloma las-mananitas spanish-fandango spanish-romance',
};

export const GENRE_NAMES = Object.keys(GENRES);
const genres = new Map(Object.entries(GENRES).flatMap(([name, ids]) => ids.trim().split(/\s+/).map((id) => [id, name])));

export const genreOf = (id) => genres.get(id);
