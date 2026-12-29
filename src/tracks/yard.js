// The farmyard behind the menus. Nobody races here.
const lane = { w: 5.4, sh: 3 };
export default {
  id: 'yard', name: 'The Yard', tag: '', laps: 1, difficulty: 0, theme: 'yard', music: 'title',
  main: [[-70, 0, 0, lane], [0, 0, 0, lane], [70, 0, 0, lane], [96, 0, -34, lane], [60, 0, -70, lane], [-60, 0, -70, lane], [-96, 0, -34, lane]],
  branches: [], zones: [], boxes: [], corn: [], hazards: [],
};
