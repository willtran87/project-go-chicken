"""Original course scores. Each full line of melody spans eight bars."""
from synth import (banjo, block, brass, brush, chime, clap, clarinet, clink, cowbell,
                   droplet, ebass, fade, fiddle, glass, guitar, hat, kick,
                   lead, openhat, organ, pan_drum, pizz, pot, pulse, punch, reed, riser,
                   seq, shaker, snare, strings, synbass, theremin, tine, tom, tuba,
                   upright, vibes, whistle, wood)
from song import Song, pick
from rhythm import finish, kit, lift, phrase, roll
import final_laps

ALL = range(40)


# Silver Egg
def golf(final=False):
    """Par for the Coop. A clubhouse swing band and a ball skipping into the cup."""
    A = 'Bb6 G7 Cm7 F7 Dm7 G7 Cm7 F7 '
    B = 'Eb6 Ebm Bb6 D7 Gm7 C7 Cm7 F7 '
    C = 'Gm7 D7 Gm7 C7 Cm7 F7 Bb6 F7 '
    bpm = 152
    a = phrase('D5/2 F5 - G5 F5 D5 - | B4/3 G4 D5/2 -/2 | C5 Eb5 G5/2 - Eb5 D5 C5 | A4/3 C5/2 F4 -/2 | '
               'F4 A4 C5 D5 - A4 C5/2 | B4/2 D5/2 G5/3 - | Eb5 D5 C5 - G4 Bb4 C5/2 | A4/2 F4/2 - F4 G4 A4')
    b = phrase('Bb4/2 G4 Bb4 C5/3 Eb5 | Gb5/3 Eb5 Bb4/2 -/2 | - D5 F5 G5 F5/2 D5/2 | F#5/2 D5/2 A4 C5 D5 - | '
               'G5/2 F5 D5 Bb4/3 D5 | E5/3 C5 G4/2 -/2 | C5/2 G4 Bb4 Eb5/2 C5/2 | F5/3 Eb5 C5 A4 -/2')
    if final: return final_laps.golf(bpm, A, a, B, b)
    s = Song(bpm, A + B + A + C + B, swing=.115)
    c = phrase('G4 Bb4 D5/2 -/2 Bb4 G4 | A4/2 D5/2 F#5/2 -/2 | F5/2 D5/2 Bb4/2 G4/2 | E4 G4 C5 D5 E5/2 -/2 | '
               'Eb5/3 G5 C5/2 -/2 | C5/2 A4 F4 A4/2 Eb5/2 | D5/2 F5 D5 Bb4/2 -/2 | -/2 A4 C5 F5/3 -')
    s.line(0, a, whistle, .39, -.15, leg=.8)
    s.line(0, a, wood, .24, .3, up=-12)
    s.line(8, b, brass, .57, .13, leg=.8, harm=.57)
    s.line(16, a, vibes, .35, -.15)
    s.line(16, a, clarinet, .34, .24, up=-12)
    s.line(24, c, tine, .52, -.16)
    s.line(32, b, brass, .54, -.17, harm=.52)
    s.line(32, b, whistle, .25, .25)
    s.bass(ALL, [(0, 'r', .86), (1, '3', .72), (2, '5', .75), (3, 'a', .62)], upright, .92, 34)
    s.comp(ALL, [(0, .6), 1, (2.5, .55), 3], guitar, .23, .34, 51, .38)
    s.comp([*range(8), *range(16, 24)], [1.5, 3.5], brass, .21, .39, 55, -.38)
    kit(s, [*range(24), *range(28, 40)], [0, 1.5, 2, (3.5, .55)], gain=.84, cymbal=brush)
    s.hit(ALL, [.5, 1.5, 2.5, 3.5], shaker, .26, -.3)
    s.hit(range(24, 28), [1, 3], clap, .38)
    for bar in (3, 15, 23, 31, 39):
        for i, (x, f) in enumerate(((2, 1100), (2.75, 830), (3.25, 715), (3.5, 620))):
            s.m.add(s.at(bar, x), block(f), .31 - .04 * i, -.54 + .29 * i, .22)
        s.hit([bar], [3.75], lambda: pot(670), .36, .44)
    roll(s, (7, 27), (220, 170, 210, 164, 106, 82))
    return finish(s, .76)


def wash(final=False):
    """Spin Cycle. Rubber bass, metallic drum hits and bubbles moving across the stereo field."""
    A = 'Fm7 Fm7 Db Eb Fm7 Ab Bb7 C7 '
    B = 'Db Eb Cm7 Fm7 Bb7 Db Eb C7 '
    C = 'Ab Eb Fm7 Cm7 Db Bb7 G7 C7 '
    bpm = 139
    a = phrase('F4 - C5 Eb5 - C5 Ab4 F4 | - Ab4 C5/2 - F5/2 - | F5 Eb5 Db5 - Ab4/2 C5 Db5 | Eb5/3 Bb4 - G4 Bb4/2 | '
               'F4 - C5 Eb5 F5/2 C5 - | Eb5/2 C5 Ab4 - C5 Eb5/2 | D5 F5 Ab5/2 F5 D5 Bb4 - | G4 C5/2 E5/2 - G4 E4')
    b = phrase('Ab4/2 Db5/2 F5/3 Ab5 | G5/2 Eb5 - Bb4/2 Eb5/2 | G4/2 Bb4 C5 Eb5/2 C5/2 | F5/3 Eb5 C5/2 Ab4/2 | '
               'F5 - D5 F5 - Ab5 F5 D5 | Db5/2 Ab4/2 - F4 Ab4 Db5 | Eb5/3 F5 G5/2 Bb5/2 | G5/2 E5 C5 -/2 C5 E5')
    if final: return final_laps.wash(bpm, A, a, B, b)
    s = Song(bpm, A + B + C + A + B)
    c = phrase('C5/4 Ab4/2 Eb5/2 | G5/3 Bb4 - Eb5/3 | F5/4 Eb5 C5 Ab4/2 | G4/2 C5/2 Eb5/4 | '
               'F5/3 Ab5 Db5/2 F5/2 | D5/2 F5/2 Bb4/2 -/2 | B4 D5 G5/2 - B4 D5/2 | E5/2 G5/2 E5/2 C5/2')
    for bar in (0, 24):
        s.line(bar, a, organ, .4, -.14, leg=.64)
        s.line(bar, a, droplet, .29, .25, up=12)
    for bar in (8, 32):
        s.line(bar, b, tine, .4, .23)
        s.line(bar, b, lead, .32, -.14, leg=.65, harm=.46 if bar == 32 else None)
    s.line(16, c, strings, .46, -.18, harm=.45)
    s.line(16, c, glass, .28, .3)
    band = [*range(16), *range(20, 40)]
    s.bass(ALL, [(0, 'r', .58), (.75, '8', .21), (1.5, '5', .4), (2, 'r', .65),
                 (2.75, '8', .2), (3.25, '3', .26), (3.5, '5', .35)], synbass, .52, 33)
    s.comp(band, [.5, 1.25, 2.5, 3.75], guitar, .27, .22, 57, -.45, strum=.004)
    kit(s, band, [0, 1, 2, 3], gain=.96)
    s.hit(band, [.5, 1.5, 2.5, 3.5], openhat, .21, -.2)
    s.hit(ALL, [1, 3], clap, .27, .12)
    for side in (-1, 1):
        bars = range(0 if side == 1 else 1, 40, 2)
        pick(s, bars, '0-21-3-4', droplet, .27, .57 * side, 66)
        s.hit(bars, [0, (.75, .6), 1.5, 2.75], lambda: pot(340 + side * 58), .3, .38 * side)
    lift(s, (7, 23, 31))
    roll(s, (15, 39), (112, 146, 186, 244))
    return finish(s, .78)


def snow(final=False):
    """Absolute Zero. A glassy downhill run over a broken drum beat, then open air."""
    A = 'Bm G D A Bm G Em F#7 '
    B = 'G D A Bm G Em A F#7 '
    C = 'D A Em Bm G D Em F#7 '
    bpm = 174
    a = phrase('F#5/2 B5 A5 F#5/3 D5 | B4/2 D5/2 G5/2 F#5 E5 | D5/3 A4 F#4 A4 D5 F#5 | E5/4 C#5/2 -/2 | '
               'F#5/2 B5 C#6 D6/2 B5/2 | A5 G5 F#5 D5 B4/2 D5/2 | E5 G5 B5/2 A5 G5 F#5 E5 | C#5/3 A#4 F#4/2 C#5/2')
    b = phrase('B4/3 D5 G5/4 | F#5/3 E5 D5/2 A4/2 | C#5 E5 A5/3 G5 E5/2 | F#5/6 D5/2 | '
               'G5/3 A5 B5/2 D6/2 | B5/3 G5 E5/2 B4/2 | C#5 D5 E5/3 A5 G5/2 | F#5/4 A#5/2 C#6/2')
    if final: return final_laps.snow(bpm, A, a, B, b)
    s = Song(bpm, A + B + C + A + B)
    c = phrase('A5/4 F#5/2 D5/2 | E5/5 C#5 A4/2 | B4/3 D5 G5/4 | F#5/6 -/2 | '
               'D5/2 G5/3 F#5 E5 D5 | A4 D5 F#5/2 A5/4 | G5/2 E5/2 B4/2 D5/2 | C#5/2 F#5/2 A#5/2 -/2')
    for bar in (0, 24):
        s.line(bar, a, glass, .52, -.16, .38)
        s.line(bar, a, lead if bar else strings, .33, .18, .28, up=-12)
        s.line(bar, '-/1.5 ' + a, chime, .105, .54, .4)
    for bar in (8, 32):
        s.line(bar, b, strings, .57, .19, .41, harm=.55)
        s.line(bar, b, whistle, .26, -.17, .35)
    s.line(16, c, tine, .42, -.28, .4)
    s.line(16, c, glass, .3, .24, .4, up=12)
    band = [*range(16), *range(20, 40)]
    s.comp(ALL, [0], strings, .148, 3.75, 49, -.11, .35)
    pick(s, [*range(8, 24), *range(32, 40)], '02132312', glass, .17, .39, 61)
    s.bass(band, [(0, 'r', 1.35), (1.5, '8', .42), (2.5, 'r', .7), (3.5, '5', .41)], synbass, .6, 31)
    kit(s, band, [0, 1.5, (2.25, .5), 2.5], [1, (1.75, .32), 3, (3.75, .35)])
    s.hit(band, [(i / 4, .7 if i % 2 else 1) for i in range(16)], shaker, .21, -.27)
    s.hit(range(16, 20), [0, 2.5], kick, .63)
    s.hit(range(16, 20), [2], clap, .29, .28, .5)
    lift(s, (7, 19, 31))
    roll(s, (15, 23, 39), (212, 186, 148, 110, 142, 90))
    return finish(s, 1.55)


def park(final=False):
    """Cluckworld. A carousel organ goes round three times over the midway dance beat."""
    A = 'C E7 Am C7 F C D7 G7 '
    B = 'F Fm C A7 Dm G7 C G7 '
    C = 'Am Em F C Dm Am B7 E7 '
    bpm = 164
    a = phrase('E5 - G5 E5 C5/2 G4/2 | B4 D5 E5/2 G#5/2 -/2 | A5/3 E5 C5/2 A4/2 | Bb4 C5 E5 C5 G4/2 -/2 | '
               'A4 C5 F5 A5 G5 F5 C5/2 | E5 G5 E5 C5 G4/2 E4/2 | F#4 A4 D5/2 C5 D5 F#5/2 | G5/2 D5/2 B4/2 -/2')
    b = phrase('C5/3 F5 A5/2 C6/2 | Ab5/2 F5 C5 Ab4/2 C5/2 | G4 C5 E5 G5 C6/2 E5/2 | C#5/3 A4 E5/2 G5/2 | '
               'F5/2 A4/2 D5/2 F5 E5 | D5 B4 G4 B4 D5/2 F5/2 | E5/2 C5/2 G5/2 E5/2 | D5/2 - G4 B4 D5 F5/2')
    if final: return final_laps.park(bpm, A, a, B, b)
    s = Song(bpm, A + B + C + A + B, swing=.045)
    c = phrase('E5 C5 A4/2 E5 C5 A4/2 | B4 G4 E4/2 B4 D5 E5/2 | F5 C5 A4/2 F5 C5 A4/2 | G4 C5 E5/2 G5/2 -/2 | '
               'A5 F5 D5/2 A4 D5 F5/2 | E5 C5 A4/2 E4 A4 C5/2 | D#5/2 F#5/2 A5/2 B5/2 | G#5/2 E5/2 B4/2 G#4/2')
    for bar in (0, 24):
        s.line(bar, a, organ, .47, .13, leg=.72)
        s.line(bar, a, reed, .34, -.2, leg=.83, harm=.45 if bar else None)
    for bar in (8, 32):
        s.line(bar, b, brass, .58, -.14, harm=.58)
        s.line(bar, b, wood, .38, .28, up=12)
    s.line(16, c, chime, .42, -.18, .33)
    s.line(16, c, pizz, .53, .18, up=-12)
    # One bell every three sixteenths, wrapping back to beat one after three bars.
    for j in range(3):
        bars = range(j, 40, 3)
        pick(s, bars, ('0--2--3--1--2--3', '--1--2--3--1--2-', '-3--2--1--2--3--')[j], chime, .22, .41, 67)
    s.bass(ALL, [(0, 'r', .81), (1.5, '5', .41), (2, '8', .69), (3.5, '5', .39)], tuba, .76, 36)
    s.comp(ALL, [.5, 1.5, 2.5, 3.5], reed, .15, .31, 53, -.42)
    band = [*range(16), *range(24, 40)]
    kit(s, band, [0, 1, 2, 3])
    s.hit(band, [.5, 1.5, 2.5, 3.5], openhat, .19, -.21)
    s.hit(range(16, 24), [0, 1.5, 3], lambda: tom(117), .47)
    s.hit(ALL, [1, 3], clap, .29, .17)
    for b in (7, 15, 31, 39):
        s.line(b, '-/4 G5/.5 B5/.5 D6/.5 G6/.5 D6 B5', glass, .24, .37)
    s.line(23, '-/4 E5/.5 G#5/.5 B5/.5 E6/.5 B5 G#5', glass, .24, .37)
    roll(s, (7, 23, 31, 39))
    return finish(s, 1.14)


# Golden Feather
def museum(final=False):
    """Jurassic Peck. Tiptoe past the skeletons, then race the tyrannosaur."""
    A = 'Cm Ab G7 Cm Fm Db G7 G7 '
    B = 'Cm Bb Ab G7 Fm Cm Db G7 '
    C = 'Eb Bb Cm Ab Fm Ab G7 G7 '
    bpm = 148
    a = phrase('C4 - G4 C5 - Eb5 D5 C5 | Ab4 - C5 - Eb5/2 C5 - | B4/2 G4 Ab4 B4 D5 F5 - | Eb5 D5 C5 - G4/2 -/2 | '
               'F4 - C5 F5 - Ab5 G5 F5 | Db5/3 Ab4 F4/2 Ab4/2 | G4 B4 D5 F5 - D5 B4 G4 | Ab4/2 G4/2 - D4 F4 B3')
    b = phrase('G4/3 C5 Eb5/3 G5 | F5/2 D5/2 Bb4/3 F4 | Ab4/3 C5 Eb5/2 Ab5/2 | G5/4 B4/2 D5/2 | '
               'C5/3 F5 Ab5/2 G5 F5 | Eb5/3 G4 C5/2 Eb5/2 | Db5/3 Ab4 F4 Ab4 Db5/2 | D5/2 B4/2 G4/2 -/2')
    if final: return final_laps.museum(bpm, A, a, B, b)
    s = Song(bpm, A + B + C + A + B)
    c = phrase('Bb4 Eb5 G5/2 - G5 F5 Eb5 | D5/3 Bb4 F4/2 Bb4/2 | C5 Eb5 G5/2 C6/3 G5 | Ab5/4 Eb5/2 C5/2 | '
               'Ab4/3 C5 F5/2 C5/2 | Eb5/3 Ab5 G5 Eb5 C5/2 | B4 D5 F5 Ab5 G5/2 F5/2 | D5/2 B4/2 G4/2 -/2')
    s.line(0, a, wood, .49, -.26, .43)
    s.line(0, a, pizz, .51, .23)
    s.line(24, a, clarinet, .38, .14, .38, leg=.65)
    s.line(24, a, wood, .33, -.3, up=12)
    for bar in (8, 32):
        s.line(bar, b, brass, .68, -.16, .36, harm=.58)
        s.line(bar, b, tuba, .44, .22, .3, up=-12)
    s.line(16, c, fiddle, .5, -.13, .32, harm=.48)
    s.line(16, c, chime, .22, .25, .46)
    # A 3+3+2 footprint. Alternating left and right toms grow into the chase.
    for side in (0, 1):
        bars = range(side, 40, 2)
        s.hit(bars, [0, 1.5, 3], lambda: tom(78 + 18 * side), .65, .3 * side - .15, .33)
        s.hit(bars, [.5, 1, 2.5, 3.5], lambda: block(780 + 390 * side), .18, side - .5, .32)
    s.bass(ALL, [(0, 'r', .71), (1, '8', .43), (1.5, 'r', .88), (2.5, '5', .39), (3, 'r', .75)], ebass, .73, 32)
    s.comp(ALL, [.5, 2, 3.5], pizz, .28, .31, 51, .37, .24)
    band = [*range(8, 24), *range(32, 40)]
    kit(s, band, [0, 1.5, 2, 3])
    s.hit(ALL, [1, 3], lambda: snare(168, .12), .32, -.19, .23)
    pick(s, band, '00210032', strings, .25, -.33, 44)
    s.bass(range(32, 40), [(0, 'r', 1.45), (1.5, 'r', 1.4), (3, '5', .9)], synbass, .36, 31)
    roll(s, (3, 7, 15, 23, 31, 39), (176, 154, 138, 98, 118, 78), .51)
    return finish(s, 1.6)


def pirate(final=False):
    """Pirates of the Caribhen. A rolling jig, stomping deck boards and a low horn reply."""
    A = 'Dm C Bb A7 Dm F Gm A7 '
    B = 'F C Dm A7 Bb F Gm A7 '
    C = 'Gm Dm Eb Bb Gm Dm E7 A7 '
    bpm = 143
    a = phrase('D5 A4 D5 E5 F5/2 D5/2 | E5 G5 E5 C5 G4/2 C5/2 | D5 F5 D5 Bb4 F4 Bb4 D5/2 | C#5/3 A4 E4/2 A4/2 | '
               'D5 A4 D5 E5 F5 A5 G5 F5 | A5/3 G5 F5/2 C5/2 | Bb4 D5 G5 A5 Bb5/2 G5/2 | E5 C#5 A4 C#5 E5/2 -/2')
    b = phrase('A4/2 C5/2 F5 G5 A5/2 | G5/3 E5 C5/2 G4/2 | A4 D5 F5 A5 D6/2 C6 Bb5 | A5/3 E5 C#5/2 -/2 | '
               'D5 F5 Bb5/2 A5 G5 F5/2 | C5/2 F5/2 A4/2 C5/2 | D5 Bb4 G4 Bb4 D5 G5 Bb5 G5 | A5/2 E5/2 C#5/2 A4/2')
    if final: return final_laps.pirate(bpm, A, a, B, b)
    s = Song(bpm, A + B + A + C + B, swing=1/6)
    c = phrase('G4/3 D5 Bb4/3 G4 | F4/2 A4/2 D5/4 | G4/3 Bb4 Eb5/2 G5/2 | F5/2 D5/2 Bb4/4 | '
               'G4 Bb4 D5/2 G5/3 F5 | D5/3 A4 F4/2 D4/2 | E4 G#4 B4 D5 E5/2 B4/2 | C#5/2 E5/2 A5/2 -/2')
    s.line(0, a, fiddle, .53, -.16, .29)
    s.line(0, a, reed, .33, .2, up=-12)
    s.line(16, a, whistle, .39, .21)
    s.line(16, a, fiddle, .43, -.16, harm=.43)
    for bar in (8, 32):
        s.line(bar, b, reed, .52, -.18, harm=.55)
        s.line(bar, b, brass, .45, .21, up=-12 if bar == 8 else 0)
    s.line(24, c, brass, .64, -.13, .34, harm=.52)
    s.line(24, c, tuba, .43, .25, up=-12)
    s.bass(ALL, [(0, 'r', .78), (1, '8', .47), (1.5, '5', .28), (2, '5', .81),
                 (3, '3', .52), (3.5, '5', .3)], upright, 1, 33)
    s.comp(ALL, [1, 1.5, 3, (3.5, .64)], guitar, .29, .43, 52, -.48)
    band = [*range(24), *range(28, 40)]
    s.hit(band, [0, 1.5, 2, 3.5], punch, .72)
    s.hit(band, [1, 3], lambda: snare(203, .11), .52, .23, .26)
    s.hit(ALL, [0, 2], lambda: tom(96), .58, -.12, .26)
    s.hit(ALL, [1, 3], clap, .36, -.15, .29)
    # Triplet strums stay straight against the long-short melody.
    for bar in band:
        for beat in range(4):
            for i in (1, 2):
                s.m.add(s.at(bar, beat + i / 3), brush(), .2 if i == 1 else .34, .38, .17)
    pick(s, [*range(8, 16), *range(32, 40)], '02031023', banjo, .33, .42)
    roll(s, (7, 15, 23, 31, 39), (160, 160, 142, 138, 91, 89), .44)
    return finish(s, 1.25)


def ufo(final=False):
    """Unidentified Frying Objects. A gliding saucer trades signals with a square-wave radio."""
    A = 'Em7 Em7 A7 A7 C6 B7 Em7 B7 '
    B = 'C D Em7 G A7 C B7 B7 '
    C = 'Em7 F Em7 F Am7 G F B7 '
    bpm = 132
    a = phrase('B4 E5/2 G5/3 F#5 E5 | B4/3 G4 -/4 | C#5 E5/2 G5/3 E5 C#5 | A4/3 E4 -/4 | '
               'G4 C5/2 E5/2 G5 A5/2 | F#5/3 D#5 B4/2 A4/2 | G4 B4 E5/3 G5/2 - | F#5/2 B4/2 -/4')
    b = phrase('E5/2 C5 G4 - G4 C5 E5 | F#5 A5/2 F#5 - A4 D5/2 | G5/3 E5 B4/2 G4/2 | D5/2 B4/2 G4/2 -/2 | '
               'E5/2 C#5 A4 - A4 C#5 E5 | G5 E5/2 C5 - G4 C5/2 | F#5/3 A5 B5/2 F#5/2 | D#5/2 B4/2 - F#4 A4 B4')
    if final: return final_laps.ufo(bpm, A, a, B, b)
    s = Song(bpm, A + B + A + C + B)
    c = phrase('E4 G4 B4/2 - G4 B4 E5 | F5/3 C5 A4/2 -/2 | B4 G4 E4/2 - G4 B4 E5 | F5/2 A5/2 C6/2 -/2 | '
               'C6/2 A5/2 G5 E5 C5 A4 | B4/2 G4/2 D5/4 | C5 A4 F4 A4 C5/2 F5/2 | D#5/3 B4 F#4/2 -/2')
    for bar in (0, 16):
        glide = theremin([(ns[0] if ns else None, d) for ns, d in seq(a)], s.b, .057)
        s.m.add(s.at(bar, 0), fade(glide, .008, .07), .44, -.14, .42)
        for i in (1, 3, 7):
            answer = '-/4 E5 B5 G5 E5' if i == 1 else '-/4 A5 E5 C#5 A4' if i == 3 else '-/4 B4 F#5 D#5 B4'
            s.line(bar + i, answer, pulse, .34, .4, .27, leg=.45)
    for bar in (8, 32):
        s.line(bar, b, pulse, .38, -.23, leg=.7)
        s.line(bar, b, tine, .36, .25, up=-12)
        s.line(bar, '-/1.5 ' + b, glass, .16, .4, up=12)
    s.line(24, c, organ, .37, -.21, leg=.57)
    s.line(24, c, droplet, .27, .29, up=12)
    band = [*range(24), *range(28, 40)]
    s.bass(ALL, [(0, 'r', .68), (.75, '8', .2), (1.25, '8', .23), (1.5, '5', .31),
                 (2, 'r', .42), (2.5, '8', .29), (3.25, 'r', .24), (3.5, '5', .39)], synbass, .59, 31)
    s.comp(ALL, [(.5, .72), 1.75, 2.75, 3.5], tine, .22, .42, 54, -.44)
    pick(s, [*range(8, 16), *range(28, 40)], '3-1-2-0-4-230-12', pulse, .15, .42, 57)
    kit(s, band, [0, .75, 1.5, 2.5, 3.25], [1, 3])
    s.hit(ALL, [1, 3], clap, .29, .13, .26)
    s.hit(ALL, [.25, .5, 1.75, 2.25, 2.5, 3.75], shaker, .24, -.24)
    s.hit(range(24, 28), [0, 2], kick, .65)
    lift(s, (7, 27, 31))
    return finish(s, 1.23)


def express(final=False):
    """The Midnight Eggspress. Rail joints, harmonica and a two-note train whistle."""
    A = 'Am Am C G Dm Am E7 E7 '
    B = 'C G Am Em F C Dm E7 '
    C = 'Dm G C F Dm Am B7 E7 '
    bpm = 178
    a = phrase('A4 C5 E5/3 C5 A4/2 | E4 A4 C5/2 E5 G5 A5/2 | G5/3 C5 E5 G5 E5 C5 | B4/2 G4/2 D5/2 -/2 | '
               'D5 F5 A5/3 F5 D5/2 | C5 E5 A5/2 G5 E5 C5 A4 | B4/2 E5/2 G#5/2 E5/2 | B4/3 G#4 E4/2 -/2')
    b = phrase('E5 G5 C6/2 B5 G5 E5/2 | D5/2 G4 B4 D5/2 G5/2 | A5 E5 C5/2 E5 G5 A5/2 | B5/4 G5/2 E5/2 | '
               'A5/3 G5 F5 C5 A4 C5 | G4 C5 E5 G5 C6/3 G5 | F5 D5 A4 D5 F5 A5 G5 F5 | E5/2 B4/2 G#4/2 -/2')
    if final: return final_laps.express(bpm, A, a, B, b)
    s = Song(bpm, A + B + C + B + A, swing=.045)
    c = phrase('A4/2 D5/3 F5 E5 D5 | B4/3 G4 D4 G4 B4/2 | G4/2 C5/3 E5 D5 C5 | A4/3 F4 C4 F4 A4/2 | '
               'D5/3 A4 F4 A4 D5 F5 | E5/3 C5 A4/2 E4/2 | F#4 B4 D#5 F#5 A5/2 F#5/2 | G#5/3 E5 B4/2 -/2')
    for bar in (0, 32):
        s.line(bar, a, reed, .48, -.17, .24, harm=.43 if bar else None)
        s.line(bar, a, guitar, .42, .19, up=-12)
    for bar in (8, 24):
        s.line(bar, b, fiddle, .51, .12, harm=.45)
        s.line(bar, '- ' + b, guitar, .27, -.4, up=-12)
    s.line(16, c, banjo, .71, -.22)
    s.line(16, c, brass, .43, .24, up=-12)
    s.bass(ALL, [(0, 'r', .64), (.75, '8', .23), (1, 'r', .58), (1.5, '3', .42),
                 (2, '5', .72), (2.75, '8', .23), (3, '5', .45), (3.5, 'a', .4)], ebass, .77, 32)
    s.comp(ALL, [1, 3], guitar, .31, .62, 53, -.44)
    pick(s, [*range(16), *range(24, 40)], '01203212', banjo, .31, .4, 57)
    kit(s, [*range(16), *range(20, 40)], [0, (.75, .68), 1.5, 2, (2.75, .68), 3.5], gain=.94)
    s.hit(ALL, [0, .25, .75, 2, 2.25, 2.75], brush, .31, -.27)
    s.hit(ALL, [1, 1.25, 1.75, 3, 3.25, 3.75], lambda: snare(192, .052), .2, .33)
    for bar in (0, 7, 23, 39):
        note = 'A4+E5' if bar == 0 else 'E4+B4'
        s.line(bar, f'{note}/3 - {note}/4', whistle, .25, -.36, .75)
    roll(s, (7, 15, 23, 31, 39), (174, 174, 142, 140, 108, 108, 90, 86), .38)
    return finish(s, 1.13)


# Platinum
def orbit(final=False):
    """One Small Flap. Three orbiting bell patterns and a wide, rising synth refrain."""
    A = 'F#m D A E F#m D Bm C#7 '
    B = 'D E A F#m D E Bm C#7 '
    C = 'Bm F#m D A Bm D E C#7 '
    bpm = 146
    a = phrase('C#5/2 F#5/2 A5/3 G#5 | F#5/2 D5 A4 - D5 F#5/2 | E5/2 A5/2 C#6/3 B5 | G#5/3 E5 B4/2 -/2 | '
               'A4 C#5 F#5/3 C#6 A5/2 | F#5/2 A5 D6 C#6 A5 F#5 D5 | B4/2 D5/2 F#5/3 E5 | C#5/4 G#4/2 E#4/2')
    b = phrase('D5/3 F#5 A5/4 | B5/3 A5 G#5/2 E5/2 | C#5 E5 A5/4 B5 C#6 | A5/4 F#5/2 E5/2 | '
               'D5/3 E5 F#5/2 D6/2 | B5/3 A5 E5/2 G#5/2 | F#5 E5 D5/2 B4 D5 F#5/2 | G#5/3 E#5 C#5/2 -/2')
    if final: return final_laps.orbit(bpm, A, a, B, b)
    s = Song(bpm, A + B + C + A + B)
    c = phrase('F#4 B4/3 D5 F#5/3 | C#5/4 A4/3 - | A4 D5/3 F#5 A5/3 | E5/4 C#5/3 - | '
               'D5/2 B4/2 F#5/2 B5/2 | A5/3 F#5 D5/4 | E5/2 B4/2 G#5/2 E5/2 | E#5/2 G#5/2 C#6/2 -/2')
    for bar in (0, 24):
        s.line(bar, a, lead, .38, -.09, .34, up=-12)
        s.line(bar, a, glass, .26, .2, .44)
        s.line(bar, '-/1.5 ' + a, glass, .12, -.51, .44)
    for bar in (8, 32):
        s.line(bar, b, lead, .44, -.13, .27, harm=.42)
        s.line(bar, b, strings, .32, .28, .35, up=-12)
    s.line(16, c, chime, .37, -.15, .55)
    s.line(16, '-/3 ' + c, tine, .26, .36, .42, up=-12)
    s.comp(ALL, [0], strings, .145, 3.85, 51, .09, .41)
    for i, pat in enumerate(('0-2-3-4-', '-2-3-2-1', '0-3-241-')):
        pick(s, range(i, 40, 3), pat, glass, .22, .56 * (i - 1), 67)
    band = [*range(16), *range(22, 40)]
    s.bass(band, [(.5, 'r', .42), (1.5, '8', .42), (2.5, 'r', .4), (3, '5', .32), (3.5, '8', .39)], synbass, .59, 31)
    kit(s, band, [0, 1, 2, 3], gain=.95)
    s.hit(band, [.5, 1.5, 2.5, 3.5], openhat, .23, -.21)
    s.bass(range(16, 22), [(0, 'r', 2.5)], synbass, .39, 31)
    s.hit(range(16, 22), [0, 1.5], kick, .62)
    s.hit(range(16, 22), [2], clap, .44, .28, .58)
    lift(s, (7, 21, 31, 39))
    return finish(s, 1.7)


def fall(final=False):
    """Free-Range Fall. Long airborne phrases over rushing plucked strings."""
    A = 'E B C#m A E B A B '
    B = 'A E B C#m A E F#m B '
    C = 'C#m B A E F#m C#m A B '
    bpm = 166
    a = phrase('B4/2 E5 G#5 B5/4 | F#5/3 D#5 B4/2 D#5/2 | E5 G#5 B5/2 C#6/3 G#5 | A5/4 E5/2 -/2 | '
               'G#5/3 B5 E6/2 B5/2 | D#6/3 B5 F#5/2 D#5/2 | C#5 E5 A5/2 G#5 E5 C#5 A4 | B4/3 D#5 F#5/2 -/2')
    b = phrase('E5/4 C#5/2 A4/2 | B4/2 E5/2 G#5/4 | F#5/2 B5/3 F#5 E5 D#5 | E5/4 C#5/2 B4/2 | '
               'A4/2 C#5/2 E5/2 A5/2 | B5/4 G#5/2 E5/2 | C#5 F#5 A5/2 C#6 A5 F#5 E5 | D#5/3 F#5 B5/4')
    if final: return final_laps.fall(bpm, A, a, B, b)
    s = Song(bpm, A + B + A + C + B)
    c = phrase('G#5/6 E5/2 | F#5/4 D#5/4 | E5/3 C#5 A4/2 C#5/2 | B4/6 -/2 | '
               'C#5/2 F#5/3 A5 G#5 F#5 | E5/2 G#5/2 C#6/2 G#5/2 | A5/2 E5/2 C#5/2 A4/2 | B4 D#5 F#5 B5 D#6/2 -/2')
    s.line(0, a, whistle, .36, -.17, .42)
    s.line(0, a, strings, .36, .2, .41, up=-12)
    s.line(16, a, fiddle, .47, -.18, .38, harm=.46)
    s.line(16, a, guitar, .39, .19, up=-12)
    for bar in (8, 32):
        s.line(bar, b, strings, .54, .16, .38, harm=.54)
        s.line(bar, b, brass, .51, -.17, .34, up=-12)
    s.line(24, c, whistle, .34, .12, .56)
    s.line(24, c, tine, .42, -.33, .35, up=-12)
    s.line(32, b, whistle, .24, -.28, .32)
    s.comp(ALL, [0], strings, .145, 3.72, 54, -.26, .34)
    pick(s, ALL, '02132432', guitar, .48, .38, 53)
    pick(s, [*range(8, 24), *range(32, 40)], '-2-3-2-1-0-1-2-4', pizz, .28, -.47, 57)
    band = [*range(24), *range(28, 40)]
    s.bass(band, [(0, 'r', 1.2), (1.5, '5', .42), (2, '8', .71), (3, 'r', .81)], ebass, .84, 34)
    kit(s, band, [0, 1.5, 2, (2.75, .6), 3.5], gain=.93)
    s.hit(band, [0, 1.5, 3], lambda: tom(106), .43, .16, .28)
    s.hit(band, [(i / 4, (.67, .31, 1, .48)[i % 4]) for i in range(16)], shaker, .26, -.28)
    for bar in (7, 15, 27, 31, 39):
        s.m.add(s.at(bar, 0), riser(4 * s.b), .38, -.2, .37)
    roll(s, (7, 15, 23, 31, 39), (126, 158, 180, 218, 165, 103))
    return finish(s, 1.66)


def reef(final=False):
    """Clucklantis. Steel pans over a tidal bass line, with submerged echoes in the ruins."""
    A = 'Gm7 Eb6 Bb F Dm7 Eb6 Cm7 D7 '
    B = 'Eb6 F Bb Gm7 Cm7 F Bb D7 '
    C = 'Cm7 Gm7 Ab Eb6 Cm7 Gm7 A7 D7 '
    bpm = 136
    a = phrase('D5 - G5/2 Bb5 A5 G5 D5 | Eb5/3 Bb4 - G4 Bb4 D5 | F5 D5 - Bb4 D5/2 F5/2 | A5/2 G5 F5 C5/3 - | '
               'A4 C5 D5/2 - F5 A5 C6 | Bb5/3 G5 Eb5/2 D5 Bb4 | C5 Eb5 - G5 Bb5/2 G5/2 | A5/2 F#5/2 D5/2 -/2')
    b = phrase('G4 Bb4 Eb5/3 G5 F5 Eb5 | C5/2 A4 C5 F5/3 - | D5 F5 - Bb5 A5 F5 D5/2 | G5/3 D5 Bb4/2 G4/2 | '
               'C5/3 Eb5 G5/2 Bb5/2 | A5/3 F5 C5 A4 C5/2 | D5 Bb4 - F4 Bb4/2 F5/2 | F#5/3 D5 A4/2 -/2')
    if final: return final_laps.reef(bpm, A, a, B, b)
    s = Song(bpm, A + B + C + A + B, swing=.034)
    c = phrase('G4/3 Eb5 D5/2 C5/2 | Bb4/4 D5/2 G5/2 | Ab5/3 Eb5 C5/4 | Bb4/2 G4/2 Eb4/4 | '
               'G4/2 C5/2 Eb5/3 G5 | D5/4 Bb4/2 G4/2 | A4 C#5 E5/3 G5 E5 C#5 | D5/4 F#5/2 A5/2')
    for bar in (0, 24):
        s.line(bar, a, pan_drum, .58, -.18, .38)
        s.line(bar, '-/1.5 ' + a, droplet, .15, .47, .37, up=12)
    for bar in (8, 32):
        s.line(bar, b, clarinet, .35, -.22, .38, leg=.81)
        s.line(bar, b, pan_drum, .42, .21, .31, harm=.41 if bar == 32 else None)
    s.line(16, c, vibes, .29, -.19, .61)
    s.line(16, c, strings, .39, .18, .51, up=-12)
    s.comp(range(16, 24), [0], strings, .17, 3.66, 54, -.31, .41)
    band = [*range(16), *range(22, 40)]
    s.bass(ALL, [(0, 'r', .68), (.75, '5', .45), (1.5, '8', .8), (2.75, '5', .47), (3.5, 'r', .4)], ebass, .84, 32)
    s.comp(band, [.5, (1.5, .65), 2.5, 3.5], guitar, .25, .34, 52, -.45)
    pick(s, ALL, '0--2-314', tine, .29, .45, 57)
    s.hit(ALL, [0, 1.5, 3], punch, .68)
    s.hit(band, [1, 3], lambda: snare(222, .095), .4, .12, .2)
    s.hit(band, [(.75, .7), 2, 3.5], lambda: tom(176), .35, -.24, .24)
    s.hit(band, [1.25, 2.75, 3.75], lambda: block(645), .16, .31, .26)
    s.hit(ALL, [(i / 4, (.61, .33, 1, .47)[i % 4]) for i in range(16)], shaker, .25, -.23)
    s.hit(range(8, 40, 2), [0, 1.5, 3], cowbell, .16, .33)
    roll(s, (7, 15, 21, 31, 39), (107, 149, 184, 251))
    return finish(s, 1.72)


def multibawk(final=False):
    """Multibawk! A pinball table duet. One flipper serves, the other plays it back."""
    A = 'Am F G E7 Am C F E7 '
    B = 'F G Em Am Dm G C E7 '
    C = 'Dm Am B7 E7 Dm F G E7 '
    bpm = 182
    a = phrase('A4 E5 A5 - E5 C5 E5 - | F4 C5 A5 - G5 F5 C5 - | G4 D5 G5 - D5 B4 D5 - | E4 B4 G#5/2 E5/2 -/2 | '
               'A4 E5 A5 - C6 B5 A5 E5 | G4 C5 G5 - B5 G5 E5 C5 | F4 C5 A5 G5 F5 C5 A4 C5 | B4 G#4 E4/2 - G#4 B4 E5')
    b = phrase('C5/2 F5/3 A5 G5 F5 | D5/2 G5/3 B5 A5 G5 | E5/2 B4 G4 B4/2 D5 E5 | A5/3 C6 E5/2 C5/2 | '
               'F5/2 A5/2 D6 C6 A5 F5 | G5 B5 D6/2 G5/2 D5/2 | E5 G5 C6/2 G5 E5 C5 G4 | G#4/2 B4/2 E5/2 -/2')
    if final: return final_laps.multibawk(bpm, A, a, B, b)
    s = Song(bpm, A + B + A + C + B)
    c = phrase('D5 A5 F5 A5 D5 A5 F5 A5 | C5 A5 E5 A5 C5 A5 E5 A5 | B4 F#5 D#5 F#5 B4 F#5 D#5 F#5 | E5/2 B5/2 G#5/2 -/2 | '
               'D5 F5 A5 D6 A5 F5 D5 A4 | C5 F5 A5 C6 A5 F5 C5 A4 | B4 D5 G5 B5 G5 D5 B4 D5 | E5/2 G#5/2 B5/2 E6/2')
    for bar in (0, 16):
        for i, line in enumerate(a.split('|')):
            side = .36 if i % 2 else -.36
            s.line(bar + i, line, pulse, .51, side, leg=.62)
            s.line(bar + i, line, organ, .25, -side, up=-12, leg=.52)
    for bar in (8, 32):
        s.line(bar, b, lead, .46, -.13, harm=.5 if bar == 32 else None)
        s.line(bar, b, glass, .23, .32)
    s.line(24, c, pulse, .38, -.16, leg=.42)
    s.line(24, '- ' + c, wood, .26, .3, up=12)
    s.bass(ALL, [(i / 2, ('r', '8', '5', 'r')[i % 4], .39) for i in range(8)], synbass, .54, 33)
    pick(s, [*range(8, 16), *range(32, 40)], '01234321', pulse, .21, .45, 55)
    s.comp([*range(24), *range(32, 40)], [.75, 1.5, 2.75, 3.5], brass, .23, .29, 55, -.37, strum=.002)
    kit(s, [*range(24), *range(28, 40)], [0, 1, 2, 3])
    s.hit(range(24, 28), [0, 1.5, 3], punch, .69)
    s.hit(ALL, [.5, 1.5, 2.5, 3.5], openhat, .24, -.22)
    for bar in range(3, 40, 4):
        s.hit([bar], [2.5, 3.5], lambda: clink(1630), .32, .42)
        s.hit([bar], [2, 3], lambda: clink(1080), .31, -.42)
    lift(s, (7, 15, 23, 31, 39))
    return finish(s, .69)


COURSES = {fn.__name__: fn for fn in (golf, wash, snow, park, museum, pirate, ufo, express, orbit, fall, reef, multibawk)}
