"""32-bar last laps. X is a new refrain, A and B come from the course score.

All enter on a beat at the original tempo. Put the new material first so a
short final sector still gets the full change of character.
"""
from rhythm import finish, kit, lift, phrase, roll
from song import Song, chord, pick
from synth import (banjo, block, brass, brush, chime, clap, clarinet, clink, cowbell,
                   crash, crunch, droplet, ebass, fade, fiddle, glass, guitar, hat,
                   lead, openhat, organ, pan_drum, pizz, pot, pulse, reed, seq,
                   shaker, snare, strings, synbass, theremin, tine, tom, tuba,
                   upright, vibes, whistle, wood)

ALL = range(32)
FIRST, SECOND, THIRD, LAST = (range(k, k + 8) for k in (0, 8, 16, 24))
OUTER = [*FIRST, *LAST]


def strum(s, bars, beats, gain=.28):
    """Double-tracked power chords with room for the lead down the middle."""
    for bar in bars:
        for beat in beats:
            root, _ = chord(s.c(bar, beat), 39)
            for side in (-1, 1):
                note = crunch(root + .04 * side, round((.38 if beat % 1 == 0 else .19) * s.b, 4))
                s.m.add(s.at(bar, beat) + (.008 if side > 0 else 0), note, gain, side * .65, .06)


def motor(s, bars, inst=synbass, gain=.55, base=32):
    s.bass(bars, [(i / 2, ('r', '8', 'r', '5', 'r', '8', '5', '3')[i], .41)
                  for i in range(8)], inst, gain, base)


def rush(s, bars, gain=.19):
    s.hit(bars, [(i / 4, (.68, .36, 1, .48)[i % 4]) for i in range(16)], shaker, gain, .37)
    s.hit(bars, [.5, 1.5, 2.5, 3.5], openhat, gain, -.3)


def drums(s, kicks, back=(1, 3), gain=1.):
    kit(s, ALL, kicks, back, gain)
    s.hit([0, 8, 16, 24], [0], crash, .39, -.19, .24)
    s.hit([3, 11, 19, 27], [2.75, 3.25, 3.5, 3.75], lambda: snare(228, .08), .27, .24)


# Golden Egg
def farm(bpm, A, a, B, b):
    """Fiddle double stops and a banjo sprint over galloping rhythm guitars."""
    X = 'G D Em C G B7 Em D7 '
    x = phrase('G5/2 D5 G5 B5 A5 G5 D5 | F#5 A5 D6/2 A5 F#5 E5 D5 | E5 G5 B5 G5 E5 B4 E5 G5 | C6/3 B5 G5 E5 C5/2 | '
               'D5 G5 B5 D6 B5 G5 B5/2 | F#5 B5 A5 F#5 D#5 F#5 A5 B5 | G5/2 B5 G5 E5 G5 B4 E5 | F#5 A5 D6 C6 A5/2 F#5/2')
    s = Song(bpm, X + A + B + X)
    for i in (0, 24):
        s.line(i, x, fiddle, .62, -.14, harm=.57)
        s.line(i, x, banjo, .61, .23, up=-12)
    s.line(8, a, brass, .62, -.21, harm=.55)
    s.line(8, a, whistle, .28, .21)
    s.line(16, b, reed, .45, .17, up=-12)
    s.line(16, b, fiddle, .49, -.22)
    s.line(24, x, whistle, .2, -.27)
    pick(s, ALL, '0213024301230421', banjo, .41, .45, 58)
    strum(s, [*OUTER, *SECOND], [0, .75, 1, 1.75, 2, 2.75, 3.5])
    motor(s, ALL, ebass, .77)
    s.hit(ALL, [1, 3], clap, .36, -.29)
    s.hit(ALL, [.5, 1.25, 2.5, 3.25], lambda: block(1050), .16, -.4)
    drums(s, [0, .75, 1, 2, 2.75, 3.5])
    rush(s, [*FIRST, *THIRD, *LAST])
    roll(s, (7, 15, 23, 31), (183, 158, 178, 139, 114, 92))
    return finish(s, .84, 1.6)


def kitchen(bpm, A, a, B, b):
    """A brass chase with a full saucepan drum line and a tumbling xylophone."""
    X = 'F A7 Dm G7 Gm C7 F C7 '
    x = phrase('F5 A5 C6/2 A5 F5 C5 A4 | C#5 E5 G5 A5 - G5 E5 C#5 | D5/2 F5 A5 D6 C6 A5 F5 | B4 D5 F5 G5 B5/2 G5/2 | '
               'Bb5 G5 D5 Bb4 G4 Bb4 D5 G5 | E5 C5 G4 C5 Bb5 G5 E5 C5 | F5/2 C5 A4 F4 A4 C5 F5 | G5 Bb5 C6/2 E5/2 -/2')
    s = Song(bpm, X + B + A + X, swing=.07)
    for bar in (0, 24):
        s.line(bar, x, brass, .72, -.18, leg=.74, harm=.58)
        s.line(bar, x, wood, .43, .26)
    s.line(8, b, organ, .43, .13, harm=.56)
    s.line(8, b, clarinet, .3, -.23)
    s.line(16, a, clarinet, .48, -.2, harm=.48)
    s.line(16, a, brass, .48, .25, up=-12)
    s.line(24, x, clarinet, .32, .14)
    s.bass(ALL, [(0, 'r', .7), (.75, '8', .23), (1, '3', .65), (2, '5', .6),
                 (2.5, '8', .42), (3, 'a', .68)], upright, 1.03, 32)
    s.comp(ALL, [.5, 1.5, 2.5, 3.5], guitar, .31, .36, 55, -.45)
    pick(s, THIRD, '0213042302134231', wood, .27, .38, 65)
    for i, freq in enumerate((354, 464, 583)):
        s.hit(ALL, [[0, 1.5, 3], [.75, 2, 3.5], [1, 2.5, 3.75]][i], lambda: pot(freq), .4, (i-1)*.48)
    s.hit(OUTER, [1, 3], lambda: clink(2150), .23, .4)
    drums(s, [0, 1, 1.5, 2, 3, 3.5], gain=.93)
    s.hit(ALL, [i / 4 for i in range(16)], brush, .26, .25)
    roll(s, (7, 15, 23, 31), (213, 189, 152, 191, 143, 100, 127, 90))
    return finish(s, .62, 1.58)


def forest(bpm, A, a, B, b):
    """Racing strings with a high whistle answering the low, stalking horns."""
    X = 'Dm Bb Gm A7 Dm F E7 A7 '
    x = phrase('D5 A4 D5 F5 A5 G5 F5 D5 | Bb4 D5 F5 Bb5 A5 F5 D5 Bb4 | G4 Bb4 D5/2 G5 A5 Bb5 G5 | E5/3 C#5 A4 C#5 E5 A5 | '
               'F5 E5 D5 A4 D5 F5 A5/2 | C6 A5 F5 C5 A4 C5 F5 A5 | B5 G#5 E5 D5 B4 D5 E5 G#5 | A5 Bb5 A5 E5 C#5 E5 A4 C#5')
    s = Song(bpm, X + A + B + X)
    for bar, tune in enumerate((x, a, b, x)):
        s.line(bar * 8, tune, fiddle, .57, -.13, .29, harm=.55)
        s.line(bar * 8, tune, brass, .59, .19, .33, up=-12, leg=.81)
    s.line(8, '- ' + a, whistle, .21, .47, .52)
    s.line(16, b, clarinet, .35, -.26, up=-12)
    s.line(24, x, chime, .22, .39)
    pick(s, ALL, '0021032100210321', pizz, .62, -.41, 46)
    pick(s, [*FIRST, *LAST], '31243120', chime, .19, .38, 68)
    motor(s, ALL, synbass, .51)
    s.hit(ALL, [0, .75, 1.5, 2.75, 3], lambda: tom(88), .63, -.12, .3)
    s.hit(ALL, [.5, 1, 2, 2.5, 3.5], lambda: block(813), .18, .4, .35)
    drums(s, [0, 1, 1.5, 2.5, 3], [1, 3, (3.75, .47)])
    rush(s, OUTER)
    roll(s, (3, 7, 15, 19, 23, 31), (156, 132, 147, 102, 95, 74), .52)
    return finish(s, 1.23, 1.57)


def stadium(bpm, A, a, B, b, shout):
    """Stands and marching band take turns over an open-throttle guitar riff."""
    X = 'Em D C B7 Em G Am B7 '
    x = phrase('E5/2 E5 B5 G5/2 E5 G5 | F#5 A5 D6/2 - D5 F#5 A5 | C6/2 B5 G5 E5 G5 C5 E5 | F#5/2 D#5/2 -/4 | '
               'E5 F#5 G5 B5 E6/2 B5 G5 | D5 G5 B5 D6 B5/2 G5/2 | A5 C6 B5 A5 E5/2 C5 E5 | B5/2 F#5/2 -/4')
    s = Song(bpm, X + A + B + X)
    for i, melody in enumerate((x, a, b, x)):
        s.line(i * 8, melody, brass, .75, -.16, harm=.63)
        s.line(i * 8, melody, lead if i != 2 else organ, .35, .2, up=-12)
    s.line(24, x, fiddle, .35, .36)
    strum(s, ALL, [0, .5, .75, 1.5, 2, 2.5, 2.75, 3.5], .34)
    motor(s, ALL)
    s.hit((3, 7, 27, 31), [2, 3], shout, .84, .12, .46)
    s.hit(ALL, [1, 3], clap, .4, -.22, .33)
    s.hit(ALL, [.5, 1.5, 2.5, 3.5], cowbell, .19, .41)
    drums(s, [0, .5, 1, 2, 2.5, 3, 3.75])
    rush(s, ALL)
    lift(s, (15, 23))
    roll(s, (7, 19, 31), (184, 195, 167, 155, 126, 116, 91, 90), .52)
    return finish(s, 1.16, 1.6)



# Silver Egg
def golf(bpm, A, a, B, b):
    """A big-band finish. Muted guitar chops and an accelerating ball roll."""
    X = 'Bb6 D7 Gm7 C7 Eb6 Edim Cm7 F7 '
    x = phrase('F5 D5 Bb4 D5 F5/2 G5 Bb5 | A5 F#5 D5 C5 A4 D5 F#5 A5 | G5/2 D5 Bb4 G4 Bb4 D5 F5 | E5 G5 Bb5/2 G5 E5 C5/2 | '
               'Eb5 G5 Bb5 C6 Bb5 G5 Eb5 Bb4 | E5 G5 Bb5 G5 E5 Db5 Bb4 G4 | C5 Eb5 G5 Bb5 - G5 F5 Eb5 | F5 A5 C6/2 A5/2 -/2')
    s = Song(bpm, X + B + A + X, swing=.12)
    for i in (0, 24):
        s.line(i, x, brass, .73, -.2, leg=.71, harm=.64)
        s.line(i, x, clarinet, .33, .25, up=-12)
    s.line(8, b, organ, .46, -.24, leg=.8)
    s.line(8, b, brass, .52, .23, harm=.53)
    s.line(16, a, whistle, .38, -.2)
    s.line(16, a, vibes, .31, .19)
    s.line(24, x, wood, .29, .32)
    s.bass(ALL, [(0, 'r', .64), (.5, '8', .29), (1, '3', .86), (2, '5', .59),
                 (2.5, '8', .3), (3, 'a', .82)], upright, 1.08, 33)
    s.comp(ALL, [.5, 1, 1.5, 2.5, 3], guitar, .27, .28, 54, -.39)
    s.comp([*SECOND, *THIRD], [(0, .65), 1.5, 3.5], brass, .28, .39, 53, .34)
    s.hit(ALL, [0, 1, 1.5, 2, 3, 3.5], brush, .32, -.26)
    for n in range(6):
        s.hit((7, 15, 23, 31), [3.94 - 2 * .58 ** n], lambda: block(1250 - n * 114), .28, -.6 + n * .22)
    drums(s, [0, 1, (1.5, .64), 2, 3, (3.5, .66)], [1, (2.5, .48), 3])
    roll(s, (3, 11, 19, 27), (212, 177, 148, 107))
    return finish(s, .78, 1.54)


def wash(bpm, A, a, B, b):
    """A double-time spin with slap bass, alternating metal hits and bubble runs."""
    X = 'Fm7 Ab Bb7 Db Fm7 Eb Db C7 '
    x = phrase('C5 F5 - Ab5 C6 Ab5 F5 Eb5 | C5 Eb5 G5/2 Ab5 Eb5 C5 Ab4 | Bb4 D5 F5 Ab5 - F5 D5 Bb4 | Db5 F5 Ab5 C6 Db6/2 Ab5/2 | '
               'C6 Ab5 F5 C5 Eb5 F5 Ab5 F5 | G5 Bb5 G5 Eb5 Bb4 G4 Bb4 Eb5 | F5 Ab5 Db6/2 C6 Ab5 F5 Db5 | E5 G5 Bb5 G5 C6/2 -/2')
    s = Song(bpm, X + A + B + X)
    for bar in (0, 24):
        s.line(bar, x, lead, .47, -.15, leg=.73, harm=.41)
        s.line(bar, x, organ, .36, .18, up=-12, leg=.69)
    s.line(8, a, pulse, .43, -.18)
    s.line(8, a, droplet, .28, .3, up=12)
    s.line(16, b, brass, .65, .18, harm=.55)
    s.line(16, b, tine, .3, -.32)
    s.bass(ALL, [(0, 'r', .44), (.5, '8', .21), (.75, 'r', .2), (1.25, '5', .24),
                 (1.5, '8', .36), (2, 'r', .62), (2.75, '5', .21), (3.25, '8', .24), (3.5, '5', .29)], synbass, .64, 33)
    s.comp(ALL, [.25, .75, 1.5, 2.25, 2.75, 3.75], guitar, .27, .22, 54, -.41)
    for i in range(2):
        bars = range(i, 32, 2)
        pick(s, bars, '0--1-20-2-1-4321', droplet, .23, i - .5, 67)
        s.hit(bars, [.25, .75, 1.5, 2.75, 3.25], lambda: pot(317 + i * 188), .39, .45 - i * .9)
    drums(s, [0, 1, 1.75, 2, 3, 3.5], [1, 3, (3.75, .48)])
    rush(s, ALL, .24)
    lift(s, (7, 23))
    roll(s, (15, 31), (100, 134, 178, 216, 244, 286))
    return finish(s, .72, 1.56)


def snow(bpm, A, a, B, b):
    """The slalom opens up. Glass cascades over a double-kick breakbeat."""
    X = 'Bm D G F#7 Bm A Em F#7 '
    x = phrase('B5 F#5 B5 C#6 D6/2 C#6 B5 | A5 D5 F#5 A5 D6 A5 F#5 D5 | G5 B5 D6/2 B5 G5 D5 B4 | C#5 F#5 A#5 C#6 F#5/3 - | '
               'D5 F#5 B5 F#5 D6 B5 F#5 D5 | C#5 E5 A5 E5 C#6 A5 E5 C#5 | B4 E5 G5 B5 E6 D6 B5 G5 | F#5 C#5 F#5 A#5 C#6/2 -/2')
    s = Song(bpm, X + A + X + B)
    for bar in (0, 16):
        s.line(bar, x, glass, .48, .23, .34)
        s.line(bar, x, lead, .47, -.22, up=-12, harm=.54)
    s.line(8, a, fiddle, .52, -.15, harm=.5)
    s.line(8, a, chime, .21, .32, up=12)
    s.line(24, b, strings, .66, -.18, harm=.61)
    s.line(24, b, lead, .34, .21)
    s.comp(ALL, [0, 2], strings, .17, 1.85, 53, .15)
    pick(s, ALL, '4021321024313201', glass, .215, .47, 63)
    s.bass(ALL, [(0, 'r', .7), (.75, 'r', .48), (1.5, '8', .42), (2, '5', .38),
                 (2.5, 'r', .72), (3.5, '8', .43)], synbass, .63, 32)
    strum(s, [*THIRD, *LAST], [0, .75, 1.5, 2.5, 3.5])
    drums(s, [0, .75, 1.5, 2.25, 2.5, 3.5], [1, (1.75, .45), 3, (3.75, .52)])
    rush(s, ALL, .24)
    lift(s, (7, 15, 23, 31))
    return finish(s, 1.33, 1.56)


def park(bpm, A, a, B, b):
    """Calliope octaves chase a spinning jackpot figure over a ska backbeat."""
    X = 'C G A7 Dm F Fm C G7 '
    x = phrase('C5 E5 G5 C6 G5 E5 C5 E5 | D5 G5 B5 D6 B5 G5 D5 G5 | A5 G5 E5 C#5 A4 C#5 E5 G5 | F5 A5 D6/2 A5 F5 D5 A4 | '
               'A4 C5 F5 A5 C6 A5 F5 C5 | Ab4 C5 F5 Ab5 C6 Ab5 F5 C5 | G4 C5 E5 G5 C6 G5 E5 C5 | B4 D5 F5 G5 B5/2 -/2')
    s = Song(bpm, X + A + B + X, swing=.044)
    for bar in (0, 24):
        s.line(bar, x, organ, .53, -.17, leg=.78)
        s.line(bar, x, reed, .4, .16, up=-12, harm=.44)
    s.line(8, a, brass, .71, -.15, harm=.61)
    s.line(8, a, glass, .25, .28)
    s.line(16, b, clarinet, .41, -.22)
    s.line(16, b, organ, .43, .21, harm=.48)
    s.line(24, x, wood, .29, .36, up=12)
    motor(s, ALL, ebass, .78)
    s.comp(ALL, [.5, 1.5, 2.5, 3.5], brass, .34, .4, 52, -.36, strum=.006)
    pick(s, ALL, '0130423101304231', chime, .17, .45, 65)
    s.hit(ALL, [1, 3], clap, .34, .31)
    drums(s, [0, .5, 1, 2, 2.5, 3])
    rush(s, [*OUTER, *THIRD])
    roll(s, (7, 15, 23, 31), (104, 133, 156, 183, 211, 239, 270, 310))
    return finish(s, 1.08, 1.55)



# Golden Feather
def museum(bpm, A, a, B, b):
    """The tyrannosaur breaks loose. Huge brass calls over running string figures."""
    X = 'Cm Cm Ab G7 Cm Fm Db G7 '
    x = phrase('C4/3 G4 C5/2 - G4 | Eb5/3 D5 C5/2 G4/2 | Ab4 - Ab4 C5 Eb5/2 Ab5/2 | G5/3 F5 D5/2 B4/2 | '
               'C5/2 C4 G4 Eb5/2 D5 C5 | F4/2 Ab4 C5 F5/3 Ab5 | Db5/2 F5 Ab5 Db6 Ab5 F5 Db5 | G5/2 - D5 B4/2 -/2')
    s = Song(bpm, X + B + X + A)
    for bar in (0, 16):
        s.line(bar, x, brass, .93, -.21, .41, harm=.6)
        s.line(bar, x, tuba, .58, .2, .35, up=-12)
        s.line(bar, x, strings, .39, .24, up=12)
    s.line(8, b, fiddle, .62, -.15, harm=.54)
    s.line(8, b, brass, .7, .19)
    s.line(24, a, reed, .51, -.13, harm=.54)
    s.line(24, a, wood, .52, .27, up=12)
    s.line(24, a, fiddle, .41, .2, up=12)
    pick(s, ALL, '0020120020120032', strings, .39, -.42, 46)
    pick(s, ALL, '0020120020120032', pizz, .56, .4, 55)
    s.bass(ALL, [(0, 'r', 1.18), (1.5, 'r', .45), (2, '8', .4), (2.75, '5', .25), (3, 'r', .76)], synbass, .63, 32)
    for side in (-1, 1):
        s.hit(range(int(side > 0), 32, 2), [0, .5, 1.5, 3], lambda: tom(81 + 12 * side), .82, side * .24, .45)
    s.hit(ALL, [.25, 1, 2.25, 2.75, 3.5], lambda: block(694), .24, .45)
    drums(s, [0, .5, 1.5, 2.75, 3], [1, 2, (2.5, .42), 3.5])
    strum(s, [*SECOND, *THIRD], [0, .75, 1.5, 2, 2.75, 3])
    roll(s, (3, 7, 11, 15, 19, 23, 27, 31), (204, 178, 159, 127, 113, 91, 76, 69), .59)
    return finish(s, 1.51, 1.58)


def pirate(bpm, A, a, B, b):
    """A deck stomp, rolling snare triplets and a full broadside from the horns."""
    X = 'Dm Bb C A7 Dm Gm Bb A7 '
    x = phrase('D5/2 D5 F5 A5/3 D6 | Bb5/2 F5 D5 Bb4 D5 F5 Bb5 | G5/2 G5 E5 C5/2 E5 G5 | A5/3 E5 C#5/2 - A4 | '
               'D5 A5 D6/2 C6 A5 F5 D5 | G5/3 Bb5 A5 G5 F5 D5 | F5 Bb5 D6/2 Bb5 F5 D5 Bb4 | A4 C#5 E5 A5 C#6/2 A5/2')
    s = Song(bpm, X + A + B + X, swing=1/6)
    for i, tune in enumerate((x, a, b, x)):
        s.line(i * 8, tune, fiddle, .58, -.21, .24, harm=.49)
        s.line(i * 8, tune, brass if i != 1 else reed, .66 if i != 1 else .47, .18, up=-12)
    s.line(16, b, whistle, .28, .31)
    s.line(24, x, brass, .53, .27, harm=.56)
    s.comp(ALL, [1, (1.5, .54), 3, (3.5, .65)], reed, .22, .52, 51, .41)
    s.bass(ALL, [(0, 'r', .63), (.5, '8', .28), (1, '5', .57), (1.5, '8', .28),
                 (2, 'r', .63), (2.5, '5', .28), (3, '3', .56), (3.5, '5', .28)], ebass, .77, 33)
    for bar in ALL:
        for beat in range(4):
            root, notes = chord(s.c(bar), 54)
            for i, note in enumerate((root, notes[2], notes[1])):
                t = s.at(bar, beat + i / 3)
                s.m.add(t, guitar(note, .18), .44, -.39, .14)
                s.m.add(t, snare(227, .061), (.32, .12, .18)[i], .28, .2)
    s.hit(ALL, [0, 2, 3.5], lambda: tom(87), .69, -.09, .38)
    s.hit(ALL, [1, 3], clap, .42, .24, .35)
    drums(s, [0, .5, 1.5, 2, 2.5, 3.5])
    roll(s, (7, 15, 23, 31), (126, 154, 146, 105, 82, 76), .6)
    return finish(s, 1.23, 1.61)


def ufo(bpm, A, a, B, b):
    """Stuttering radio bursts, a diving saucer and a sixteenth-note sequencer."""
    X = 'Em C A7 B7 Em G F B7 '
    x = phrase('E5 - E5 B5 - E5 G5 B5 | C6/3 G5 E5/2 -/2 | A4 C#5 - E5 G5/2 E5 C#5 | B4/2 D#5/2 F#5 A5 B5 - | '
               'B5 E6 - B5 G5 E5 - B4 | G4 B4 D5/2 G5/3 B5 | C6/2 A5 F5 C5/2 F5 A5 | B5 A5 F#5 D#5 B4/2 -/2')
    s = Song(bpm, X + B + A + X)
    for bar in (0, 24):
        s.line(bar, x, pulse, .54, -.22, leg=.48)
        s.line(bar, x, lead, .44, .16, up=-12, leg=.68)
        s.line(bar, '-/1.5 ' + x, glass, .19, .47, leg=.52)
    s.line(8, b, organ, .47, -.16, harm=.4)
    s.line(8, b, pulse, .33, .26)
    for bar, notes in ((16, a), (24, x)):
        voice = theremin([(ns[0] if ns else None, d) for ns, d in seq(notes)], s.b, .043)
        s.m.add(s.at(bar, 0), fade(voice), .51 if bar == 16 else .27, -.19, .39)
    s.line(16, a, brass, .56, .19, up=-12)
    s.bass(ALL, [(0, 'r', .6), (.75, '8', .2), (1, 'r', .25), (1.5, '5', .41),
                 (2, 'r', .37), (2.5, '8', .34), (3, '5', .24), (3.5, '8', .38)], synbass, .69, 31)
    for side in (0, 1):
        pick(s, range(side, 32, 2), ('0123032101240321', '3021431203120132')[side], pulse, .18, side - .5, 53)
    s.hit(ALL, [.75, 1.5, 2.75, 3.5], lambda: block(1195), .14, -.41)
    drums(s, [0, .75, 1, 1.75, 2, 2.5, 3, 3.75], [1, (1.5, .45), 3, (3.5, .55)])
    rush(s, ALL, .24)
    lift(s, (7, 15, 23, 31))
    return finish(s, .92, 1.52)


def express(bpm, A, a, B, b):
    """Two trains side by side. A short whistle signal and a galloping snare."""
    X = 'Am G F E7 Am Dm F E7 '
    x = phrase('A4/2 E5 A5 C6/3 B5 | G5 D5 B4 G4 D5/2 G5/2 | F5 A5 C6 A5 F5/2 C5/2 | B4 E5 G#5 B5 E6/2 -/2 | '
               'A5/3 G5 E5 G5 C6 B5 | A5 F5 D5 A4 D5 F5 A5/2 | C6/2 A5 F5 C5 F5 A4 C5 | B4 G#4 B4 E5 G#5/2 B5/2')
    s = Song(bpm, X + A + B + X, swing=.045)
    for bar in (0, 24):
        s.line(bar, x, fiddle, .56, -.19, harm=.57)
        s.line(bar, x, reed, .51, .2, up=-12)
    s.line(8, a, organ, .43, -.18)
    s.line(8, a, banjo, .72, .23)
    s.line(16, b, brass, .68, .18, harm=.54)
    s.line(16, b, fiddle, .5, -.28)
    s.line(24, x, brass, .48, .32)
    for bar in (0, 7, 23, 31):
        note = 'A4+E5' if bar == 0 else 'E4+B4'
        s.line(bar, f'{note}/2 - {note}/5', whistle, .28, -.37, .67)
    strum(s, ALL, [0, .5, .75, 1.5, 2, 2.5, 2.75, 3.5], .33)
    motor(s, ALL, ebass, .84)
    pick(s, [*FIRST, *THIRD, *LAST], '0321012303210432', banjo, .34, .47, 56)
    for side in (0, 1):
        s.hit(ALL, [side + x for x in (0, .25, .75, 2, 2.25, 2.75)], lambda: snare(205, .061), .26, side - .5)
    drums(s, [0, .75, 1.5, 2, 2.75, 3.5])
    rush(s, ALL)
    roll(s, (7, 15, 23, 31), (184, 144, 161, 119, 133, 90))
    return finish(s, 1.06, 1.57)



# Platinum
def orbit(bpm, A, a, B, b):
    """Jet ignition. Three-note bursts launch into long harmonised synth notes."""
    X = 'F#m A Bm D E C#m D C#7 '
    x = phrase('F#4 C#5 F#5 - A5/3 C#6 | E6/2 C#6 A5 E5 C#5 E5 A5 | B4 D5 F#5 - B5/3 D6 | F#6/2 D6 A5 F#5 D5 F#5 A5 | '
               'G#5/3 A5 B5 E6 B5 G#5 | E5 G#5 C#6/2 G#5 E5 C#5 B4 | D5 F#5 A5/2 D6/3 A5 | G#5/2 E#5/2 C#5 G#4 C#5 E#5')
    s = Song(bpm, X + B + A + X)
    for bar in (0, 24):
        s.line(bar, x, lead, .54, -.17, .31, up=-12, harm=.53)
        s.line(bar, x, glass, .32, .22, .42)
    s.line(8, b, lead, .46, .17, harm=.46)
    s.line(8, b, strings, .42, -.19, up=-12)
    s.line(16, a, pulse, .37, -.16, leg=.64)
    s.line(16, '-/1.5 ' + a, chime, .21, .51)
    s.line(24, x, pulse, .26, .32, leg=.63)
    for i, pat in enumerate(('0213210430124312', '3120312430210342', '4312032101234321')):
        pick(s, range(i, 32, 3), pat, tine, .31, (i-1)*.48, 58)
    s.comp(ALL, [.5, 1.5, 2.5, 3.5], strings, .2, .59, 49, -.26, .34)
    s.bass(ALL, [(0, 'r', .25), (.5, 'r', .46), (1.25, '5', .21), (1.5, '8', .42),
                 (2.25, 'r', .21), (2.5, 'r', .44), (3.25, '5', .21), (3.5, '8', .43)], synbass, .65, 31)
    drums(s, [0, 1, 1.75, 2, 3, 3.75])
    rush(s, ALL, .23)
    s.hit(ALL, [1, 3], clap, .34, .15, .31)
    lift(s, (7, 15, 23, 31))
    return finish(s, 1.51, 1.53)


def fall(bpm, A, a, B, b):
    """Dive through the last gate. Descending strings and horns over pounding drums."""
    X = 'E D A B C#m A F#m B '
    x = phrase('B5 E6/3 D#6 B5 G#5 E5 | D6/3 A5 F#5 D5 A4 D5 | E5/2 A5/2 C#6 B5 A5 E5 | F#5/3 D#5 B4/2 F#5/2 | '
               'G#5 C#6/3 B5 G#5 E5 C#5 | A5/3 E5 C#5 E5 A4 C#5 | F#5 A5 C#6 A5 F#5 E5 C#5 A4 | B4 D#5 F#5 B5 D#6/2 B5/2')
    s = Song(bpm, X + A + X + B)
    for i, tune in enumerate((x, a, x, b)):
        s.line(i * 8, tune, strings, .62, -.15, .42, harm=.57)
        s.line(i * 8, tune, brass, .73, .19, .4, up=-12, harm=.46)
    s.line(0, x, whistle, .23, .31, .31)
    s.line(8, a, fiddle, .39, .29)
    s.line(16, x, lead, .32, .31, up=-12)
    s.line(24, b, whistle, .32, .22)
    pick(s, ALL, '4321032101232102', guitar, .5, -.38, 53)
    pick(s, ALL, '02132032', strings, .32, .41, 44)
    strum(s, [*FIRST, *THIRD, *LAST], [0, .75, 1.5, 2, 2.75, 3.5], .27)
    motor(s, ALL, ebass, .77)
    s.hit(ALL, [0, .75, 1.5, 3], lambda: tom(96), .69, .08, .36)
    drums(s, [0, .5, 1.5, 2, 2.75, 3.5], [1, (2.25, .54), 3])
    rush(s, ALL)
    roll(s, (3, 7, 15, 19, 23, 31), (192, 167, 146, 131, 106, 89), .49)
    return finish(s, 1.45, 1.57)


def reef(bpm, A, a, B, b):
    """Race the tide. Rapid steel-pan replies and a low, syncopated drum ensemble."""
    X = 'Gm7 F Eb6 D7 Gm7 Bb Cm7 D7 '
    x = phrase('G5 - D5 G5 Bb5/2 A5 G5 | F5 A5 C6 A5 - F5 C5 A4 | Bb4 Eb5 G5 Bb5 Eb6/2 Bb5 G5 | F#5/2 D5 A4 D5/2 -/2 | '
               'G4 Bb4 D5 - G5 D5 A5 Bb5 | D6/2 Bb5 F5 D5/2 F5 Bb5 | C6 G5 Eb5 C5 G4 C5 Eb5 G5 | A5 D6 A5 F#5 D5/2 A4/2')
    s = Song(bpm, X + B + A + X, swing=.032)
    for bar in (0, 24):
        s.line(bar, x, pan_drum, .66, -.21, .35, harm=.5)
        s.line(bar, x, brass, .67, .19, up=-12, leg=.7)
        s.line(bar, '- ' + x, droplet, .19, .53, .41)
    s.line(8, b, reed, .46, -.26, harm=.44)
    s.line(8, b, pan_drum, .49, .24)
    s.line(16, a, brass, .67, -.16, harm=.45)
    s.line(16, a, clarinet, .33, .21)
    s.line(24, x, wood, .36, .33, up=12)
    pick(s, ALL, '0-21-320-3120-21', pan_drum, .27, .4, 52)
    s.comp(ALL, [.5, 1.25, 2.5, 3.25], guitar, .31, .28, 53, -.43)
    s.bass(ALL, [(0, 'r', .49), (.75, '5', .56), (1.5, '8', .43), (2, 'r', .38),
                 (2.75, '5', .49), (3.5, '8', .4)], synbass, .56, 32)
    s.hit(ALL, [0, 1.5, 3], lambda: tom(91), .63, -.13, .34)
    s.hit(ALL, [.25, 1, 2.25, 2.75, 3.5], lambda: tom(194), .41, .27, .19)
    s.hit(ALL, [0, .75, 1.5, 2.5, 3], cowbell, .2, -.36)
    drums(s, [0, 1, 1.75, 2.5, 3, 3.75])
    rush(s, ALL, .22)
    roll(s, (7, 15, 23, 31), (122, 155, 110, 185, 226, 152, 126, 81))
    return finish(s, 1.3, 1.56)


def multibawk(bpm, A, a, B, b):
    """Both flippers fire. A clipped arcade lead trades off with distorted guitars."""
    X = 'Am C G E7 Am Dm F E7 '
    x = phrase('A4/.5 C5/.5 E5 A5/2 C6/2 B5 A5 | G5 E5 C5 - E5 G5 C6 E6 | D6/2 B5 G5 D5 B4 D5 G5 | E5/.5 G#5/.5 B5 E6/2 B5 G#5 E5/2 | '
               'A4/.5 C5/.5 E5 A5/2 C6 E6 C6 A5 | D6 A5 F5 - A5 F5 D5 A4 | F5 A5 C6/2 A5 F5 C5 A4 | B4/.5 E5/.5 G#5 B5/.5 E6/.5 B5 G#5/2 -/2')
    s = Song(bpm, X + A + B + X)
    for bar in (0, 24):
        for i, line in enumerate(x.split('|')):
            side = -.34 if i % 2 else .34
            s.line(bar + i, line, pulse, .56, side, leg=.7)
            s.line(bar + i, line, lead, .44, -side, up=-12, leg=.78)
    s.line(8, a, lead, .51, .18, leg=.65, harm=.51)
    s.line(8, a, wood, .41, -.24, up=12)
    s.line(16, b, brass, .66, -.18, harm=.51)
    s.line(16, b, pulse, .38, .22)
    s.line(24, x, glass, .24, -.25)
    strum(s, ALL, [0, .25, .75, 1.5, 2, 2.25, 2.75, 3.5], .34)
    motor(s, ALL, synbass, .58)
    pick(s, [*SECOND, *THIRD], '0123432101234210', pulse, .19, .45, 55)
    for i in range(2):
        s.hit(ALL, [.75 + i, 2.75 + i], lambda: clink(1170 + 320 * i), .26, i - .5)
    drums(s, [0, .5, 1, 1.75, 2, 2.5, 3], [1, 3, (3.75, .5)])
    rush(s, ALL)
    lift(s, (7, 15, 23, 31))
    return finish(s, .7, 1.55)
