# My Guitar Trainer

A desktop app for learning and practicing guitar, bass and ukulele. It has a tab editor,
a chord editor, a scale editor, a tuning editor, a tuner, a metronome, a live transcriber,
songs, scales and ear training, and it works offline.

Zoom in the View menu makes the chords, tabs, scores and fretboards bigger or smaller in every editor.

| Songs | Tab Editor |
| --- | --- |
| <img src="images/songs.png" alt="Songs" width="400"> | <img src="images/tabs.png" alt="Tab Editor" width="400"> |
| **Chord Editor** | **Tuning Editor** |
| <img src="images/chords.png" alt="Chord Editor" width="400"> | <img src="images/tunings.png" alt="Tuning Editor" width="400"> |
| **Scale Editor** | **Scales** |
| <img src="images/scales.png" alt="Scale Editor" width="400"> | <img src="images/scale-practice.png" alt="Practicing a scale" width="400"> |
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
- **Text tabs:** paste a tab made of dashes and convert it, or show any tab as text.
- **Player over the title:** hear a tab, forwards or backwards, and loop it. Under the gear, have it wait before it starts,
  speed up with every loop, and play along with the metronome.
- **Right-click to choose what to show:** beats, big pictures of the chords over the tab, small ones where they are
  played, info, score, stems, or the tab as text.
- **Lesson book:** keep tabs by name in the list on the left, to open or play with a click, and save the whole book as one JSON file.
- **Printing**, with a preview of the pages.
- Transpose the whole tab, with its key and chord names, a half step at a time.

### Chord Editor

- 732 chords: 61 kinds on all 12 roots, plus slash chords such as `C/E`.
- Search by name, such as `Am7` or `c sharp minor 7`, or by kind, such as `triads` or `open`. Or choose a root
  and a kind: triads, sevenths, suspended and added, extended, altered, open strings, barre chords and more.
- Every way to play the chord is shown beside the list, with fingerings and note names. Roots are red.
- Click one to hear the chord, and then its notes one at a time, up and back down.
- Choose the instrument, tuning and capo, and the shapes change to match.
- Transpose it a half step at a time.
- **My Custom Chords:** change any chord, or start from nothing, then click Save to keep it under your own name. The
  chords that come with the app always stay as they are.

### Scale Editor

- 90 scales: major and minor, pentatonic, blues, bebop, the modes, and scales from Japan, Bali, India, the Middle East
  and more. Search by name, or choose a genre such as blues, bluegrass or country.
- See a scale over the whole fretboard, or in one position at a time. Pentatonic and major scales have the usual five,
  and scales of seven notes also have the shapes with three notes on each string.
- Choose the instrument, tuning, capo and root, transpose by half steps, and show the notes or their numbers in the
  scale. Roots are red.
- Click a position to hear it, or a fret to hear one note.
- **My Custom Scales:** add or take away any of the 12 notes, and save the scale under your own name.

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

### Live Transcriber

- Play into a microphone or audio interface, and see your notes and chords written as a tab while you play.
- Chords are recognized by their shape and named.
- Keeps your timing and pauses and works out the tempo, or writes the notes evenly, one after another.
- Play back the tab or your own recording, with a loop, and see it on the fretboard.
- Fix anything by hand, and save it to your lesson book as a tab, marked as transcribed.
- Also opens from the Tab Editor, to put what you play in at the cursor.
- Everything happens on your computer. Nothing is sent anywhere.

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
- Click the tuning, capo, key, transpose or speed over a song or a tab to change it there.
- Point at a chord to see it and hear it, and click it to choose another way to play it.
- **Right-click to choose what to show:** info, which is the author and the chords, lyrics, score, tab and strumming.
- **Tick Notes, Chords, or both, to hear them.** With both, each chord is strummed once, softly, where it changes.
- **The fretboard** beside the music shows where each note is played. Under the player, the lucky cat strums along on its
  guitar, or keeps the beat when there are no strums, and its paw shows which fingers pluck: p, i, m or a. Each can be
  hidden.
- Classical songs are played on nylon strings, and the others on the kind of guitar that you have chosen.
- Click a song to choose it, again to play it, and once more to stop it. A double-click plays it at once.
- **Player over the title.** Drag over part of a song to play it over and over. Space plays and pauses, L loops, + and -
  change the speed, and Esc stops.
- **Add your own songs.** Write a tab in the Tab Editor for each version that you want, basic, intermediate or
  advanced, then choose New Song and say which tab is which. One version is enough. Yours are under My Songs, and the
  others under Public Domain.
- **Change a song in the book:** click a note and type another fret, and save the song under your own name. The original stays.
- Print, or export as PDF or Word. Tabs from the Tab Editor can be exported the same way.

### Scales

- Practice any scale, with its fretboard, tab and score, in any position. Play it up and down
  with one to four notes a beat, with a capo if you like.
- Play it over a chord progression, such as a 12-bar blues, or write your own with chord names or numerals.
- The player has the same loop, trainer and metronome as everywhere else.
- **Right-click to choose what to show:** chords, fretboard, info, score, strumming, tab and the numbers of the scale.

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
- Left-handed view, reversed strings, and a choice of fretboard woods.

**Help → How to Read Tabs** in the app explains tabs and their symbols.

## Credits

The recordings, voices, fonts and speech recognition were made by other people, who allow them to
be used and shared. See [CREDITS.md](CREDITS.md).
