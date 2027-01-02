"""The menus share a 108 bpm pulse. Each part can enter mid-bar."""
from song import Song, pick
from synth import (SR, banjo, block, brass, brush, clap, clarinet, ebass,
                   fiddle, guitar, hat, kick, mallet, organ, pizz, reed,
                   shaker, snare, synbass, tom, tuba, upright, whistle, chime, tine, vibes, wood)

BPM = 108
ALL, SECOND = range(16), range(8, 16)


def finish(s, level=.87, room=1.05):
    return s.m.done(room, .42, level=level), s.m.n / SR


def players():
    # A rallying call from opposite sides of the couch. One, two, three, four!
    s = Song(BPM, 'Em Em7 G D C Am B7 Em | G C G D Em Am D7 G/B7', swing=.075)
    a = 'B4 - E5 - - B4 G4 - | - E4 G4 B4 D5/2 B4 - | D5 - G5 - - B4 D5 - | A4/3 F#4 A4 -/3'
    b = 'G4 C5 - E5 - C5 A4 - | E4 - A4 C5 -/2 E5 - | F#5/2 - D#5 B4 - A4 - | G4/3 B4 E5 -/3'
    c = 'B4/2 D5 - G5 D5 B4 - | C5 - E5 - G5/2 E5 - | - D5 B4 A4 B4 - G4 - | A4/3 D5 - A4 D5 -'
    d = 'E5 - B4 G4 B4/2 - E5 | C5/2 A4 - E4 A4 C5 - | A4 D5 - F#5 - E5 C5 - | B4/2 G4 - F#4 A4 B4 -'
    for bar, part in enumerate((a, b, c, d)):
        s.line(bar * 4, part, wood, .48, -.27)
        s.line(bar * 4, part, pizz if bar < 2 else brass, .34, .3, up=-12, leg=.68)
    s.bass(ALL, [(0, 'r', .8), (1.5, '5', .35), (2, '8', .5), (3, '5', .35)], tuba, .55)
    s.comp(ALL, [.5, (1, .6), 2.5, 3.5], guitar, .19, .23, 52, .32)
    s.hit(ALL, [0, 2], kick, .46)
    s.hit(ALL, [1, 3], clap, .34, .08, .27)
    for i in range(4):
        s.hit(range(i, 16, 4), range(i + 1), lambda: block(690 + 85 * i), .11, (i - 1.5) * .28)
    s.hit(SECOND, [.5, 1.5, 2.5, 3.5], shaker, .25, -.42)
    return finish(s)


def roster():
    # A strutting, swung bass walk. The clarinet and banjo trade little boasts.
    s = Song(BPM, 'Em7 A7 G D7 Em7 C6 B7 Em7 | C6 G6 D7 Em7 Am7 G6 B7 Em7/B7', swing=.13)
    a = 'G4 B4 - B4 D5/2 E5 - | C#5 - A4/2 - E4 F#4 A4 | B4/3 D5 - B4 G4 - | F#4 A4 C5 - A4/2 -/2'
    b = '- G4 B4 D5 E5/2 D5 - | C5 E5 - G5 E5/2 C5 - | B4 A4 F#4 - D#4/2 F#4 - | E4/3 - B3 D4 E4 -'
    c = 'E5/2 C5 - A4 G4 E4 - | D4 G4 B4 - E5/2 D5 - | C5/2 - A4 F#4 D4 F#4 - | G4 B4 - D5 B4/3 -'
    d = 'A4 - E5/2 C5 - A4 C5 | B4 D5 - E5 D5 B4 G4 - | F#4/2 A4 - B4 D#5 F#5 - | E5/3 B4 A4 F#4 D#4 -'
    for bar, part in enumerate((a, b, c, d)):
        s.line(bar * 4, part, clarinet if bar % 2 == 0 else banjo, .35 if bar % 2 == 0 else .62, (-1)**bar * .18, leg=.7)
    s.line(8, c, wood, .21, .35, up=12)
    s.line(12, d, clarinet, .25, -.2, up=-12, leg=.74)
    s.bass(ALL, [(0, 'r', .9), (1, '3', .7), (2, '5', .8), (3, 'a', .6)], upright, .74, 35)
    s.comp(ALL, [1, (2.5, .5), 3], reed, .155, .22, 53, .36)
    s.hit(ALL, [0, (2, .7)], kick, .38)
    s.hit(ALL, [1, (1.5, .48), 3, (3.5, .6)], brush, .39, -.32)
    s.hit([3, 7, 11, 15], [2.5, 3, 3.5], lambda: snare(235, .07), .21, .22)
    return finish(s)


def cup():
    # The cup parade, with a marching snare and answering horn section.
    s = Song(BPM, 'G Em G D Em C D7 G | C G D Em C G A7 D7')
    a = 'D4/3 G4 B4/2 D5/2 | E5/4 B4/2 - G4 | D5/3 B4 G4/2 B4/2 | A4/5 - A4 D5'
    b = 'B4/3 G4 E4/2 G4/2 | C5/2 E5/2 G5/3 E5 | F#5/2 A4/2 D5 C5 A4 F#4 | G4/6 -/2'
    c = 'G4 C5 E5/4 D5 C5 | B4/3 G4 D5/4 | A4 D5 F#5/4 E5 D5 | G5/4 E5/2 -/2'
    d = 'E5/2 C5 G4 G5/3 E5 | D5/2 B4 G4 B4/4 | C#5/3 A4 E5/2 G5/2 | F#5/4 D5/2 C5 A4'
    s.line(0, a + ' | ' + b, brass, .55, -.2, .35, harm=.6)
    s.line(8, c + ' | ' + d, fiddle, .38, .13, .31)
    s.line(8, c + ' | ' + d, brass, .42, -.23, .34, up=-12, harm=.45)
    s.comp(ALL, [1, 3], brass, .2, .53, 48, .38)
    s.bass(ALL, [(0, 'r', 1.35), (2, '5', .85), (3.5, 'l', .42)], tuba, .64)
    s.hit(ALL, [0, 2, (2.75, .5)], kick, .53)
    s.hit(ALL, [(.75, .4), 1, (1.5, .42), (2.5, .32), 3, (3.75, .35)], lambda: snare(218, .09), .36, -.31, .25)
    s.hit([3, 7, 11, 15], [2 + i / 4 for i in range(8)], lambda: snare(240, .08), .2, .28)
    pick(s, SECOND, '0-123-21', guitar, .24, .38)
    return finish(s, room=1.4)


def course():
    # A road-trip reel, double-time picking under the long fiddle notes.
    s = Song(BPM, 'G C G D G C D7 G | Em C G D Em C D7 G/D')
    a = 'B4/2 A4 G4 D5/3 B4 | C5 E5 G5/3 E5 D5 C5 | B4/2 G4 A4 B4 D5 B4 G4 | A4/4 - D4 F#4 A4'
    b = 'G4/3 B4 D5/2 G5/2 | E5/3 D5 C5/2 A4 G4 | F#4 A4 D5/2 C5 A4 F#4 D4 | G4/5 D4 G4 A4'
    c = 'B4 E5 G5/2 E5 D5 B4/2 | G4 C5 E5/2 G5/2 E5 C5 | D5/3 G5 B4/2 G4 B4 | A4/2 D5/2 F#4/2 A4/2'
    d = 'G4 B4 E5/3 F#5 G5 B5 | G5/3 E5 D5 C5 A4 G4 | A4 F#4 D4/2 F#4 A4 C5 D5 | B4/2 G4/2 A4/3 D4'
    s.line(0, a + ' | ' + b, fiddle, .42, -.15, .23)
    s.line(8, c + ' | ' + d, reed, .32, -.21, .22, harm=.42)
    s.line(12, d, fiddle, .25, .15)
    pick(s, ALL, '0213201201230212', banjo, .29, .37)
    s.bass(ALL, [(0, 'r', .8), (1.5, '5', .4), (2, 'r', .65), (3, '3', .5)], ebass, .58, 33)
    s.comp(ALL, [.5, 1.5, 2.5, 3.5], guitar, .19, .27, 51, -.4)
    s.hit(ALL, [0, 1.5, 2.5], kick, .53)
    s.hit(ALL, [1, 3], snare, .3, -.18, .19)
    s.hit(ALL, [(i / 4, (.6, .25, 1, .32)[i % 4]) for i in range(16)], shaker, .24, .22)
    return finish(s)


def trial():
    # Stopwatch ticks alternate in stereo over a motoric bass. A high, delayed
    # answer follows the lead like a time trial ghost.
    s = Song(BPM, 'Em Em G D Em C B7 Em | C G D Em Am Em B7 B7')
    theme = ('E5/3 - B4 - D5 E5 | G5/2 F#5 E5 -/2 B4 - | D5/3 - G4 - A4 B4 | F#4/4 -/2 A4 D5 | '
             'B4/2 E5 - G5/2 F#5 E5 | C5/3 - G4/2 A4 C5 | D#5/2 B4 - F#5/2 A5 F#5 | E5/4 -/4')
    bridge = ('- G4 C5 D5 E5/3 - | - G4 B4 D5 G5/3 - | - A4 D5 E5 F#5/3 - | G5/2 E5/3 - B4 - | '
              'C5/2 - E5 A5/2 E5 - | B4/2 - D5 G5/2 E5 - | F#5 D#5 B4/2 A4/3 - | B4/3 - D#5/2 -/2')
    for i, line in enumerate((theme, bridge)):
        s.line(8 * i, line, organ, .32, -.16, leg=.67)
        s.line(8 * i, '-/1.5 ' + line, chime, .13, .4, .34, up=12)
    pick(s, ALL, '0-2-310-2-1-3201', tine, .26, .25, 54)
    s.bass(ALL, [(i / 2, '8' if i % 2 else 'r', .33) for i in range(8)], synbass, .38, 32)
    s.hit(ALL, [0, 1, 2, 3], kick, .6)
    s.hit(ALL, [.5, 1.5, 2.5, 3.5], hat, .24, .26)
    s.hit(ALL, [0, 2], lambda: block(1260), .09, -.42)
    s.hit(ALL, [1, 3], lambda: block(960), .13, .42)
    s.hit(SECOND, [1, 3], clap, .23)
    return finish(s)


def help():
    # Paired footsteps, short phrases, and space to read between them.
    s = Song(BPM, 'Em7 Am7 G D7 Em7 C6 D7 G | C6 G D Em7 Am7 G D7 B7', swing=.08)
    a = 'E4 G4 B4 - G4/2 -/2 | A4 C5 E5 - C5/2 -/2 | B4 A4 G4/2 - D4 E4 G4 | A4/3 -/5'
    b = 'B4 G4 E4 - B3/2 -/2 | C4 E4 G4 - C5/2 -/2 | A4 B4 C5/2 - F#4 A4 C5 | B4/2 G4/2 -/4'
    c = 'G4 - E5/2 - D5 C5 A4 | B4 - D5/2 -/4 | F#4 - A4/2 - B4 A4 F#4 | G4 - B4/2 -/4'
    d = '- E4 A4 B4 C5/2 - A4 | - D4 G4 A4 B4/2 - G4 | A4/3 C5 A4/2 F#4/2 | D#4/3 - B3/2 -/2'
    s.line(0, a + ' | ' + b, pizz, .48, -.22)
    s.line(0, a + ' | ' + b, wood, .21, .25, up=12)
    s.line(8, c + ' | ' + d, clarinet, .21, -.22, leg=.68)
    s.bass(ALL, [(0, 'r', .88), (2, '5', .65)], upright, .62)
    s.comp(ALL, [1, (3, .8)], guitar, .23, .42, 50, .35)
    pick(s, SECOND, '--12--21', pizz, .24, .31)
    s.hit(ALL, [0, 2], lambda: block(500), .12, -.33)
    s.hit(ALL, [.5, (2.5, .8)], lambda: block(660), .08, .33)
    s.hit(ALL, [1, 3], brush, .36)
    return finish(s, .78)


def settings():
    # A little lounge trio. Brush swishes and soft chords leave room for the
    # player to hear the effect samples while setting the two levels.
    s = Song(BPM, 'Em7 Am7 G6 D7 Em7 C6 B7 Em7 | C6 G6 Am7 Em7 C6 Bm7 Am7 B7', swing=.1)
    a = '-/2 G4/3 B4 D5/2 | C5/4 -/4 | -/2 B4/3 D5 E5/2 | A4/4 -/4'
    b = '- B4 D5 E5 G5/3 E5 | D5/2 C5/3 -/3 | A4/3 F#4 D#4/3 B3 | E4/4 -/4'
    c = 'E4/3 G4 A4/2 - C5 | B4/3 - D4/2 -/2 | E4/3 A4 C5/2 - E5 | D5/3 - B4/2 -/2'
    d = 'G4/2 - E4 A4/4 | F#4/2 - D4 B3/4 | C4/3 E4 G4/2 A4/2 | F#4/3 D#4 -/4'
    s.line(0, a + ' | ' + b, vibes, .19, .19, .32)
    s.line(8, c + ' | ' + d, tine, .29, .2, .32)
    s.comp(ALL, [(.5, .85), (1.75, .56), (3, .7)], tine, .22, .78, 50, -.31, .22)
    s.bass(ALL, [(0, 'r', .9), (2.5, '5', .6)], upright, .51, 33)
    s.bass(range(1, 16, 2), [(3.5, 'a', .38)], upright, .33, 33)
    s.hit(ALL, [(0, .56), 1, (2.5, .6), 3], brush, .32, .16)
    s.hit(ALL, [0, (2, .6)], kick, .28)
    return finish(s, .8, 1.35)


def controls():
    # Neat, interlocking key taps with an offbeat electric bass.
    s = Song(BPM, 'Em7 Am7 G6 D7 Em7 C6 B7 Em7 | C6 G6 Am7 Em7 C6 Bm7 Am7 B7')
    a = 'E4 - B4 - G4 B4 - D5 | C5 - - E5 - C5 A4 - | D4 - B4 - G4 B4 - D5 | A4 - - D5 - A4 F#4 -'
    b = 'E4 G4 - B4 D5 - - E5 | C5 G4 - E4 A4 - G4 - | F#4 - D#4 - B3 D#4 F#4 - | E4 -/2 G4 -/2 B4 -'
    c = '- E5 - C5 - G4 E4 - | - D5 - B4 - G4 D4 - | - C5 - A4 - E4 C4 - | - B4 D5 B4 - G4 E4 -'
    d = 'C5 - E5 - G4 E4 - G4 | B4 - D5 - F#4 D4 - F#4 | A4 - C5 - E4 G4 - A4 | B4 - A4 F#4 - D#4 B3 -'
    s.line(0, a + ' | ' + b, tine, .36, -.18, leg=.44)
    s.line(8, c + ' | ' + d, wood, .34, .21)
    pick(s, ALL, '-1-202-1', guitar, .24, -.36, 53)
    s.comp(SECOND, [.75, 2.75], tine, .14, .4, 53, .28)
    s.bass(ALL, [(0, 'r', .6), (1.5, '8', .35), (2.75, '5', .45), (3.5, 'r', .3)], ebass, .45, 34)
    s.hit(ALL, [0, 1.5, 2.75], kick, .36)
    s.hit(ALL, [1, 3], lambda: snare(260, .045), .21, .1)
    s.hit(ALL, [.5, 1.5, (1.75, .5), 2.5, 3.5], lambda: hat(.016), .21, .32)
    return finish(s, .8, .78)


def pause():
    # Half-time, rocking back and forth with no snare or count-in.
    s = Song(BPM, 'Em7 Am7 G6 D Em7 C6 Bm7 Em7 | C6 G6 Am7 Em7 C6 Bm7 Am7 B7')
    a = 'B4/6 -/2 | -/2 A4/2 C5/4 | G4/6 -/2 | -/4 F#4/2 A4/2'
    b = 'E4/4 -/2 G4/2 | A4/4 -/2 E4/2 | D4/6 -/2 | B3/4 -/4'
    c = '-/2 E5/2 G5/4 | -/4 D5/4 | -/2 C5/2 E5/4 | -/4 B4/4'
    d = 'A4/4 G4/4 | F#4/4 -/2 D4/2 | E4/4 A4/4 | F#4/4 D#4/2 -/2'
    s.line(0, a + ' | ' + b, chime, .19, -.14, .46)
    s.line(8, c + ' | ' + d, vibes, .14, .21, .48)
    pick(s, ALL, '0-1--2-1', guitar, .25, .27, 47)
    s.comp(ALL, [0, (2.5, .55)], tine, .15, 1.85, 51, -.34, .33, .045)
    s.bass(ALL, [(0, 'r', 1.6), (2.5, '5', 1.)], ebass, .34, 34)
    s.hit(ALL, [2, (3.5, .5)], shaker, .18, -.25)
    return finish(s, .67, 1.65)


def results():
    # Leave the first two bars to the finish jingle. Then settle into a
    # laid-back shuffle while the player reads the times.
    s = Song(BPM, 'C6 C6 F6 G7 Em7 A7 Dm7 G7 | F6 G7 Em7 Am7 Dm7 G7 C6 G7', swing=.11)
    a = 'A4/2 C5 - F5/2 E5 C5 | B4/3 A4 G4/2 -/2 | G4 B4 D5/2 E5/3 B4 | C#5/3 B4 A4/2 E4 -'
    b = 'F4/2 A4 C5 D5/3 C5 | B4/2 A4 - G4/2 -/2'
    c = 'C5/3 A4 F4 A4 C5 - | D5/3 B4 G4 B4 D5 - | E5 D5 B4/2 - G4 A4 B4 | C5/3 E5 A4/2 -/2'
    d = 'A4 F4 D4/2 F4/2 A4/2 | B4/2 D5/3 B4 A4 G4 | E4/3 G4 A4/2 C5/2 | B4/3 G4 -/4'
    s.line(2, a + ' | ' + b, tine, .36, .16, .26)
    s.line(8, c + ' | ' + d, clarinet, .26, -.16, .23, leg=.8)
    s.line(12, d, vibes, .11, .26, up=12)
    s.bass(ALL, [(0, 'r', .83), (2, '5', .7), (3.5, 'a', .4)], upright, .66, 34)
    s.comp(ALL, [.5, (1.5, .52), 3], guitar, .2, .52, 51, -.36)
    s.comp(SECOND, [0, (2.5, .58)], tine, .13, 1.3, 54, .32)
    s.hit(ALL, [0, (2.5, .75)], kick, .36)
    s.hit(ALL, [1, (1.5, .4), 3, (3.5, .6)], brush, .38, .16)
    return finish(s, .83)


def standings():
    # An ascending sports bulletin, punctuated by timpani and brass stabs.
    s = Song(BPM, 'C C F G Em Am Dm G | F G Em Am Dm G C G7')
    a = 'C4 E4 G4/2 C5/3 G4 | E4 G4 C5/2 E5/3 - | F4 A4 C5/2 F5/3 C5 | G4 B4 D5/2 G5/3 -'
    b = 'G5/2 E5 D5 B4/3 G4 | E5/2 C5 B4 A4/3 E4 | F4 A4 D5/2 F5/2 D5/2 | B4/4 G4/2 -/2'
    c = 'C5/3 A4 C5/2 F5/2 | B4/3 G4 B4/2 D5/2 | G4/3 B4 E5/2 G5/2 | E5/3 C5 A4/2 -/2'
    d = 'F4/2 D5/2 A4/2 F5/2 | G4/2 D5/2 B4/2 G5/2 | E5/4 C5/2 G4/2 | D5/3 C5 B4/2 -/2'
    s.line(0, a + ' | ' + b, organ, .31, .19, leg=.74)
    s.line(8, c + ' | ' + d, brass, .43, -.15, .32, harm=.47)
    s.comp(range(8), [1.5, 3.5], brass, .22, .32, 51, -.32)
    pick(s, SECOND, '01213212', tine, .27, .34)
    s.bass(ALL, [(0, 'r', .72), (.75, 'r', .22), (1.5, '5', .45), (2, '8', .68), (3, '5', .64)], ebass, .51, 34)
    s.hit(ALL, [0, 1.5, 2], kick, .5)
    s.hit(ALL, [1, 3], lambda: snare(205, .09), .27, .12, .23)
    s.hit(ALL, [.5, 1.5, 2.5, 3.5], hat, .18, -.3)
    for i, f in enumerate((165, 145, 110, 90)):
        s.hit([3, 7, 11, 15], [2.5 + .375 * i], lambda: tom(f), .34, .33 - .21 * i, .31)
    return finish(s, .84)


def podium():
    # A victory lap in C. High whistles and a low brass choir over a dance
    # rhythm, with the glockenspiel joining in for the last eight bars.
    s = Song(BPM, 'C C F G7 C Am Dm G7 | F G Em Am F G7 C G7')
    a = 'E5/2 G5 C6 -/2 B5 G5 | E5/2 C5 G4 C5/3 - | A4 C5 F5/3 E5 D5 C5 | D5/4 G5/2 -/2'
    b = 'G5/2 E5 C5 - G4 B4 C5 | A5/3 G5 E5/2 C5/2 | F5 E5 D5/2 A4/2 F4/2 | G4 B4 D5 F5 G5/3 -'
    c = 'A5/3 G5 F5/2 C5/2 | B4 D5 G5/2 - F5 D5 B4 | G4 B4 E5/2 G5/2 B5/2 | C6/4 A5/2 -/2'
    d = 'A5 G5 F5/2 A4 C5 F5/2 | G5 F5 D5/2 B4 D5 G5/2 | E5/3 G5 C6/4 | B5/2 G5/2 D5/3 -'
    s.line(0, a + ' | ' + b, whistle, .29, .16, .37)
    s.line(0, a + ' | ' + b, brass, .34, -.2, .32, up=-12, harm=.57)
    s.line(8, c + ' | ' + d, brass, .5, -.16, .37, up=-12, harm=.6)
    s.line(8, c + ' | ' + d, lambda n, d: mallet(n, 0, 'glock'), .17, .31, .35)
    s.comp(ALL, [.5, 1.5, (2.5, .7), 3.5], reed, .13, .28, 51, .36)
    s.bass(ALL, [(0, 'r', .75), (1.5, '5', .45), (2, '8', .7), (3.5, 'a', .36)], tuba, .65, 35)
    s.hit(ALL, [0, 1, 2, 3], kick, .47)
    s.hit(ALL, [1, 3], clap, .32, .16, .3)
    s.hit(ALL, [(i / 4, [.6, .28, 1, .4][i % 4]) for i in range(16)], shaker, .28, -.31)
    s.hit([3, 7, 11, 15], [2.5, 3, 3.5, 3.75], snare, .22)
    return finish(s, room=1.45)


MENUS = {fn.__name__: fn for fn in (players, roster, cup, course, trial, help, settings, controls,
                                    pause, results, standings, podium)}
