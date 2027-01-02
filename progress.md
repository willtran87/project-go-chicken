Original prompt: can you do both cups, and make sure to make them interesting and novel with a lot of enrichment for the player
- Added eight routes, forks, hazards, downhill sectors, hoop boosts and cup selection with individual records. npm test passed all 12 courses in all three classes. Next up are themed art, posters, and browser checks.
- Built eight themed worlds and unique championship trophies, added route signs, timed stars, mail delivery and treasure. Captured all eight course posters from in-engine cameras. Moved the train, wheel, posts and flags clear of routes. All eight track audits pass. Both new four-race cup flows pass in Chromium, including standings and save checks.
- Verified three classes on all twelve courses, original and new cup playthroughs, mobile controls, four-player hoop visibility, downhill time trial and saved ghost, production build, and airborne hoop approaches. Preview captures and logs are under test-results/tour.
- Follow-up on disconnected obstacles and clipping. Reproduced detached legs, airborne tentacles and overlong crane cables. Built articulated museum dinosaurs with stance feet, weight shifts, a moving head, and a planted strike. Moved the third dinosaur away from the shortcut exit.
- Built a continuously bending, sea-rooted kraken arm with integrated sucker placement and blinking animals. Replaced floating crates with gantries, trolleys and retracting cables. Reserved creature and scenery footprints and separated collectible rows from moving obstacles.
- Fixed cables and hangers on the sloped ski lifts, seat and support clearances on the wheels, floating putters, washer and clothesline spacing, suspended fossils, the train axles and braces, and banked pad and impact alignment.
- Verified full motion cycles with a vertical ray through the strike point, collision timing, and collectible clearance in tools/test-tour.mjs. Added close-camera fading after replaying direct hits. Moved two intersecting skull exhibits and checked scenery footprints on all eight tracks. All eight track audits clear. Both new cups passed browser runs, npm test passed all 12 courses, build passed. New in-engine posters in public/shots, comparison captures under test-results/life. No outstanding blockers.
- Follow-up on earlier courses. Found intersecting collectible lines on all four original courses. Added egg chefs and mechanical reach for the kitchen forks, skinned the hut legs with fixed-length joints and moved pickups out of the hazard sweeps.
- Animated the tractor axles, gave it a driver, and linked exhaust and chassis to travel. Added folding hurdles with stationary feet, profiled the rolling egg for road contact, and changed the jumping pumpkins to squash at impact. Extended collectible clearance tests to all courses.
- Rechecked all twelve courses in the browser track audit and all three classes in npm test. The Golden Egg Cup browser playthrough passed through the podium and saved finish. Added contact shadows and retained the pumpkin glow during camera fades. Measured road contact for the rolling pin, forks, hut, tractor, hurdles and eggs across 26 poses. The production build passed. Local captures and measurements are in test-results/life.
- Release pass. Kept finished runners out of pickup, projectile and collision logic. Added an estimate marker to unresolved times, retained unspent foxes when the user leads, and sampled time-trial replays on physics ticks. Removed the duplicate finish sound.
- Fixed live split-screen HUD changes. Added route, direction, timing, hoop and finish markers to the map, persistent delivery and star feedback, and course intro labels. Improved phone controls, close-up particle visibility, hoop highlights and results layouts.
- npm test, production build and all 12 track audits passed. All three cup browser runs, menu and phone tests, the fixed-tick ghost test and the two-player split change passed. The keyboard test now waits for the input guard and moves the pointer off the menu before returning from Settings.
- Stadium crowd release. Built twelve original fan designs with four cheer poses and five angles each. Animated local reactions, a traveling wave and contact shadows. Verified 1,318 stadium spectators, four-player cameras, the Golden Egg Cup and all four courses using spectators. Production build and race simulations passed.
- Level detail pass. Saved an untouched production build for matching browser benchmarks. Found 1,318 stadium spectators at 156 triangles per fan. Baked eight angles of each of the eight posed cast models with tools/bake-crowd.mjs.
- Platinum Cup requested. Added four new race rules, control mappings for rivals, gates, tidal movement, chute landings and a pinball simulation. All eight racers finished all four courses in all three classes. Early pinball races were too fast, so pacing and aiming need tuning in the browser.
- Inspected the new GPU-animated crowd from the grid and seats at 2560x1600. Added contact shadows for the fans and batched painted surfaces for the four original courses.
- User requested original fans and movement. Built a separate Blender flock of twelve with team caps, earphones, flowers, and four cheer poses per view. Took out the draft cast-based atlas. Added painted and structural details to Silver Egg courses, batching moving gondolas by wheel.
- Fitted the eight rigs with custom EVA gear, canopies, tanks, masks, fins and pinball helmets. Built four 3D scenes with local camera frames and course-specific HUD. Browser captures found a trailing camera obstruction and reversed pinball portrait. Added four post-standings animated handoffs and the podium prize.
- Improved suit coverage and the wing and foot poses. Added a higher moon route, sky gusts, a per-player landing guide, tide timing, pinball return and aim assistance. Fixed repeated hits, opposing balls stuck on a shared line, and local/world coordinates that hid the flock during the transition. Captured and checked four menu previews. Championship browser run including all handoffs, podium, standings and save passed. All four specialized track audits passed.
- Completed the detail pass across the original three cups. Added painted signs and finishes, pennants, structural trim, lights, and instrument details to all twelve courses. Batched the fairground cabins and saucer beams, simplified small fittings, and moved sky rendering behind opaque geometry.
- Verified the production build, simulations, all 12 original road audits and the four separate Platinum audits. Checked 1,318 cheering fans, split screen, touch controls and repeated loads. Captured 390x844 through 2560x1600. The local test-results/detail folder includes cheering.mp4, the interactive courses.html comparison and performance.json.
- Matched Chromium runs at 1600x900 High on the RTX 3090 averaged 7.77 ms before and 7.62 ms after across the 12 single-player course medians. Five courses measured slower by 0.09 to 0.46 ms. Four-player Stadium went from 17.19 to 16.32 ms and Park from 23.88 to 18.96 ms. Mobile results cover layout and input on desktop emulation only.
- Finished Platinum Cup. All four courses are available in Championships, Single race and Time trial. The championship includes three skippable transitions and a final launch to the podium. Hop handles the new mechanics. These courses use the existing game music, a smaller item pool and course-specific HUDs.
- Tested the real keyboard actions, time-trial ghost save and playback on every course, touch controls in Chromium emulation, two through four player layouts, player-specific pinball lamps and the full championship path with accelerated race finishes. Added a three-player standings panel, steering recovery and a lifebuoy for missed landings. Inspected all four transitions with frame stepping. npm test, production build and all four Platinum track audits passed. Visual checks are in test-results/platinum/Platinum-Cup.png and Platinum-Transitions.png. Physical gamepads and mobile hardware were not tested.
- Softened the baked crowd lighting, removed the strong sheen and reduced bright feather edges. Matched before and after frames across all four spectator courses had identical draw and triangle counts. Production build and four-player crowd checks passed. Updated the local cheering clip and added test-results/detail/crowd-lighting.html with a draggable comparison.
- Release review. Set the reef egg behind the line, grounded its posts and moved the rays clear of the arches. Added an orbital docking bay, followed the moving barge after touchdown and assigned separate finish positions. Gave returning pinballs separate launch spots and limited the dotted guide to the first collision. Spaced out the swimmers and pinballs in the transitions and refreshed the Hop label on touch.
- Verified npm test and the production build. All 16 browser audits passed, along with the Platinum championship, fan, phone, keyboard and ghost checks. Inspected 48 views of the other courses and the new races in single and split screen. All eight racers finished 180 seeded pinball simulations. Culling the lower reef behind the water fog reduced the four-player sample from 7.47 to 3.50 million triangles.
- Rebuilt Free-Range Fall for forward wingsuit flight and Multibawk as a banked pinball speedway. Added three distinct moon landscapes, transfer guides and a high-ring jet recharge. Updated course art, controls, records and tests. Incompatible old replays and times remain saved separately.
- Verified the production build, npm test, Platinum track audits, accelerated championship through the podium, browser keyboard and emulated touch input, four-player views and ghost playback. Inspected chase-camera frames and cup previews.
- Multibawk now shows a running stride and shoes between rolling side treads. Bumpers kick the ball across lanes, and both automatic and charged paddle launches use the physical contact line. Added collision separation and tests for paddle timing, mid-pack contact, rail clearance and steering recovery.
- Closed Multibawk into a two-lap road circuit with a start grid, running order on the course map, hairpin, banked turns, chevrons, kerbs and a shared stripe. The inside line saves distance, while fast balls carry toward the outside rail. Each lap resets paddles and bumper lights without a gap in the replay. Updated the preview and best-lap display.
- All eight AI racers finished 180 two-lap races across the three classes. Verified the production build, npm test, track audit, keyboard, four-player split, trial playback, accelerated championship and both laps in Chromium. Moved signposts and supports behind the rails after inspecting the road views.
- Added 896 cheering spectators across the eight Silver Egg and Golden Feather roads, the Free-Range Fall barge and the Multibawk! backboard. The road stands share the scenery batches. Every new course draws all fans in one batch and their contact shadows in another. Per-camera distance culling skips both draws during the high part of the dive. Left One Small Flap and Clucklantis free of spectators.
- Passed npm test, the production build, all ten changed course audits and the crowd and galleries browser checks. Confirmed all 12 original fan designs on each new road, solid footing and matching shadows, landing crew visibility, pinball reactions and four-player stadium rendering. Inspected the roads, landing and pinball views plus a 390x844 phone layout and 2560x1600 capture.
- Doubled the road strip batch length on the eight tour courses. Checked identical triangle positions and road attributes on every path. Chromium at 1600x900 High on an RTX 3090 averaged 7.84 to 7.29 ms across the ten single-player medians. The short four-player snow and park samples used about 45 fewer draws each. Longer four-player snow results varied from 0.48 ms slower to 2.05 ms faster with other tests running. See test-results/tour-fans/Performance.md and cheering.mp4. No physical mobile benchmark.
- Finished the spectator update for the new circuit. Multibawk now seats 72 fans on braced, illuminated terraces along the finish straight. They track the balls in world space on both laps and react to launches, bumper hits and the flag. The barge crew adjusts to each camera’s elevation. Added handrails on eight tour roads. The final count is 952 new spectators across ten courses. The earlier performance comparison used the smaller gallery on the old route.
- Verified the production build, npm test, all ten course audits, seating, clearance, shadows, cheers, four-player stadium rendering and keyboard controls. Inspected close-ups and racing views at all ten venues. Updated local preview at test-results/life/Spectators.mp4.
- The Silver Egg, Golden Feather and Platinum browser runs all reached their podiums and saved standings with accelerated race finishes. No browser errors in those runs.

## Three full laps in Platinum Cup

- Replaced the initial section-based timing with three complete runs on all four courses. The clock advances only at the hangar, nest, sunken egg or pinball stripe. An open course returns the racer to the start twice. Landing recovery counts toward that lap. Each new flight resets the chute, and each circuit reactivates the bumpers.
- Kept lap splits, the final-lap cue and the meter. Each player's camera sees the correct lap board. Checked the prompt positions with full corn and the original touch layout. A separate record key for each three-lap event keeps the old short runs and ghosts intact. Replays interpolate total distance before wrapping the pose.
- The production build, npm test, all four track audits, the championship through the podium and four three-lap time trials passed. Verified ghost saves and playback across both returns, two to four player views, and keyboard input crossing into lap three. Inspected test-results/life/Platinum-Three-Laps.png. The deck panel sits on the near edge so the canopy clears the lettering. When checking the finish, verify the return effect stays off on lap three.

## Continuous Platinum routes

- Replaced the hangar and lap returns with continuous geometry. Three tangent arcs and their transfers form the moon circuit. Clucklantis descends and rises back to its open golden arch. Both of those and Multibawk use three complete rounds of their respective loops.
- The flight uses all 3,750 course units in a single descent around one peak. Cross the two balloon banners in flight. Only the last approach enables the chute, landing target and missed-landing recovery. The route, hazard placement, camera and ghost use cumulative distance. Local lap distance is still used by the progress meter. Changed course record keys to preserve older ghosts separately.
- Checked the updated wing camera, course card, altitude, clean and missed landings and both crossings on all courses. The production build, npm test, four track audits, browser cup through the podium, keyboard and touch checks, ghost playback and split-screen checks passed. Future flight tests should use cumulative distance for the final approach. The attached local preview is test-results/life/Continuous-Platinum.png.

## Platinum sightlines and tides

- Each moon now turns 45 degrees over the runway and the next 75 in the transfer. The revised camera and curved surface keep at least 40 metres of runway in sight where that much remains. The segments still meet tangentially. Flight and running distances, lap timing and records are unchanged.
- Clucklantis shows the fast depth with flowing turquoise streaks and white chevrons. The tide controls their brightness and motion. The camera keeps both depths in view, and the guide warns of an upcoming change and shows the strength of the current at the swimmer's depth. Amber means swimming against it.
- The production build, npm test, both course audits and a full browser championship passed. Checked keyboard, touch layout, split screen, time trials and replay crossings. Tests cover visibility on each moon and the timing of the water cues. For future camera work, check both depths near the reef columns and the three moon approaches. Compare the old view on the left with the new one on the right in test-results/life/Platinum-before-and-after.png.

## Platinum balance pass

- Compared 288 seeded races per build across all four courses, all three classes and eight player birds. Run `node tools/balance-platinum.mjs` to repeat the comparison of holding Run, using course prompts, and actively aiming for rings and bumpers. These are scripted inputs, so the results measure relative pace and rewards.
- The Hen driver aiming for bonuses averaged 77.3 s on One Small Flap, 76.3 s on Free-Range Fall, 88.6 s on Clucklantis and 70.1 s on Multibawk. The corresponding baselines were 75.9, 78.7, 112.3 and 69.4 s. On Rooster, swimming the gates took 77.2 s versus 87.2 s for following the tide without aiming.
- Tuned rival decisions and class pace for Platinum. Each boost now expires at its own strength. Jets reward an early burn and recharge. A safe chute opening beats skipping it even at the first prompt. The current carries swimmers faster and item eggs sit on ring exits. Charge stripes cover the full 30 m approach to each paddle. Existing records and ghosts remain in place.
- The production build, npm test, championship through the podium, four course audits, real key presses, ghost playback, four-player split screens and touch controls passed. Regression tests cover mixed boosts, pickup reach at both depths, early charge inputs and chute timing across classes. For future adjustments, compare each driver against itself on the same grids.

## Scenery and landmark polish

- Detailed the 16 race courses across four cups. Highlights include furnished barn and kitchen interiors, a lantern trail in the hollow, the windmill frieze and flowering topiary, glass washer doors, illuminated museum arches, a captain's hat for the kraken, chicken passengers on the express, embroidered balloons and patterned reef gates.
- Share painted materials within each course, instance the fittings, and move the steam plume with one rig. Small fittings and distant palm fronds use fewer triangles. Platinum hazards share one geometry kit. Larger batches preserve the road triangles and vertex attributes on all four Golden Egg tracks.
- The production build, npm test, all 16 course audits, and the browser crowd, gallery and repeated loading checks passed. Reviewed 2560 × 1600, phone portrait and four-player views. Open test-results/polish/levels.html for four before-and-after comparisons per course and the performance table.
- An RTX 3090 running Chromium on High at 1600 × 900 averaged 7.20 ms before and 7.19 ms after across 16 course medians, with 4.4% fewer triangles. Each build used the same race logic, 14 alternating samples of 20 frames per course and synchronous GPU readback. The Midnight Eggspress and Pirates of the Caribhen measured 0.93 and 0.63 ms slower in this run. Cluckworld and Clucklantis both improved in four-player tests. These short samples do not establish full-lap or mobile performance. For future profiling, check the passing train and ships on lower-end hardware.

## Pirates and Eggspress rendering

- Used the polished scenery as the baseline. RaceView now packs visible pickups and their shadow casters into per-camera instance buffers on these two tracks. Racer parts share conservative bounds. Kraken and mail hoist rigs use the current race pose once per frame if a camera or its shadow pass needs them. Split views share the scene transform update. Model and texture resolution, shadows, passengers, crowds and animations are unchanged.
- The local report at test-results/harbor/results.html has 18 comparisons and links to the raw timings. Both builds ran side by side in Chromium at 1600 × 900 on High, on an RTX 3090, with the same race logic held fixed during concurrent balance work. Across six sampled course sections, median time went from 8.99 to 6.43 ms for Pirates and 6.55 to 6.01 ms for Express. Four-player Pirates stayed near 16.9 ms (0.7% higher), while Express dropped from 16.05 to 14.22 ms. Results describe this desktop and those race samples.
- Production build, npm test, both course audits and the new browser visibility flow passed. tools/test-tour.mjs checks animated vertices through a full cycle. Run node tools/test-play.mjs visibility with the game served to verify offscreen, shared and shadow-only views. Compared 2560 × 1600, 1600 × 900 split screen and 390 × 844 renders. Future profiling should include a lower-end device and four-player Pirates.

## Golden Egg, Silver Egg and Golden Feather balance

- Compared 864 eight-bird races before and 864 after tuning, plus 288 intermediate runs. Run `node tools/balance-road.mjs` for all 12 courses, or append course IDs such as `farm express`. The three scripted drivers use different input cadences and levels of assistance. Compare each driver with its own baseline on the same seeded grids. These results do not predict human win rates.
- Across the 96 grids per class, the basic driver improved from 2.43 to 2.03 average place on Chick. The driver using slides, items and moves went from 1.61 to 1.68 on Hen and 2.00 to 2.58 on Rooster. All 6,912 entrants finished each set. Entrants with at least one fall changed from 110 to 118.
- Hen times averaged across all three drivers went from 155.7 to 147.1 seconds at Cluckworld, 148.1 to 137.5 on Unidentified Frying Objects and 176.1 to 165.7 on The Midnight Eggspress. Longer pad boosts and a stronger delivery reward help with the long laps. The museum and train pads now lead away from descending hazards.
- A passing fox can no longer restart the same tumble every tick. Glancing bumps cost one kernel, full inventories leave boxes in play, and corn cannot slow a boost. The first farm jump works without flapping on Chick. A timed leap clears the stadium bar, and the visible bar matches the collision height. No changes to lap or sector counts, Platinum tuning or saved records.
- The production build, npm test and all 12 course audits passed. Checked the farm landing and stadium clearance with keyboard input in Chromium. If tuning jumps again, include unaided approaches since the computer drivers flap automatically.
- The browser test now waits until the results and standings menus accept input. All three cups passed together through the podium and return to title. The local comparison is in test-results/life/road-balance.md.

## Living landmarks and race consistency

- Each boost now expires at its own strength on road races, using the same timers as Platinum. Preserved the original road time trial rules for saved ghosts. Platinum boxes stay available while a runner has an item or a draw in progress.
- Added a barn greeter and bell, toast that pops from the actual slots, moths around the lanterns and a stadium board that follows the leader, lap and winner. Moved the board out of the statue's sightline. Added flexible flags, tumbling laundry, alpine ridges, lift riders and waving Ferris wheel passengers.
- The train's cranks and rods follow its travel, steam curls out of the stack and the train loops behind portals. The museum flyers, pirate captain and tractor beams have new articulated or animated details.
- Added rotating cloud bands, flowing waterfalls, current-following fish and mantas with continuous fins. Reworked the lighting in both Cluckworld and Multibawk to keep the hazards visible in the turns.
- Ran npm test, the production build and all 16 course checks, rerunning affected courses after fixes. The audit still checks clearance on moving parts and requires launched toast to be over its toaster. Checked all four cup flows through the podium in Chromium, four-camera visibility, direct keyboard input on farm and reef, and close views of the moving landmarks.

## One palette and menu consistency

- The interface now uses only the colours in src/ui/palette.js, repeated as variables in style.css. Lap boards, hoops, landing marker and boost pads use the same list, so each colour has one meaning on every course. Scenery keeps its own colours. tools/test-palette.mjs is part of npm test and fails on a stray colour or a mismatch between the two files.
- Item and move messages have a dark backing on road courses too. The item slot stays hidden until there is an item, keeping signs and starting lights clear. Eighth place is cream instead of grey, and warnings stay on one line in split screen. Dust matches the ground at the museum, pier, carnival and train.
- Course music and crickets no longer follow the player into the menus. Sound.ambience() takes everything a scene should sound like and fades out the rest. The other courses with spectators now have crowd noise.
- Menu hints and the signature move label follow the device in use and any remapped key. Hiding the tab after finishing no longer opens the pause menu. Estimated finish times use each bird's own pace.
- Ran npm test, the build, all 16 course audits and every browser flow, including the new labels flow. Road time trials gave the same times in 256 seeded runs, so saved ghosts stay fair.

## Fair starts, lost gamepads and Platinum effects

- Touch and auto-run players no longer fluster at every start. The start is timed by what is pressed (`push`), not by a bird that runs by itself, and those players press hop for a flying start or a quick hatch. This also applies in time trials, so they can now set faster times. Keyboard and gamepad starts are unchanged.
- A gamepad keeps its place when another is unplugged, so nobody drives somebody else's bird. Losing one that is in use pauses the race and names it. A racing key or gamepad button turns touch running off until the next touch.
- A course that can't be fetched, such as after an update while a tab was open, now offers another try, a refresh or a way back instead of an empty screen.
- Big Crow and Dragon Breath reach a lapped bird alongside on Platinum courses (`Race.gapZ`). Finishers there recover from a tumble, and gold and helmets wear off.
- Platinum courses now have the item, move and helmet effects of the road courses: their own sounds, flames, shock rings, breaking shells, gold sparkles, dazzle stars and bird sizes. A soft bubble replaces the thin ring that the ground used to cut through.
- The loading poster has rays, an egg and a panel for the tip. Time trials show the time to beat, and their results name the quickest lap and the old best. The finish word uses the place colours and gives the time. Course captions sit on dark strips, and split screen warnings no longer touch the place number.
- 192 seeded races of eight computer birds, four per class on all 16 courses, finished in the same order and times as before. The 256 seeded road time trials matched too. The new mishaps browser flow covers loading failures, unplugged gamepads and switching from touch to keys.

## Platinum maps, bends and louder races

- Platinum courses have a map like the rest (`planAt` in src/tracks/platinum.js). One Small Flap is drawn from the side, because its loop stands upright, with a broken line where birds fly. Three players share one map beside the standings and four players share the one in the middle.
- One Small Flap winds. `weave(s)` swings the road up to 30 m sideways on each moon and across the gaps, throws birds to the outside, and makes the inside shorter. The road is one strip, so it stays whole in the bends, with arrows on the outside. The course is longer, so its records and ghosts start again under `orbit.bends`. Nothing else changed speed: the other 15 courses gave the same times in 240 seeded time trials, and the 12 road courses finished 144 seeded races of eight computer birds in the same order and times.
- Computer birds first hit 46 rocks a race on the new bends, because they changed sides at the last moment. They now commit to a side (`dodge`) and lean against the throw, for about one a race in the fastest class. Fluff Up on Platinum courses is a weaker boost (0.22, was 0.34): Cotton won 63% of 60 fastest-class races on this course, and 25% of 40 afterwards.
- Finishers on the three looping Platinum courses run on round the lap, off the clock, while the camera swings to the bird's face. Free-Range Fall still ends on its barge.
- Free-Range Fall starts from a wooden pier with birds standing on it. That is drawing only, so times are the same.
- The five race tunes run at 152 to 172 bpm with galloping bass, driving drums and fills, and are 1 to 2 LUFS louder. Neon is new, for One Small Flap and Multibawk. Music is played twice as strongly (6 dB) in the mix, while the overall volume stays where it was. The opening film keeps its tune, since it is cut to it.
- Sixteen new effects and a wind loop: overtaking and being overtaken, taking the lead, a rival whooshing by, item roulette ticks, a move becoming ready, rings that rise in pitch with a chain, records, crowd cheers and groans, jets, wingsuit, bumpers, flippers and wrong way. Each has its own waiting time so they don't pile up.
- Fixed: the wrong way warning stayed after being put back on the course; items and moves could be wasted, and hits taken, while being rescued on Free-Range Fall; Platinum races had no feathers, box shards or squawks; the camera on the title screen was filled by the back of a purple ramp. Ramps now have boards and a painted edge all round.

## Race feel: rivals, slide chains, slipstreams and bumps

- `src/race/feel.js` holds rules for races only (`race.lively`). Time trials have none of them: seeded trials on all 16 courses gave the same times as before, so records and ghosts stay fair. Platinum courses use their own physics, so of these they only have the rivals.
- Two rivals on Chick and three on Hen and Rooster pace themselves against the player (`rivalPace`). They close in from behind and then sit just slower than the player, so passing takes a mistake, a boost or an item. In a cup they are the computer birds with the most points. With several players the rivals are shared out.
- The first spark comes 1.5 times sooner in a real bend, never on a straight. Another slide within 1.7 seconds makes a chain, up to four, each boost 16% longer. `DRIFT_LEVELS` is unchanged.
- A slipstream reaches 17 m back instead of 12, is wider and builds in 0.8 seconds instead of 1.3. It pulls the bird along meanwhile, and shows as streaks of wind (darker on the pale courses).
- `layBumps` puts bumps on the straights, clear of hazards, pickups, pads, ramps, junctions and hoops: 3 to 14 a lap. Hop on the way up or just after the top is a trick, worth a little less than one off a ramp. The course audit checks that they are drawn where they are felt.
- Measured with a scripted driver of each class's own skill, 48 races per class on the 12 road courses, before and after. Lead when in front on the last lap: Chick 6.1 to 2.4 s, Hen 5.4 to 1.6 s, Rooster 3.7 to 1.4 s. Median point of the last change of place: 28% to 74%, 55% to 95%, 93% to 95% of the race. Wins: 94% to 81%, 79% to 50%, 46% to 31%, so races are harder on purpose. Tune `RIVALS` with at least this many races: 16 gave answers 20 points apart.
- One Small Flap and Free-Range Fall have closer finishes, but places still rarely change late there.
- How it feels still has to be judged by playing.
- Win shares per bird over 288 races of computer birds: 6 to 20%, against 7 to 22% before.

## Race camera, boost kick and landings

- The chase camera has its own file, `src/race/chase-cam.js`, which runs without a browser. Settings has a new row, Race camera: Calm, Punchy (the default) and Wild, all in `FEELS`. Calm is the old camera exactly, compared over 40,500 frames. It is the default for anyone whose device asks for reduced motion.
- Before, every boost widened the view by the same 10.5 degrees over 0.18 s. Now it hits in 0.08 s, springs back, and grows with the boost (`boostSize`). The bird's stretch, its sparks, the sound and the gamepad rumble grow with it on every setting.
- Slides swing the camera out smoothly instead of moving it 0.35 m in one frame, and it looks into the bend, so the bird moves off centre. Hard landings push the camera down and throw dust to both sides (`landSize`); plain hops hardly do.
- Platinum courses keep their own cameras and add the same two knocks, about 30% softer.
- Only drawing changed, so races and time trials run as before. `tools/test-camera.mjs` is part of npm test: the bird stays in the picture, nothing jumps, and repeated boosts don't add up.
- A menu that opens under a resting mouse pointer no longer picks the row beneath it. In a small window the arrow keys used to start on Done in Settings.
- The values came from measurements and still pictures. Punchy was then picked as the one that feels best, so it stays the default.

## Items: two pockets, holding, throwing both ways and three new ones

- The rules are in `src/race/items.js`: what each item is, its chances by position, and every strength (`TRAIL`, `SCARECROW`, `RAIN`, `MAGNET`). `race.pockets` is 2 in races and 1 in time trials. Platinum courses have two pockets and their old set of items.
- A tap uses the item. Holding the button keeps a Fried Egg, Bowling Egg, Angry Chick or Scarecrow behind you (`r.trail`). It stops one thing from the back, which gives a short push, trips whoever runs into it, and is dropped in a tumble. Letting go throws it. Looking back reverses the throw, and an arrow on the item slot shows which way it will go. The camera stays forward while something is held.
- New: Rain Cloud slows everyone ahead, first place for longest. Corn Magnet collects corn within 9 m and pulls you towards the bird ahead. Scarecrow frightens each passing bird once and is the first dropped item that turns the Fox away.
- First place never draws the Rain Cloud, only one cloud comes up every 14 s, and a second copy of an item you hold is unlikely.
- Computer birds hold items too. Sharper ones do it more often.
- The new models are built from simple shapes in `src/render/item-props.js`. `tools/bake-icons.mjs` takes names now, so new pictures don't change the old ones.
- Time trials are unchanged: 64 results on four courses match exactly.
- Win shares per bird over 192 races of computer birds on the 12 road courses: 7 to 18%, against 7 to 19% before. A scripted player finishes about as well as before on every class.
- Holding items behind you beat using them at once in two tests of a scripted player (43 to 45% and 50 to 44% wins, average place 2.43 to 2.55 and 2.34 to 2.59), but the gap is within the noise. Whether it feels worth it has to be judged by playing.
- Key labels of one letter use the wide font, because the narrow Q looked like a zero. The help page always fits its window.

## Fairer birds on the Platinum courses

- Over 288 races of computer birds on the four courses in all three classes, Big Bertha won 34% and Scorch 22%, while Pip won 4% and Marigold 5%. An even share is 12.5%.
- The cause was top speed. On the road slower birds win time back in corners and slides, but these courses have none. With equal top speeds Bertha and Scorch fell to 6% each. Evening out acceleration, turning and weight changed almost nothing.
- `RACE_TOP` in `src/race/platinum.js` now sets closer top speeds for races there. Scorch is still the fastest. Cotton keeps her own speed and is the slowest, because her glide is worth more than any other move on these courses.
- On 288 new races that were not used for tuning, every bird won between 9 and 16%. Winning times moved by 0.3 s on average.
- Time trials keep every bird's own speed, so saved times and ghosts still count. The road courses are untouched.
- `tools/test-fair.mjs` is part of `npm test`. It fails on the old speeds. Give it a number for a larger sample.

## Twelve birds

- Stilts, Clomp, Duchess and Vane join races, cups and time trials, so every race now has twelve birds. Points run 15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1.
- Their moves are in `src/race/moves.js`: Leapfrog, Donkey Kick, Royal Tax and Tailwind. Royal Tax works with two pockets and can take an item held as a shield. Donkey Kick only sends back eggs and chicks that are coming at Clomp.
- An even share of wins is now 8.3%. On 192 new Platinum races every bird won 5 to 11%, after a last nudge for Vane, who had 2%. On two sets of 144 new road races most won 3 to 15%. Pip had 10% in one set and 2% in the other with the same speed, so read single sets loosely. Clomp is the weakest on the road, at 4 to 5%.
- Duchess first won 35% of Platinum races, because she kept her corn. Saving corn beat spending it for nearly every bird there, by 1 to 3 s a race, so in Platinum races each piece now adds 0.3% speed instead of 0.6%. Vane's move is stronger there too.
- `raceTop` in `src/race/racer.js` sets a bird's top speed in road races only: Scorch and Pip are slower, Disco is quicker. Time trials keep every bird's own speed and the old corn bonus. 256 results for the original eight on all sixteen courses match the published version exactly.
- For a scripted player, wins and places stay close to the eight-bird game, with someone nearby more often and more places changing on the last lap.
- Twelve birds take 8 to 15% more draw calls. With the computer busy, the quicker frames went from 11.5 to 13.1 ms on Farm, 23.9 to 29.6 ms for four players there, and 6.5 to 8.3 ms on the moon.
- The count on a Pepper Trio was hidden behind a full second pocket. It now moves to the other side.
- When a time limit such as `timeout` stops a browser script, it kills Chrome too, and Playwright reports "Target crashed". Rule that out before looking for a bug in the game.

## Polish for twelve birds

- Last place on the race display is pale again. The colour was tied to 8th place, so with twelve birds 8th looked like last and 12th did not.
- Your own row in the race list has a panel in your player colour, as on the results page. 10th, 11th and 12th have tidier spacing.
- For Stilts and Duchess the move label dims while nobody is in reach. The first bumper hit says "Ricochet!" instead of "Ricochet ×1".
- Item and bird pictures are fetched when the game starts. The item circle could be empty for a moment the first time a picture was needed.
- All twelve birds are in the opening film, behind the title and at the podium. Fourth place and down cheer from hay bales beside the winners. On an upright phone the podium camera steps back to show all three winners.
- On Platinum courses everyone lines up behind the start line (`gridSpot` in `src/tracks/platinum.js`), and Multibawk paints a slot for every bird. The front row used to stand on the line. Time trials still start on it, so saved times count.

## No freezes at the start of a race

- The first race after opening the page froze several times, on every course: about 0.1 s when the race display appeared, up to 0.19 s when the "3" appeared, and 0.03 to 0.05 s when a bird first caught a slipstream. The browser and the graphics card were each meeting those things for the first time.
- Everything is now met under the loading cover (`rehearse` in `src/core/game.js`). `Pipeline.meet` draws the whole course once, hidden and out-of-view parts included, with one of everything that only turns up mid-race (`spares()` in both views). The race display is built there too, runs through its number, GO! and a note, then waits out of sight. The cover lifts once the graphics card has caught up (`Pipeline.settle`).
- The glow round a full corn purse animated a blur, and the browser stopped again for every new size of it (three or four times 0.1 s, on the moon course right after GO). It is now a soft circle that only fades and grows. Don't animate `filter` in the race display. Reduced motion now really stops this glow.
- three.js shares one shadow material and picks its version by the order things are drawn in, so `shadeKinds` in `src/render/pipeline.js` draws one of each kind.
- `node tools/test-tracks.mjs` now also fails if a course needs a new shader or several new pictures after its loading screen (`late` in `src/core/debug.js`). Anything new that appears mid-race belongs in `spares()`.

## Carrying on, and clearer close-ups

- A cup is saved after each race (`src/core/saves.js`, key `cuprun`) and offered again under Championships with its points, birds and class. Leaving, refreshing or closing the page used to lose it, and the "would not open" page itself suggested a refresh. The save goes when the cup is finished or a new one begins. One that doesn't fit the game, such as after a new bird joins, is ignored.
- Automatic picture quality could only go down, so one busy day left the game on low for good. It now goes back up one step after a day. Each drop doubles that wait, up to two weeks, so a slow computer is not asked every day. Choosing Automatic again in Settings starts from high.
- `whyNot` in `src/race/moves.js` says why a move can't be used. Stilts in the air was told nobody was close enough, and Duchess with an egg on its way that nobody had an item.
- A sound that can't be fetched is let go and asked for again later. It used to stay silent until the page was reloaded.
- Scenery between the camera and the bird (`softenCloseup` in `src/render/tour-kit.js`) dissolves in fine dots instead of going see-through. See-through parts cut jagged holes in each other, most visibly in the dinosaur's feet at the museum. `shared.samples` keeps the dots finer than a pixel, except on low quality.
- Dust is no longer cut off in a straight line where it meets the ground. At the jumps on Sunrise Acres and Foxwood Hollow the dirt wears away into the grass instead of ending in a ruler line (`worn` in `src/render/world.js`).
- "Slipstream!" is written out twice a race at most. With twelve birds it was in the way most of the time.
- The Platinum fly-overs keep the bird beside the course name, the "Pick your bird" sign clears the tall birds, "th" no longer touches 10 and 12, and the hoop count lines up with the results.
- `tools/test-saves.mjs` covers the saved cup and the automatic quality, and is part of `npm test`.

## Finishing properly

- The results come up as soon as the last player is home, with most rivals still racing. On One Small Flap, Clucklantis and Multibawk those rivals vanished from the picture: `rest` in `src/race/platinum.js` picks a lane from a bird's place, and only birds that had crossed the line had one. `Race.place` now gives a place to everyone, however they finish.
- On Free-Range Fall the same birds snapped from mid-air to sea level, and all headed for the winner's spot. They now glide down and land when the table says (`descend`), and a rescue under way is seen through. The nest had eight spots for twelve birds. There is now one each, whatever the number.
- The last race decides a cup there and then (`settle` in `src/core/game.js`). The finish used to be recorded on the way to the podium, so closing the page before that lost it, and the last race was offered again.
- The big crow's rings stop while the race is paused.
- The results covered half of the bird you had just raced with. The picture now slides over so that the birds run beside the table, below it on an upright phone, and in both halves of a stacked two-player screen (`beside` in `src/core/game.js`). `slide` in `src/core/session.js` shifts the picture and not the camera, so it can't end up inside the scenery. It also lifts the grid clear of the course's name in the fly-over.
- Fires are ragged orange and gold instead of a cream-coloured cone, and fade out right in front of the camera. In `flameMaterial`, four layers of very bright colour were adding up to white.
- The README pictures show twelve birds and the current title menu.
- A throwaway script that pressed keys at random for a few minutes, and checked the state of the game after each press, is a cheap way to look for dead ends. The published game had none, and memory stayed level after the first few races. It did catch a slip in this round's own work: `paused` was cleared in `endRace`, but it is what stops a race that has been cleared away from taking another step. `leave` clears it once the title is up.

## Feet on the hay at the podium

- At the podium the birds, the trophy and even the stacked bales hung about 20 to 30 cm in the air. The bales were stacked by the size of the model's box, which takes in loose straw. The hay itself is 2.1 tall and 4 wide, and `pile` in `src/render/themes.js` now goes by that. A model's box is no guide to its surface when bits stick out of it.
- The back row on each side has two bales side by side, so nobody's feet hang over an edge, and the trophy stands fully on the top bale beside the winner (`w.prize`).
- The soft shadow under each bird is stronger at the podium, because the usual one hardly shows on bright hay. No flowers grow through the bales or in front of the birds.
- The cup tests in `tools/test-play.mjs` measure the gap under every bird (`HAY`). On the old podium they fail for all twelve.


## Music across the menus

- Wrote 12 new 16-bar arrangements in `audio/menus.py` using the game's synth. The title and all menu loops share a 108 bpm beat. Each screen enters at the current musical position. The three course selection modes each get their own score.
- Rendered all 12 MP3s, checked the phrasing and listened to excerpts. The selection tunes measure between -13.4 and -12.2 LUFS beside the title at -12.6 LUFS. Pause and Help sit at -14.7 LUFS.
- Menu music loads on demand. The current piece continues until the next buffer is ready. Pause keeps the race source silent so resuming restores its position and last-lap speed.
- Added `npm run test:play -- music` to check the new loops, navigation during a delayed download, the shared clock, switching cup tabs and resuming a race through Settings.
- Fed the tail of each loop through the synth's high-pass filter before the downbeat. Rebuilt the menu tracks and checked their exact sample counts, peaks and loop boundaries. Existing film, title and race files are unchanged.
- Passed `npm test`, `npm run build` and Chromium flows for music, sound, menus, labels and a full Golden Egg Cup. Captured and reviewed the title, player count, bird and course transitions in `test-results/menu-music/Go-Chicken-Menu-Preview.wav`. Future menu pieces should use the shared tempo and whole bars to stay in sync.

## Title theme and stadium race

- Replaced the title loop with 48 bars of brass, fiddle, whistle and syncopated bass at 162 bpm. Three beats fit two menu beats, preserving the loop length and shared clock. Rebuilt `public/audio/title.mp3` with `npm run audio -- title`.
- Added `src/cinematic/title-race.js` for the title and closing shot of the opening film. Eight birds take different lines, sprint around the pack and cut back in after passing. Playable opponents and race balance are unchanged.
- Adjusted the logo and camera framing to give the pack room on desktop and phone screens. Aligned jump takeoff with the visible ramp lip. Checked the leader's position over 90 seconds at four aspect ratios.
- Extended `tools/test-camera.mjs` to check all eight birds take the lead, leave passing space and stay on the track. The build, camera tests and Chromium music, sound and menu flows passed.
- Reviewed the title and transitions in `test-results/title/Go-Chicken-Title.mp4` and `test-results/title/Menu-Transitions.mp3`.

## Racecourse music

- Kept the existing Python synth and added strings, glass bells, bubble sweeps, pulse waves and steel pans. Shared the picking pattern and electric piano with the menus.
- The course IDs will select the music. Four Golden Egg scores already fit their courses. Each gets an extra section. The other twelve receive individual arrangements in place of the five shared loops.
- Wrote Silver Egg as four forty-bar scores. Golf uses swing, Wash uses a rotating funk rhythm, Snow has a downhill breakbeat, and Park has a carousel over a dance beat.

- Wired the Silver Egg and Golden Feather courses to their own IDs. Golden Feather gets a dinosaur chase, a deck jig, a sci-fi duet and a galloping railway tune.
- Extended Chromium's sound flow to visit the full course list, check playback and loop bounds and confirm the cache drops the previous race. The web game client reached Spin Cycle with the correct loop active.
- Finished Platinum with three orbiting bell patterns, an airborne string and whistle theme, underwater steel pans and stereo pinball flippers. Retired the shared neon loop. Added eight-bar turnarounds to the four original Golden Egg scores.
- Rebuilt all 16 course files and checked decoded loop alignment, loudness and peaks. The songs run 52.7 to 72.7 seconds and measure -12.3 to -11.5 LUFS. The extra 18 samples in the Spin Cycle MP3 occur in the end padding, beyond the loop.
- Checked Spin Cycle and Clucklantis with the web game client. Production build and Chromium music and sound tests passed through all sixteen courses, including pause and final-lap speed. Also verified that all 12 menus and the title still render with their original lengths.
- A chaptered sampler and full listening copies with cover art are under `test-results/courses`. Keep quarter-second loop padding in the game assets only.
- Passed `npm test`, including the race simulations for all classes, and a Platinum Cup playthrough in the production build. Verified 16 distinct files against the build and listened across all loop boundaries. For future courses, use the course ID as the music key and include it in the audio build.

## Sixteen racers

- The active race-items checkout contained eight of the twelve existing birds. Integrated the twelve-racer game from origin/main (a651dab), keeping the working title race and menu audio. The original twelve keep their slots. Lucky, Tock, Dottie and The Great Houdini use 13–16.
- Moved the fitted models into blender/featured.py with a second, reduced mesh for distance. Rebuild only this group with node tools/build-art.mjs chickens lucky tock dottie houdini and node tools/pack-art.mjs lucky tock dottie houdini. With the dev server running, node tools/bake-icons.mjs lucky tock dottie houdini refreshes their portraits.
- Connected all four to regular races and Platinum, including AI, corn moves, gear, HUD, time trials, split-screen selection, cup scoring and the podium. The road grid stays inside a 39 m run-up. A saved twelve-bird cup keeps the relative standings by adding four points per completed race and introducing the four newcomers at zero.
- The browser checks in tools/test-play.mjs include newcomers and fullflock. With SHOTS=test-results/roster-play they save the selection, road, Platinum, three- and four-player screens. A four-character group portrait from the in-game perch is at test-results/roster-play/newcomers.png.
- Verified npm test and npm run build, plus the Chromium flows newcomers, fullflock, moves, cup and silver. The Silver Egg test reopened the cup before race three. All 16 finished each of the 48 course and class combinations. The 72-race Platinum check passed.

## Final lap scores

- Replaced the 1.09 playback rate with original 32-bar arrangements at the course tempo. Each finale opens with a new eight-bar refrain before bringing back two themes from the main score. Racing percussion and mix helpers now live in audio/rhythm.py.
- The first human entering the last lap or sector cues the change for all screens. The new downbeat lands on the course beat under the lap call. Preload just the current finale. Fade both sources inside the race mix so the pause menu can interrupt either.
- Verified a real lap-three crossing on Sunrise Acres with the web game client. The browser music flow passed, including resume through Settings at normal pitch.
- Rendered and reviewed all 16 finales. The 40-bar regular tracks still rebuild at their published lengths. To update both scores, run `npm run audio -- farm`. To rebuild just the finale, use `npm run audio -- farm-final`.
- The first concurrent browser run missed the stadium and reef music checks. They passed in a separate production build with audio logging, along with the other fourteen courses. No cause was confirmed. For a repeat, check the requested tune, the current tune and the audio response together.
- Checked pause during the cue, restarting the same course, a delayed download after changing courses, missing finale audio and a quick finish. Reviewed the chaptered transition preview and 16 listening tracks under `test-results/final-laps`.

## Screen transitions

- Added a reversible checkered flag wipe across camera changes in the roster, course picker, race introduction, Platinum handoffs and podium. The flag holds the last completed frame during motion. The countdown starts after the grid is clear.
- Menus fade between panels, the title sign lifts, and course cards enter from the direction of the tab change. A departing screen ignores input. Reduced motion uses short fades. Skipping the opening clears its white flash.
- Added the transitions flow to tools/test-play.mjs. Initial concurrent tests sent input too early and advanced the simulation during a reveal. The tests now use the actual readiness of the opening, grid and handoff. Golden Egg, Platinum, trial, menus, transitions and two-player runs passed. Opening replay, portrait navigation, camera and palette checks, the web game client and the production build passed too.
- Reviewed a frame-stepped preview in test-results/transitions/Go-Chicken-Transitions.mp4. It shows Dottie, The Great Houdini and the starting grid, with the course loading hold shortened for playback.

## Final lap music recovery

- The original Cluckosseum and Clucklantis checks missed the regular score first. Their log did not record the initiating error. In Chromium, a single unreadable 200 response reproduced both failures. The previous course kept playing because decoding ran outside the retry and the lap cue needed a matching regular track.
- The loader now retries a fresh download on decode failure or a short loop. If the regular score never starts, the lap cue can play the finale directly. A late regular download cannot overwrite it. An unavailable finale leaves a working regular score in place.
- Run `npm run test:play -- music sound musicRecovery` with the dev server running. The tests check the active decoded buffer and the music separately from sound effects, and report the requested and playing tracks on timeout. The recovery flow failed on the old production build and passed on the fixed build.
- All 16 courses passed in an isolated production build. A second run drove the simulation through the lap or sector crossings and served one bad response per recording. All 32 recovered, with one cue per course and audible on-beat finales at natural pitch. The web game client also reached lap three with stadium-final and reef-final. Logs are in test-results/lap-checks.

## Race music continuity

- In a fresh browser, both Absolute Zero and Spin Cycle had continuous music in full races on GitHub Pages. Pairing the current audio with the previous release's index reproduced a cutoff at 55.7 and 69.6 seconds respectively. That older index lacks 12 regular loops and all finale timings. We do not know which version the player's browser used.
- Bundled the generated index with the game. A missing loop point falls back to the decoded duration minus the two padded edges. If a source ends while it still owns the active or paused mix, it resumes at the current musical position. Retired sources and the opening film stay stopped.
- The new musicLoops browser flow simulates stale metadata, renders every regular and final recording beyond the end of the file, and measures recovery after interrupting both versions of Absolute Zero. All 32 loops and both interruption checks passed on the new production build. The game client also reached sector three on Absolute Zero with snow-final playing. Logs are in test-results/continuous.
