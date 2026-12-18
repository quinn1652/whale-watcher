// Gray whales, transcribed from Our Wild Puget Sound's "Puget Sound Gray Whales"
// (see SOURCES in ./index.ts). "The Sounders" are gray whales that stop in Puget Sound
// (mainly Whidbey Basin) each spring since 1990 to eat ghost shrimp on their way north.
// Gray whales are ID'd by the mottled white patches on their back, sides and dorsal ridge
// "knuckles". seen = first-last year seen in Puget Sound (with gaps).

import { defineGroup } from './parse';

const S = 'owps-grays' as const;

export const GRAYS = [
  defineGroup({
    key: 'Sounders', species: 'gray', source: S,
    notes: [
      'Arrive skinny from the Baja lagoons and fatten up on ghost and sand shrimp. They used to come March to May; now some arrive earlier, stay later, or skip the rest of the trip north.',
      'They feed on the tidal flats at high tide, in water barely deep enough to swim in. Most gray whales are "righties" and roll onto their right side to feed.',
    ],
    members: [
      'CRC21 | Shackleton | M | | seen=1990-2023',
      'CRC22 | Earhart | F | | seen=1990-2025',
      'CRC37 | | ? | | seen=1988',
      'CRC44 | Dubknuck | M | | seen=1991-2022',
      'CRC49 | Patch | M | | seen=1991-2020',
      'CRC53 | Little Patch | M | | seen=1991-2026',
      'CRC56 | Stardust | M | | seen=1991-2026',
      'CRC185 | Gisborne | M | | seen=2018-2023',
      'CRC356 | Carson | M | | seen=1999-2026',
      'CRC383 | Cascade | M | | seen=1999-2025',
      'CRC396 | | F | | seen=1999-2009 status=missing',
      'CRC531 | Gretchen | F | | seen=2000-2026',
      'CRC543 | | ? | | seen=2000-2025',
      'CRC723 | Lucyfer | M | | seen=2000-2022',
      'CRC1364 | | ? | | seen=2021',
      'CRC2234 | | ? | | seen=2018',
      'CRC2246 | Azulão | F | | seen=2018-2026',
      'CRC2249 | Hattie | ? | | seen=2019-2026',
      'CRC2255 | | F | | seen=2019-2021',
      'CRC2261 | | ? | | seen=2020-2021',
      'CRC2262 | | ? | | seen=2020',
      'CRC2356 | Stalwart | ? | | seen=2020-2026',
      'CRC2362 | Thidwick | F | | seen=2021-2026',
      'CRC2426 | | ? | | seen=2025-2026',
      'CRC2440 | Tahoma/Gus | ? | | seen=2022-2026',
      'CRC2441 | | ? | | seen=2022-2024',
      'CRC2447 | | ? | | seen=2022',
      'CRC2460 | | ? | | seen=2022',
      'CRC2506 | | ? | | seen=2023',
      'CRC2557 | | ? | | seen=2024-2025',
      'Shrimp | Shrimp | ? | | seen=2021',
    ],
    past: ['CRC2259 | | M | -2025 | seen=2020-2024'],
    details: {
      CRC21: {
        behaviors: ['shallow-feeder'],
        traits: ['Rarely shows his fluke when diving, probably from an old injury to his tail stock.'],
        travelsWith: ['CRC22'],
        fact: 'Shackleton and Earhart were among the first Sounders in 1990 and pioneered the risky trick of feeding in the shallows.',
      },
      CRC22: {
        behaviors: ['shallow-feeder'],
        traits: ['Injury scar on her left side from a 2017 boat strike (recovered).'],
        travelsWith: ['CRC21'],
        notes: ['One of the few female Sounders. Usually seen only every other year, so she probably has calves in the off years.'],
      },
      CRC44: {
        traits: ['A distinctive "double knuckle" on his dorsal ridge.'],
        fact: 'Gray whale Dubknuck is named for the "double knuckle" on his back. He has visited Puget Sound almost every spring since 1991.',
        notes: ['Looked very thin in April 2022.'],
      },
      CRC49: {
        traits: ['Large white patch on his right side.'],
        fact: 'In 2010 Bigg\'s orcas, including T87, attacked gray whale Patch in Saratoga Passage. He rolled belly-up until they gave up, then got away.',
        notes: ['Returned every year 1991-2020; not seen in 2021 or 2022.'],
      },
      CRC53: {
        behaviors: ['lunge-feeder', 'early-arrival'],
        traits: ['White patch on his left side that looks like Pac-Man.', 'Two long white patches on the right side of his face.', 'Usually shows his left fluke tip while foraging.'],
        fact: "Gray whale Little Patch shows up early to 'beat the buffet rush', sometimes in December. He eats so greedily that locals call him 'Little Pig'.",
      },
      CRC185: { notes: ['A well-known Pacific Coast Feeding Group whale who joined the Sounders in 2018.'] },
      CRC383: { behaviors: ['shallow-feeder'], notes: ['Filmed feeding in shallows with CRC531 off Camano Island and lifting his head high, maybe to sift mud through his baleen.'] },
      CRC396: { notes: ['Not seen anywhere since 2016.'] },
      CRC531: { behaviors: ['shallow-feeder'], notes: ['Filmed feeding so shallow her back stayed out of the water. Skipped the 2023-24 season and came back in December 2024.'] },
      CRC543: { notes: ['Came back in 2022 after more than 20 years away.'] },
      CRC723: { notes: ['Named Lucy until found to be male, so now Lucyfer. Often in Saratoga Passage and Possession Sound.'] },
      CRC2259: { notes: ['Found dead in San Francisco Bay in April 2025, killed by a ship strike despite being healthy.'] },
      CRC2262: { travelsWith: ['CRC2259'], notes: ['First seen with CRC2259 in 2020, feeding in the Snohomish River delta.'] },
      CRC2440: {
        traits: ['Prominent white patch on top of the back, in front of the dorsal ridge.'],
        notes: ['First seen near Victoria in January 2022. Known for passing close to shore and for long stays in busy waters; nicknamed Gus in Port Susan. Some barrel rolls hinted at male, unconfirmed.'],
      },
      Shrimp: { notes: ['Showed up thin in Oro Bay, Anderson Island in November 2021. Locals watched over it for a month and named it Shrimp.'] },
    },
  }),
];
