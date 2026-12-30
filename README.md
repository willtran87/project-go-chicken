# Go Chicken!

Eight birds, four circuits, no karts. A 3D arcade racer for one to four players on one screen. It runs in any browser with WebGL 2 and needs no server.

**[Play it in your browser](https://willtran87.github.io/project-go-chicken/)**

![The title screen: Go Chicken! in big red and orange letters over a stadium at sunset](docs/screenshots/title.webp)

## The circuits

| | |
|---|---|
| ![A chicken sliding past a cow on a dirt farm track](docs/screenshots/sunrise-acres.webp) | ![A chicken sliding across a checked tablecloth in a giant kitchen](docs/screenshots/breakfast-rush.webp) |
| **Sunrise Acres.** Mind the windmill. | **Breakfast Rush.** You are not on the menu. |
| ![A chick sliding through a glowing mushroom forest at night](docs/screenshots/foxwood-hollow.webp) | ![A pack of chickens racing round a packed stadium at sunset](docs/screenshots/cluckosseum.webp) |
| **Foxwood Hollow.** The house has legs. | **The Cluckosseum.** Ten thousand fans, no handrails. |

## Ways to play

- **Golden Egg Cup:** four races, one Golden Egg.
- **Single race:** pick a course and run.
- **Time trial:** just you and your ghost.

Rivals come in three speeds: Chick (a gentle trot), Hen (proper racing) and Rooster (fast and unforgiving). Up to four people can share a screen.

| | |
|---|---|
| ![Four-player split screen in the stadium](docs/screenshots/four-players.webp) | ![The bird selection screen, showing stats for Ace](docs/screenshots/pick-your-bird.webp) |

## Controls

| | Keyboard | Two on one keyboard | Gamepad |
|---|---|---|---|
| Run, brake | W S or up, down | same, split | A or right trigger, B or left trigger |
| Steer | A D or left, right | same, split | Left stick or d-pad |
| Hop, slide, flap | Space or Shift | Space / right Shift | X or right bumper |
| Use item | E or Enter | E / Enter | Y |
| Signature move | R | R / M | Left bumper |
| Look and throw behind | Q | Q / comma | Click a stick |
| Pause | Esc | Esc | Start |

Three and four players need gamepads: at most two people share the keyboard. Phones and tablets run by themselves; drag on the left to steer.

These are the usual controls. To change them, choose Settings, then Controls, from the title screen or while paused. Each of the four players has their own gamepad buttons, players 1 and 2 have their own halves of the keyboard, and player 1 also has a separate set of keys for playing alone. Choices are saved in the browser. Esc and Start always pause.

- **Slide:** hop while turning and keep holding. Sparks go blue, orange, then pink. Let go for a boost, bigger for each colour. Steer against the slide to hold a wider line.
- **Flap:** hold hop in the air to glide.
- **Trick:** tap hop as you leave a ramp.
- **Slipstream:** run close behind another bird.
- **Flying start:** press run just before GO. Too early and you will fluster.

## Signature moves

Every bird has a move of its own, paid for in corn. The corn counter glows when you have enough. Corn also makes you faster while you hold it, so spending it is a choice. Rivals use their moves too. Time trials have none, to keep the times fair. Scorch's top speed is also a touch lower in races than against the clock.

| Bird | Move | What it does | Corn |
|---|---|---|---|
| Ace | Early Bird | A short burst of speed, a little weaker than a hot pepper | 3 |
| Marigold | Hard Corner | Used in a slide, the sparks jump up one colour and the boost is longer and stronger | 2 |
| Scorch | Dragon Breath | Roasts birds just ahead and burns up any eggs in the way | 5 |
| Pip | Too Small to Hit | Birds, eggs and hazards all miss for 3 seconds | 2 |
| Disco | Mirror Ball | Slows everyone close behind for a second and a half | 4 |
| Big Bertha | Right of Way | For 2.5 seconds she shoves birds aside and cannot be knocked over | 4 |
| Cotton | Fluff Up | A high leap and a long, fast glide over whatever is in the way | 2 |
| Mr. Squeaks | Boing | For 3 seconds, the next hit springs him forward instead of knocking him over | 4 |

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm install
npm run dev        # http://localhost:5190
```

`npm run build` writes a static site to `dist/`. It uses relative addresses only, so it runs from any folder on any static host. `npm run preview` serves that build at http://localhost:5191. Browsers block games opened straight from disk, so it does need a web address, even a local one.

### GitHub Pages

`.github/workflows/pages.yml` tests, builds and publishes on every push to `main`. In a fork, set Settings > Pages > Source to "GitHub Actions" once.

## How it is made

| Folder | What is in it |
|---|---|
| `src/race` | The rules: track paths, running, AI, items. No graphics, so it can be tested on its own |
| `src/tracks` | The four courses, as plain data |
| `src/render` | Worlds, birds, particles, film-style picture pipeline (three.js) |
| `src/cinematic` | The opening film, played by the in-game birds on the in-game track |
| `src/core`, `src/ui` | Game flow, input, sound, menus, race display |
| `blender` | Python scripts that model, rig and animate every bird and prop |
| `audio` | Python scripts that synthesise all music and effects |
| `tools` | Build, test and screenshot scripts |
| `docs/screenshots` | The pictures on this page |

Finished models, textures and sound are in `public/`, so Blender and Python are only needed to change them:

```
npm run art        # rebuild every model (Blender 5.1, set BLENDER if it is somewhere unusual)
npm run audio      # rebuild all sound (needs uv and ffmpeg)
```

### Tuning the race

| To change | Look in |
|---|---|
| How long each slide colour takes, and how big its boost is | `DRIFT_LEVELS` and `DRIFT_BOOST` in `src/race/racer.js` |
| Each bird's speed, turning and weight | `CAST` in `src/race/racer.js` (`raceTop` is a top speed for races only) |
| What each signature move costs and does | `src/race/moves.js` |
| When rivals use their moves | `move()` and `chance()` in `src/race/ai.js` |
| The usual keys and buttons | `USUAL` and `PAD` in `src/core/controls.js` |
| When rivals decide to slide | `SLIDE` in `src/race/ai.js` |
| How fast rivals are, and how closely they stick to the player | `CLASSES` and `rubber()` in `src/race/race.js` |
| Loudness limits | `output()` in `src/core/audio.js` |

## Tests

```
npm test                         # every signature move, then full AI races: every track, every class, no graphics
npx playwright install chromium  # once, for the two below
npm run dev                      # leave running, then in a second terminal:
npm run test:play                # plays the real game with real key presses, pads and touch
npm run test:tracks              # looks for scenery in the road, buried or stepped road, and floating props
```

The two browser tests ask Chromium for Direct3D 11, so they are set up for Windows with a graphics card.

## License and credits

The code, art and sound are under the [MIT License](LICENSE): use them as you like, and keep the copyright notice.

Built with [three.js](https://threejs.org) and [Vite](https://vite.dev). Fonts: Bowlby One and Barlow Condensed, both under the SIL Open Font License.
