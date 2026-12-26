// The songs of the song book, each as { name, by, key, signature, bpm, each, music, verses, keys }. All of them are
// in the public domain. See CREDITS.md for where the melodies are from.
//
// music is written much as ABC notation is, and read by readMusic() in songs.js: a line of notes, with | between
// its bars, and its words under it after w:. each is how many beats a note without a number lasts. verses are the
// rest of the words. keys, where there are any, are those that the versions are in to begin with; others are in the
// ones of SONG_KEYS in song-keys.js. low is for one that has a bass of its own, to be played as low as it can be, and
// feel for one to be strummed another way than most: see strumming.js. ~ in a word is a space.

const TRADITIONAL = 'Traditional';

export const SONG_DATA = [
  {
    name: 'Amazing Grace', by: 'Words: John Newton, 1779. Music: Traditional', key: 'G', signature: '3/4', bpm: 90, each: 1,
    keys: { simple: 'G', intermediate: 'C', hard: 'C' },
    music: `
D | "G"G2 B/G/ | B2 A | "C"G2 E | "G"D2 D
w: A- | ma- zing _ | grace! how | sweet the | sound That
G2 B/G/ | B2 A | "D"d3- | "D7"d2 B
w: saved a _ | wretch like | me! | I
"G"d3/2 B/ d/B/ | G2 D | "C"E3/2 G/ G/E/ | "G"D2 D
w: once _ was _ | lost, but | now _ am _ | found, Was
"Em"G2 B/G/ | "G"B2 "D7"A | "G"G3- | G2
w: blind, but _ | now I | see.`,
    verses: [
      ['’Twas grace that taught my heart to fear,', 'And grace my fears relieved;', 'How precious did that grace appear', 'The hour I first believed!'],
      ['Through many dangers, toils, and snares,', 'I have already come;', '’Tis grace hath brought me safe thus far,', 'And grace will lead me home.'],
      ['The Lord has promised good to me,', 'His word my hope secures;', 'He will my shield and portion be,', 'As long as life endures.'],
      ['Yes, when this flesh and heart shall fail,', 'And mortal life shall cease,', 'I shall possess, within the veil,', 'A life of joy and peace.'],
      ['The earth shall soon dissolve like snow,', 'The sun forbear to shine;', 'But God, who called me here below,', 'Will be forever mine.'],
    ],
  },
  {
    name: 'Ode to Joy', by: 'Music: Ludwig van Beethoven, 1824. Words: Henry van Dyke, 1907', key: 'G', signature: '4/4', bpm: 112, each: 1,
    keys: { simple: 'G', intermediate: 'C', hard: 'C' },
    music: `
"G"BBcd | "D"dcBA | "G"GGAB | B3/2 "D"A/ A2
w: Joy- ful, joy- ful, | we a- dore Thee, | God of glo- ry, | Lord of love;
"G"BBcd | "D"dcBA | "G"GGAB | "D"A3/2 "G"G/ G2
w: Hearts un- fold like | flowers be- fore Thee, | O- pening to the | sun a- bove.
"D"AA "G"BG | "D"AB/c/ "G"BG | "D"AB/c/ "G"BA | G "D"A D2
w: Melt the clouds of | sin and _ sad- ness, | Drive the _ dark of | doubt a- way;
"G"BBcd | "D"dcBA | "G"GGAB | "D"A3/2 "G"G/ G2
w: Giv- er of im- | mor- tal glad- ness, | Fill us with the | light of day!`,
    verses: [
      ['All Thy works with joy surround Thee,', 'Earth and heaven reflect Thy rays,', 'Stars and angels sing around Thee,', 'Center of unbroken praise.',
        'Field and forest, vale and mountain,', 'Flowery meadow, flashing sea,', 'Chanting bird and flowing fountain,', 'Call us to rejoice in Thee.'],
      ['Thou art giving and forgiving,', 'Ever blessing, ever blest,', 'Wellspring of the joy of living,', 'Ocean depth of happy rest!',
        'Thou our Father, Christ our Brother,', 'All who live in love are Thine;', 'Teach us how to love each other,', 'Lift us to the joy divine.'],
    ],
  },
  {
    id: 'twinkle', name: 'Twinkle, Twinkle, Little Star', by: 'Words: Jane Taylor, 1806. Music: Traditional French', key: 'C', signature: '4/4', bpm: 100, each: 1,
    keys: { simple: 'C', intermediate: 'G', hard: 'G' },
    music: `
"C"CCGG | "F"AA "C"G2 | "F"FF "C"EE | "G"DD "C"C2
w: Twin- kle, twin- kle, | lit- tle star, | How I won- der | what you are!
GG "F"FF | "C"EE "G"D2 | "C"GG "F"FF | "C"EE "G"D2
w: Up a- bove the | world so high, | Like a dia- mond | in the sky.
"C"CCGG | "F"AA "C"G2 | "F"FF "C"EE | "G"DD "C"C2
w: Twin- kle, twin- kle, | lit- tle star, | How I won- der | what you are!`,
    verses: [
      ['When the blazing sun is gone,', 'When he nothing shines upon,', 'Then you show your little light,', 'Twinkle, twinkle, all the night.'],
      ['Then the traveller in the dark', 'Thanks you for your tiny spark;', 'He could not see which way to go,', 'If you did not twinkle so.'],
      ['In the dark blue sky you keep,', 'And often through my curtains peep,', 'For you never shut your eye', 'Till the sun is in the sky.'],
      ['’Tis your bright and tiny spark', 'Lights the traveller in the dark;', 'Though I know not what you are,', 'Twinkle, twinkle, little star.'],
    ],
  },
  {
    name: 'Frère Jacques', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 112, each: 1,
    music: `
"G"GABG | GABG | Bcd2 | Bcd2
w: Frè- re Jac- ques, | Frè- re Jac- ques, | Dor- mez vous? | Dor- mez vous?
d/e/d/c/ BG | d/e/d/c/ BG | G"D7"D"G"G2 | G"D7"D"G"G2
w: Son- nez les ma- ti- nes, | Son- nez les ma- ti- nes, | Din, dan, don. | Din, dan, don.`,
  },
  {
    name: 'Are You Sleeping', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 112, each: 1,
    music: `
"C"CDEC | CDEC | EFG2 | EFG2
w: Are you sleep- ing, | Are you sleep- ing, | Broth- er John? | Broth- er John?
G/A/G/F/ EC | G/A/G/F/ EC | C"G7"G,"C"C2 | C"G7"G,"C"C2
w: Morn- ing bells are ring- ing, | Morn- ing bells are ring- ing, | Ding, dang, dong. | Ding, dang, dong.`,
  },
  {
    name: 'Row, Row, Row Your Boat', by: TRADITIONAL, key: 'C', signature: '6/8', bpm: 126, each: 0.5,
    music: `
"C"C3 C3 | C2D E3 | E2D E2F | G6
w: Row, row, | row your boat | Gent- ly down the | stream.
ccc GGG | EEE CCC | "G7"G2F E2D | "C"C6
w: Mer- ri- ly, mer- ri- ly, | mer- ri- ly, mer- ri- ly, | Life is but a | dream.`,
  },
  {
    name: 'Greensleeves', by: TRADITIONAL, key: 'Am', signature: '3/4', bpm: 110, each: 1,
    music: `
A | "Am"c2d | e3/2^f/e | "G"d2B | G3/2A/B
w: A- | las, my | love, _ you | do me | wrong, _ To
"Am"c2A | A3/2^G/A | "E"B2^G | E2A
w: cast me | off _ dis- | cour- teous- | ly, For
"Am"c2d | e3/2^f/e | "G"d2B | G3/2A/B
w: I have | loved _ you | well and | long, _ De-
"Am"c3/2B/A | "E"^G3/2^F/^G | "Am"A3- | A3
w: light- ing in | your com- pa- | ny.
"C"g3 | g3/2^f/e | "G"d2B | G3/2A/B
w: Green- | sleeves _ was | all my | joy, _ _
"Am"c2A | A3/2^G/A | "E"B2^G | E3
w: Green- sleeves | was _ my | de- _ | light,
"C"g3 | g3/2^f/e | "G"d2B | G3/2A/B
w: Green- | sleeves _ was | my heart | of _ gold,
"Am"c3/2B/A | "E"^G3/2^F/^G | "Am"A3- | A2
w: And who but | my la- dy | Green-`,
  },
  {
    name: 'What Child Is This', by: 'Words: William Chatterton Dix, 1865. Music: Traditional', key: 'Am', signature: '3/4', bpm: 100, each: 1,
    music: `
A | "Am"c2d | e3/2^f/e | "G"d2B | G3/2A/B
w: What | child is | this, _ who, | laid to | rest, _ On
"Am"c2A | A3/2^G/A | "E"B2^G | E2A
w: Ma- ry’s | lap _ is | sleep- _ | ing? Whom
"Am"c2d | e3/2^f/e | "G"d2B | G3/2A/B
w: an- gels | greet _ with | an- thems | sweet, _ While
"Am"c3/2B/A | "E"^G3/2^F/^G | "Am"A3- | A3
w: shep- herds watch | are _ keep- | ing?
"C"g3 | g3/2^f/e | "G"d2B | G3/2A/B
w: This, | this _ is | Christ the | King, _ Whom
"Am"c2A | A3/2^G/A | "E"B2^G | E3
w: shep- herds | guard _ and | an- gels | sing;
"C"g3 | g3/2^f/e | "G"d2B | G3/2A/B
w: Haste, | haste _ to | bring Him | laud, _ The
"Am"c3/2B/A | "E"^G3/2^F/^G | "Am"A3- | A2
w: Babe, the Son | of _ Ma- | ry.`,
  },
  {
    name: 'Scarborough Fair', by: TRADITIONAL, key: 'Am', signature: '3/4', bpm: 120, each: 1,
    music: `
"Am"A2A | e2e | "G"B3/2c/B | "Am"A3-
w: Are you | go- ing | to Scar- b’rough | Fair?
Aeg | "C"a2g | "D"e^fd | "Am"e3-
w: Pars- ley, | sage, rose- | ma- ry and | thyme;
e2a | a2a | "C"g2e | "Am"e"G"dc
w: Re- | mem- ber | me to | one _ who
BG2- | G3 | "Am"A2e | "G"d2c
w: lives there, | | She once | was a
BAG | "Am"A3- | A3
w: true love of | mine.`,
  },
  {
    name: 'Danny Boy', by: 'Words: Frederic Weatherly, 1913. Music: Londonderry Air, Traditional', key: 'C', signature: '4/4', bpm: 76, each: 0.5,
    music: `
B,CD | "C"E3D EAGE | "F"DCA,3 CEF | "C"G3A GECE | "G7"D4- DB,CD
w: Oh, Dan- ny | boy, the pipes, the pipes are | call- _ ing, From glen to | glen, and down the moun- tain | side, The sum- mer’s
"C"E3D EAGE | "F"DCA,3 B,CD | "C"E3F "G7"EDCD | "C"C4- CGAB
w: gone, and all the ros- es | fall- _ ing, ’Tis you, ’tis | you must go, and I must | bide. But come ye
c3B BAGA | "Am"GEC2- CGAB | "C"c3B "Am"BAGE | "G7"D4- DGGG
w: back when sum- mer’s in the | mead- _ ow, Or when the | val- ley’s hushed and white with | snow, ’Tis I’ll be
"C"e3d "F"dcAc | "C"GE"Am"C2- CB,CD | "C"EAGE "G7"DCA,B, | "C"C4-C
w: here in sun- shine or in | shad- _ ow, Oh, Dan- ny | boy, oh, Dan- ny boy, I love you | so.`,
  },
  {
    name: 'Shenandoah', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 88, each: 0.5,
    music: `
D2 | "G"GGG3 ABc | "C"e2 "G"d4 gf | "C"e3d "D7"e2d2
w: Oh, | Shen- an- doah, I long to | hear you, A- _ | way, you roll- ing
"G"B2 d4 d2 | "Em"eee3 "Bm"BdB | "D"A2 "Em"G4 GA
w: riv- er. Oh, | Shen- an- doah, I long to | hear you, A- _
"G"B3A "C"B2e2 | "G"d8 | "Em"G3A B3A | "D7"A2 "G"G4
w: way, we’re bound a- | way, | ’Cross the wide Mis- | sou- ri.`,
  },
  {
    name: 'Oh, Susanna', by: 'Stephen Foster, 1848', key: 'G', signature: '4/4', bpm: 168, each: 1,
    music: `
G/A/ | "G"Bdd3/2e/ | dBGA | BBAG | "D7"A3 G/A/
w: Oh, I | come from Al- a- | ba- ma with my | ban- jo on my | knee, I’m a-
"G"Bdd3/2e/ | dBGA | BB"D7"AA | "G"G3 G/A/
w: goin’ to Lou’- si- | an- a, my _ | true love for to | see. It _
Bdd3/2e/ | dBGA | BBAG | "D7"A3 G/A/
w: rained all night the | day I left, the | weath- er it was | dry; The _
"G"Bdd3/2e/ | dBGA | BB"D7"AA | "G"G4
w: sun so hot I | froze to death; Su- | san- na, don’t you | cry.
"C"c2c2 | ee2e | "G"ddBG | "D7"A3 G/A/
w: Oh! Su- | san- na, Oh, | don’t you cry for | me, For I
"G"Bdd3/2e/ | dBGA | BB"D7"AA | "G"G3
w: come from Al- a- | ba- ma with my | ban- jo on my | knee.`,
  },
  {
    name: 'Camptown Races', by: 'Stephen Foster, 1850', key: 'G', signature: '4/4', bpm: 176, each: 1,
    music: `
"G"ddBd | edB2 | "D7"BA3 | BA3
w: Camp- town la- dies | sing this song, | Doo- dah! | doo- dah!
"G"ddBd | edB2 | "D7"A2BA | "G"G4
w: Camp- town race- track | five miles long, | Oh, doo- dah | day!
"G"GGBd | g4 | "C"eege | "G"d4
w: Goin’ to run all | night, | Goin’ to run all | day,
dd/d/B/B/d/d/ | "C"e"G"dB2 | "D7"AB/c/BA/A/ | "G"G4
w: I’ll bet my mon- ey on a | bob- tail nag, | Some- bod- y bet on the | bay.`,
  },
  {
    name: 'Aura Lee', by: 'Words: W. W. Fosdick. Music: George R. Poulton, 1861', key: 'G', signature: '4/4', bpm: 100, each: 1,
    music: `
"G"DGFG | "A7"AEA2 | "D7"GFEF | "G"G4
w: When the black- bird | in the spring, | On the wil- low | tree,
"G"DGFG | "A7"AEA2 | "D7"GFEF | "G"G4
w: Sat and rocked, I | heard him sing, | Sing- ing Au- ra | Lee.
"G"BBB2 | "B7"BBB2 | "Em"BAGA | "G"B4
w: Au- ra Lee! | Au- ra Lee! | Maid with gold- en | hair;
"G"BBcB | "A7"AEA2 | "D7"GFBA | "G"G4
w: Sun- shine came a- | long with thee, | And swal- lows in | the`,
  },
  {
    name: 'Red River Valley', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 132, each: 1,
    music: `
DG | "G"B2BB | "D7"BAB2 | "G"AG3- | G2DG
w: From this | val- ley they | say you are | go- ing, | We will
"G"B2GB | d2cB | "D7"A4- | A2dc
w: miss your bright | eyes and sweet | smile, | For they
"G"B2BA | G2AB | "C"dc3- | c2EE
w: say you are | tak- ing the | sun- shine | That has
"D7"D2FG | A2BA | "G"G4- | G2
w: bright- ened our | path- way a- | while.`,
  },
  {
    name: 'Streets of Laredo', by: TRADITIONAL, key: 'C', signature: '3/4', bpm: 126, each: 1,
    music: `
G | "C"G3/2F/E | "G"FGF | "C"E3/2D/C | "G"B,G,G,
w: As | I _ walked | out in the | streets of La- | re- do, As
"C"C3/2B,/C | "F"DEF | "C"EDC | "G"D2G
w: I _ walked | out in La- | re- do one | day, I
"C"G3/2F/E | "G"FGF | "C"E3/2D/C | "G"B,G,2
w: spied a young | cow- boy all | wrapped in white | lin- en,
"C"CCC | "F"DEF | "C"E"G"B,B, | "C"C2
w: Wrapped in white | lin- en as | cold as the | clay.`,
  },
  {
    name: 'Skip to My Lou', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 176, each: 1,
    music: `
"G"B2G2 | BB/B/d2 | "D7"A2F2 | AA/A/c2
w: Lou, Lou, | skip to my Lou, | Lou, Lou, | skip to my Lou,
"G"B2G2 | BB/B/d2 | "D7"AB/c/BA | "G"G2G2
w: Lou, Lou, | skip to my Lou, | Skip to my Lou, my | dar- ling.`,
  },
  {
    name: 'Buffalo Gals', by: 'John Hodges, 1844', key: 'G', signature: '4/4', bpm: 168, each: 1,
    music: `
D | "G"GABc | edB3/2B/ | "D7"dcAc | "C"e"D7"dd/c/B/A/
"G"GABc | edB3/2g/ | "C"f"D7"ecA | "G"G2 "D7"d2
"C"gfef | "G"edd3/2e/ | "D7"dcAc | "G"edd/e/f/^f/
"C"gfef | "G"edd3/2e/ | "D7"dcAF | "G"G3`,
  },
  {
    name: 'Polly Wolly Doodle', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 160, each: 1,
    music: `
G/A/ | "G"BBGG/G/ | BBGG | B/B/B/B/c/c/B/B/ | "D7"A3 F/G/
w: Oh, I | went down South for to | see my Sal, Sing | Pol- ly wol- ly doo- dle all the | day; My _
AAFF/G/ | AAFA | d/d/d/d/c/c/A/A/ | "G"G3 G/A/
w: Sal, she is a _ | spunk- y gal, Sing | Pol- ly wol- ly doo- dle all the | day. Fare thee
B3 G/A/ | B3 G/A/ | BBBB | "D7"A3 A/B/
w: well, fare thee | well, fare thee | well, my fair- y | fay, For I’m
c/c/c/c/A/A/ A/B/ | c/c/c/c/A/A/ A/B/ | c/c/c/c/B/B/A/A/ | "G"G3
w: goin’ to Lou’- si- an- a, for to | see my Su- sy an- na, Sing- ing | Pol- ly wol- ly doo- dle all the | day.`,
  },
  {
    name: 'Old MacDonald Had a Farm', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 144, each: 1,
    music: `
"G"GGGD | "C"EE"G"D2 | BB"D7"AA | "G"G3 D
w: Old Mac- Don- ald | had a farm, | E- I- E- I- | O! And
GGGD | "C"EE"G"D2 | BB"D7"AA | "G"G3 D/D/
w: on his farm he | had a cow, | E- I- E- I- | O! With a
GGGD/D/ | GGG2 | G/G/G G/G/G | G/G/G/G/GG
w: moo- moo here, and a | moo- moo there, | Here a moo, there a moo, | Ev- ’ry- where a moo- moo,
GGGD | "C"EE"G"D2 | BB"D7"AA | "G"G4
w: Old Mac- Don- ald | had a farm, | E- I- E- I- | O!`,
  },
  {
    name: 'Yankee Doodle', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 168, each: 1,
    music: `
"G"GGAB | GB"D7"AD | "G"GGAB | G2"D7"FD
w: Yan- kee Doo- dle | went to town, A- | rid- ing on a | po- ny; He
"G"GGAB | "C"cBAG | "D7"FDEF | "G"G2G2
w: stuck a feath- er | in his cap And | called it mac- a- | ro- ni.
"C"E3/2F/ED | EFG2 | "G"D3/2E/DC | B,2D2
w: Yan- kee Doo- dle, | keep it up, | Yan- kee Doo- dle | dan- dy,
"C"E3/2F/ED | EFGE | "G"DG"D7"FA | "G"G2G2
w: Mind the mu- sic | and the step, And | with the girls be | hand- y.`,
  },
  {
    name: 'Clementine', by: 'Percy Montrose, 1884', key: 'G', signature: '3/4', bpm: 120, each: 1,
    music: `
G/G/ | "G"GDB/B/ | BGG/B/ | ddc/B/ | "D7"A2A/B/
w: In a | cav- ern, in a | can- yon, Ex- ca- | vat- ing for a | mine, Dwelt a
ccB/A/ | "G"BGG/B/ | "D7"ADF/A/ | "G"G2G/G/
w: min- er, for- ty- | nin- er, And his | daugh- ter Clem- en- | tine. Oh my
GDB/B/ | BGG/B/ | ddc/B/ | "D7"A2A/B/
w: dar- ling, oh my | dar- ling, Oh my | dar- ling Clem- en- | tine, You are
ccB/A/ | "G"BGG/B/ | "D7"ADF/A/ | "G"G2
w: lost and gone for- | ev- er, Dread- ful | sor- ry, Clem- en- | tine.`,
  },
  {
    name: 'Home on the Range', by: 'Words: Brewster Higley, 1873. Music: Daniel E. Kelley', key: 'G', signature: '3/4', bpm: 126, each: 1,
    music: `
D | "G"DGA | B2G/F/ | "C"Ecc | c2c/c/
w: Oh, | give me a | home where the | buf- fa- lo | roam, Where the
"G"dGG | "A7"GFG | "D7"A3- | A2D
w: deer and the | an- te- lope | play, | Where
"G"DGA | B2G/F/ | "C"Ecc | c2c/c/
w: sel- dom is | heard a dis- | cour- ag- ing | word, And the
"G"BAG | "D7"FGA | "G"G3- | G3
w: skies are not | cloud- y all | day.
"D7"d3 | c3/2B/A | "G"B3- | B2D/D/
w: Home, | home on the | range, | Where the
"G"GGG | "A7"GFG | "D7"A3- | A2D
w: deer and the | an- te- lope | play, | Where
"G"DGA | B2G/F/ | "C"Ecc | c2c/c/
w: sel- dom is | heard a dis- | cour- ag- ing | word, And the
"G"BAG | "D7"FGA | "G"G3- | G2
w: skies are not | cloud- y all | day.`,
  },
  {
    name: 'The Water Is Wide', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 88, each: 1,
    music: `
D/G/G/A/ | "G"B4- | BA/A/"C"GE | "G"D4- | D3/2D/"Em"G"D"F
w: The wa- ter is | wide, | I can- not get | o’er, | And nei- ther
"G"G4- | GG/A/Bc | "D"A4- | A3/2A/Bc
w: have | I wings to _ | fly. | Give me a
"G"d4- | dc/B/"D"AG | "Em"B4- | B3/2A/"C"GE
w: boat | that will car- ry | two, | And both shall
"G"D4- | D3/2E/"D"GF | "G"G2
w: row, | my love and | I.`,
  },
  {
    name: 'Drunken Sailor', by: TRADITIONAL, key: 'Dm', signature: '4/4', bpm: 176, each: 1,
    music: `
"Dm"AA/A/AA/A/ | ADFA | "C"GG/G/GG/G/ | GCEG
w: What shall we do with the | drunk- en sail- or, | What shall we do with the | drunk- en sail- or,
"Dm"AA/A/AA/A/ | A=Bcd | "C"cAGE | "Dm"D2D2
w: What shall we do with the | drunk- en sail- or, | Ear- ly in the | morn- ing?
"Dm"A2AA | ADFA | "C"G2GG | GCEG
w: Way, hay, and | up she ris- es, | Way, hay, and | up she ris- es,
"Dm"A2AA | A=Bcd | "C"cAGE | "Dm"D2D2
w: Way, hay, and | up she ris- es, | Ear- ly in the | morn- ing.`,
  },
  {
    name: 'Whiskey in the Jar', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 176, each: 0.5,
    music: `
A2 | "D"A3A A2B2 | "Bm"A2F2 F2A2 | "G"B3B B2c2 | "Bm"B2F4 B2
w: As | I was go- ing | o- ver the far- | famed Ker- ry _ | moun- tains, I
"G"B3B B2c2 | d2d2 c2B2 | "D"A2d2 d2c2 | B2A4 A2
w: met with Cap- tain | Far- rell, and his | mon- ey he was | count- ing; I
A3A A2B2 | "Bm"A2F2 F2A2 | "G"B3B B2c2 | "Bm"B2F4 BB
w: first pro- duced my | pis- tol, and I | then pro- duced my | ra- pier, Say- ing
"G"B3B B2c2 | d2d2 c2B2 | "D"A2d2 d2c2 | B2A2 F2D2
w: “Stand and de- liv- | er, for you are | the bold de- ceiv- | er.” _ With my
"A7"E2EE E2EE | E8- | E2F2 F2E2 | "D"F3G A4
w: ring dum- a do dum- a | da, | whack fol the | dad- dy- o,
"G"B2B3A B2 | c2d2 B2A2 | "D"F2"A7"E2 "D"F2D2- | D6
w: whack fol the dad- | dy- o, there’s whis- | key in the jar.`,
  },
  {
    name: 'Molly Malone', by: TRADITIONAL, key: 'G', signature: '3/4', bpm: 126, each: 0.5,
    music: `
D2 | "G"G2G2G2 | "Em"GB3GG | "Am"A2A2A2 | "D7"Ac3 A2
w: In | Dub- lin’s fair | cit- y, where the | girls are so | pret- ty, I
"G"B2A2G2 | d2c2B2 | "Em"B2A2G2 | "D7"A4DD
w: first set my | eyes on sweet | Mol- ly Ma- | lone, As she
"G"G2G2G2 | "Em"GB3GG | "Am"A2A2A2 | "D7"Ac3AA
w: wheeled her wheel- | bar- row through _ | streets broad and | nar- row, Cry- ing,
"G"Bd3c2 | Bd3c2 | B3G"D7"A2 | "G"G4 D2
w: “Cock- les and | mus- sels, a- | live, a- live, | oh! A-
"G"G3GG2 | "Em"GB3G2 | "Am"A3AA2 | "D7"Ac3AA
w: live, a- live, | oh! _ A- | live, a- live, | oh!” _ Cry- ing,
"G"Bd3c2 | Bd3c2 | B3G"D7"A2 | "G"G4
w: “Cock- les and | mus- sels, a- | live, a- live, | oh!”`,
  },
  {
    name: 'Auld Lang Syne', by: 'Words: Robert Burns, 1788. Music: Traditional', key: 'G', signature: '4/4', bpm: 92, each: 1,
    music: `
D | "G"G3/2G/GB | "D7"A3/2G/AB | "G"G3/2G/Bd | "C"e3e
w: Should | auld ac- quaint- ance | be for- got, And | nev- er brought to | mind? Should
"G"d3/2B/BG | "D7"A3/2G/AB | "Em"G3/2E/"D7"ED | "G"G3e
w: auld ac- quaint- ance | be for- got, And | days of auld lang | syne? For
d3/2B/BG | "D7"A3/2G/Ae | "G"d3/2B/Bd | "C"e3g
w: auld _ lang _ | syne, my dear, For | auld _ lang _ | syne, We’ll
"G"d3/2B/BG | "D7"A3/2G/AB | "Em"G3/2E/"D7"ED | "G"G3
w: tak a cup o’ | kind- ness yet, For | auld _ lang _ | syne.`,
  },
  {
    name: 'Silent Night', by: 'Words: Joseph Mohr. Music: Franz Xaver Gruber, 1818', key: 'C', signature: '3/4', bpm: 92, each: 1,
    music: `
"C"G3/2A/G | E3 | G3/2A/G | E3 | "G7"d2d | B3
w: Si- _ lent | night! | Ho- _ ly | night! | All is | calm,
"C"c2c | G3 | "F"A2A | c3/2B/A | "C"G3/2A/G | E3
w: all is | bright. | Round yon | Vir- _ gin | Moth- er and | Child.
"F"A2A | c3/2B/A | "C"G3/2A/G | E3 | "G7"d2d | f3/2d/B
w: Ho- ly | In- fant, so | ten- der and | mild, | Sleep in | heav- en- ly
"C"c3 | e3 | cGE | "G7"G3/2F/D | "C"C3- | C3
w: peace, | _ | Sleep _ in | heav- en- ly | peace.`,
  },
  {
    name: 'Joy to the World', by: 'Words: Isaac Watts, 1719. Music: Lowell Mason, 1839', key: 'D', signature: '4/4', bpm: 152, each: 1,
    music: `
"D"d2 c3/2B/ | A3G | F2 E2 | "D"D3 A | "G"B3 B | "A"c3 c
w: Joy to the | world! The | Lord is | come; Let | earth re- | ceive her
"D"d3 d | dcBA | A3/2G/F d | dcBA | A3/2G/F F
w: King; Let | ev- _ ’ry _ | heart _ _ pre- | pare _ Him _ | room, _ _ And
"D"FFFF/G/ | A3 G/F/ | "A7"EEEE/F/ | G3 F/E/
w: heav’n and na- ture _ | sing, And _ | heav’n and na- ture _ | sing, And _
"D"D d2 B | A3/2G/FG | F2 "A7"E2 | "D"D4
w: heav’n, and _ | heav’n _ _ and | na- ture | sing.`,
  },
  {
    name: 'Deck the Halls', by: TRADITIONAL, key: 'F', signature: '4/4', bpm: 152, each: 1,
    music: `
"F"c3/2B/AG | FGAF | "C7"G/A/B/G/A3/2G/ | "F"F"C7"E"F"F2
w: Deck the halls with | boughs of hol- ly, | Fa la la la la, la | la la la.
"F"c3/2B/AG | FGAF | "C7"G/A/B/G/A3/2G/ | "F"F"C7"E"F"F2
w: ’Tis the sea- son | to be jol- ly, | Fa la la la la, la | la la la.
"C7"G3/2A/BG | "F"A3/2B/cG | A/=B/c d/e/f | "C"e"G7"d"C"c2
w: Don we now our | gay ap- par- el, | Fa la la, la la la, | la la la.
"F"c3/2B/AG | FGAF | "Bb"d/d/d/d/ c3/2B/ | "F"A"C7"G"F"F2
w: Troll the an- cient | Yule- tide car- ol, | Fa la la la la, la | la la la.`,
  },
  {
    name: 'O Christmas Tree', by: TRADITIONAL, key: 'F', signature: '3/4', bpm: 100, each: 0.5,
    music: `
C2 | "F"FFF2G2 | AAA3A | "C7"GAB2E2 | G2"F"F3c
w: O | Christ- mas tree, O | Christ- mas tree, Thy | leaves are so un- | chang- ing; Not
cA"D7"d3c | "Gm"cBB3B | "C7"BGc3B | "F"BAA2C2
w: on- ly green when | sum- mer’s here, But | al- so when ’tis | cold and drear. O
"F"FFF2G2 | AAA3A | "C7"GAB2E2 | G2"F"F2
w: Christ- mas tree, O | Christ- mas tree, Thy | leaves are so un- | chang- ing!`,
  },
  {
    name: 'We Wish You a Merry Christmas', by: TRADITIONAL, key: 'G', signature: '3/4', bpm: 160, each: 1,
    music: `
D | "G"GG/A/G/F/ | "C"EEE | "A7"AA/B/A/G/ | "D7"FDD
w: We | wish you a mer- ry | Christ- mas, We | wish you a mer- ry | Christ- mas, We
"B7"BB/c/B/A/ | "Em"GED/D/ | "C"E"D7"AF | "G"G2D
w: wish you a mer- ry | Christ- mas and a | hap- py New | Year. Good
"G"GGG | "D7"F2F | "A7"GFE | "D7"D2A
w: ti- dings we | bring to | you and your | kin; We
"B7"BA/A/G/G/ | "G"dDD/D/ | "C"E"D7"AF | "G"G2
w: wish you a mer- ry | Christ- mas and a | hap- py New | Year.`,
  },
  {
    name: 'Good King Wenceslas', by: 'Words: John Mason Neale, 1853. Music: Tempus Adest Floridum, 1582', key: 'G', signature: '4/4', bpm: 138, each: 1,
    music: `
"G"GGGA | GGD2 | "C"ED"D7"EF | "G"G2G2
w: Good King Wen- ces- | las looked out | On the feast of | Ste- phen,
GGGA | GGD2 | "C"ED"D7"EF | "G"G2G2
w: When the snow lay | round a- bout, | Deep and crisp and | e- ven;
"G"d"D7"c"G"B"D7"A | "G"BAG2 | "C"ED"D7"EF | "G"G2G2
w: Bright- ly shone the | moon that night, | Though the frost was | cru- el,
DD"C"EF | "G"GG"D7"A2 | "G"d"D7"c"G"B"D7"A | "G"G2"C"c2 | "G"G4
w: When a poor man | came in sight, | Gath- ’ring win- ter | fu- _ | el.`,
  },
  {
    name: 'Hark! The Herald Angels Sing', by: 'Words: Charles Wesley, 1739. Music: Felix Mendelssohn, 1840', key: 'G', signature: '4/4', bpm: 120, each: 1,
    music: `
"G"DGG3/2F/ | GB"D7"BA | "G"ddd3/2c/ | B"D7"A"G"B2
w: Hark! the her- ald | an- gels sing, _ | “Glo- ry to the | new- born King!
DGG3/2F/ | "Em"GBBA | "D"d"A7"AA3/2F/ | "D"F"A7"E"D"D2
w: Peace on earth, and | mer- cy mild, _ | God and sin- ners | rec- on- ciled.”
"G"dddG | "D7"cBBA | "G"dddG | "D7"cBA2
w: Joy- ful, all ye | na- tions, rise, _ | Join the tri- umph | of the skies;
"C"eeed | "E7"cB"Am"c2 | "D7"AB/c/d3/2G/ | "G"G"D7"A"G"B2
w: With th’an- gel- ic | host pro- claim, | “Christ is _ born in | Beth- le- hem.”
"C"e3/2e/ed | "E7"cB"Am"c2 | "D7"AB/c/d3/2G/ | "G"G"D7"A"G"G2
w: Hark! the her- ald | an- gels sing, | “Glo- ry _ to the | new- born King!”`,
  },
  {
    name: 'Angels We Have Heard on High', by: 'Words: James Chadwick, 1862. Music: Traditional French', key: 'G', signature: '4/4', bpm: 126, each: 1,
    music: `
"G"BBBd | "D7"d3/2c/"G"B2 | BABd | "D7"B3/2A/"G"G2
w: An- gels we have | heard on high | Sweet- ly sing- ing | o’er the plains,
BBBd | "D7"d3/2c/"G"B2 | BABd | "D7"B3/2A/"G"G2
w: And the moun- tains | in re- ply | Ech- o- ing their | joy- ous strains.
d2e/d/c/B/ | "C"c2d/c/B/A/ | "D7"B2c/B/A/G/ | A3/2F/D2
w: Glo- _ _ _ _ | _ _ _ _ _ | _ _ _ _ _ | _ ri- a,
"G"G"D"A"G"B"C"c | "G"B2"D7"A2
w: in ex- cel- sis | De- o!
"G"d2e/d/c/B/ | "C"c2d/c/B/A/ | "D7"B2c/B/A/G/ | A3/2F/D2
w: Glo- _ _ _ _ | _ _ _ _ _ | _ _ _ _ _ | _ ri- a,
"G"G"D"A"G"B"C"c | "G"B2"D7"A2 | "G"G4
w: in ex- cel- sis | De- _ | o!`,
  },
  {
    name: 'The First Noel', by: TRADITIONAL, key: 'D', signature: '3/4', bpm: 104, each: 1,
    music: `
F/E/ | "D"D3/2E/F/G/ | "A"A2B/c/ | "G"d"A"cB | "D"A2B/c/
w: The _ | first _ No- _ | el, the _ | an- gel did | say, Was to
"Bm"d"A"cB | "G"AB"A7"c | "D"d"G"A"A7"G | "D"F2F/E/
w: cer- tain poor | shep- herds in | fields as they | lay, In _
D3/2E/F/G/ | "A"A2B/c/ | "G"d"A"cB | "D"A2B/c/
w: fields _ where _ | they lay _ | keep- ing their | sheep On a
"Bm"d"A"cB | "G"AB"A7"c | "D"d"G"A"A7"G | "D"F2F/E/
w: cold win- ter’s | night that was | so _ _ | deep. No- _
D3/2E/F/G/ | "A"A2d/c/ | "G"B2B | "D"A3
w: el, _ No- _ | el, No- _ | el, No- | el,
"Bm"d"A"cB | "G"AB"A7"c | "D"d"G"A"A7"G | "D"F2
w: Born is the | King of _ | Is- _ ra- | el.`,
  },
  {
    name: 'Away in a Manger', by: 'Words: Traditional. Music: James R. Murray, 1887', key: 'F', signature: '3/4', bpm: 100, each: 1,
    music: `
c | "F"c3/2B/A | AGF | "Bb"FED | "F"C2C
w: A- | way in a | man- ger, no | crib for a | bed, The
"C7"CDC | CGE | "F"DCF | A2c
w: lit- tle Lord | Je- sus laid | down His sweet | head. The
c3/2B/A | AGF | "Bb"FED | "F"C2C
w: stars in the | heav- ens looked | down where He | lay, The
"C7"CBA | "F"GAG | "C7"FDE | "F"F2
w: lit- tle Lord | Je- sus, a- | sleep on the | hay.`,
  },
  {
    name: 'When the Saints Go Marching In', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 176, each: 1,
    music: `
CEF | "C"G4- | GCEF | G4- | GCEF
w: Oh, when the | saints | go march- ing | in, | Oh, when the
G2E2 | C2E2 | "G7"D4- | D2ED
w: saints go | march- ing | in, | I want
"C"C3C | "C7"E2G2 | G"F"F3- | F2EF
w: to be | in that | num- ber, | When the
"C"G2E2 | "G7"C2D2 | "C"C4- | C
w: saints go | march- ing | in.`,
  },
  {
    name: 'Swing Low, Sweet Chariot', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 80, each: 1,
    music: `
"G"BG2B | "C"G3/2G/"G"ED | G/G/G/G/B/B/d | "D7"d4
w: Swing low, sweet | char- i- ot, _ | Com- in’ for to car- ry me | home;
e/d/"G"B2d | "C"G3/2G/"G"ED | G/G/G/G/B/B/"D7"A | "G"G4
w: Swing _ low, sweet | char- i- ot, _ | Com- in’ for to car- ry me | home.`,
  },
  {
    name: 'Kumbaya', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 100, each: 1,
    music: `
CE | "C"G2GG | "F"AA"C"G2- | G2CE | G2GG
w: Kum ba | yah, my Lord, | Kum ba yah, | Kum ba | yah, my Lord,
"F"FE"G7"D2- | D2CE | "C"G2GG | "F"AA"C"G2-
w: Kum ba yah, | Kum ba | yah, my Lord, | Kum ba yah,
G2"F"FE | "C"C2"G7"DD | "C"C4- | C2
w: Oh, _ | Lord, Kum ba | yah.`,
  },
  {
    name: 'Michael Row the Boat Ashore', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 116, each: 1,
    music: `
CE | "C"G3/2E/GA | G2EG | "F"A4 | "C"G2EG
w: Mi- chael, | row the boat a- | shore, Hal- le- | lu- | jah, Mi- chael,
G3/2E/FE | "G7"D2CD | "C"E2"G7"D2 | "C"C2
w: row the boat a- | shore, Hal- le- | lu- _ | jah.`,
  },
  {
    name: 'House of the Rising Sun', by: TRADITIONAL, key: 'Am', signature: '6/8', bpm: 110, each: 0.5,
    music: `
A | "Am"A3A2B | "C"c3e3 | "D"d3A3 | "F"A3-A2a
w: There | is a _ | house in | New Or- | leans They
"Am"a3a3 | "C"g3e3 | "E"e6- | "E7"e3-eaa
w: call the | Ris- in’ | Sun, | And it’s
"Am"a3a3 | "C"g2ee3 | "D"d2dd2A | "F"A3-A2A
w: been the | ru- in of | man- y a poor | boy, And
"Am"c3c3 | "E"B3^G3 | "Am"A6- | A3-A2
w: God, I | know I’m | one.`,
  },
  {
    name: 'Cripple Creek', by: TRADITIONAL, key: 'A', signature: '4/4', bpm: 184, each: 1,
    music: `
"A"aae/g/f/e/ | "D"df"E7"e2 | "A"aae/f/e/d/ | "E7"c/A/B"A"A2
"A"ce/c/BA | "D"Bc"E7"E2 | "A"ce/c/BA | "E7"F/E/F/G/"A"A2`,
  },
  {
    name: 'Arkansas Traveler', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 184, each: 0.5,
    music: `
"D"DFED "Bm"B,2B,2 | "D"A,2A,2D4 | "A7"EEE2 "D"FFF2 | "G"DFED "D"B,2A,2
"D"DFED "Bm"B,2B,2 | "D"A,2A,2D4 | "D"dcdA "G"BdAG | "A7"FEDC "D"D4
"D"agfa "A7"gfeg | "D"fedf "A7"edcA | "D"dcdf "A7"edeg | "D"fedf "A7"e2fg
"D"agfa "A7"gfeg | "D"fedf "A7"edcA | "D"dcdA "G"BdAG | "A7"FEDC "D"D4`,
  },
  {
    name: 'Boil Them Cabbage Down', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 176, each: 1,
    music: `
"D"AA/A/AA | "G"BB/B/BB | "D"AA/A/AF | "A7"E4
"D"AA/A/AA | "G"BB/B/BB | "A7"Ac/c/ec | "D"d3A
"D"dd/d/fA | d3A | dd/d/cB | "A7"A3A
"D"dd/d/dd | "G"BB/B/BB | "A7"Ac/c/ec | "D"d4`,
  },
  {
    id: 'brahms-lullaby', name: 'Brahms’ Lullaby', by: 'Music: Johannes Brahms, 1868. Words: Traditional German', key: 'G', signature: '3/4', bpm: 80, each: 1,
    music: `
B/B/ | "G"d3/2B/B | d2B/d/ | gf3/2e/ | "D7"edA/B/
w: Lul- la- | by, and good | night! With _ | ros- es be- | dight, _ With _
"D7"cAA/B/ | c2A/c/ | f/e/df | "G"g2G/G/
w: lil- ies o’er- _ | spread, Is _ | ba- _ by’s wee | bed. Lay thee
"C"g2e/c/ | "G"d2B/G/ | "Am"c"D7"de | "G"d2G/G/
w: down now and | rest, May thy | slum- ber be | blest; Lay thee
"C"g2e/c/ | "G"d2B/G/ | "Am"c"G"B"D7"A | "G"G2
w: down now and | rest, May thy | slum- ber be | blest.`,
  },
  {
    name: 'Minuet in G', by: 'Christian Petzold, from Johann Sebastian Bach’s notebook, 1725', key: 'G', signature: '3/4', bpm: 126, each: 1,
    music: `
"G"dG/A/B/c/ | dGG | "C"ec/d/e/f/ | "G"gGG
"Am"cd/c/B/A/ | "G"Bc/B/A/G/ | "D7"FG/A/B/G/ | A3
"G"dG/A/B/c/ | dGG | "C"ec/d/e/f/ | "G"gGG
"Am"cd/c/B/A/ | "G"Bc/B/A/G/ | "D7"AB/A/G/F/ | "G"G3
"G"bg/a/b/g/ | "D"ad/e/f/d/ | "Em"ge/f/g/d/ | "A7"^cB/c/A
"A7"A/B/^c/d/e/f/ | "Em"g"A7"fe | "D"f"A7"A^c | "D"d3
"G"dG/F/G | "C"eG/F/G | "G"d"C"c"G"B | "D"A/G/F/G/A
"D7"D/E/F/G/A/B/ | cBA | "G"B/d/G"D7"F | "G"G3`,
  },
  {
    name: 'Prelude in C', by: 'Johann Sebastian Bach, 1722. The first 19 bars', key: 'C', signature: '4/4', bpm: 132, each: 0.5, low: true,
    music: `
"C"CEGceGce | "Dm7"CDAdfAdf | "G7"B,DGdfGdf | "C"CEGceGce
"Am"CEAeaAea | "D7"CD^FAd^FAd | "G"B,DGdgGdg | "Cmaj7"B,CEGcEGc
"Am7"A,CEGcEGc | "D7"D,A,D^FcD^Fc | "G"G,B,DGBDGB | "C#dim7"G,_B,EG^cEG^c
"Dm"F,A,DAdDAd | "Bdim7"F,_A,DFBDFB | "C"E,G,CGcCGc | "Fmaj7"E,F,A,CFA,CF
"Dm7"D,F,A,CFA,CF | "G7"D,G,B,DFB,DF | "C"CE,G,CEG,CE | C8`,
  },
  {
    name: 'Can Can', by: 'Jacques Offenbach, 1858', key: 'C', signature: '4/4', bpm: 200, each: 1,
    music: `
"C"C4 | "G7"DFED | "C"G2G2 | GAEF
"G7"D2D2 | DFED | "C"CcBA | "G7"GFED
"C"C4 | "G7"DFED | "C"G2G2 | GAEF
"G7"D2D2 | DFED | "C"CG"G7"DE | "C"C4`,
  },
  {
    name: 'Baa, Baa, Black Sheep', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 116, each: 1,
    music: `
"C"CCGG | "F"A/B/c/A/"C"G2 | "F"FF"C"EE | "G7"DD"C"C2
w: Baa, baa, black sheep, | have you an- y wool? | Yes, sir, yes, sir, | three bags full;
"C"GG/G/"F"FF/F/ | "C"EE/E/"G7"D2 | "C"GG/G/"F"F/F/F/F/ | "C"EE/E/"G7"D2
w: One for the mas- ter and | one for the dame, | One for the lit- tle boy who | lives down the lane.
"C"CCGG | "F"A/B/c/A/"C"G2 | "F"FF"C"EE | "G7"DD"C"C2
w: Baa, baa, black sheep, | have you an- y wool? | Yes, sir, yes, sir, | three bags full.`,
  },
  {
    name: 'London Bridge Is Falling Down', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 132, each: 1,
    music: `
"C"G3/2A/GF | EFG2 | "G7"DEF2 | "C"EFG2
w: Lon- don Bridge is | fall- ing down, | fall- ing down, | fall- ing down,
G3/2A/GF | EFG2 | "G7"D2G2 | "C"EC3
w: Lon- don Bridge is | fall- ing down, | My fair | la- dy.`,
  },
  {
    name: 'Mary Had a Little Lamb', by: 'Words: Sarah Josepha Hale, 1830. Music: Traditional', key: 'G', signature: '4/4', bpm: 126, each: 1,
    music: `
"G"BAGA | BBB2 | "D7"AAA2 | "G"Bdd2
w: Mar- y had a | lit- tle lamb, | lit- tle lamb, | lit- tle lamb,
BAGA | BBBB | "D7"AABA | "G"G4
w: Mar- y had a | lit- tle lamb, Its | fleece was white as | snow.`,
  },
  {
    name: 'Hickory Dickory Dock', by: TRADITIONAL, key: 'G', signature: '6/8', bpm: 120, each: 0.5,
    music: `
"G"GAB "D7"AGF | "G"G3-G2G | G2B "D7"A2F | "G"G3-G2G
w: Hick- o- ry, dick- o- ry, | dock, The | mouse ran up the | clock; The
G2G B2B | "Am"A2A "D7"c3 | "G"BcB "D7"AGF | "G"G6
w: clock struck one, the | mouse ran down, | Hick- o- ry, dick- o- ry, | dock.`,
  },
  {
    name: 'Three Blind Mice', by: TRADITIONAL, key: 'C', signature: '6/8', bpm: 126, each: 0.5,
    music: `
"C"E3"G7"D3 | "C"C6 | E3"G7"D3 | "C"C6
w: Three blind | mice, | Three blind | mice,
G3"G7"F2F | "C"E6 | G3"G7"F2F | "C"E3-E2G
w: See how they | run, | See how they | run! They
c2c"G7"BAB | "C"c2GG2G | c2c"G7"BAB | "C"c2GG2G
w: all ran af- ter the | farm- er’s wife, She | cut their tails with a | carv- ing knife, Did
ccc"G7"BAB | "C"c2GG2"G7"F | "C"E3"G7"D3 | "C"C6
w: ev- er you see such a | sight in life, As | three blind | mice?`,
  },
  {
    name: 'Pop Goes the Weasel', by: TRADITIONAL, key: 'C', signature: '6/8', bpm: 150, each: 0.5,
    music: `
"C"C2C"G7"D2D | "C"EGEC2G, | C2C"G7"D2D | "C"E3C2G,
w: All a- round the | mul- ber- ry bush, The | mon- key chased the | wea- sel; The
C2C"G7"D2D | "C"EGEC3 | "F"A3"G7"D2F | "C"E3C3
w: mon- key thought ’twas | all _ in fun, | Pop! goes the | wea- sel.`,
  },
  {
    name: 'Bingo', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 144, each: 1,
    music: `
D | "G"GGDD | "C"EE"G"DD | GG"D7"AA | "G"B2G2
w: There | was a farm- er | had a dog, And | Bin- go was his | name- o.
"G"BB"C"c/c/c | "D7"AA"G"B/B/B | "Em"GG"Am"A/A/A/G/ | "D7"FDEF | "G"G2G
w: B- I- N- G- O! | B- I- N- G- O! | B- I- N- G- O! And | Bin- go was his | name- o.`,
  },
  {
    name: 'This Old Man', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 132, each: 1,
    music: `
"C"GEG2 | GEG2 | "F"AG"C"FE | "G7"DEFE/F/
w: This old man, | he played one, | He played knick- knack | on my thumb; With a
"C"GCC/C/C | C/D/E/F/G2 | "G7"GDDF | "C"E"G7"D"C"C2
w: knick- knack pad- dy- whack, | give the dog a bone, | This old man came | roll- ing home.`,
  },
  {
    name: 'The Wheels on the Bus', by: 'Traditional. The melody only', key: 'F', signature: '4/4', bpm: 144, each: 1,
    music: `
C | "F"FF/F/FA | cAF2 | "C7"GEC2 | "F"cAF"C7"C
"F"FF/F/FA | cAF2 | "C7"G2CC | "F"F3`,
  },
  {
    name: 'Yankee Doodle Dandy', by: 'George M. Cohan, 1904', key: 'C', signature: '2/4', bpm: 176, each: 0.5,
    music: `
"C"e2d2 | "D7"dcBc | d2A2- | A3d
w: I’m a | Yan- kee Doo- dle | Dan- dy, | A
"G7"dedB | A2G2 | "C"c4- | c3e
w: Yan- kee Doo- dle | do or | die; | A
"A7"eeef | ggfe | "Dm"d4- | d4
w: real live neph- ew | of my Un- cle | Sam,
"D7"e2dc | A2Bc | "G7"d4- | d3e
w: Born on the | Fourth of Ju- | ly. | I’ve
"C"e2d2 | "D7"dcBc | d2A2- | A4
w: got a | Yan- kee Doo- dle | sweet- heart,
"G7"d2e2 | dBAG | "C"c4- | c4
w: She’s my | Yan- kee Doo- dle | joy;
"C"ccde | "G7"cedG | "C"ccde | "G7"c2G2
w: Yan- kee Doo- dle | came to Lon- don, | Just to ride the | po- nies,
"D7"A4 | d2A2 | "G7"Bcde | "C"c4
w: I | am that | Yan- kee Doo- dle | Boy.`,
  },
  {
    name: 'My Bonnie Lies over the Ocean', by: TRADITIONAL, key: 'G', signature: '3/4', bpm: 144, each: 1,
    music: `
D | "G"BAG | "C"AGE | "G"DB,2- | B,2D
w: My | Bon- nie lies | o- ver the | o- cean, | My
BAG | "A7"GFG | "D7"A3- | A2D
w: Bon- nie lies | o- ver the | sea, | My
"G"BAG | "C"AGE | "G"DB,2- | B,2D
w: Bon- nie lies | o- ver the | o- cean, | Oh,
"C"EAG | "D7"FEF | "G"G3- | G3
w: bring back my | Bon- nie to | me.
D3 | G3 | "C"E3 | A2G
w: Bring | back, | bring | back, Oh,
"D7"FFF | FEF | "G"G2A | B3
w: bring back my | Bon- nie to | me, to | me;
D3 | G3 | "C"E3 | A2G
w: Bring | back, | bring | back, Oh,
"D7"FFF | FEF | "G"G3- | G2
w: bring back my | Bon- nie to | me.`,
  },
  {
    name: 'For He’s a Jolly Good Fellow', by: TRADITIONAL, key: 'G', signature: '6/8', bpm: 156, each: 0.5,
    music: `
G | "G"B2BBAB | "C"c3"G"B2B | "D7"A2AAGA | "G"B3G2G
w: For | he’s a jol- ly good | fel- low, For | he’s a jol- ly good | fel- low, For
B2BBAB | "C"c3e2e | "G"ddd"D7"c2A | "G"G3-G2d
w: he’s a jol- ly good | fel- low, Which | no- bod- y can de- | ny, Which
ddd"C"e2e | "G"d3-d2d | ddd"C"e2e | "G"d3-d2G
w: no- bod- y can de- | ny, Which | no- bod- y can de- | ny, For
B2BBAB | "C"c3"G"B2B | "D7"A2AAGA | "G"B3G2G
w: he’s a jol- ly good | fel- low, For | he’s a jol- ly good | fel- low, For
B2BBAB | "C"c3e2e | "G"ddd"D7"c2A | "G"G3-G2
w: he’s a jol- ly good | fel- low, Which | no- bod- y can de- | ny.`,
  },
  {
    name: 'The Blue Bells of Scotland', by: 'Dorothea Jordan, 1800', key: 'G', signature: '4/4', bpm: 112, each: 1,
    music: `
d | "G"g2"D7"fe | "G"d2"C"ef/g/ | "G"BB"D7"cA | "G"G3d
w: Oh | where, tell me | where, has your _ | High- land lad- die | gone? Oh
g2"D7"fe | "G"d2"C"ef/g/ | "G"BB"D7"cA | "G"G3d
w: where, tell me | where, has your _ | High- land lad- die | gone? He’s
BGBd | "C"g"G"g"C"eg | "D7"fd"A7"ec | "D7"d2ef
w: gone with stream- ing | ban- ners _ where | no- ble deeds are | done, And it’s
"G"g2"D7"fe | "G"d2"C"ef/g/ | "G"BB"D7"cA | "G"G3
w: oh, in my | heart that I _ | wish him safe at | home.`,
  },
  {
    name: 'She’ll Be Comin’ Round the Mountain', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 184, each: 1,
    music: `
DE | "G"GGGG | EDB,D | G4- | G2GA
w: She’ll be | com- in’ round the | moun- tain when she | comes, | She’ll be
BBBB | dddB | "D7"A4- | A2dc
w: com- in’ round the | moun- tain when she | comes, | She’ll be
"G"BBBB | AGGG | "C"cccc | cccc
w: com- in’ round the | moun- tain, she’ll be | com- in’ round the | moun- tain, she’ll be
"G"BBBB | "D7"AAAA | "G"G4- | G2
w: com- in’ round the | moun- tain when she | comes.`,
  },
  {
    name: 'I’ve Been Working on the Railroad', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 138, each: 1,
    music: `
"C"c3/2G/c3/2G/ | c3/2d/ec | "F"f3/2f/cd | "C"e4
w: I’ve been work- in’ | on the rail- road | All the live- long | day,
c3/2G/c3/2G/ | c3/2d/ec | e3/2e/"D7"e3/2d/ | "G7"ded2
w: I’ve been work- in’ | on the rail- road | Just to pass the | time a- way.
"G7"d3/2d/c3/2d/ | "C"e3/2d/cG | "F"ff/f/c/c/d/d/ | "C"e4
w: Can’t you hear the | whis- tle blow- in’, | Rise up so ear- ly in the | morn?
"F"A3/2B/c3/2B/ | "C"c3/2B/Gc | "C"e2"F"f2 | "C"e2"G7"d2 | "C"c4
w: Can’t you hear the | cap- tain shout- in’, | “Di- nah, | blow your | horn”?
"C"G/G/G/G/c2 | "F"G/A/A/A/d2 | "G7"B/B/B/B/AB | "C"c4
w: Di- nah, won’t you blow, | Di- nah, won’t you blow, | Di- nah, won’t you blow your | horn?
G/G/G/G/c2 | "F"G/A/A/A/d2 | "G7"B/B/B/B/AB | "C"c4
w: Di- nah, won’t you blow, | Di- nah, won’t you blow, | Di- nah, won’t you blow your | horn?`,
  },
  {
    name: 'On Top of Old Smoky', by: TRADITIONAL, key: 'C', signature: '3/4', bpm: 126, each: 1,
    music: `
C | CEG | "F"c3 | A3- | A2F
w: On | top of old | Smo- | ky, | All
"F"FGA | "C"G3- | G3- | G2C
w: cov- ered with | snow, | | I
CEG | "G7"G3 | D3- | D2E
w: lost my true | lov- | er | For
FED | "C"C3- | C3- | C2
w: court- ing too | slow.`,
  },
  {
    name: 'Bury Me Beneath the Willow', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 160, each: 0.5,
    music: `
A,2 | "D"F2FGF2FE | "G"D3ED2B,2 | "D"A,2DEFFGF | "A7"E8
w: My | heart _ is sad and _ | I am lone- ly, | Think- ing _ of the one I | love;
"D"F3GF2FE | "G"D3ED2B,2 | "A7"F2FGFA,EE | "D"D8
w: When shall I see _ | him, oh, no, nev- | er, Till we meet in heav’n a- | bove?
F3GF2FE | "G"D3ED2B,2 | "D"A,2DEFFGF | "A7"E8
w: Bur- y me be- neath | the _ wil- low, | Un- der the weep- ing wil- low | tree,
"D"F3GF2FE | "G"D3ED2B,2 | "A7"F2FGFA,EE | "D"D6
w: So she will know _ | where I am sleep- | ing, And per- haps she’ll weep for | me.`,
  },
  {
    name: 'Banks of the Ohio', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 152, each: 1,
    music: `
CCE | "C"E4- | ECCD | "G7"D4- | DDDE
w: I asked my | love | to take a | walk, | to take a
F4- | FDGF | "C"E4- | E2EF
w: walk, | a lit- tle | walk, | Down be-
G4 | "C7"EEFG | "F"F4- | FGGF
w: side | where the wa- ters | flow, | Down by the
"C"E2DE | "G7"D3D | "C"C4- | C
w: banks of the | O- hi- | o.`,
  },
  {
    name: 'John Henry', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 160, each: 0.5,
    music: `
GA | "C"c2ccGAGA | cc3-c2GA | c2c2d2A2 | "G7"G4-G2GA
w: When John | Hen- ry was a lit- tle ba- | by boy, Sit- tin’ | on his pap- py’s | knee, He picked
"C"c2cc3AG | "F"EAAG2E"C"C2- | C4-C2DC | EEE2C2G,A,
w: up a ham- mer and | a lit- tle piece of steel, | Said, “This | ham- mer’s gon- na be the
CCE4EC | A,2C2EECG, | "G7"A,2C"C"C3
w: death of me, Lord, Lord, | Ham- mer’s gon- na be the | death of me.”`,
  },
  {
    name: 'Nine Hundred Miles', by: TRADITIONAL, key: 'Am', signature: '4/4', bpm: 120, each: 0.5,
    music: `
A,C | "Am"EEEEE2A,C | "Am"E2DCA,2EE | AGAG"C"EDEG | "Am"A4-A2EG
w: I’m a- | walk- in’ down the track, I’ve got | tears in my eyes, Tryin’ to | read a let- ter from _ my _ | home. If that
A2AG"C"E2DC | "Dm"DEDC"Am"A,2A,C | E2DC"Em"DEDC | "Am"A,6
w: train runs me right, I’ll be | home Sat- ur- day night, ’Cause I’m | nine hun- dred miles _ from my | home.`,
  },
  {
    name: 'Worried Man Blues', by: TRADITIONAL, key: 'C', signature: '4/4', bpm: 176, each: 0.5,
    music: `
E2 | "C"G2E2G2A2 | c6d2 | e2d2e2d2 | c6c2
w: It | takes a wor- ried | man to | sing a wor- ried | song, It
"F"A2c2c2A2 | c6A2 | c2c2c2A2 | "C"G6E2
w: takes a wor- ried | man to | sing a wor- ried | song, It
G2E2G2A2 | c6d2 | e2d2e2d2 | c6c2
w: takes a wor- ried | man to | sing a wor- ried | song, I’m
"G7"B2c2d2ed | "C"e2e2"G7"e2d2 | "C"c6
w: wor- ried now, but I | won’t be wor- ried | long.`,
  },
  {
    name: 'Shortnin’ Bread', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 152, each: 0.5,
    music: `
"D"dd2BAA3 | dd2BA4 | ddBBAABB | "A7"FE2"D"D-D4
w: Three lit- tle chil- dren | ly- in’ in bed, | Two was sick and the oth- er ’most | dead. _ _
dd2BAA3 | dd2BA4 | ddBBAABB | "A7"FE2"D"D-D4
w: Sent for the doc- tor, | the doc- tor said, | “Give those chil- dren some short- ’nin’ _ | bread.” _ _`,
  },
  {
    name: 'Turkey in the Straw', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 184, each: 0.5,
    music: `
BA | "G"GFGAG2B,C | DEDB,D2GA | B2B2"Em"BAGA | "Am"B2A2"D7"A2BA
"G"GFGAG2B,C | DEDB,D2GA | Bd2e"Em"dBGA | "D7"B2A2"G"G2A2
"G"Bd2Bd2d2 | "G7"Bd2Bd4 | "C"ce2ce2e2 | ce2c"D7"e2f2
"G"g2g2d2d2 | Bd2B"D7"A2GA | "G"Bd2e"Em"dBGA | "D7"B2A2"G"G2`,
  },
  {
    name: 'Soldier’s Joy', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 184, each: 0.5,
    music: `
FG | "D"AFDFAFDF | A2d2"G"d2cB | "D"AFDFAFDF | "E7"G2E2"A7"E2FG
"D"AFDFAFDF | A2d2"G"d2g2 | "D"fafd"A7"egec | "D"e2d2d2de
f2fdfagf | "A7"e2ecegfe | "D"f2fdfagf | "G"edcB"A7"A2de
"D"fdfdfagf | "Em"ecec"A7"egfe | "D"fafd"A7"egec | "D"e2d2d2`,
  },
  {
    name: 'Liberty', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 184, each: 0.5,
    music: `
"D"D3ED2d2 | A2F2A2d2 | D3ED2d2 | A2F2"A7"GFED
"D"D3ED2d2 | A2F2A2d2 | "A7"e2d2egfe | "D"d2d2d4
"D"f2d2d2ef | "G"g2f2e2d2 | "A7"c2A2e2c2 | c2A2e2g2
"D"f2d2d2ef | "G"g2f2e2d2 | "A7"c2d2egfe | "D"ddd2d4`,
  },
  {
    name: 'Angeline the Baker', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 176, each: 0.5,
    music: `
dB | "D"A2B2d3A | B2d4dB | A2B2dBA2 | "G"B6dB
"D"A2B2d3e | f2e2"Bm"d3e | "G"f2e2d2B2 | "A7"A3BA2fg
"D"a2f2e2de | f2e2d2fg | "D7"a2f2e2d2 | "G"B3BB2fg
"D"a2f2e2de | "Bm"f2e2d2de | "D"f2e2"G"d2B2 | "A7"A3BA2`,
  },
  {
    name: 'Cluck Old Hen', by: TRADITIONAL, key: 'A dor', signature: '4/4', bpm: 176, each: 0.5,
    music: `
"Am"e2aeg2ag | e2ae"D"d2f2 | "Am"e2ae"G"gfgf | "Em"edc2"Am"A4
"Am"A2A2c4 | A2A2"G"G4 | "Am"A2ABcBcd | "Em"edc2"Am"A4`,
  },
  {
    name: 'Shady Grove', by: TRADITIONAL, key: 'E dor', signature: '4/4', bpm: 176, each: 0.5,
    music: `
"Em"E2E2E2EE | "D"F2E2D4 | "Em"E2EE"D"F2A2 | "Em"B6B2
"D"d3dB2B2 | A2FED4 | "Em"E2FF"D"A2F2 | "Em"E8`,
  },
  {
    name: 'Blackberry Blossom', by: 'Traditional Irish', key: 'G', signature: '4/4', bpm: 176, each: 0.5,
    music: `
ge | "G"dBAcBAGA | B3AB2ge | dBAcBAG2 | "Am"eaaga2ge
"G"dBAcBAGA | B3AB2ge | dBAcBAG2 | "Am"eaaga2ef
"G"g3fgaba | "Em"g3bagef | "G"g3f"D"gaa2 | "Am"eaa2agef
"G"g3fgaba | "Em"g3ba2ga | "G"bagf"C"gfed | "Am"eaaga2`,
  },
  {
    name: 'Salt Creek', by: TRADITIONAL, key: 'A mix', signature: '4/4', bpm: 184, each: 0.5,
    music: `
"A"A2AAA2AA | BABc"D"d4 | "G"BAG2BAG2 | ABAF"Em"E4
"A"A2AAA2AA | BABc"D"d2ef | "G"gagfec^cd | "Em"ecB2"A"A4
"A"a3ea3b | c'abae2ef | "G"gfefgfef | gfedc^ce2
"A"a3ea3b | c'abae2ef | "G"gfeg"D"fecf | "A"ecBAA4`,
  },
  {
    name: 'Liza Jane', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 176, each: 1,
    music: `
D/E/ | "D"FF"A7"ED | "D"FAA3/2A/ | "G"BA"D"AF | "A7"A2A2
"D"FF"A7"ED | "D"FAA3/2A/ | "Em"FF"A7"FE | "D"D3A
"D"dd2A | "G"B2"D"A2 | "G"BA"D"AF | "A7"A2A2
"D"dd2A | "G"B2"D"A2 | "Em"FF"A7"FE | "D"D3`,
  },
  {
    name: 'Camptown Hornpipe', by: 'Traditional. Also known as The White Cockade', key: 'G', signature: '4/4', bpm: 176, each: 0.5,
    music: `
GA | "G"B2B2B2AG | B2B2B2g2 | d2B2B2AG | "Am"B2A2"D7"A2GA
"G"B2B2"D7"cBAG | "G"B2d2"Em"g2ga | "G"bagf"D"agfe | "Em"d2B2"D7"B2Bc
"G"d2B2g2Bc | d2d2d2Bc | d2B2g2fg | "A7"a2A2"D7"A2GA
"G"B2B2"D7"cBAG | "G"B2d2"Em"g2ga | "G"bagf"D"agfe | "Em"d2B2"G"B2`,
  },
  {
    name: 'Sailor’s Hornpipe', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 184, each: 0.5,
    music: `
gf | "G"g2G2G2dc | Bdg2gbag | "A7"a2A2A2AG | "D7"FAd2d2ef
"G"gfed"C"edcB | "Am"cBAG"D7"GFED | "C"EG"D7"FA"G"GB"D7"Ac | "G"B2G2G2dc
"G"BdgdBdgd | "C"e2c2c2ed | "A7"^ceae^ceae | "D"f2d2d2B2
"C"c2e2edcB | "Am"cBAG"D7"GFED | "C"EG"D7"FA"G"GB"D7"Ac | "G"B2G2G2`,
  },
  {
    name: 'Fair Harvard', by: 'Words: Samuel Gilman, 1836. Music: Traditional', key: 'G', signature: '3/4', bpm: 100, each: 1,
    music: `
B/A/ | "G"G3/2A/G | GBd | "C"ceg | g2f/e/
w: Fair _ | Har- vard! thy | sons to thy | Ju- bi- lee | throng, And with
"G"d3/2c/B | "D7"AGA | "G"BdB | "D7"A2B/A/
w: bless- ings sur- | ren- der thee | o’er, _ _ | _ By these
"G"G3/2A/G | GBd | "C"ceg | g2f/e/
w: fes- ti- val | rites, from the | age that is | past, To the
"G"dgB | "D7"A3/2G/A | "G"G3- | Gdc
w: age that is | wait- ing be- | fore. | O rel-
Bdg | "G7"g2d | "C"ecg | g2f/e/
w: ic and type | of our | an- ces- tors’ | worth That hast
"G"d3/2c/B | "D7"AGA | "G"BdB | "D7"A2B/A/
w: long kept their | mem- o- ry | warm, _ _ | _ First _
"G"G3/2A/G | GBd | "C"ceg | g2f/e/
w: flow’r of their | wil- der- ness! | star of their | night! Calm _
"G"dgB | "D7"A3/2G/A | "G"G3- | G2
w: ris- ing through | change and through | storm.`,
  },
  {
    name: 'The Ash Grove', by: 'Words: Thomas Oliphant, 1862. Music: Traditional Welsh', key: 'G', signature: '3/4', bpm: 126, each: 1,
    music: `
D | "G"GBd/c/ | BGG | "Am"Ac/B/A/G/ | "D7"FDD
w: Down | yon- der green _ | val- ley, where | stream- lets _ me- _ | an- der, When
"G"GB/A/G/F/ | "C"ECE | "D7"DGF | "G"G2D
w: twi- light _ is _ | fad- ing I | pen- sive- ly | rove; Or
"G"GBd/c/ | BGG | "Am"Ac/B/A/G/ | "D7"FDD
w: at the bright _ | noon- tide in | sol- i- _ tude _ | wan- der, A-
"G"GB/A/G/F/ | "C"ECE | "D7"DGF | "G"G2
w: mid the _ dark _ | shades of the | lone- ly ash | grove.`,
  },
  {
    name: 'Loch Lomond', by: TRADITIONAL, key: 'G', signature: '4/4', bpm: 92, each: 0.5,
    music: `
D2 | "G"G2GA"Em"B2AG | "C"A2AG"Em"E2DD | "G"G2G2"Em"G2Bd | "C"e4"D"d2d2
w: By | yon bon- nie banks, and by | yon bon- nie braes, Where the | sun shines bright on Loch | Lo- mond, Where
"C"e2ed"Em"B2Bd | "Am"cBAG"C"E2DE | "G"GGBd"C"e2dB | "D"A4"G"G2D2
w: me and my true love will | nev- er meet a- gain, On the | bon- nie, bon- nie banks of Loch | Lo- mond. Oh,
"G"G2GA"Em"B2AG | "C"A2AG"Em"EEDD | "G"G2G2"Em"G2Bd | "C"e4"D"d2d2
w: ye’ll tak’ the high road, and | I’ll tak’ the low road, And I’ll | be in Scot- land a- | fore ye, But
"C"e2ed"Em"B2Bd | "Am"cBAG"C"E2DE | "G"GGBd"C"e2dB | "D"A4"G"G2
w: me and my true love will | nev- er meet a- gain, On the | bon- nie, bon- nie banks of Loch | Lo- mond.`,
  },
  {
    name: 'Ye Banks and Braes', by: 'Words: Robert Burns, 1791. Music: Traditional', key: 'D', signature: '3/4', bpm: 100, each: 1,
    music: `
A | "D"d2d | "A7"e3/2d/e | "D"faf | "A7"e3/2d/e
w: Ye | banks and | braes _ o’ | bon- _ nie | Doon, _ How
"D"f3/2e/d | "G"dBA | "Em"ABd | "A7"e2A
w: can _ ye | bloom _ sae | fresh _ and | fair; How
"D"d2d | "A7"e3/2d/e | "D"faf | "A7"e3/2d/e
w: can ye | chant, _ ye | lit- _ tle | birds, _ And
"D"f3/2e/d | "G"dBA | "A7"ABd | "D"d2f
w: I _ sae | wea- _ ry, | fu’ _ o’ | care? Ye’ll
"D"a2"G"b | "D"afd | a2"G"b | "D"afd
w: break my | heart, _ ye | warb- ling | bird, _ That
afd | afd | "Em"ba/g/f | "A7"e2A
w: wan- _ tons | thro’ _ the | flow’r- _ _ ing | thorn; Ye
"D"d2d | "A7"e3/2d/e | "D"faf | "A7"e3/2d/e
w: mind me | o’ _ de- | part- _ ed | joys, _ De-
"D"f3/2e/d | "G"dBA | "A7"ABd | "D"d2
w: part- _ ed, | nev- _ er | to _ re- | turn.`,
  },
  {
    name: 'Flow Gently, Sweet Afton', by: 'Words: Robert Burns, 1791. Music: Jonathan E. Spilman, 1837', key: 'G', signature: '3/4', bpm: 100, each: 1,
    music: `
D | "G"GGB/A/ | GGD | "C"EGE | "G"D2D
w: Flow | gen- tly, sweet _ | Af- ton, a- | mong thy green | braes, Flow
GGA | BBd | "Em"dBG | "D7"A2D
w: gen- tly, I’ll | sing thee a | song in thy | praise; My
"G"GGB/A/ | GGD | "C"EcE | "G"D2D
w: Ma- ry’s a- _ | sleep by the | mur- mur- ing | stream, Flow
GGA | Bdc | "D7"DDF | "G"G2F/G/
w: gen- tly, sweet | Af- ton, dis- | turb not her | dream. Thou _
"D7"AAd | AAF | "Am"AGE | "D7"D2F/G/
w: stock- dove, whose | ech- o re- | sounds thro’ the | glen, Ye _
AAd | AAF | "G"G/F/G/A/B/^c/ | "D"d2"C"e
w: wild whist- ling | black- birds in | yon _ thorn- _ y _ | den, Thou
"G"dBB/A/ | GGD | "C"EcE | "G"D2D
w: green- crest- ed _ | lap- wing, thy | scream- ing for- | bear, I
GGA | Bdc | "D7"DDF | "G"G2
w: charge you dis- | turb not my | slum- ber- ing | fair.`,
  },
  {
    name: 'Barbara Allen', by: TRADITIONAL, key: 'D', signature: '3/4', bpm: 96, each: 0.5,
    music: `
D | "D"FGA3G | "A7"FE"D"D3E | FAd2d2 | "A7"cA4c
w: In | Scar- let town, where | I was born, There | was a fair maid | dwell- in’, Made
"G"dBG2AB | "D"AFD3E | FA"G"B2"A7"A2 | "D"FD4
w: ev- ’ry youth cry _ | “Well- a- day!” Her | name was Bar- b’ra | Al- len.`,
  },
  {
    name: 'Black Is the Color of My True Love’s Hair', by: TRADITIONAL, key: 'D mix', signature: '3/4', bpm: 92, each: 1,
    music: `
"D"AAD/D/ | F3/2F/A | F"A7"D^C | "D"D3
w: But black is the | col- our of | my true love’s | hair;
"D"A"Am"Ac | "D"d2"C"c- | ced/c/ | "Am"A3
w: His face is | like some | ro- sy _ | fair;
AAc | "D"d2"C"c | ced | "Am"A2A-
w: The pret- ti- | est face | and the neat- | est hands,
"D"AAD | F2A | F"A7"D^C | "D"D3
w: I love | the ground | where- on he | stands.`,
  },
  {
    name: 'Wayfaring Stranger', by: TRADITIONAL, key: 'Dm', signature: '3/4', bpm: 108, each: 1,
    music: `
DED | "Dm"A3 | FGA | FD2 | DDA | "Gm"G3 | DFG | "Dm"A3- | A3
w: I am a | poor | way- far- ing | stran- ger, | A- trav- ’lin’ | through | this world of | woe,
DDD | "Dm"A3 | FGA | FD2 | DDA | "Gm"G3 | FDC | "Dm"D3- | D3
w: Yet there’s no | sick- | ness, toil, nor | dan- ger | In that bright | land | to which I | go.
AAc | "Bb"d3 | "F"AcA | "Gm"GD2 | "Dm"AAc | "Bb"d3 | "C"cAG | "A7"A3- | A3
w: I’m go- ing | there | to see my | fa- ther, | I’m go- ing | there | no more to | roam;
"Dm"Adc | A3 | FGA/G/ | FD2 | DDA | "Gm"G3 | FDC | "Dm"D3- | D3
w: I’m on- ly | go- | ing o- ver _ | Jor- dan, | I’m on- ly | go- | ing o- ver | home.`,
  },
  {
    name: 'Down in the Valley', by: TRADITIONAL, key: 'F', signature: '3/4', bpm: 120, each: 1,
    music: `
"F"CFG | A3 | F3- | F3 | AGF | "C7"G3- | G3- | G3
w: Down in the | val- | ley, | | val- ley so | low,
CEG | B3 | G3- | G3 | EFG | "F"F3- | F3- | F3
w: Hang your head | o- | ver, | | hear the wind | blow.
CFG | A3 | F3- | F3 | AGF | "C7"G3- | G3- | G3
w: Hear the wind | blow, | dear, | | hear the wind | blow;
CEG | B3 | G3- | G3 | EFG | "F"F3- | F3- | F3
w: Hang your head | o- | ver, | | hear the wind | blow.`,
  },
  {
    name: 'Go Tell It on the Mountain', by: 'Traditional. Words: John W. Work Jr., 1907', key: 'F', signature: '4/4', bpm: 108, each: 1,
    music: `
"F"A2A/G/F/D/ | C2F2 | "C7"G/GG/FG | "F"Ac"Bb"d"F"c
w: Go, tell it on the | moun- tain, | O- ver the hills and | ev- ’ry- where; _
A2A/G/F/D/ | C2FG | A"Dm"A"C7"G/F/G | "F"F3F
w: Go, tell it on the | moun- tain That | Je- sus Christ _ is | born! While
Accd | cA2F | "C7"GGFG | "F"A3F
w: shep- herds kept their | watch- ing O’er | si- lent flocks by | night, Be-
Accd | cA2F | "Gm"GG"C7"FD | "F"C4
w: hold, through- out the | heav- ens There | shone a ho- ly | light.
A2A/G/F/D/ | C2F2 | "C7"G/GG/FG | "F"Ac"Bb"d"F"c
w: Go, tell it on the | moun- tain, | O- ver the hills and | ev- ’ry- where; _
A2A/G/F/D/ | C2FG | A"Dm"A"C7"G/F/G | "F"F4
w: Go, tell it on the | moun- tain That | Je- sus Christ _ is | born!`,
  },
  {
    name: 'O Come, All Ye Faithful', by: 'John Francis Wade, 1751. Words translated by Frederick Oakeley, 1841', key: 'G', signature: '4/4', bpm: 112, each: 1,
    music: `
G | "G"G2DG | "D"A2D2 | "G"B"D"A"G"B"C"c | "G"B2"D"AG
w: O | come, all ye | faith- ful, | Joy- ful and tri- | um- phant, O
"Em"G2"D"FE | "D"F"G"G"D"A"G"B | "D"F2"A7"E3/2D/ | "D"D4
w: come ye, O | come _ ye to | Beth- _ le- | hem!
"G"d2"D7"c"G"B | "D7"c2"G"B2 | "D"A"G"B"Em"G"Am"A | "D"F2D"G"G
w: Come and be- | hold Him, | Born the King of | an- gels; O
GFGA | G2DB | BABc | B2AB
w: come, let us a- | dore Him, O | come, let us a- | dore Him, O
"D7"c"G"B"D"A"G"G | "D"F2"G"G"C"c | "G"B2"D7"A3/2G/ | "G"G3
w: come, let us a- | dore Him, _ | Christ _ the | Lord!`,
  },
  {
    name: 'Joyful, Joyful, We Adore Thee', by: 'Words: Henry van Dyke, 1907. Music: Ludwig van Beethoven, 1824', key: 'G', signature: '4/4', bpm: 112, each: 1,
    music: `
"G"BBcd | "D7"dcBA | "G"GGAB | "G"B3/2"D"A/A2
w: Joy- ful, joy- ful, | we a- dore Thee, | God of glo- ry, | Lord of love;
"G"BBcd | "D7"dcBA | "G"GGAB | "D7"A3/2"G"G/G2
w: Hearts un- fold like | flowers be- fore Thee, | O- pening to the | sun a- bove.
"D"AA"G"BG | "D"AB/c/"G"BG | "D"AB/c/"B7"BA | "Em"G"A7"A"D7"D2
w: Melt the clouds of | sin and _ sad- ness, | Drive the _ dark of | doubt a- way;
"G"BBcd | "D7"dcBA | "G"GGAB | "D7"A3/2"G"G/G2
w: Giv- er of im- | mor- tal glad- ness, | Fill us with the | light of day!`,
  },
  {
    name: 'Be Thou My Vision', by: 'Words: Traditional Irish, translated by Mary E. Byrne and Eleanor Hull, 1912. Music: Traditional Irish', key: 'D', signature: '3/4', bpm: 100, each: 0.5,
    music: `
"D"D2D2ED | "G"B,2A,2A,B, | "D"D2D2"A"E2 | "D"F6
w: Be Thou my _ | vi- sion, O _ | Lord of my | heart;
"A"E2E2E2 | "Bm"E2F2"A"A2 | "G"B2A2F2 | "A"A6
w: Naught be all | else to me, | save that Thou | art,
"Bm"B2Bcdc | "G"B2A2F2 | "D"A2D2C2 | "G"B,4"A"A,2
w: Thou my _ best _ | thought, by day | _ or by | night, _
"D"D2F2A2 | "Bm"BAF2DF | "A"E2"D"D2D2 | "D"D6
w: Wak- ing or | sleep- _ ing, Thy _ | pres- ence my | light.`,
  },
  {
    name: 'Canon in D', by: 'Johann Pachelbel, about 1690', key: 'D', signature: '4/4', bpm: 108, each: 0.5,
    music: `
"D"f4"A"e4 | "Bm"d4"F#m"c4 | "G"B4"D"A4 | "G"B4"A"c4
"D"d4"A"c4 | "Bm"B4"F#m"A4 | "G"G4"D"F4 | "G"G4"A"E4
"D"d2f2"A"a2g2 | "Bm"f2d2"F#m"f2e2 | "G"d2B2"D"d2a2 | "G"g2b2"A"a2g2
"D"f2d2"A"e2c'2 | "Bm"d'2f2"F#m"a2A2 | "G"B2g2"D"f2d2 | "G"d2d'2"A"d'2c'2
"D"d'c'd'd"A"caef | "Bm"dd'c'b"F#m"c'fab | "G"gfeg"D"fedc | "G"BAGF"A"EGFE
"D"D8`,
  },
  {
    name: 'La Bamba', by: 'Traditional Mexican, from Veracruz', key: 'G', signature: '4/4', bpm: 138, each: 0.5,
    music: `
c"D7"cccc | "G"BG"C"GG"D7"EAF2 | "G"G2-"C"GA"D7"AcBA | "G"BG-"C"Gc"D7"cccc
w: Pa- ra bai- lar la | bam- ba, se ne- ce- si- ta | _ u- na po- ca de | gra- cia, u- na po- ca de
"G"BG"C"GG"D7"A2F2 | "G"G2-"C"GA"D7"cBAA | "G"BG-"C"Gc"D7"cccc | "G"BG"C"GG"D7"GA3
w: gra- cia pa’ mí, pa’ ti, | _ ay a- rri- ba y~a- | rri- ba, ay a- rri- ba y~a- | rri- ba, por ti se- ré,
"G"cB-"C"BG"D7"ED3 | "G"D2-"C"Dc"D7"cccc | "G"BG-"C"Gc"D7"cccc | "G"BG"C"GG"D7"A2F2
w: por ti se- ré, _ | _ Yo no soy ma- ri- | ne- ro, yo no soy ma- ri- | ne- ro, soy ca- pi- tán,
"G"G2-"C"GA"D7"cBBG | "G"GE-"C"E2"D7"D4 | "G"G2"C"E2"D7"FF3 | "G"B2"C"G2"D7"AA3
w: _ soy ca- pi- tán, soy | ca- pi- tán. | Bam- ba, bam- ba, | bam- ba, bam- ba,
"G"G2"C"E2"D7"FF3 | "G"B2"C"G2"D7"A2F2 | "G"G3
w: bam- ba, bam- ba, | bam- ba, bam- ba, | bam.`,
  },
  {
    name: 'La Cucaracha', by: 'Traditional Mexican', key: 'F', signature: '4/4', bpm: 168, each: 0.5,
    music: `
CCC | "F"F3A2CCC | F3A-A4 | F3FEEDD | "C7"C4-CCCC
w: La cu- ca- | ra- cha, la cu- ca- | ra- cha, | ya no pue- de ca- mi- | nar, por- que no
"C7"E3G2CCC | E3G-G4 | c3dcBAG | "F"F8
w: tie- ne, por- que le | fal- tan | las dos pa- ti- tas de~a- | trás.
"F"C3CFFAA | c3A-A4 | c3dcBAc | "C7"B3G-G4
w: Cuan- do~u- no quie- re a | u- na, | y~es- ta u- na no lo | quie- re,
"C7"C3CEEGG | B3G-G4 | c3dcBAG | "F"F3F2
w: es lo mis- mo que si~un | cal- vo | en la ca- lle~en- cuen- tra~un | pei- ne.`,
  },
  {
    name: 'Cielito Lindo', by: 'Quirino Mendoza y Cortés, 1882', key: 'C', signature: '3/4', bpm: 144, each: 1,
    music: `
cc | "C"ABG | c2c | ABG | c2c
w: De la | sie- rra mo- | re- na, | cie- li- to | lin- do,
"C"ABG | "G7"F2D- | D3- | DBB | BBA | F2D
w: vie- nen ba- | jan- do | | un par | de~o- ji- tos | ne- gros,
"G7"DEF | G2G | GFE | D2"C"C- | C3- | C3
w: cie- li- to | lin- do, | de con- tra- | ban- do. | |
"C"e3 | "C7"d2c | "F"A3- | A3 | "G7"ddc | "C"e2c- | c3 | GAG
w: Ay, | ay, ay, | ay, | | can- ta~y no | llo- res, | | por- que can-
"G7"AAG | f2f | dBG | A2A | GFE | D2"C"C- | C3- | C
w: tan- do se~a- | le- gran, | cie- li- to | lin- do, | los co- ra- | zo- nes. | |`,
  },
  {
    name: 'Las Mañanitas', by: 'Traditional Mexican', key: 'G', signature: '3/4', bpm: 92, each: 1,
    music: `
D/D/ | "G"G3/2G/F/G/ | "D7"A3/2A/F/G/ | AB/G/A/B/ | "C"c2c/c/
w: Es- tas | son las ma- ña- | ni- tas que can- | ta- ba el rey Da- | vid. Hoy por
"G"B3/2A/G/F/ | "D7"A"G"GF/G/ | "D7"AB/c/A | "G"G2B
w: ser día de tu | san- to te las | can- ta- mos a- | quí. Des-
"D7"AF/F/G/A/ | "G"BGB | "D7"AF/F/G/A/ | "G"B2G/G/
w: pier- ta, mi bien, des- | pier- ta, mi- | ra que ya~a- ma- ne- | ció, ya los
"C"c3/2c/c/c/ | "G"BGF/G/ | "D7"AB/c/A | "G"G2
w: pa- ja- ri- tos | can- tan, la lu- | na ya se me- | tió.`,
  },
  {
    name: 'La Paloma', by: 'Sebastián Yradier, about 1860', key: 'C', signature: '4/4', bpm: 112, each: 0.5,
    music: `
G2 | "C"G8- | GE2FG2A2 | "G7"Bc2AB2G2 | F8-
"G7"F6G2 | F8- | FD2EF2G2 | AB2GA2F2
"C"E8- | E6G2 | G8- | GE2FG2A2
"G7"Bc2AB2G2 | F8- | F6A2 | A2G2G2F2
"G7"FG2AB2c2 | c2B2A2G2 | "C"E8 | c2c2c2B2
"G7"d2dcB2A2 | A2G6 | "C"G8 | "G7"B2B2B2A2
"G7"AG2GG2A2 | GFE6 | "C"E6`,
  },
  {
    name: 'Spanish Romance', by: 'Traditional Spanish', key: 'Em', signature: '3/4', bpm: 96, each: 1,
    music: `
"Em"bbb | bag | gfe | egb | e'e'e' | e'd'c' | "Am"c'ba | abc'
"B7"bc'b | ^d'c'b | "Em"bag | gfe | "B7"fff | fgf | "Em"eee | e3
"E"^g^g^g | ^gfe | "B7"e^d^d | ^d=d^d | ^c'^c'^c' | ^c'^d'^c' | "E"^c'bb | b^c'^d'
"E"e'e'e' | "E7"e'^d'=d' | "A"^c'^c'^c' | ^c'ba | "E"^g^g^g | "B7"^gaf | "E"eee | e3`,
  },
  {
    name: 'Spanish Fandango', by: 'Henry Worrall, 1882', key: 'G', signature: '6/8', bpm: 120, each: 0.5,
    music: `
"G"b3a3 | g3d3 | "D7"d3d3 | "G"d3d3
b3a3 | g3d3 | "D7"d3d3 | "G"g6
"D7"d3d3 | "G"d3d3 | "D7"d3d3 | "G"d3d3
g3a3 | b3d3 | "D7"d3d3 | "G"g6
"C"g3g3 | "G"d3d3 | "D"a3a3 | "G"d3d3
"B7"f3f3 | "C"g3g3 | "D"a3a3 | "G"g6`,
  },
  {
    name: 'Malagueña', by: 'Traditional Andalusian', key: 'Am', signature: '3/4', bpm: 126, each: 0.5,
    music: `
"E"E2^G2B2 | "Am"A2"E"^GFE2 | E2^G2B2 | "Am"A2"E"^GFE2
"Am"A2c2e2 | "G"d2"Am"cBA2 | A2c2e2 | "G"d2"Am"cBA2
"Am"e2d2c2 | "G"d2c2B2 | "F"c2B2A2 | "E"B2A2^G2
"Am"c2B2A2 | "G"B2A2G2 | "F"A2G2F2 | "E"^G2F2E2
"E"E2^G2B2 | "Am"A2"E"^GFE2 | E2^G2B2 | "Am"A2"E"^GFE2 | "E"E6`,
  },
  {
    name: 'Los Cuatro Muleros', by: 'Traditional Andalusian', key: 'G', signature: '3/4', bpm: 138, each: 1,
    music: `
GG | "G"DGA | B2B- | BGG | DGA | B3 | B3
w: De los | cua- tro mu- | le- ros, | de los | cua- tro mu- | le- | ros,
"D7"ABc | e2d | "G"BAB | "D7"d2c
w: que van al | a- gua, | que van al | a- gua,
"G"BBG | "D7"ABA | A2"G"G- | G3 | "D7"ABA | A2"G"G- | G
w: _ el de | la mu- la | tor- da | | me ro- ba~el | al- ma. |`,
  },
  {
    name: 'Sakura', by: 'Traditional Japanese', key: 'Am', signature: '4/4', bpm: 84, each: 0.5,
    music: `
"Am"A2A2B4 | A2A2B4 | A2B2c2B2 | "Dm"A2BAF4
w: Sa- ku- ra, | sa- ku- ra, | ya- yo- i no | so- ra _ wa
"Am"E2C2E2F2 | "Em"E2ECB,4 | "Am"A2B2c2B2 | "Dm"A2BAF4
w: mi- wa- ta- su | ka- gi- _ ri. | Ka- su- mi ka | ku- mo _ ka,
"Am"E2C2E2F2 | "Em"E2ECB,4 | "Am"A2A2B4 | A2A2B4
w: ni- o- i zo | i- zu- _ ru. | I- za- ya, | i- za- ya,
"Dm"E2F2BAF2 | "Am"E8
w: mi- ni yu- _ ka- | n.`,
  },
  {
    name: 'Kōjō no Tsuki', by: 'Music: Rentarō Taki, 1901. Words: Bansui Doi', key: 'Am', signature: '4/4', bpm: 92, each: 1,
    music: `
"Am"EEAB | cBA2 | "Dm"FF"E7"E^D | "E7"E4
w: Ha- ru kō _ | rō _ no | ha- na no e- | n,
"Am"EEAB | cBA2 | "Dm"FD"E7"EE | "Am"A4
w: me- gu- ru sa- | ka- zu- ki | ka- ge sa- shi- | te,
"Am"ccBA | "Dm"FFF2 | "Am"EF"E7"E^D | "E7"E4
w: chi- yo no ma- | tsu ga e | wa- ke i- de- | shi,
"Am"EEAB | cBA2 | "Dm"FD"E7"EE | "Am"A4
w: mu- ka- shi no | hi- ka- ri | i- ma i- zu- | ko.`,
  },
  {
    name: 'Gonbe ga Tanemaku', by: 'Traditional Japanese, as printed in 1895', key: 'Am', signature: '4/4', bpm: 132, each: 1,
    music: `
"Am"Efec | "Em"BBAB | "Am"Efec | "Em"BBAB | "Am"Efec | "Em"BBAB
"Am"Efec | "Em"BBAB | "Am"AB/B/AB/B/ | "Em"AB/B/EG | "C"G/G/G/E/"Em"CB,
"Am"Efec | "Em"BBAB | "Am"Efec | "Em"BBAB | "Am"Efec | "Em"BBAB
"Am"Efec | "Em"BBAB | "Am"AB/B/AB/B/ | "Em"AB/B/EG | "C"G/G/G/E/"Em"CB,`,
  },
  {
    name: 'Rasa Sayange', by: 'Traditional Indonesian, from Maluku', key: 'C', signature: '4/4', bpm: 132, each: 0.5,
    music: `
"C"C2C2E2G2 | G2GGA2G2 | G2G2F2E2 | C2ECD2E2
w: Ka- lau a- da | su- mur di la- dang, | bo- leh ki- ta | me- num- pang man- di;
"C"C2C2"F"F2F2 | F2FG"C"F2E2 | "G7"G2F2E2D2 | D2DCB,4 | "C"C4E2F2
w: ka- lau a- da | u- mur- ku pan- jang, | bo- leh ki- ta | ber- te- mu la- | gi. Ra- sa
"C"G2G2c4- | c4B2A2 | "C"G2G2E2F2 | G4-G2cB
w: sa- yang- e, | ra- sa | sa- yang sa- yang- | e, li- hat
"F"A2A2G2F2 | "C"E2G4CE | "G7"D2D2C2B,2 | "C"C8
w: Am- bon da- ri | ja- uh, ra- sa | sa- yang sa- yang- | e.`,
  },
  {
    name: 'Burung Kakatua', by: 'Traditional Indonesian', key: 'C', signature: '3/4', bpm: 144, each: 1,
    music: `
"C"G2G | E2C | E3 | "G7"D3 | E2F | A2G | F3 | "C"E3
w: Bu- rung | ka- ka- | tu- | a | hing- gap | di jen- | de- | la,
"C"G2G | E2C | E3 | "G7"D3 | BAG | F2E | D3 | "C"C3
w: ne- nek | su- dah | tu- | a, | gi- gi- nya | ting- gal | du- | a.`,
  },
  {
    name: 'Ladrang Bima Kurda', by: 'Traditional Javanese, for gamelan', key: 'Dm', signature: '4/4', bpm: 120, each: 0.5,
    music: `
"Am"A2A2A2E2 | A2A2A2E2 | AAEA"F"ABcB | "Am"A2A2A2E2
A2A2A2E2 | A2A2A2E2 | A2EA2"F"BcB | "Am"A4A2E2
A2A2A2E2 | A2A2A2E2 | A2EA2"F"BcB | "F"A3AcABc
"F"BcAcBcAc | "Am"BcA"Bb"B2B"Dm"de | "Am"A2EA2"F"BcB | A3AcABc
"F"BcAcBcef | "C"e4c2B2 | "F"A3AcABc | BcAcBcef | "C"e4c2B2
"F"ABFE"Am"EFAB | "F"AcBA"Bb"BFAF | "Am"EBAB"F"cBAF | "Am"E^DE^D"Bb"BAFB
"Am"A2A2A2E2 | A2A2A2E2 | A2EA2"F"BcB | "Am"A8`,
  },
  {
    name: 'Linstead Market', by: 'Traditional Jamaican, as printed in 1907', key: 'D', signature: '4/4', bpm: 126, each: 0.5, feel: 'reggae',
    music: `
"D"AAAF2Adc | "G"B2B2"D"A2A2 | "A7"GF2E2FG2 | "D"A8
w: Car- ry me ac- kee go~a Lin- | stead mar- ket, not | a quat- tie _ would | sell,
"D"AAAF2Adc | "G"B2B2"D"A2A2 | "A7"GF2E2FG2 | "D"A8
w: car- ry me ac- kee go~a Lin- | stead mar- ket, not | a quat- tie _ would | sell.
"D"F6GF | "A7"E2FE"D"D4 | "A7"CD2E2FG2 | "D"A8
w: Lord, what a | night, not a bite, | what a Sat- ur- day | night!
"D"F6GF | "A7"E2FE"D"D4 | "A7"CD2E2FG2 | "D"D8
w: Lord, what a | night, not a bite, | what a Sat- ur- day | night!`,
  },
  {
    name: 'Hill and Gully Rider', by: 'Traditional Jamaican', key: 'C', signature: '4/4', bpm: 132, each: 0.5, feel: 'reggae',
    music: `
"C"GGGAG2E2 | "F"CC2C"C"C4 | "C"GGGAG2E2 | "F"CC2C"C"C4
w: Hill and gul- ly rid- er, | hill and gul- ly, | hill and gul- ly rid- er, | hill and gul- ly.
"C"CDEE"Am"CA,G,2 | "F"CC2C"C"C4 | "C"CDEE"Am"CA,G,2 | "F"CC2C"C"C4
w: Took my horse and come _ down, | hill and gul- ly, | took my horse and come _ down, | hill and gul- ly.
"C"GGGAG2E2 | "F"CC2C"C"C4 | "C"GGGAG2E2 | "F"CC2C"C"C4
w: Hill and gul- ly rid- er, | hill and gul- ly, | hill and gul- ly rid- er, | hill and gul- ly.`,
  },
  {
    name: 'Sloop John B', by: 'Traditional Bahamian, as printed in 1927', key: 'C', signature: '4/4', bpm: 138, each: 0.5, feel: 'reggae',
    music: `
G2 | "C"e2eee2f2 | e6GG | e2e2e2f2 | e6G2
w: We | come on the sloop John | B., my _ | grand- fa- ther and | me; a-
"C"e4e2f2 | g3fe4 | "G7"d8- | d2G2A2B2 | "C"c4ccde
w: round Nas- sau | town we did | roam. | Drink- ing all | night, got in- to a
"F"f8- | f4f2c2 | "C"e2e2e4 | c8 | "G7"d2d2c2B2 | "C"c6
w: fight. | Well, I | feel so broke | up, | I wan- na go | home.`,
  },
  {
    name: 'Happy Birthday', by: 'Mildred J. Hill and Patty Smith Hill, 1893', key: 'C', signature: '3/4', bpm: 104, each: 1,
    music: `
G/G/ | "C"AGc | "G7"B2G/G/ | AGd | "C"c2G/G/
w: Hap- py | birth- day to | you! Hap- py | birth- day to | you! Hap- py
"C"gec | "F"BAf/f/ | "C"ec"G7"d | "C"c2
w: birth- day, dear | friend, _ hap- py | birth- day to | you!`,
  },
  {
    name: 'The Star-Spangled Banner', by: 'Words: Francis Scott Key, 1814. Music: John Stafford Smith', key: 'D', signature: '3/4', bpm: 96, each: 0.5,
    music: `
AF | "D"D2F2A2 | d4fe | "Bm"d2"E7"F2^G2 | "A"A4AA
w: Oh, _ | say, can you | see, by the | dawn’s ear- ly | light, What so
"D"f3ed2 | "A7"c4Bc | "D"d2d2A2 | F2D2AF
w: proud- ly we | hailed at the | twi- light’s last | gleam- ing? Whose broad
"D"D2F2A2 | d4fe | "Bm"d2"E7"F2^G2 | "A"A4AA
w: stripes and bright | stars, through the | per- il- ous | fight, O’er the
"D"f3ed2 | "A7"c4Bc | "D"d2d2A2 | F2D2ff
w: ram- parts we | watched, were so | gal- lant- ly | stream- ing? And the
"D"f2g2a2 | a4gf | "A7"e2f2g2 | g4g2
w: rock- ets’ red | glare, the bombs | burst- ing in | air, Gave
"D"f3ed2 | "A7"c4Bc | "Bm"d2"E7"F2^G2 | "A"A4A2
w: proof through the | night that our | flag was still | there. Oh,
"D"d2d2dc | "G"B2B2B2 | "Em"e2gfed | "D"d2"A7"c2AA
w: say, does that _ | star- span- gled | ban- ner _ yet _ | wave _ O’er the
"D"d3efg | a4de | "A7"f3ge2 | "D"d4
w: land of the _ | free and the | home of the | brave?`,
  },
  {
    name: 'Ave Maria', by: 'Charles Gounod, 1853, to a prelude by Johann Sebastian Bach', key: 'C', signature: '4/4', bpm: 72, each: 1,
    music: `
"C"e4 | "Dm7"f4 | "G7"g3d | "C"e4
"Am"a2-a/A/B/c/ | "D7"d3/2e/d2 | "G"g2-g/G/A/B/ | "C"c3/2d/c2
"Am7"c'2-c'/c/d/e/ | "D7"^f3/2e/dA | "G"B3d | "A7"e2-e/e/f/g/
"Dm"a2A2 | "G7"d2-d/d/e/f/ | "C"g2G2 | "Fmaj7"c2-c/c/d/e/
"Dm7"f2-f/f/g/a/ | "G7"b3/2a/gd | "C"e2-e3/2e/ | "C7"g2e3/2e/
"Fmaj7"a2A3/2a/ | "F#dim7"a2c3/2a/ | "Cm"c'2_e3/2c'/ | "G7sus4"c'2d3/2d/
"G7"d2-d/d/c/B/ | "C"g3/2e/c2 | "G7sus4"f2-f/f/e/d/ | "G7"d'3/2b/g2
"D7"a2-a/a/b/c'/ | "C"e'2-e'/c'/g/e/ | "G7sus4"d2-d/a/b/a/ | "G7"a/g/f/d/B/G/F/D/
"C"C4- | C4`,
  },
  {
    name: 'Jingle Bells', by: 'James Lord Pierpont, 1857', key: 'G', signature: '4/4', bpm: 184, each: 1,
    music: `
"G"DBAG | D3D/D/ | DBAG | "C"E4 | EcBA | "D7"F4 | ddcA | "G"B4
w: Dash- ing through the | snow, In a | one- horse o- pen | sleigh, | O’er the fields we | go, | Laugh- ing all the | way.
"G"DBAG | D4 | DBAG | "C"E3E | EcBA | "D7"dddd | edcA | "G"G2d2
w: Bells on bob- tails | ring, | Mak- ing spir- its | bright, What | fun it is to | ride and sing A | sleigh- ing song to- | night! Oh,
"G"BBB2 | BBB2 | BdG3/2A/ | B4 | "C"ccc3/2c/ | "G"cBBB/B/ | "A7"BAAB | "D7"A2d2
w: jin- gle bells, | jin- gle bells, | jin- gle all the | way! | Oh, what fun it | is to ride In a | one- horse o- pen | sleigh! Hey!
"G"BBB2 | BBB2 | BdG3/2A/ | B4 | "C"ccc3/2c/ | "G"cBBB/B/ | "D7"ddcA | "G"G4
w: Jin- gle bells, | jin- gle bells, | jin- gle all the | way! | Oh, what fun it | is to ride In a | one- horse o- pen | sleigh!`,
    verses: [
      ['A day or two ago', 'I thought I’d take a ride,', 'And soon Miss Fannie Bright', 'Was seated by my side;', 'The horse was lean and lank,', 'Misfortune seemed his lot,', 'He got into a drifted bank,', 'And we, we got upsot.'],
    ],
  },
  {
    name: 'Beautiful Dreamer', by: 'Stephen Foster, 1864', key: 'C', signature: '9/8', bpm: 100, each: 0.5,
    music: `
"C"cBcG3E3 | "Dm"DCD"F"A6 | "G7"GBAAGFFED | "C"E6-E3
w: Beau- ti- ful dream- er, | wake un- to me, | Star- light and dew- drops are wait- ing for | thee;
"C"cBcG3E3 | "Dm"DCD"F"A6 | "G7"BAAGFFEDC | "C"C6-C3
w: Sounds of the rude world, | heard in the day, | Lulled by the moon- light have all passed a- | way!
"G7"GFDB,3A3 | "C"GGEC6 | "D7"cBcAdcBcA | "G"G6-G3
w: Beau- ti- ful dream- er, | queen of my song, | List while I woo thee with soft mel- o- | dy;
"C"cBcG3E3 | "Dm"DCD"F"A6 | "G7"GBAAGFFED | "C"E6-E3
w: Gone are the cares of | life’s bus- y throng, | Beau- ti- ful dream- er, a- wake un- to | me!
"G7"BAAGFFEDC | "C"C6-C3
w: Beau- ti- ful dream- er, a- wake un- to | me!`,
  },
  {
    name: 'Battle Hymn of the Republic', by: 'Words: Julia Ward Howe, 1862. Music: Traditional', key: 'D', signature: '6/8', bpm: 150, each: 0.5,
    music: `
A | "D"A2AA2G | F2Ad2e | f2ff2e | d3d2c
w: Mine | eyes have seen the | glo- ry of the | com- ing of the | Lord; He is
"G"B2BB2c | d2cd2B | "D"A2BA2F | A3A2A
w: tram- pling out the | vin- tage where the | grapes of wrath are | stored; He hath
"D"A2AA2G | F2Ad2e | f2ff2e | "Bm"d3d3 | "Em"e3e3 | "D"d3"A7"c3 | "D"d6- | d6
w: loosed the fate- ful | light- ning of His | ter- ri- ble swift | sword; His | truth is | march- ing | on. |
"D"A3A2G | F2Ad2e | f6 | d6 | "G"B3B2c | d2cd2B | "D"A6 | F6
w: Glo- ry, glo- | _ ry, hal- le- | lu- | jah! | Glo- ry, glo- | _ ry, hal- le- | lu- | jah!
"D"A3A2G | F2Ad2e | f6 | "Bm"d3d3 | "Em"e3e3 | "D"d3"A7"c3 | "D"d6- | d3-d2
w: Glo- ry, glo- | _ ry, hal- le- | lu- | jah! His | truth is | march- ing | on. |`,
    verses: [
      ['I have seen Him in the watch-fires of a hundred circling camps,', 'They have builded Him an altar in the evening dews and damps;', 'I can read His righteous sentence by the dim and flaring lamps;', 'His day is marching on.'],
      ['He has sounded forth the trumpet that shall never call retreat;', 'He is sifting out the hearts of men before His judgment-seat;', 'Oh, be swift, my soul, to answer Him! Be jubilant, my feet!', 'Our God is marching on.'],
    ],
  },
  {
    name: 'Old Joe Clark', by: TRADITIONAL, key: 'A mix', signature: '4/4', bpm: 176, each: 1,
    music: `
e | "A"efgf | edcA | efgf | "G"e4
"A"efgf | edc2 | A/B/c/A/"G"BG | "A"A3E
"A"AA/B/cA | edc2 | AA/B/cA | "E"B2E2
"A"AA/B/cA | edc2 | A/B/c/A/"G"BG | "A"A3`,
  },
  {
    name: 'Red Haired Boy', by: 'Traditional Irish', key: 'A mix', signature: '4/4', bpm: 160, each: 1,
    music: `
A/F/ | "A"EAA/B/c/d/ | e/f/e/c/"D"dc/d/ | "A"e/d/c/B/A/B/c/A/ | "G"B/A/E/F/G3/2F/
"A"EAA/B/c/d/ | e/f/e/c/"D"dc/d/ | "A"ea/^g/"E7"a/f/e/d/ | "A"cAAe/f/
"G"g/f/e/f/g/f/e/f/ | g/f/e/c/"D"dc/d/ | "A"e/d/c/B/A/B/c/A/ | "G"B/A/E/F/G3/2F/
"A"EAA/B/c/d/ | e/f/e/c/"D"dc/d/ | "A"ea/^g/"E7"a/f/e/d/ | "A"cAA`,
  },
  {
    name: 'Bill Cheatham', by: TRADITIONAL, key: 'A', signature: '4/4', bpm: 160, each: 0.5,
    music: `
AF | "A"EFABc3d | cBAcBAFE | "D"DEFAd3e | fedfedcA
"A"EFABc3d | cBAcBABc | "D"dcdefgaf | "E"ecBc"A"A2af
"A"ecea"D"fdfa | "E"gegb"A"a2ef | agae"D"faed | "A"cAc2"E"B2af
"A"ecea"D"fdfa | "E"gegb"A"a2ef | agae"D"faed | "E"cAB2"A"A2`,
  },
  {
    name: 'Ragtime Annie', by: TRADITIONAL, key: 'D', signature: '4/4', bpm: 160, each: 0.5,
    music: `
A2 | "D"DFAFB2AF | DFAFB2AF | DFAFB2AF | "A7"Ac2Ac2B2
"A7"ABcABcBA | ABcABcBA | ABcdegfe | "D"d6fg
"D"a2abafdB | A2A2A2fg | a2a2g2f2 | "G"B6ef
"Em"gfefgfed | "A7"c2A2c2cA | "Em"B2B2"A7"A2G2 | "D"F6fg
"D"a2abafdB | A2A2A2fg | a2a2g2f2 | "G"B6ga
"G"b2b2bafg | "D"a2abafdB | "A7"ABcdegfe | "D"d6`,
  },
  {
    name: 'Man of Constant Sorrow', by: 'Traditional, as printed by Dick Burnett, 1913', key: 'C', signature: '4/4', bpm: 120, each: 1,
    music: `
ED3/2C/ | "G"D4- | DED3/2C/ | "C"EG3- | GGAB
w: I am a | man | of con- stant | sor- row, | I’ve seen _
"Am"A4- | AGE/D/C | "Dm"D4- | DED3/2C/
w: trou- | ble all _ my | days. | I’ll bid fare-
"G"D4- | DED3/2C/ | "C"EG3- | GGAB
w: well | to old Ken- | tuck- y, | The place where
"Am"A4- | AGE/D/C | "Dm"D4- | D
w: I | was born _ and | raised. |`,
  },
  {
    name: 'Wildwood Flower', by: 'Joseph Philbrick Webster, 1860, as it is played since', key: 'C', signature: '4/4', bpm: 168, each: 1,
    music: `
EF | "C"G2Ac | E2FE | "G7"D2ED | "C"C2EF
"C"G2Ac | E2FE | "G7"D2ED | "C"C2Gc
"C"e2ed | c2GG | "F"A2cA | "C"GEEE
"C"E2GE | "G7"D2ED | "C"C2`,
  },
];
