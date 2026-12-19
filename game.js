'use strict';

const el = id => document.getElementById(id);
function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}

// Marks the button whose data-<attr> equals value as selected among its siblings.
function choose(container, attr, value) {
  for (const button of container.children) button.classList.toggle('selected', button.dataset[attr] === value);
}

/* ---------- Science data ---------- */

const AU_KM = 149.6e6;
const NOW_YEARS = 4.54e9;        // age of Earth: the time scale the eras follow
const FIRST_LIFE_YEARS = 0.7e9;
// Habitable zone edges in AU for a star as bright as the Sun; they scale with sqrt(luminosity).
const HZ_INNER = 0.95;
const HZ_OUTER = 1.7;

// orbit: [min, max, step] of the distance slider in AU. The starless world has no orbit.
// fact: art key of the world fact shown when the star is picked.
const STARS = {
  red: { label: 'Red dwarf', luminosity: 0.01, lifetimeYears: 1e12, lifetimeLabel: 'Trillions of years', fact: 'lifetimes', core: '#ffd1a3', color: '#ef5c45', size: 0.6, orbit: [0.02, 0.6, 0.005] },
  sun: { label: 'Sun-like star', luminosity: 1, lifetimeYears: 1e10, lifetimeLabel: 'About 10 billion years', fact: 'zone', core: '#fff5b4', color: '#e9a43b', size: 1, orbit: [0.2, 4, 0.05] },
  blue: { label: 'Blue giant', luminosity: 20000, lifetimeYears: 1e7, lifetimeLabel: 'About 10 million years', fact: 'supernova', core: '#ffffff', color: '#72b2fa', size: 1.6, orbit: [30, 400, 1] },
  none: { label: 'No star', luminosity: 0, lifetimeYears: Infinity, lifetimeLabel: 'No star to burn out', fact: 'ice' }
};

const LEVELS = {
  explorer: { drain: 0.6, bite: 0.5, predatorSpeed: 0.7, disasterGap: 1.6 },
  survivor: { drain: 1, bite: 1, predatorSpeed: 1, disasterGap: 1 },
  expert: { drain: 1.3, bite: 1.4, predatorSpeed: 1.2, disasterGap: 0.7 }
};

const WIKI = 'https://en.wikipedia.org/wiki/';

// Every fact has art (a key of ART in illustrations.js), more (a "Did you know?" extra) and may have
// ago (years before today, for the one-day clock; null when it is not an event in Earth's history).
// only: the stage is shown only on a world with ('star') or without ('rogue') a star.
const FORMATION = [
  { scene: 'accrete', years: 0, title: 'Rocks crash together', art: 'accrete', text: '4.54 billion years ago, dust and rocks circling a young star crashed and stuck together. Gravity pulled them into a ball: your planet.', more: 'The Moon probably formed when a planet about the size of Mars smashed into the young Earth.', url: WIKI + 'History_of_Earth' },
  { scene: 'magma', years: 10e6, title: 'A ball of magma', art: 'magma', text: 'All those crashes made so much heat that the whole surface melted. The young planet was covered in an ocean of red-hot magma.', more: 'Heavy metals like iron sank to the middle of the molten planet. That is why Earth has a metal core.', url: WIKI + 'Hadean' },
  { scene: 'steam', years: 50e6, title: 'Volcanoes make the first air', art: 'steam', text: 'Volcanoes breathed out steam, carbon dioxide and other gases. They made the first air, with no oxygen in it at all.', more: 'Volcanoes today still breathe out mostly water vapour and carbon dioxide.', url: WIKI + 'Atmosphere_of_Earth' },
  { scene: 'rain', years: 150e6, title: 'Rain fills the oceans', art: 'rain', text: 'As the planet cooled, steam turned into rain. Scientists think it rained for a very long time, filling the first oceans. Tiny crystals called zircons show there was liquid water 4.4 billion years ago.', more: 'Some of Earth\'s water may have arrived on icy asteroids that crashed into it.', url: WIKI + 'Origin_of_water_on_Earth' },
  { scene: 'ocean', only: 'star', years: 300e6, title: 'A blue world', art: 'cycle', text: 'Sunlight warms the oceans. Water evaporates, makes clouds, rains down and flows back to the sea. This is the water cycle.', more: 'The water you drink has gone round the water cycle many times. Some of it may once have been drunk by a dinosaur!', url: WIKI + 'Water_cycle' },
  { scene: 'ice', only: 'rogue', years: 300e6, title: 'Flung into the dark', art: 'ice', text: 'A close pass by another planet flung your world out of its solar system. With no star, the top of the ocean froze into thick ice. Heat from the magma deep inside keeps the water below liquid, like on Jupiter\'s moon Europa.', more: 'Scientists think Jupiter\'s moon Europa has more liquid water under its ice than all of Earth\'s oceans.', url: WIKI + 'Rogue_planet' },
  { scene: 'vents', years: FIRST_LIFE_YEARS, title: 'Life begins in the cracks', art: 'vents', text: 'In cracks on the sea floor, hot water full of minerals bubbles up. Here, chemical reactions may have built the very first living cells.', more: 'Some microbes at vents live in water hotter than 100 °C. The record is about 122 °C.', url: WIKI + 'Abiogenesis' }
];
const INTRO_STAGE_SECONDS = 6;

// extinction: the mass extinction shown when the era ends and the next one begins.
const ERAS = [
  {
    title: 'The first living things', habitat: 'DEEP-SEA VENTS', scene: 'vents',
    startYears: FIRST_LIFE_YEARS, oxygen: '0%', land: false,
    creature: 'First cell', kind: 'cell', radius: 13,
    desc: 'One tiny cell with no nucleus, like a bacterium. It lives on the chemicals pouring out of hot vents on the sea floor.',
    hint: 'No predators yet. Watch out for disasters!',
    food: '#f4d576', preyKind: 'cell', predator: null,
    facts: [
      { title: 'Life began small', art: 'stromatolite', ago: 3.5e9, text: 'The oldest fossils on Earth were made by microbes at least 3.5 billion years ago. For most of Earth\'s history, every living thing was a single cell.', more: 'Stromatolites, rocky mounds built by layers of microbes, still grow today in Shark Bay, Australia.', url: WIKI + 'Earliest_known_life_forms' },
      { title: 'Chimneys on the sea floor', art: 'alvin', ago: null, text: 'Hydrothermal vents were discovered in 1977. Hot, mineral-rich water pours out of them, and many scientists think life may have started in places like this.', more: 'They were found by Alvin, a small submarine that carries three people more than 2 km down.', url: WIKI + 'Hydrothermal_vent' },
      { title: 'Made of cells', art: 'cells', ago: null, text: 'Your body is made of about 30 trillion cells. The first living things were just one cell each, and some living things, like bacteria, still are.', more: 'About 10 of your red blood cells side by side would fit across the width of one hair.', url: WIKI + 'Cell_(biology)' }
    ]
  },
  {
    title: 'Complex cells', habitat: 'SUNLIT OCEAN', scene: 'open',
    startYears: 2.7e9, oxygen: '~1%', land: false,
    creature: 'Complex cell', kind: 'complex', radius: 16,
    desc: 'Your cell swallowed a bacterium and did not digest it. It became a mitochondrion: a tiny power station. You now keep your DNA safe in a nucleus.',
    hint: 'Stay away from the giant amoeba',
    food: '#a8e06a', preyKind: 'cell', predator: { kind: 'amoeba', name: 'giant amoeba', count: 1, radius: 34 },
    facts: [
      { title: 'Cells inside cells', art: 'symbiosis', text: 'The mitochondria in your own cells were once free-living bacteria. They still carry their own DNA. Biologist Lynn Margulis showed this in 1967.', more: 'Plants captured a second kind of bacteria: chloroplasts, which turn sunlight into food.', url: WIKI + 'Symbiogenesis' },
      { title: 'The air changed', art: 'oxygen', ago: 2.4e9, text: 'About 2.4 billion years ago, tiny cyanobacteria made so much oxygen from sunlight that they changed the whole atmosphere. It is called the Great Oxidation Event.', more: 'The new oxygen rusted iron in the sea, making red-striped rocks called banded iron formations.', url: WIKI + 'Great_Oxidation_Event' }
    ]
  },
  {
    title: 'The first animals', habitat: 'CAMBRIAN SEA', scene: 'seabed',
    startYears: 4.0e9, oxygen: '~13%', land: false,
    creature: 'Early arthropod', kind: 'arthropod', radius: 16,
    desc: 'Millions of cells working together, with a shell, jointed legs and eyes. You are a relative of the trilobites.',
    hint: 'Anomalocaris is hunting',
    food: '#7fe0a0', preyKind: 'arthropod', predator: { kind: 'anomalocaris', name: 'Anomalocaris', count: 2, radius: 30 },
    facts: [
      { title: 'The Cambrian explosion', art: 'cambrian', ago: 5.38e8, text: 'About 538 million years ago, most of the big animal groups appeared in the fossil record within roughly 20 million years. Eyes, shells and legs all showed up.', more: 'Many of the best Cambrian fossils come from the Burgess Shale in Canada, where even soft bodies were preserved.', url: WIKI + 'Cambrian_explosion' },
      { title: 'A top hunter', art: 'anomalocaris', ago: 5.08e8, text: 'Anomalocaris was about 40 cm long when most animals were the size of your finger. It grabbed prey with two spiny arms on its head.', more: 'Its name means "unlike other shrimp". Its arms were first found on their own, and scientists thought they were shrimp!', url: WIKI + 'Anomalocaris' },
      { title: 'Eyes made of crystal', art: 'trilobite', ago: 5.21e8, text: 'Trilobites had eyes with lenses made of the mineral calcite. They lived in the seas for more than 250 million years.', more: 'Some trilobites could roll up into a ball, like a woodlouse.', url: WIKI + 'Trilobite' }
    ],
    extinction: { title: 'Mass extinction: the great ice age', art: 'extIce', ago: 4.45e8, text: 'About 445 million years ago, huge ice sheets spread and the seas grew cold and shallow. Around 85% of sea species died out. Your lineage was one of the survivors!', more: 'Almost all life still lived in the sea, so sea creatures were hit hardest.', url: WIKI + 'Late_Ordovician_mass_extinction' }
  },
  {
    title: 'The age of fishes', habitat: 'DEVONIAN REEF', scene: 'reef',
    startYears: 4.12e9, oxygen: '~16%', land: false,
    creature: 'Lobe-finned fish', kind: 'fish', radius: 17,
    desc: 'A backbone, jaws, lungs and strong fleshy fins with bones inside. Those fin bones will matter later.',
    hint: 'Dunkleosteus bites hard',
    food: '#d8f08a', preyKind: 'arthropod', predator: { kind: 'fish', name: 'Dunkleosteus', count: 2, radius: 40, armour: true },
    facts: [
      { title: 'Jaws of bone', art: 'dunkleosteus', ago: 3.75e8, text: 'Dunkleosteus was an armoured fish about 4 metres long. It had no teeth: it sliced its prey with sharp plates of bone.', more: 'Its jaws could snap open in about a fiftieth of a second, sucking prey into its mouth.', url: WIKI + 'Dunkleosteus' },
      { title: 'Your arm was once a fin', art: 'finArm', text: 'A lobe-finned fish has one bone at the base of its fin, then two, then many small ones. Your arm has the same plan: upper arm, two forearm bones, then wrist and fingers.', more: 'Bird wings, whale flippers and bat wings all have the same bone plan too.', url: WIKI + 'Sarcopterygii' }
    ],
    extinction: { title: 'Mass extinction: the reefs collapse', art: 'extReef', ago: 3.72e8, text: 'Around 372 million years ago, the Late Devonian extinction wiped out about three out of four species. Reefs and armoured fish like Dunkleosteus were hit hardest. Your lineage survived!', more: 'Scientists are still not sure what caused it. Ideas include seas losing oxygen and the climate cooling.', url: WIKI + 'Late_Devonian_extinction' }
  },
  {
    title: 'Onto the land', habitat: 'SWAMPY SHALLOWS', scene: 'swamp',
    startYears: 4.165e9, oxygen: '~17%', land: true,
    creature: 'Early tetrapod', kind: 'tetrapod', radius: 17,
    desc: 'Your fins have become four legs with wrists and toes. You breathe air and crawl through shallow water and mud.',
    hint: 'Hyneria lurks in the shallows',
    food: '#e8d27a', preyKind: 'arthropod', predator: { kind: 'fish', name: 'Hyneria', count: 3, radius: 36 },
    facts: [
      { title: 'The fish that did push-ups', art: 'tiktaalik', ago: 3.75e8, text: 'Tiktaalik lived about 375 million years ago. It was a fish with a flat head, a neck, lungs and wrist bones in its fins: halfway to a four-legged animal. Its fossils were found in Arctic Canada in 2004.', more: 'Scientists guessed where to dig: rocks of the right age, made in shallow streams. It took several trips to the Arctic to find it.', url: WIKI + 'Tiktaalik' },
      { title: 'Why leave the water?', art: 'crawl', text: 'Warm, shallow swamps often had little oxygen in the water. Animals that could gulp air and crawl from pool to pool had a big advantage.', more: 'Some fish still do this. Mudskippers hop around on land using their fins.', url: WIKI + 'Evolution_of_tetrapods' }
    ],
    extinction: { title: 'The Great Dying', art: 'extVolcano', ago: 2.52e8, text: '252 million years ago, giant volcanoes in Siberia erupted for hundreds of thousands of years. The planet got very hot and the seas lost their oxygen. About 9 out of 10 sea species died: the worst extinction ever. Your lineage survived!', more: 'It is the only mass extinction known to have hit insects hard too.', url: WIKI + 'Permian%E2%80%93Triassic_extinction_event' }
  },
  {
    title: 'Warm-blooded and clever', habitat: 'FOREST AT NIGHT', scene: 'forest',
    startYears: 4.315e9, oxygen: '~20%', land: true,
    creature: 'Early mammal', kind: 'mammal', radius: 16,
    desc: 'Fur, warm blood, sharp senses and a big brain for your size. You feed your babies milk and probably hunt at night, while dinosaurs rule the day.',
    hint: 'Hide from the dinosaurs',
    food: '#f7ce8c', preyKind: 'arthropod', predator: { kind: 'theropod', name: 'meat-eating dinosaur', count: 3, radius: 34 },
    facts: [
      { title: 'Living with dinosaurs', art: 'dinos', ago: 2.25e8, text: 'The first mammal relatives appeared about 225 million years ago, around the same time as the first dinosaurs. Most stayed small until an asteroid struck 66 million years ago.', more: 'Repenomamus, a mammal the size of a badger, was found with a baby dinosaur in its stomach!', url: WIKI + 'Evolution_of_mammals' },
      { title: 'Milk', art: 'platypus', text: 'Every mammal feeds its babies milk, even the platypus, which lays eggs.', more: 'Platypus babies lick milk from patches on their mother\'s skin, because platypuses have no nipples.', url: WIKI + 'Mammal' }
    ],
    extinction: { title: 'The asteroid that ended the dinosaurs', art: 'extAsteroid', ago: 6.6e7, text: '66 million years ago, an asteroid about 10 km wide hit what is now Mexico. Dust blocked the sunlight, and about three out of four species died, including every dinosaur except the birds. Small mammals that could hide and eat almost anything survived and took over the world.', more: 'The crater, called Chicxulub, is about 180 km wide and lies buried under Mexico\'s Yucatán Peninsula.', url: WIKI + 'Chicxulub_impactor' }
  },
  {
    title: 'Thinking and tools', habitat: 'AFRICAN SAVANNA', scene: 'savanna',
    startYears: NOW_YEARS - 2.8e6, oxygen: '21%', land: true,
    creature: 'Early human', kind: 'hominin', radius: 15,
    desc: 'You walk on two legs, make stone tools and live in a group. Your big brain is now your best way to survive.',
    hint: 'Sabre-toothed cats hunt here. Press Space to use fire',
    food: '#e05a5a', preyKind: 'mammal', predator: { kind: 'mammal', name: 'sabre-toothed cat', count: 3, radius: 30, fangs: true }, ability: 'fire',
    facts: [
      { title: 'Fire', art: 'fire', ago: 1e6, text: 'Early humans were using fire at least a million years ago. Fire kept predators away, gave warmth and light, and cooked food so it was easier to eat.', more: 'Cooked food is softer and gives more energy, which may have helped our brains grow bigger.', url: WIKI + 'Control_of_fire_by_early_humans' },
      { title: 'Stone tools', art: 'tools', ago: 3.3e6, text: 'The oldest stone tools we know of are about 3.3 million years old, from Lomekwi in Kenya. Sharp flakes of stone could cut meat and plants.', more: 'Stone tools last almost for ever, so they are some of the best clues about early humans.', url: WIKI + 'Stone_tool' },
      { title: 'Built for running', art: 'running', text: 'Humans are slow sprinters but amazing long-distance runners. We sweat to stay cool, so we can keep going long after most animals must stop.', more: 'People have even beaten horses in a 35 km race in Wales called Man versus Horse.', url: WIKI + 'Endurance_running_hypothesis' }
    ]
  }
];

// A fact with no date of its own (and no ago: null) takes the date of its stage or era.
for (const stage of FORMATION) stage.ago = NOW_YEARS - stage.years;
for (const era of ERAS) for (const fact of era.facts) if (!('ago' in fact)) fact.ago = NOW_YEARS - era.startYears;

const WORLD_FACTS = [
  { title: 'The habitable zone', art: 'zone', text: 'Around every star there is a ring where a planet with the right air could have liquid water. Too close and oceans boil, too far and they freeze.', more: 'Earth sits inside the Sun\'s habitable zone. Venus is too close, and Mars is near the cold outer edge.', url: 'https://science.nasa.gov/exoplanets/habitable-zone/' },
  { title: 'Every star has a limit', art: 'lifetimes', text: 'Stars run out of fuel. Our Sun is about 4.6 billion years old and roughly halfway through its life. Small red dwarfs glow for trillions of years. Giant blue stars burn out in a few million years.', more: 'In about 5 billion years the Sun will run low on fuel and swell into a red giant.', url: WIKI + 'Stellar_evolution' },
  { title: 'How big stars die', art: 'supernova', text: 'A star more than about 8 times as heavy as the Sun ends its life in a giant explosion called a supernova. For a few weeks it can shine brighter than a whole galaxy. Many of the atoms in your body were made inside stars.', more: 'In 1054, astronomers in China saw a supernova bright enough to see in the daytime. What is left of it is the Crab Nebula.', url: WIKI + 'Supernova' },
  { title: 'Planets without a star', art: 'ice', text: 'Rogue planets drift through space with no star. Astronomers have already found many, and there could be billions in our galaxy. Some may hide warm oceans under thick ice.', more: 'A rogue planet has no day and no seasons: just endless night lit by the stars.', url: WIKI + 'Rogue_planet' },
  { title: 'A blanket of air', art: 'greenhouse', text: 'Gases in the air trap heat. Without this greenhouse effect Earth would average about −18°C. With it, Earth averages about 15°C. Venus has far too much and is hotter than an oven.', more: 'Venus is hot enough to melt lead, about 465 °C, because its thick air is mostly carbon dioxide.', url: WIKI + 'Greenhouse_effect' },
  { title: 'Every planet has a limit', art: 'capacity', text: 'A habitat can only feed so many living things. Scientists call this its carrying capacity. In the game it is the most food your world can hold at once.', more: 'When there are too many deer and no wolves, the deer eat all the young trees and then go hungry.', url: WIKI + 'Carrying_capacity' },
  { title: 'Food chains', art: 'foodChain', text: 'Energy flows from the sun to plants, from plants to plant-eaters, and from them to meat-eaters. At each step most of the energy is lost, so there are always far fewer predators than prey.', more: 'Only about a tenth of the energy passes up each step, so a fox must eat many rabbits.', url: WIKI + 'Food_chain' },
  { title: 'Every animal has a limit', art: 'energy', text: 'Each body is a trade-off. Being fast costs energy, armour is heavy, and a brain is hungry: yours uses about a fifth of your energy. More than 99% of all species that ever lived are now extinct.', more: 'A hummingbird\'s heart can beat more than 1,000 times a minute. Being tiny and fast takes lots of energy.', url: WIKI + 'Extinction' },
  { title: 'Disasters shape life', art: 'tree', text: 'Earth has had five huge mass extinctions. Each time, the survivors spread out and evolved into new kinds of life. Without the asteroid 66 million years ago, mammals like us might never have taken over.', more: 'After the dinosaurs died out, mammals spread out and evolved into whales, bats, horses and apes.', url: WIKI + 'Extinction_event' },
  { title: 'Who chooses?', art: 'selection', text: 'In the game you pick which baby carries on. In nature nobody chooses. Babies are born a little different by chance, and the ones that fit their world best survive to have babies of their own. That is natural selection.', more: 'Charles Darwin and Alfred Russel Wallace both worked out natural selection. They shared it with the world in 1858.', url: WIKI + 'Natural_selection' }
];

/* ---------- Your creature ---------- */

const DIETS = {
  plant: { label: 'Herbivore', plant: 12, prey: 0, hint: 'Eat the glowing food', info: 'Herbivores eat plants. Plants cannot run away, but each bite gives less energy. Cows, elephants and pandas are herbivores.' },
  both: { label: 'Omnivore', plant: 8, prey: 20, hint: 'Eat glowing food and prey', info: 'Omnivores eat plants and animals, so they rarely run out of food, but they get a bit less from each. Bears, crows, pigs and humans are omnivores.' },
  meat: { label: 'Carnivore', plant: 0, prey: 30, hint: 'Chase the little prey', info: 'Carnivores eat other animals. Meat is full of energy, but prey runs away and there is less of it. Lions, sharks and owls are carnivores.' }
};

const COLOURS = [
  { body: '#8dedbb', dark: '#3f9b7a', light: '#d9ffe9' },
  { body: '#7cc4f5', dark: '#2f6f9e', light: '#dbefff' },
  { body: '#c9a0f5', dark: '#7552a8', light: '#efe2ff' },
  { body: '#e8eef2', dark: '#7d8f9c', light: '#ffffff' },
  { body: '#f59ac9', dark: '#a84f7d', light: '#ffe0f0' }
];

const design = { name: 'Blip', colour: 0, diet: 'both' };

/* ---------- Inherited variations ---------- */

const MAX_TRAIT_LEVEL = 4;
const GENERATIONS_PER_ERA = 3;
const REPRODUCE_COST = 60;

// names: keyed by the index into ERAS. minEra: the first era that offers the trait.
const TRAITS = {
  speed: { effect: 'Moves 15% faster, but burns 10% more energy.', names: ['Whip-like tail', 'Stronger flagellum', 'More paddling legs', 'Powerful tail fin', 'Sturdier legs', 'Longer running legs', 'Long-distance running'] },
  store: { effect: 'Stores 25 more energy, but moves 4% slower.', names: ['Bigger cell', 'Food storage bubbles', 'Larger body', 'Fatty liver', 'Fat tail', 'Body fat', 'Body fat'] },
  thrift: { effect: 'Uses 12% less energy, but moves 4% slower.', names: ['Tighter membrane', 'Extra mitochondria', 'Efficient gills', 'Streamlined body', 'Better lungs', 'Thicker fur', 'Sweating to stay cool'] },
  armour: { effect: 'Predator bites hurt 25% less, but moves 4% slower.', names: ['Tough cell wall', 'Thicker cell coat', 'Harder shell', 'Bony scales', 'Thick scaly skin', 'Tough hide', 'Thicker skull'] },
  reach: { effect: 'Catches food from 30% further away, but burns 6% more energy.', names: ['Chemical sensors', 'Light-sensing eyespot', 'Compound eyes', 'Pressure-sensing skin', 'Better hearing', 'Whiskers and a keen nose', 'Sharp eyesight'] },
  brain: { minEra: 5, effect: 'Finds food 15% further away, predators notice you later and fire is ready sooner, but uses 12% more energy.', names: { 5: 'Bigger brain', 6: 'Bigger, more wrinkled brain' } }
};

function statsFor(traits) {
  return {
    speed: Math.pow(1.15, traits.speed) * Math.pow(0.96, traits.store + traits.thrift + traits.armour),
    drain: Math.pow(1.1, traits.speed) * Math.pow(0.88, traits.thrift) * Math.pow(1.06, traits.reach) * Math.pow(1.12, traits.brain),
    maxEnergy: 100 + 25 * traits.store,
    damage: Math.pow(0.75, traits.armour),
    reach: Math.pow(1.3, traits.reach) * Math.pow(1.15, traits.brain),
    sight: Math.pow(0.85, traits.brain),
    fireCooldown: 15 * Math.pow(0.8, traits.brain)
  };
}

/* ---------- Music ---------- */

// Generated with Web Audio: soft major chords while calm, a minor pulse with drums in danger.
const music = {
  ctx: null, master: null, on: true, beat: 0, nextBeat: 0, danger: 0,
  calmChords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
  tenseChords: [[57, 60, 64], [53, 57, 60], [52, 55, 59], [57, 60, 64]],
  bells: [0, 2, 4, 7, 9],
  volume: 0.16,
  start() {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.on ? this.volume : 0;
    this.master.connect(this.ctx.destination);
    this.nextBeat = this.ctx.currentTime + 0.1;
  },
  toggle() {
    this.on = !this.on;
    if (this.ctx) this.master.gain.setTargetAtTime(this.on ? this.volume : 0, this.ctx.currentTime, 0.1);
  },
  tone(midi, at, length, type, volume) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(0.4, length / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(this.master);
    osc.start(at);
    osc.stop(at + length + 0.05);
  },
  drum(at) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(140, at);
    osc.frequency.exponentialRampToValueAtTime(45, at + 0.25);
    gain.gain.setValueAtTime(0.5, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    osc.connect(gain).connect(this.master);
    osc.start(at);
    osc.stop(at + 0.35);
  },
  // Called every frame; schedules notes a little ahead of the audio clock.
  update(danger) {
    if (!this.ctx) return;
    this.danger += (danger - this.danger) * 0.03;
    const tense = this.danger > 0.5;
    const beatLength = tense ? 0.3 : 0.5;
    while (this.nextBeat < this.ctx.currentTime + 0.2) {
      const at = this.nextBeat;
      const chords = tense ? this.tenseChords : this.calmChords;
      const chord = chords[Math.floor(this.beat / 8) % chords.length];
      if (this.beat % 8 === 0) for (const note of chord) this.tone(note, at, beatLength * 8, tense ? 'triangle' : 'sine', 0.05);
      if (tense) {
        this.tone(chord[0] - 24, at, beatLength * 0.9, 'triangle', 0.12);
        if (this.beat % 4 === 0 || this.beat % 4 === 3) this.drum(at);
      } else if (this.beat % 2 === 0 && Math.random() < 0.5) {
        this.tone(chord[0] + 12 + pick(this.bells), at, 1.6, 'sine', 0.035);
      }
      this.beat++;
      this.nextBeat += beatLength;
    }
  }
};

/* ---------- World builder ---------- */

const world = { name: 'Tomaria', star: 'sun', orbit: 1, water: 70, air: 100, level: 'survivor' };

const builder = el('builder');
const lifeSection = el('life');
const orbitInput = el('orbit');
const journal = el('journal');
const designer = el('designer');

function formatYears(years) {
  return years >= 1e9 ? (years / 1e9).toFixed(2) + ' billion years' : Math.round(years / 1e6) + ' million years';
}

function formatTemp(tempC) {
  return (tempC < 0 ? '−' : '') + Math.abs(tempC) + '°C';
}

// Average surface temperature and whether liquid water can last.
// Sunlight alone gives 255 K at Earth's distance; Earth's air adds 33 K of greenhouse warming.
// A starless world reports the temperature of its ocean under the ice.
function surface() {
  const star = STARS[world.star];
  if (world.star === 'none') {
    if (world.water === 0) return { state: 'dry', label: 'Frozen rock', advice: 'No star and no water: just a dark, frozen rock. Add water, and heat from deep inside could keep an ocean liquid under the ice.', tempC: -230 };
    return { state: 'ok', label: 'Ice on top · ocean below', advice: 'No star! The surface freezes solid, but heat from the hot core can keep an ocean liquid under the ice, like on Jupiter\'s moon Europa. Life can start at deep-sea vents, but it can never leave the dark ocean.', tempC: 4 };
  }
  const zoneUnit = Math.sqrt(star.luminosity);
  const tempC = Math.round(255 * Math.sqrt(zoneUnit / world.orbit) + 33 * world.air / 100 - 273);
  let state = 'ok';
  let label = 'Liquid water · ' + formatTemp(tempC);
  let advice = 'Liquid water can last here. Life has a chance!';
  if (star.lifetimeYears < FIRST_LIFE_YEARS) {
    state = 'short'; label = 'Star dies too soon';
    advice = 'A blue giant burns through its fuel and explodes as a supernova after about 10 million years. Life on Earth needed hundreds of millions of years just to begin. Pick a longer-lived star.';
  } else if (world.air < 10) {
    state = 'airless'; label = 'No air · ' + formatTemp(tempC);
    advice = 'Almost no air. Without air pressure, liquid water boils away into space. Add more atmosphere.';
  } else if (world.water === 0) {
    state = 'dry'; label = 'Bone dry · ' + formatTemp(tempC);
    advice = 'No water at all. Every living thing we know needs liquid water. Add some oceans.';
  } else if (world.orbit < HZ_INNER * zoneUnit) {
    state = 'hot'; label = 'Too hot · ' + formatTemp(tempC);
    advice = 'Too close! The oceans turn to steam, and steam traps even more heat. This happened to Venus. Move further out.';
  } else if (world.orbit > HZ_OUTER * zoneUnit) {
    state = 'cold'; label = 'Frozen · ' + formatTemp(tempC);
    advice = 'Too far! Not enough starlight arrives, and every ocean freezes solid. Move closer.';
  } else if (tempC > 50) {
    state = 'hot'; label = 'Too hot · ' + formatTemp(tempC);
    advice = 'You are in the habitable zone, but the thick air traps too much heat. Thin the atmosphere or move further out.';
  } else if (tempC < 0) {
    state = 'cold'; label = 'Frozen · ' + formatTemp(tempC);
    advice = 'You are in the habitable zone, but it is still too cold. Thicker air would trap more heat. Or move closer.';
  } else {
    if (world.star === 'red') advice += ' Red dwarfs throw out powerful flares, so be ready.';
    if (!hasLand()) advice += ' This is an ocean world with almost no land, so its animals can never walk ashore.';
  }
  return { state, label, advice, tempC };
}

function hasLand() {
  return world.star !== 'none' && world.water < 96;
}

function orbitDecimals() {
  const step = STARS[world.star].orbit[2];
  return step >= 1 ? 0 : step >= 0.05 ? 2 : 3;
}

function refreshWorld() {
  const star = STARS[world.star];
  const rogue = world.star === 'none';
  const km = world.orbit * AU_KM;
  const condition = surface();
  setText(el('orbitValue'), rogue ? 'No star' : world.orbit.toFixed(orbitDecimals()) + ' AU');
  setText(el('waterValue'), world.water + '% ocean');
  setText(el('airValue'), world.air + "% of Earth's");
  setText(el('habitable'), condition.label);
  setText(el('lifetime'), star.lifetimeLabel);
  setText(el('orbitLabel'), rogue ? 'Drifting in deep space' : km >= 1e9 ? (km / 1e9).toFixed(1) + ' billion km' : Math.round(km / 1e6) + ' million km');
  setText(el('worldAdvice'), condition.advice);
  el('worldAdvice').classList.toggle('good', condition.state === 'ok');
  el('begin').disabled = condition.state !== 'ok';
  orbitInput.disabled = rogue;
}

function selectStar(key) {
  const star = STARS[key];
  world.star = key;
  if (star.orbit) {
    world.orbit = Math.sqrt(star.luminosity);
    orbitInput.min = star.orbit[0];
    orbitInput.max = star.orbit[1];
    orbitInput.step = star.orbit[2];
    orbitInput.value = world.orbit;
  }
  choose(el('starOptions'), 'star', key);
  showFact(builderFact, worldFact(star.fact));
  refreshWorld();
}

el('starOptions').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button) selectStar(button.dataset.star);
});
el('levelOptions').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  world.level = button.dataset.level;
  choose(el('levelOptions'), 'level', world.level);
});
orbitInput.addEventListener('input', () => { world.orbit = Number(orbitInput.value); showFact(builderFact, worldFact('zone')); refreshWorld(); });
el('water').addEventListener('input', event => { world.water = Number(event.target.value); showFact(builderFact, worldFact('capacity')); refreshWorld(); });
el('atmosphere').addEventListener('input', event => { world.air = Number(event.target.value); showFact(builderFact, worldFact('greenhouse')); refreshWorld(); });
el('planetName').addEventListener('input', event => { world.name = event.target.value.trim() || 'Unnamed world'; });

/* ---------- Life simulation ---------- */

const ocean = el('ocean');
const PLAYER_SPEED = 170;
const PREDATOR_CHASE_SPEED = 100;
const PREDATOR_WANDER_SPEED = 55;
const PREDATOR_SIGHT = 170;
const PREY_SIGHT = 120;
const PREY_FLEE_SPEED = 125;
const PREY_WANDER_SPEED = 40;
const FIRE_SECONDS = 4;
const FIRE_SCARE_DISTANCE = 260;
const FACT_SECONDS = 20;

// phase: 'intro' (the planet forms), 'design' (creature designer open) or 'play'.
const life = { eras: [], unlocked: 0, phase: 'intro' };
const keys = new Set();

function currentEra() {
  return life.eras[life.era];
}

// Gives an element the parts of a fact card from #factTemplate.
function makeFactCard(card) {
  card.classList.add('fact');
  card.append(el('factTemplate').content.cloneNode(true));
  return card;
}
const builderFact = makeFactCard(el('builderFact'));
const lifeFact = makeFactCard(el('lifeFact'));
const learn = el('learn');

function worldFact(art) {
  return WORLD_FACTS.find(fact => fact.art === art);
}

// Fills a fact card (an element holding a copy of #factTemplate) and slides the new fact in.
function showFact(card, fact) {
  if (card.fact === fact) return;
  card.fact = fact;
  card.querySelector('.fact-art').innerHTML = artSvg(fact.art, fact.title);
  setText(card.querySelector('strong'), fact.title);
  setText(card.querySelector('p'), fact.text);
  card.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'ease-out' });
}

// The time of day something happened if all of Earth's history were squeezed into one day.
function clockTime(ago) {
  const seconds = Math.round((1 - ago / NOW_YEARS) * 86400);
  return [seconds / 3600, seconds / 60 % 60, seconds % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}

function openLearn(fact) {
  setText(el('learnTitle'), fact.title);
  el('learnArt').innerHTML = artSvg(fact.art, fact.title);
  setText(el('learnText'), fact.text);
  setText(el('learnMore'), fact.more);
  const dated = typeof fact.ago === 'number';
  el('learnClock').hidden = !dated;
  if (dated) {
    el('clockHand').style.setProperty('--turn', (1 - fact.ago / NOW_YEARS) * 360 + 'deg');
    setText(el('clockText'), 'If all of Earth\'s history were squeezed into one day, this happened at ' + clockTime(fact.ago) + '. In real time: ' + formatYears(fact.ago) + ' ago.');
  }
  el('learnLink').href = fact.url;
  learn.showModal();
}

function startLife() {
  const condition = surface();
  const rogue = world.star === 'none';
  life.eras = ERAS.filter(era => !era.land || hasLand());
  // The planet's limit: how much food its habitats can hold at once. Without sunlight there is less.
  life.maxFood = Math.round((8 + 12 * Math.min(1, world.water / 70) * clamp(1 - Math.abs(condition.tempC - 15) / 50, 0.4, 1)) * (rogue ? 0.7 : 1));
  life.maxPrey = Math.max(3, Math.round(life.maxFood / 3));
  // Bodies burn more energy the further the climate is from mild.
  life.climateDrain = 1 + Math.abs(condition.tempC - 15) / 60;
  life.level = LEVELS[world.level];
  life.generation = 1;
  life.eraStartGeneration = 1;
  life.eraStartTraits = { speed: 0, store: 0, thrift: 0, armour: 0, reach: 0, brain: 0 };
  life.paused = false;
  life.time = 0;
  life.phase = 'intro';
  life.formation = FORMATION.filter(stage => !stage.only || stage.only === (rogue ? 'rogue' : 'star'));
  life.stage = 0;
  life.stageTime = 0;
  life.introDecor = buildDecor('vents');
  setText(el('pause'), 'Ⅱ Pause');

  el('timeline').replaceChildren(...life.eras.map(era => {
    const item = document.createElement('li');
    item.textContent = era.title;
    return item;
  }));
  [...el('timeline').children].forEach(item => item.classList.remove('complete', 'current'));

  builder.hidden = true;
  lifeSection.hidden = false;
  el('newWorld').hidden = false;
  el('lineagePanel').hidden = true;
  el('outcome').hidden = true;
  setText(el('worldTitle'), 'PLANET ' + world.name.toUpperCase() + ' · ' + STARS[world.star].label.toUpperCase());
  setText(el('habitatTitle'), 'A PLANET IS BORN');
  showStage();
  ocean.focus();
}

function showStage() {
  const stage = life.formation[life.stage];
  setText(el('eraTitle'), stage.title);
  setText(el('age'), formatYears(stage.years));
  setText(el('gameHint'), 'Stage ' + (life.stage + 1) + ' of ' + life.formation.length + ' · Click or press Space to skip ahead');
  showFact(lifeFact, stage);
}

function advanceIntro() {
  if (life.stage + 1 < life.formation.length) {
    life.stage++;
    life.stageTime = 0;
    showStage();
    return;
  }
  life.phase = 'design';
  openDesigner();
}

/* ---------- Creature designer ---------- */

function refreshDesigner() {
  choose(el('colourOptions'), 'colour', String(design.colour));
  choose(el('dietOptions'), 'diet', design.diet);
  setText(el('dietInfo'), DIETS[design.diet].info);
}

el('colourOptions').replaceChildren(...COLOURS.map((colour, i) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.colour = String(i);
  button.style.background = colour.body;
  button.setAttribute('aria-label', 'Colour ' + (i + 1));
  return button;
}));
el('colourOptions').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  design.colour = Number(button.dataset.colour);
  refreshDesigner();
});
el('dietOptions').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  design.diet = button.dataset.diet;
  refreshDesigner();
});
// The creature must be designed before play can start, so Escape does not close the designer.
designer.addEventListener('cancel', event => event.preventDefault());
el('designerForm').addEventListener('submit', () => {
  design.name = el('creatureNameInput').value.trim() || 'Blip';
  el('lineagePanel').hidden = false;
  el('playerDot').style.background = COLOURS[design.colour].body;
  life.phase = 'play';
  setupEra(0);
  ocean.focus();
});

function openDesigner() {
  refreshDesigner();
  designer.showModal();
}

/* ---------- Eras ---------- */

function setupEra(index) {
  life.era = index;
  const era = currentEra();
  life.unlocked = Math.max(life.unlocked, ERAS.indexOf(era));
  life.generation = life.eraStartGeneration;
  life.generationsInEra = 0;
  life.traits = Object.assign({}, life.eraStartTraits);
  life.stats = statsFor(life.traits);
  life.energy = 50;
  life.x = W / 2;
  life.y = H / 2;
  life.angle = 0;
  life.moving = false;
  life.target = null;
  life.choosing = false;
  life.over = false;
  life.hitTimer = 0;
  life.fireLeft = 0;
  life.fireReady = 0;
  life.disaster = null;
  life.disasterIn = rand(15, 25) * life.level.disasterGap;
  life.note = null;
  life.foodTimer = 0;
  life.preyTimer = 0;
  life.factIndex = 0;
  life.factTimer = 0;
  life.food = [];
  life.prey = [];
  for (let i = 0; i < life.maxFood / 2; i++) spawnFood();
  for (let i = 0; i < life.maxPrey / 2; i++) spawnPrey();
  life.predators = era.predator ? Array.from({ length: era.predator.count }, spawnPredator) : [];
  life.decor = buildDecor(era.scene);
  keys.clear();

  setText(el('eraTitle'), era.title);
  setText(el('habitatTitle'), era.habitat);
  setText(el('creatureName'), design.name + ' · ' + era.creature);
  setText(el('creatureDesc'), era.desc);
  setText(el('oxygen'), era.oxygen);
  setText(el('dietStat'), DIETS[design.diet].label);
  setText(el('gameHint'), DIETS[design.diet].hint + ' • ' + era.hint);
  showFact(lifeFact, era.facts[0]);
  el('evolutionChoices').hidden = true;
  el('outcome').hidden = true;
  [...el('timeline').children].forEach((item, i) => {
    item.classList.toggle('complete', i < index);
    item.classList.toggle('current', i === index);
  });
}

function spawnFood() {
  life.food.push({ x: rand(20, W - 20), y: rand(20, H - 20), phase: rand(0, TAU) });
}

function spawnPrey() {
  life.prey.push({ x: rand(30, W - 30), y: rand(30, H - 30), heading: rand(0, TAU), turnIn: rand(1, 3), fleeing: false });
}

function spawnPredator() {
  return { x: Math.random() < 0.5 ? 60 : W - 60, y: rand(60, H - 60), heading: rand(0, TAU), turnIn: rand(1, 3), chasing: false };
}

function wander(agent, dt) {
  agent.turnIn -= dt;
  if (agent.turnIn <= 0) {
    agent.heading += rand(-1.2, 1.2);
    agent.turnIn = rand(1.5, 3.5);
  }
}

function moveAgent(agent, speed, margin, dt) {
  agent.x += Math.cos(agent.heading) * speed * dt;
  agent.y += Math.sin(agent.heading) * speed * dt;
  if (agent.x < margin || agent.x > W - margin) agent.heading = Math.PI - agent.heading;
  if (agent.y < margin || agent.y > H - margin) agent.heading = -agent.heading;
  agent.x = clamp(agent.x, margin, W - margin);
  agent.y = clamp(agent.y, margin, H - margin);
}

function say(text, seconds) {
  life.note = { text, until: life.time + seconds };
}

/* ---------- Disasters ---------- */

function startDisaster() {
  const type = pick(['asteroid', 'volcano'].concat(world.star === 'red' ? ['flare', 'flare'] : []));
  if (type === 'asteroid') {
    life.disaster = { type, t: 0, warn: 4, x: rand(120, W - 120), y: rand(120, H - 120), radius: 110 };
    say('Asteroid incoming! Get out of the red circle!', 4);
  } else if (type === 'volcano') {
    life.disaster = { type, t: 0, length: 8 };
    say('A volcano erupts! Ash and poison gas spread, and food stops growing.', 4);
  } else {
    life.disaster = { type, t: 0, length: 3 };
    say('Stellar flare! Radiation from your red dwarf is draining your energy.', 3);
  }
}

function endDisaster() {
  life.disaster = null;
  life.disasterIn = rand(25, 40) * life.level.disasterGap;
}

// Advances the current disaster and returns the multiplier it puts on energy use.
function updateDisaster(dt) {
  const disaster = life.disaster;
  if (!disaster) {
    life.disasterIn -= dt;
    if (life.disasterIn <= 0) startDisaster();
    return 1;
  }
  disaster.t += dt;
  if (disaster.type === 'asteroid') {
    if (!disaster.hit && disaster.t >= disaster.warn) {
      disaster.hit = true;
      const inside = item => Math.hypot(item.x - disaster.x, item.y - disaster.y) < disaster.radius;
      if (inside(life)) {
        life.energy -= 35 * life.stats.damage * life.level.bite;
        say('Direct hit! The impact hurt you badly.', 3);
      } else {
        say('Phew! You escaped the impact.', 3);
      }
      life.food = life.food.filter(food => !inside(food));
      life.prey = life.prey.filter(prey => !inside(prey));
      life.decor.push({ type: 'crater', x: disaster.x, y: disaster.y, size: disaster.radius / 70, phase: 0 });
    }
    if (disaster.t >= disaster.warn + 1.2) endDisaster();
    return 1;
  }
  if (disaster.t >= disaster.length) endDisaster();
  return disaster.type === 'volcano' ? 1.8 : 2.5;
}

function useFire() {
  if (life.phase !== 'play' || currentEra().ability !== 'fire' || life.fireReady > 0 || life.over || life.choosing) return;
  life.fireLeft = FIRE_SECONDS;
  life.fireReady = life.stats.fireCooldown;
  say('You wave a burning branch. Predators are scared of fire!', 3);
}

/* ---------- Main update ---------- */

function updateLife(dt) {
  const era = currentEra();
  const stats = life.stats;
  const diet = DIETS[design.diet];
  life.time += dt;

  life.factTimer += dt;
  if (life.factTimer >= FACT_SECONDS && era.facts.length > 1) {
    life.factTimer = 0;
    life.factIndex = (life.factIndex + 1) % era.facts.length;
    showFact(lifeFact, era.facts[life.factIndex]);
  }

  let dx = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  let dy = (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0);
  let step = PLAYER_SPEED * stats.speed * dt;
  if (dx || dy) {
    life.target = null;
  } else if (life.target) {
    dx = life.target.x - life.x;
    dy = life.target.y - life.y;
    const distance = Math.hypot(dx, dy);
    if (distance <= step) {
      step = distance;
      life.target = null;
    }
  }
  const length = Math.hypot(dx, dy);
  life.moving = length > 0;
  if (life.moving) {
    life.x = clamp(life.x + dx / length * step, era.radius, W - era.radius);
    life.y = clamp(life.y + dy / length * step, era.radius, H - era.radius);
    life.angle = Math.atan2(dy, dx);
  }

  const disasterDrain = updateDisaster(dt);
  life.energy -= 2 * stats.drain * life.climateDrain * life.level.drain * disasterDrain * (life.moving ? 1.6 : 1) * dt;
  life.fireLeft = Math.max(0, life.fireLeft - dt);
  life.fireReady = Math.max(0, life.fireReady - dt);

  for (const prey of life.prey) {
    const awayX = prey.x - life.x;
    const awayY = prey.y - life.y;
    prey.fleeing = Math.hypot(awayX, awayY) < PREY_SIGHT;
    // Fleeing prey zig-zags so it is catchable but not trivial.
    if (prey.fleeing) prey.heading = Math.atan2(awayY, awayX) + Math.sin(life.time * 3 + prey.turnIn) * 0.6;
    else wander(prey, dt);
    moveAgent(prey, prey.fleeing ? PREY_FLEE_SPEED : PREY_WANDER_SPEED, 12, dt);
  }

  const eatDistance = (era.radius + 10) * stats.reach;
  const eat = (item, energy) => {
    if (Math.hypot(item.x - life.x, item.y - life.y) > eatDistance) return false;
    life.energy = Math.min(stats.maxEnergy, life.energy + energy);
    return true;
  };
  if (diet.plant) life.food = life.food.filter(food => !eat(food, diet.plant));
  if (diet.prey) life.prey = life.prey.filter(prey => !eat(prey, diet.prey));

  const volcano = life.disaster && life.disaster.type === 'volcano';
  life.foodTimer += dt;
  if (life.foodTimer >= 1.4) {
    life.foodTimer = 0;
    if (life.food.length < life.maxFood && !volcano) spawnFood();
  }
  life.preyTimer += dt;
  if (life.preyTimer >= 2.5) {
    life.preyTimer = 0;
    if (life.prey.length < life.maxPrey) spawnPrey();
  }

  life.hitTimer = Math.max(0, life.hitTimer - dt);
  for (const predator of life.predators) {
    const toPlayerX = life.x - predator.x;
    const toPlayerY = life.y - predator.y;
    const distance = Math.hypot(toPlayerX, toPlayerY);
    const scared = life.fireLeft > 0 && distance < FIRE_SCARE_DISTANCE;
    predator.chasing = !scared && distance < PREDATOR_SIGHT * stats.sight && life.hitTimer === 0;
    if (scared) predator.heading = Math.atan2(-toPlayerY, -toPlayerX);
    else if (predator.chasing) predator.heading = Math.atan2(toPlayerY, toPlayerX);
    else wander(predator, dt);
    moveAgent(predator, (scared || predator.chasing ? PREDATOR_CHASE_SPEED : PREDATOR_WANDER_SPEED) * life.level.predatorSpeed, era.predator.radius, dt);

    if (!scared && life.hitTimer === 0 && distance < era.predator.radius * 0.9 + era.radius * 0.8) {
      life.energy -= 22 * stats.damage * life.level.bite;
      life.hitTimer = 1.6;
      life.target = null;
      if (distance > 0) {
        life.x = clamp(life.x + toPlayerX / distance * 60, era.radius, W - era.radius);
        life.y = clamp(life.y + toPlayerY / distance * 60, era.radius, H - era.radius);
      }
      say('Ouch! The ' + era.predator.name + ' took a bite. Get away!', 2.5);
    }
  }

  if (life.energy <= 0) {
    life.energy = 0;
    showOutcome('Your lineage died out', design.name + ' ran out of energy. Extinction is normal: more than 99% of all species that ever lived are gone. Life tries again.', 'Try this era again', () => setupEra(life.era), false);
  }
}

// dramatic: keeps the tense music playing while the message is shown.
function showOutcome(title, text, buttonLabel, action, dramatic, art) {
  life.over = true;
  el('outcomeArt').hidden = !art;
  el('outcomeArt').innerHTML = art ? artSvg(art, title) : '';
  life.dramatic = dramatic;
  life.outcomeAction = action;
  setText(el('outcomeTitle'), title);
  setText(el('outcomeText'), text);
  setText(el('retry'), buttonLabel);
  el('outcome').hidden = false;
}

function reproduce() {
  const era = currentEra();
  const eraIndex = ERAS.indexOf(era);
  if (life.choosing || life.over || life.energy < REPRODUCE_COST) return;
  life.energy -= REPRODUCE_COST;
  const available = Object.keys(TRAITS).filter(key => life.traits[key] < MAX_TRAIT_LEVEL
    && (key !== 'armour' || era.predator)
    && eraIndex >= (TRAITS[key].minEra || 0));
  if (available.length === 0) {
    inherit(null);
    return;
  }
  const offers = available.sort(() => Math.random() - 0.5).slice(0, 3);
  el('variants').replaceChildren(...offers.map(key => {
    const button = document.createElement('button');
    const name = document.createElement('strong');
    const effect = document.createElement('small');
    name.textContent = TRAITS[key].names[eraIndex];
    const next = life.traits[key] + 1;
    effect.textContent = TRAITS[key].effect + ' Level ' + life.traits[key] + ' → ' + next + (next === MAX_TRAIT_LEVEL ? ' (the most it can evolve)' : ' of ' + MAX_TRAIT_LEVEL) + '.';
    button.append(name, effect);
    button.addEventListener('click', () => inherit(key));
    return button;
  }));
  life.choosing = true;
  el('evolutionChoices').hidden = false;
}

function inherit(traitKey) {
  const era = currentEra();
  if (traitKey) {
    life.traits[traitKey]++;
    life.stats = statsFor(life.traits);
    say('The new generation inherits: ' + TRAITS[traitKey].names[ERAS.indexOf(era)].toLowerCase() + '.', 4);
  } else {
    say('Your lineage has reached the limits of its body plan. No new variations this time.', 4);
  }
  life.choosing = false;
  el('evolutionChoices').hidden = true;
  ocean.focus();
  life.generation++;
  life.generationsInEra++;
  if (life.generationsInEra < GENERATIONS_PER_ERA) return;

  life.eraStartTraits = Object.assign({}, life.traits);
  life.eraStartGeneration = life.generation;
  if (life.era + 1 < life.eras.length) {
    const next = () => setupEra(life.era + 1);
    if (era.extinction) showOutcome(era.extinction.title, era.extinction.text, 'Continue →', next, true, era.extinction.art);
    else next();
    return;
  }
  finish();
}

function finish() {
  const star = STARS[world.star];
  const remaining = star.lifetimeYears - NOW_YEARS;
  const starLimit = world.star === 'none'
    ? 'With no star, nothing will ever burn your planet up, but its hot core will slowly cool over billions of years.'
    : 'Your star still has ' + (remaining > 1e11 ? 'trillions of years' : 'about ' + formatYears(remaining)) + ' of fuel left. Nothing lasts forever, but that is plenty of time.';
  let story = 'Your fish rule a world-wide ocean. With no land to walk on, they can go no further: the planet set the limit.';
  if (currentEra().kind === 'hominin') story = 'From a single cell to a thinking, fire-using human in about 3.8 billion years. Every living thing on Earth, from bacteria to blue whales to you, shares that first ancestor.';
  else if (world.star === 'none') story = 'Your creatures swim in a dark ocean under the ice. With no sunlight and no land, this is as far as they can go: the planet set the limit.';
  showOutcome(world.name + ' is full of life!', story + ' ' + starLimit, 'Build a new world', showBuilder, false);
}

function eraAgeYears() {
  const next = life.eras[life.era + 1];
  const start = currentEra().startYears;
  return start + ((next ? next.startYears : NOW_YEARS) - start) * life.generationsInEra / GENERATIONS_PER_ERA;
}

function dangerLevel() {
  if (life.phase !== 'play') return 0;
  if (life.over) return life.dramatic ? 1 : 0;
  return life.disaster || life.energy < 25 || life.predators.some(predator => predator.chasing) ? 1 : 0;
}

function renderHud() {
  const stats = life.stats;
  const canReproduce = life.energy >= REPRODUCE_COST;
  setText(el('energyText'), Math.round(life.energy) + ' / ' + stats.maxEnergy);
  el('energyBar').style.width = life.energy / stats.maxEnergy * 100 + '%';
  setText(el('generationText'), life.generationsInEra + ' / ' + GENERATIONS_PER_ERA);
  el('generationBar').style.width = life.generationsInEra / GENERATIONS_PER_ERA * 100 + '%';
  setText(el('generation'), String(life.generation));
  setText(el('age'), formatYears(eraAgeYears()));
  setText(el('foodCount'), 'Food ' + life.food.length + '/' + life.maxFood + ' · Prey ' + life.prey.length + '/' + life.maxPrey + " (your planet's limits)");
  el('reproduce').disabled = !canReproduce || life.choosing || life.over;

  const fire = el('useFire');
  fire.hidden = currentEra().ability !== 'fire';
  if (!fire.hidden) {
    fire.disabled = life.fireReady > 0 || life.over;
    setText(fire, life.fireLeft > 0 ? 'Fire is burning!' : life.fireReady > 0 ? 'Fire ready in ' + Math.ceil(life.fireReady) + ' s' : 'Use fire · Space');
  }

  if (life.note && life.note.until < life.time) life.note = null;
  const advice = el('lifeAdvice');
  setText(advice, life.note ? life.note.text : canReproduce ? 'You have enough energy to reproduce!' : 'Collect food to reach ' + REPRODUCE_COST + ' energy, then reproduce.');
  advice.classList.toggle('good', !life.note && canReproduce);
}

/* ---------- Rendering (scenes.js) ---------- */

function drawLife() {
  const era = currentEra();
  renderHabitat({
    scene: era.scene,
    time: life.time,
    decor: life.decor,
    food: life.food,
    foodColor: era.food,
    prey: life.prey,
    preyKind: era.preyKind,
    preySize: era.preyKind === 'mammal' ? 8 : 6,
    predators: life.predators,
    predator: era.predator,
    player: {
      kind: era.kind, size: era.radius, colors: COLOURS[design.colour],
      x: life.x, y: life.y, angle: life.angle, moving: life.moving,
      // Blink while recovering from a bite.
      visible: !(life.hitTimer > 0 && Math.floor(life.time * 12) % 2)
    },
    fireLeft: life.fireLeft,
    fireDistance: FIRE_SCARE_DISTANCE,
    disaster: life.disaster,
    chasing: life.predators.some(predator => predator.chasing)
  });
}

/* ---------- Field guide ---------- */

function eraFacts(era) {
  return era.extinction ? era.facts.concat(era.extinction) : era.facts;
}

function guideEntry(fact) {
  const card = makeFactCard(document.createElement('article'));
  showFact(card, fact);
  return card;
}

function openGuide() {
  const started = !lifeSection.hidden;
  const discovered = started ? FORMATION.concat(ERAS.slice(0, life.unlocked + 1).flatMap(eraFacts)) : [];
  const entries = WORLD_FACTS.concat(discovered).map(guideEntry);
  const hidden = FORMATION.length + ERAS.flatMap(eraFacts).length - discovered.length;
  if (hidden > 0) {
    const more = document.createElement('p');
    more.textContent = hidden + ' more discoveries are waiting. Evolve further to unlock them.';
    entries.push(more);
  }
  el('guideEntries').replaceChildren(...entries);
  journal.showModal();
}

/* ---------- Controls and main loop ---------- */

function showBuilder() {
  lifeSection.hidden = true;
  builder.hidden = false;
  el('newWorld').hidden = true;
}

const KEY_DIRECTIONS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
};

function gameHasKeys(event) {
  return !lifeSection.hidden && !journal.open && !designer.open && !learn.open && event.target.tagName !== 'INPUT';
}

document.addEventListener('keydown', event => {
  if (!gameHasKeys(event)) return;
  if (event.code === 'Space') {
    // Handled here so a focused button is not clicked as well.
    event.preventDefault();
    if (event.repeat) return;
    if (life.phase === 'intro') advanceIntro();
    else useFire();
    return;
  }
  const direction = KEY_DIRECTIONS[event.code];
  if (!direction) return;
  keys.add(direction);
  event.preventDefault();
});
document.addEventListener('keyup', event => {
  if (event.code === 'Space' && gameHasKeys(event)) event.preventDefault();
  keys.delete(KEY_DIRECTIONS[event.code]);
});
window.addEventListener('blur', () => keys.clear());

// Browsers only allow sound to start after the player interacts with the page.
for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, () => music.start(), { once: true });

function aimAtPointer(event) {
  const point = pointerToField(event);
  if (point) life.target = point;
}
ocean.addEventListener('pointerdown', event => {
  if (life.phase === 'intro') {
    advanceIntro();
    return;
  }
  ocean.setPointerCapture(event.pointerId);
  aimAtPointer(event);
});
ocean.addEventListener('pointermove', event => { if (event.buttons && life.phase === 'play') aimAtPointer(event); });

el('begin').addEventListener('click', startLife);
el('newWorld').addEventListener('click', showBuilder);
el('reproduce').addEventListener('click', reproduce);
el('useFire').addEventListener('click', useFire);
el('retry').addEventListener('click', () => life.outcomeAction());
el('journalButton').addEventListener('click', openGuide);
el('closeJournal').addEventListener('click', () => journal.close());
el('closeLearn').addEventListener('click', () => learn.close());
// A fact card's picture or Learn more button opens the whole fact.
document.addEventListener('click', event => {
  const card = event.target.closest('.fact');
  if (card && event.target.closest('button')) openLearn(card.fact);
});
el('musicButton').addEventListener('click', () => {
  music.start();
  music.toggle();
  setText(el('musicButton'), music.on ? '♪ Music on' : '♪ Music off');
});
el('pause').addEventListener('click', () => {
  life.paused = !life.paused;
  setText(el('pause'), life.paused ? '▶ Resume' : 'Ⅱ Pause');
});

let lastFrame = performance.now();
function frame(now) {
  // Cap the step so a background tab does not resume with one huge jump.
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const running = !life.paused && !journal.open && !designer.open && !learn.open;
  if (!builder.hidden) {
    renderSpace(dt);
  } else if (life.phase !== 'play') {
    if (running) {
      life.time += dt;
      if (life.phase === 'intro') {
        life.stageTime += dt;
        if (life.stageTime >= INTRO_STAGE_SECONDS) advanceIntro();
      }
    }
    renderFormation(life.formation[life.stage], Math.min(1, life.stageTime / INTRO_STAGE_SECONDS), life.time, life.introDecor);
  } else {
    if (running && !life.choosing && !life.over) updateLife(dt);
    drawLife();
    renderHud();
  }
  music.update(builder.hidden ? dangerLevel() : 0);
  requestAnimationFrame(frame);
}

selectStar(world.star);
requestAnimationFrame(frame);
