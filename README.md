# My Guitar Trainer

A desktop app for learning and practicing guitar, bass and ukulele. It has a tab editor,
a chord editor, a scale editor, a tuning editor, a tuner, a metronome,
songs, scales and ear training, and it works offline.

Zoom in the View menu makes the chords, tabs, scores and fretboards bigger or smaller in every editor.

| Songs | Tab Editor |
| --- | --- |
| <img src="images/songs.png" alt="Songs" width="400"> | <img src="images/tabs.png" alt="Tab Editor" width="400"> |
| **Chord Editor** | **Tuning Editor** |
| <img src="images/chords.png" alt="Chord Editor" width="400"> | <img src="images/tunings.png" alt="Tuning Editor" width="400"> |
| **Scale Editor** | **Scales** |
| <img src="images/scales.png" alt="Scale Editor" width="400"> | <img src="images/scale-practice.png" alt="Practicing a scale" width="400"> |
| **Strum Editor** | |
| <img src="images/strumming.png" alt="Strum Editor" width="400"> | |
| **Tuner** | **Metronome** |
| <img src="images/tuner.png" alt="Tuner" width="400"> | <img src="images/metronome.png" alt="Metronome" width="300"> |

## Getting Started

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
git clone https://github.com/johnlwhiteman/my-guitar-trainer.git
cd my-guitar-trainer
npm install
npm start
```

Run the tests with `npm test`.

## Features

### Tab Editor

- **Write tabs** with the mouse or keyboard, with undo, cut, copy and paste.
- **Symbols:** hammer-ons, pull-offs, slides, ties, bends, releases, vibrato, trills, taps,
  muted strings, harmonics, palm mutes, accents, barlines and repeats.
- **Above each note:** a chord name, and either picking fingers (p i m a) or pick strokes.
- **Score:** standard notation under the tab, following the key and time signature.
- **Bars and beats:** insert any number of bars, with lines for the beats. Changing the time
  signature moves the barlines to match.
- **Key and time signature:** choose them, or have the app guess them from the notes. The key
  follows the capo.
- **Text tabs:** paste a tab made of dashes and convert it, then or later with the icon beside the printer, or show any tab as text, and drag over that to
  highlight, copy, delete or loop a part of it.
- **Player over the title:** hear a tab, forwards or backwards, and loop it. Under the gear, have it wait before it starts,
  speed up with every loop, and change how the metronome sounds. The metronome has a button of its own beside Loop.
- **Lyrics:** click under a note and type. A space or a dash goes on to the next one.
- **Microphone:** turn it on, put the cursor somewhere and play. Your notes and chords are written from there, one after
  another. The input and its level are at the bottom. Nothing leaves your computer.
- **Right-click** to cut, copy or paste, to clear or delete the bar there, or all the bars that are highlighted, and to insert some.
- **Right-click to choose what to show:** beats, chords, info, lyrics, the fingers of the picking hand (PIMA), score, tabs, or the tab as
  text, and numbers, notes or both on the strings.
- **Lesson book:** keep tabs by name in the list on the left, to open or play with a click, and save the whole book as one JSON file.
- **Printing**, with a preview of the pages.
- Transpose the whole tab, with its key and chord names, a half step at a time.

### Chord Editor

- 732 chords: 61 kinds on all 12 roots, plus slash chords such as `C/E`.
- Search by name, such as `Am7` or `c sharp minor 7`, or by kind, such as `triads` or `open`. Or choose a root
  and a kind: triads, sevenths, suspended and added, extended, altered, open strings, barre chords and more.
- Every way to play the chord is shown beside the list, with fingerings and note names. Roots are red. Triads are shown
  with only their three notes, in every inversion, on each three strings next to each other.
- Click one to hear the chord, and then its notes one at a time, up and back down. Each lights up as it is played.
- Choose the instrument, tuning and capo, and the shapes change to match. The chord sounds the same with any capo.
- Transpose it a half step at a time.
- **My Custom Chords:** change any chord, or start from nothing, then click Save to keep it under your own name. The
  chords that come with the app always stay as they are.

### Scale Editor

- 90 scales: major and minor, pentatonic, blues, bebop, the modes, and scales from Japan, Bali, India, the Middle East
  and more. Search by name, or choose a genre such as blues, bluegrass or country.
- See a scale over the whole fretboard, and click it to hear a note.
- Choose the instrument, tuning, capo and root, transpose by half steps, and show the notes or their numbers in the
  scale. Roots are red.
- **Tab and score under the fretboard:** the scale is written out there, to be changed or made from nothing. Click a string
  and type a fret, or click the staff. The fretboard and the letters follow, and the space bar plays it.
- **My Custom Scales:** click any of the 12 letters to add or take away that note, and save the scale under your own name.

### Strum Editor

- A library of common strumming patterns by genre: folk, country, bluegrass, pop and rock, blues, reggae and ska, funk, Latin, jazz and
  Celtic. Search by name, or choose a genre or a time signature.
- **Arrows or ⊓ and V:** choose the notation, from the toolbar or with a right-click.
- Choose the time signature, how many strums there are to a beat, up to four bars, and the chord to hear it on: any of them, or the default.
- **Write your own:** click a place and choose down, up, bass note or rest, and then mute, palm mute, accent, soft or short. Or
  type D, U, B, R, X, P, >, ( or S. Another click on the same place goes from down to up to nothing.
- Drag over some of it to change or loop only that.
- Choose the instrument: acoustic, classical or electric guitar, bass or ukulele. Muted strums are recorded ones, of a pick that
  scratches over the strings.
- **Voice:** turn it on or off, from the toolbar or with a right-click. One of four can say the strokes as they are played: down, up, bass, mute and rest, and also “and” where there is
  no stroke.
- **My Custom Strumming Patterns:** save a pattern under your own name, and change, rename or delete it later.

### Tuning Editor

- See and hear every tuning for guitar, bass and ukulele. Search by name or notes, and double-click one to hear it.
- Choose a classical, acoustic or electric guitar, with nylon or steel strings, and see the gauge of each string.
- **My Custom Tunings:** set the note and the string gauge of each string, and save it under your own
  name. It can then be chosen everywhere else in the app.
- Transpose a whole tuning a half step at a time.
- Click the fretboard to pluck a string there, with the sound of the guitar and strings that are chosen.

### Tuner

- Listens through the microphone and shows the note and how far off it is.
- Plays reference notes as a string, pitch pipe, tuning fork, tone or piano.
- Click a fret on the fretboard to hear it, or cycle through the strings automatically. Each is
  plucked three times in seven seconds.

### Metronome

- Seven animated styles: Traditional, Clock, Digital, Drum Kit, Foot Tap, Gamelan and Lucky Cat.
- 30 to 250 BPM, with time signatures, subdivisions, and accents or silence on any beat.
- Tap the tempo with the mouse, keyboard or microphone.

### Songs

- 127 songs in the public domain, with their chords, tab, score and authors, and the words of the first verse or chorus
  of most that are sung.
- Search by name, author or genre, or choose a genre: bluegrass, classical, fiddle tunes, flamenco, American, British and Irish folk,
  Christmas, hymns and spirituals, Indonesian, Japanese, nursery rhymes, reggae and Caribbean, or Spanish.
- **Three versions of each:** Basic, which is the melody only, Intermediate, which adds a little fingerpicking under it,
  and Advanced, which has the chords fingerpicked all the way through.
- Choose the tuning, capo and key, transpose up or down by half steps, and choose where on the neck to play it, from open
  strings to fret 12. The tab, chords and score are written out again for it, and it plays on while you do. A capo or
  another tuning leaves the key as it is, and transposing changes it.
- **Other chords in the same key:** the Chords list has open chords, the same ones up the neck, barre chords, and small ones
  on the top four strings. With a capo, the shapes change so that the chords sound the same, and their names and the
  key stay as they are. The tab and the strumming follow.
- Drag over the line of info over a song, tab or scale to highlight and copy it.
- Point at a chord to see it and hear it, and click it to choose another way to play it.
- **Song Settings,** the gear beside the versions, has what to show, whether the score or the tab is on top, and whether a
  song scrolls while it plays, so that the next bars take the place of those before at the same height. Right-click for
  the same, and for numbers, notes or both on the strings.
- **Strum the Chords,** under the player's gear, plays them along, once each, softly, where they change.
- Classical songs are played on nylon strings, and the others on the kind of guitar that you have chosen.
- Click a song to choose it, again to play it, and once more to stop it. A double-click plays it at once.
- **Player over the title.** Drag over part of a song to play it over and over. Space plays and pauses, L loops, + and -
  change the speed, and Esc stops.
- **Add your own songs.** New Song asks for the name, the author, the version, basic, intermediate or advanced, and, if you know
  them, the key, time signature and tuning. Then click a string and type a fret to write it, and there are always more bars at the end.
  Edit Song changes all of that later, and adds tabs, empty or from the Tab Editor. Each version can have none, one or several, and
  a tab can be moved from one version to another. Yours are under My Songs, and the others under Public Domain.
- **Change a song in the book:** click a note and type another fret, and save the song under your own name. The original stays.
- Print, or export as PDF or Word. Tabs from the Tab Editor can be exported the same way.

### Scales

- Practice any scale, with its fretboard, tab and score. Play it up and down with one to four notes a beat, with a capo
  if you like.
- **Other ways to play the same scale:** in any position, on one string or on two, three or four next to each other, and
  with as many notes on each string as there is room for. They can be combined.
- Click the fretboard to hear a note.
- The player has the same loop, trainer and metronome as everywhere else.
- **Right-click to choose what to show:** beats, fretboard, info, score, tabs, or the tab as text, with numbers,
  notes or both on the strings, and the numbers of the scale.

### Fingerpicking

- 52 lessons, from the thumb alone to arpeggios, banjo rolls, Travis picking, bossa nova and tremolo, in three levels: Basic,
  Intermediate and Advanced.
- **Learning Path:** four digits (thumb, index, middle and ring), two or three (thumb and one or two fingers), or hybrid
  picking, with a pick and two fingers.
- Each is written out as a tab and score over a few chords, with the fingers to use, and says what to look out for.
- Play along at any speed, forward or backward, over and over, or faster every time. The BPM goes up with it, and back when it stops.
- Right-click to choose what to show.

### Strumming

- 23 lessons, from one strum a bar to sixteenths, muted strums and funk, in the same three levels.
- Each goes over a few chords, with arrows or ⊓ and V, on the instrument that you choose, and a voice can say the strokes.

### Ear Training

- **Track 1: Higher or Lower.** Hear two notes, and say or press lower, same or higher.
  The notes are far apart at first and get closer as you improve.
- **Tracks 2 to 4: Chord Types.** Hear a chord, and say, type or press what type it is. Basic has major,
  minor and 7th. Intermediate adds major 7th, minor 7th and suspended 4th. Hard adds diminished, augmented,
  half diminished and more.
- Answer as soon as you know, without waiting for the sound to end.
- Speech is recognized on your computer.

### Microphone

- Mute it wherever it is used.

### Instruments

- Guitar with steel or nylon strings, bass and ukulele.
- Standard, drop, open and alternate tunings, a capo, and different numbers of frets.
- Left-handed view, reversed strings, and a choice of fretboards: six woods, or drawn plainly in black and white, white, or yellow.
- Choose the input and the output, set the level of each, mute the input and play a test sound.

**Help → How to Read Tabs** in the app explains tabs and their symbols.

## Credits

The recordings, voices, fonts and speech recognition were made by other people, who allow them to
be used and shared. See [CREDITS.md](CREDITS.md).
