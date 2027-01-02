"""Timing, section transitions and mix settings shared by the race scores."""
from synth import SR, crack, crash, hat, punch, riser, seq, snare, tom


def phrase(notes):
    """Check rests and pickups at each barline, before making the audio."""
    for bar in notes.split('|'):
        if sum(d for _, d in seq(bar)) != 4:
            raise ValueError(f'Expected four beats in {bar!r}')
    return notes


def finish(s, room=1., drive=1.44, level=.78):
    return s.m.done(room, .39, drive=drive, level=level), s.m.n / SR


def kit(s, bars, kicks, back=(1, 3), gain=1., cymbal=hat):
    """Common drum sounds. The kick pattern, backbeat and breaks follow each score."""
    s.hit(bars, kicks, punch, .76 * gain, send=.02, hum=.001)
    s.hit(bars, back, crack, .47 * gain, -.06, .14, hum=.001)
    s.hit(bars, [(i / 2, 1 if i % 2 else .5) for i in range(8)], cymbal, .2 * gain, .28)


def roll(s, bars, drums=(195, 154, 128, 98), gain=.42):
    for bar in bars:
        for i, f in enumerate(drums):
            s.m.add(s.at(bar, 2 + 2 * i / len(drums)), tom(f), gain, -.45 + i / len(drums), .19)
        s.hit([(bar + 1) % s.bars], [0], crash, .24, -.33, .21)


def lift(s, bars):
    for b in bars:
        s.m.add(s.at(b, 0), riser(round(s.b * 4, 4)), .33, .1, .28)
        for i in range(8):
            s.m.add(s.at(b, 2 + i / 4), snare(210 + 6 * i, .09), .11 + i * .045, .1, .15)
