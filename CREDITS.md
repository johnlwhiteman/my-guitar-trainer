# Sound recordings

The notes in `src/samples` are real recordings, trimmed, levelled, tuned and converted
to FLAC for this app.

| Folder  | Used for | Recording | Licence |
| ------- | -------- | --------- | ------- |
| `steel` | Acoustic guitar | Archtop guitar played with a pick, from [Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) by Karoryfer Lecolds, played by D. Smolken | CC0 (public domain) |
| `scratch` | Muted strums | Muted strings strummed with a pick, from Shinyguitar as well, through a microphone and through the pickup | CC0 (public domain) |
| `electric` | Electric guitar | Epiphone Emily the Strange, from [Emilyguitar](https://github.com/sfzinstruments/karoryfer.emilyguitar) by Karoryfer Lecolds | CC0 (public domain) |
| `bass`  | Bass     | Squier Jazz Bass, from [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass) by Karoryfer Lecolds | CC0 (public domain) |
| `nylon` | Classical guitar, ukulele | [ClassicalGuitar-multisampled](https://freesound.org/people/quartertone/packs/11573/) by quartertone (Freesound), by way of [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by Nicholaus Brosowsky | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), and CC BY 3.0 in tonejs-instruments |
| `piano` | Piano | Steinway B, from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios | CC0 (public domain) |
| `reed`  | Pitch pipe | Hohner Super 64 and Special 20 harmonicas, from the same library | CC0 (public domain) |
| `drums` | Drum kit | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) by Versilian Studios, played by Austin McMahon | CC0 (public domain) |
| `metronome` | Traditional metronome | [Metronome.wav](https://freesound.org/people/Druminfected/sounds/250552/) by Druminfected (Freesound) | CC0 (public domain) |
| `body` | Foot tap metronome | [Body percussion](https://github.com/sfzinstruments/body_percussion) from sfzinstruments | CC0 (public domain) |
| `click` | Clock metronome | Wood click, from the Versilian Community Sample Library | CC0 (public domain) |

CC BY requires the credit for `nylon` to stay with the app if it is shared. The rest needs none.

# Voices

The phrases in `src/voices`, and the words of the strum editor there, were made for this app with speech models released into the
public domain, in [Piper](https://github.com/OHF-Voice/piper1-gpl) format, by
[Bryce Beattie](https://brycebeattie.com/files/tts/). Only the finished phrases are included.

| File | Voice | Made from |
| ---- | ----- | --------- |
| `kristin` | Kristin, female | Public domain readings from [LibriVox](https://librivox.org) |
| `linda` | Linda, female | The [LJ Speech Dataset](https://keithito.com/LJ-Speech-Dataset/), public domain readings from LibriVox |
| `john` | John, male | Public domain readings from LibriVox |
| `bryce` | Bryce, male | His own voice, which he released into the public domain |

# Fonts

The clefs, notes and rests are from [Bravura](https://github.com/steinbergmedia/bravura) by
Steinberg Media Technologies GmbH, under the [SIL Open Font License](src/fonts/bravura-license.txt).

The numbers and letters of tabs are in [Roboto](https://github.com/googlefonts/roboto-classic) by the
Roboto Project Authors, under the [SIL Open Font License](src/fonts/roboto-license.txt).

# Speech recognition

Words are recognized with [Vosk](https://github.com/alphacep/vosk-api) by Alpha Cephei, run in the app by
[vosk-browser](https://github.com/lichess-org/vosk-browser), Copyright 2020-2022 Ciaran O'Reilly. Both are
unmodified, and under the [Apache License 2.0](src/vendor/vosk/LICENSE).

# Note recognition

The microphone of the Tab Editor finds notes with the neural network of [Basic Pitch](https://github.com/spotify/basic-pitch),
Copyright 2022 Spotify AB, under the [Apache License 2.0](src/vendor/basic-pitch/LICENSE), with its
[notices](src/vendor/basic-pitch/NOTICE). Only the numbers it learned are included, taken out of its model
file and put in one of their own. The code that runs it was written for this app.

# Songs

The songs in the app are in the public domain. Each has its author and year beside its name in the app, where
they are known. They were arranged for this app. Where there is more than one version of a song, this is which it is:

- Ave Maria: the one by Charles Gounod, from the Mutopia Project's edition of the violin part, an octave down.
- Beautiful Dreamer: with its notes evenly long, for the most part.
- Black Is the Color of My True Love's Hair: the tune that Cecil Sharp collected in 1916, and not the later one by
  John Jacob Niles.
- Blackberry Blossom: the Irish reel in O'Neill's collection of 1907, and not the later one by Arthur Smith.
- Camptown Hornpipe: danced to The White Cockade.
- Cielito Lindo: Quirino Mendoza y Cortés, 1882. The words are his.
- Fair Harvard: to the tune of Believe Me, If All Those Endearing Young Charms.
- Gonbe ga Tanemaku: as Y. Nagai and K. Obata printed it in 1895, an octave down.
- Happy Birthday: the tune is Good Morning to All, of 1893. A court put the song in the public domain in 2016.
- Hill and Gully Rider, Linstead Market and Sloop John B: folk songs of Jamaica and the Bahamas, and older than reggae, which
  only began in the 1960s. Linstead Market is in Walter Jekyll's book of 1907, and Sloop John B in Carl Sandburg's of 1927.
- Kōjō no Tsuki: as Rentarō Taki wrote it in 1901, and not as Kōsaku Yamada changed it.
- Jingle Bells: with the chorus as it is sung now.
- La Bamba: the traditional son jarocho of Veracruz, and not the arrangement by Ritchie Valens of 1958.
- La Paloma: the melody only.
- Ladrang Bima Kurda: a piece for gamelan, as near as a guitar can be tuned to it.
- Malagueña: a plain setting of the old flamenco theme, made for this app, and not the piece by Ernesto Lecuona.
- Man of Constant Sorrow: the folk tune, and not the arrangement in the film of 2000.
- Minuet in G: long thought to be by Bach, but by Christian Petzold.
- Prelude in C: the first 19 bars, each of them once instead of twice, and with a few low notes an octave up.
- Spanish Fandango: the melodies of the first three parts, from Henry Worrall's edition of 1882.
- Spanish Romance: from the edition of the Mutopia Project.
- The Wheels on the Bus: only the melody, as its words are from 1937.
- Wildwood Flower: only the melody, as it has been handed down from I'll Twine 'Mid the Ringlets of 1860.
