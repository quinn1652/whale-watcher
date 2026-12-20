// Southern Resident killer whales (J, K and L pods), transcribed from Orca Conservancy's
// "Meet the Southern Residents" (see SOURCES in ./index.ts). Notes are paraphrased;
// statuses are as of the read date. Key ancestors (J1 Ruffles, L41 Mega...) are included
// as past members so family links resolve.
//
// Updated Dec 20, 2026 from the Center for Whale Research 2026 census (as of July 1, 2026:
// 76 whales, J 27 / K 15 / L 34; reported by the Puget Sound Institute, Oct 12, 2026):
// J64 died, K47 is K43's daughter, L130 is L91's calf, and L129 died.
//
// Saddle patch vocabulary from the guide: closed, open, finger (a dark finger reaching
// into the gray), hook / checkmark, vertical notch. Left and right sides often differ.

import { defineGroup, type GroupDef } from './parse';

const S = 'oc-srkw' as const;
const srkw = (pod: string, def: Omit<GroupDef, 'species' | 'source' | 'pod'>) =>
  defineGroup({ ...def, pod, species: 'srkw', source: S });

export const SRKW = [
  // ---- J Pod --------------------------------------------------------------------------
  srkw('J', {
    key: 'J-ancestors',
    members: [],
    past: [
      'J1 | Ruffles | M | -?',
      'J2 | Granny | F | -2016',
      'J7 | Sucia | F | -?',
      'J10 | | F | -?',
    ],
    notes: ['Not a family group: famous J Pod elders the living whales trace back to.'],
    details: {
      J1: { notes: ['Sired at least 16 known calves, including J22, J27, J46, K37, K43 and L103.'] },
      J2: { behaviors: ['matriarch'], notes: ['Led all of J Pod until she died in 2016.'] },
    },
  }),
  srkw('J', {
    key: 'J11s', matriarch: 'J31', travelsWith: ['J22s'],
    members: [
      'J27 | Blackberry | M | 1991 | mom=J11 dad=J1',
      'J31 | Tsuchi | F | 1995 | mom=J11',
      'J39 | Mako | M | 2003 | mom=J11',
      'J56 | Tofino | F | 2019 | mom=J31',
    ],
    past: ['J11 | | F | -2008'],
    notes: ['J11 died in 2008; J27 and J31 raised their 5-year-old brother J39 themselves.'],
    details: {
      J27: {
        traits: ['Tall adult-male dorsal fin.', 'Left saddle fully open; right saddle only slightly open with a short, pointed finger.'],
        travelsWith: ['J31', 'J39', 'J26'],
        fact: 'When their mom J11 died in 2008, J27 Blackberry and his sister J31 raised their 5-year-old brother J39. Orphans that young rarely survive.',
        notes: ['Born November 1991. One of the most popular Southern Residents.', 'Close to J26 Mike, a male born the same year; they sometimes travel together.'],
      },
      J31: {
        traits: ['Jagged pattern behind the subocular notch (below her eye patch).'],
        behaviors: ['grieving'],
        notes: ['Name is Japanese for melon-headed whale.', 'Carried dead calves in 2016 and on Oct 3, 2026.'],
      },
      J39: {
        behaviors: ['vulnerable'],
        travelsWith: ['J38'],
        notes: ['Name comes from the Japanese for sperm whale.', 'Had fishing gear in his mouth in August 2015; it came free with no visible injury.', 'Listed in poor body condition in June 2023.'],
      },
      J56: {
        behaviors: ['vulnerable'],
        travelsWith: ['J40', 'J46'],
        fact: 'J56 Tofino is named after the town off Vancouver Island where she was first seen in 2019.',
        notes: ['First seen May 2019 off Tofino, BC (one heading in the guide says 2010; the text says 2019).', 'Listed in very poor body condition (BC1) for three straight years through 2023.'],
      },
    },
  }),
  srkw('J', {
    key: 'J14s', matriarch: 'J37',
    members: [
      'J37 | Hy\'Shqa | F | 2001 | mom=J14',
      'J40 | Suttles | F | 2004 | mom=J14',
      'J45 | Se-Yi-Chnn | M | 2009 | mom=J14 dad=L41',
      'J49 | T\'ilem I\'nges | M | 2012 | mom=J37 dad=L79',
      'J59 | Sxwyeqólh | F | 2022 | mom=J37',
      'J63 | Ts\'ele7álhse | F | 2025 | mom=J40',
    ],
    past: ['J14 | Samish | F | -?'],
    notes: ['Most J14s were named by the Samish Nation in traditional potlatch ceremonies.'],
    details: {
      J37: {
        behaviors: ['matriarch'],
        traits: ['Dorsal fin hooks near the top with a pointed tip, plus a small bump in the middle of the trailing edge.'],
        notes: ['Name means "blessing" or "thank you" in Coast Salish.'],
      },
      J40: {
        behaviors: ['babysitter'],
        traits: ['Fin and saddle look a lot like her great-grandmother J2 Granny\'s.'],
        travelsWith: ['J31', 'J56'],
        fact: 'J40 Suttles was J Pod\'s famous babysitter. In 2025 she finally had a calf of her own, J63.',
        notes: ['Often with J31 and J56, so much that researchers took months to work out who J56\'s mother was.', 'Named for anthropologist Wayne Suttles.'],
      },
      J45: { notes: ['Name means "younger sibling" in Coast Salish.'] },
      J49: { notes: ['Name means "singing grandchild".'] },
      J59: { fact: 'J59\'s Samish name, Sxwyeqólh, means "Reason for Hope Child".' },
      J63: { notes: ['First seen Apr 2, 2025 in central Puget Sound.', 'Named Sept 6, 2026: "the heart of the Salish Sea".'] },
    },
  }),
  srkw('J', {
    key: 'J16s', matriarch: 'J16',
    members: [
      'J16 | Slick | F | ~1972 | mom=J7',
      'J26 | Mike | M | 1991 | mom=J16',
      'J36 | Alki | F | 1999 | mom=J16 dad=L41',
      'J42 | Echo | F | 2007 | mom=J16 dad=J26',
    ],
    past: ['J50 | Scarlet | F | 2014-? | mom=J16', 'J52 | Sonic | ? | -2017 | mom=J36 dad=J26', 'J64 | | ? | 2025-2025 | mom=J42'],
    details: {
      J16: {
        behaviors: ['matriarch'],
        traits: ['Right saddle: fully open vertical notch, almost identical to J42\'s. Left saddle: finger.'],
        notes: ['Believed to be the oldest whale in J Pod. First thought to be male.', 'Had 6 calves, 3 alive; had J50 Scarlet at about 43.'],
      },
      J26: {
        traits: ['Tall adult-male dorsal fin.'],
        travelsWith: ['J27'],
        fact: 'J26 is named Mike after orca researcher Michael Bigg. Ken Balcomb pointed at the newborn calf and shouted "MIKE!"',
        notes: ['So young when first seen in fall 1991 that his umbilical cord was still attached.', 'A devoted big brother to J50 Scarlet during her illness.', 'Father of J42 and J52, and likely of L118.'],
      },
      J36: {
        behaviors: ['grieving'],
        notes: ['Name means "future" in Chinook Jargon; chosen in a newspaper contest near the millennium.', 'Several failed pregnancies; carried a near-full-term dead calf in Rosario Strait on Sept 12, 2025.'],
      },
      J42: {
        traits: ['Open hook saddles on both sides; the right one is nearly identical to her mother J16\'s.'],
        notes: ['Named for echolocation.', 'Her first calf to be seen alive (J64) was first seen Sept 18, 2025, but went missing about a month later.'],
      },
      J64: { notes: ['Calf of J42 first seen Sept 18, 2025; not seen with J Pod on Oct 23, 2025. The CWR 2026 census counts it as a birth and a death.'] },
      J50: { notes: ['Born with rake marks from a difficult birth that other whales may have helped with.'] },
    },
  }),
  srkw('J', {
    key: 'J17s', matriarch: 'J35',
    members: [
      'J35 | Tahlequah | F | 1998 | mom=J17',
      'J44 | Moby | M | 2009 | mom=J17 dad=L41',
      'J46 | Star | F | 2009 | mom=J28 dad=J1',
      'J47 | Notch | M | 2010 | mom=J35',
      'J53 | Kiki | F | 2015 | mom=J17 dad=L41',
      'J57 | Phoenix | M | 2020 | mom=J35',
      'J65 | | M | 2026 | mom=J35',
    ],
    past: [
      'J17 | Princess Angeline | F | -2019',
      'J28 | | F | -2016 | mom=J17',
      'J54 | | M | 2015-2016 | mom=J28',
      'J61 | | F | 2024-2024 | mom=J35',
      'J60 | | M | 2023-2023 | mom=J46',
    ],
    details: {
      J35: {
        behaviors: ['matriarch', 'grieving'],
        fact: 'In 2018 J35 Tahlequah carried her dead calf for 17 days and over 1,000 miles, the "Tour of Grief". Her family took turns carrying it so she could rest.',
        notes: ['Became matriarch after losing her sister (2016) and mother (2019).', 'Carried J61 after it died in Dec 2024.', 'Had son J65 in October 2026, her third son.'],
      },
      J44: { behaviors: ['vulnerable'], travelsWith: ['J46', 'J47'] },
      J46: {
        travelsWith: ['J44', 'J47', 'J31', 'J56'],
        notes: ['After losing her mother in 2016 she tried to care for her nursing brother J54, offering him salmon.', 'Probable mother of J60 (Dec 2023), which was never seen nursing.'],
      },
      J47: {
        traits: ['A prominent notch in the middle of his dorsal fin\'s trailing edge (old injury, cause unknown).', 'Right saddle fully open; left mostly closed with a short, pointed finger.'],
        behaviors: ['playful'],
        travelsWith: ['J35', 'J57', 'J51'],
        fact: 'J47 is called Notch for the big notch in his dorsal fin. It makes him one of the easiest Residents to ID.',
        notes: ['Has stuck close to his mother since 2018 and loves playing with little brother J57.'],
      },
      J53: { notes: ['Kiki is short for Kikisoblu, the Lushootseed name of Chief Seattle\'s daughter.'] },
      J57: {
        behaviors: ['playful'],
        travelsWith: ['J47', 'J58'],
        fact: 'J57 was named Phoenix after the bird that rises from the ashes. He was born two years after the "Tour of Grief".',
      },
      J65: { notes: ['First seen Oct 19, 2026, nursing from J35. No nickname yet.'] },
    },
  }),
  srkw('J', {
    key: 'J19s', matriarch: 'J19',
    members: [
      'J19 | Shachi | F | 1979',
      'J41 | Eclipse | F | 2005 | mom=J19',
      'J51 | Nova | M | 2015 | mom=J41',
      'J58 | Crescent | F | 2020 | mom=J41',
      'J62 | | F | 2024 | mom=J41',
    ],
    past: ['J29 | | ? | 1993-1993 | mom=J19'],
    details: {
      J19: {
        behaviors: ['matriarch', 'babysitter'],
        fact: 'Since J2 Granny died in 2016, J19 Shachi seems to lead all of J Pod. She swims at the front and calls the pod together with tail slaps.',
        notes: ['Was a well-known babysitter before having her own calves.'],
      },
      J41: {
        behaviors: ['babysitter'],
        fact: 'J41 Eclipse had her first calf at just 10 years old, the youngest known Southern Resident mom. A whale-watch boat saw her give birth to J58 in 2020.',
        notes: ['A whale-watch crew near Race Rocks witnessed the birth of J58 in September 2020.'],
      },
      J51: { travelsWith: ['J19', 'J47'], notes: ['Often travels with grandmother J19; had "play dates" with J47.'] },
      J58: { behaviors: ['playful'], travelsWith: ['J57'], notes: ['Birth witnessed by a whale-watch boat on Sept 24, 2020.'] },
      J62: { notes: ['First seen Dec 30, 2024, tucked between J41 and J19; at first mistaken for J61.'] },
    },
  }),
  srkw('J', {
    key: 'J22s', matriarch: 'J22', travelsWith: ['J11s'],
    members: ['J22 | Oreo | F | 1985 | mom=J10 dad=J1', 'J38 | Cookie | M | 2003 | mom=J22'],
    past: ['J34 | Doublestuff | M | 1998-2016 | mom=J22'],
    details: {
      J22: { behaviors: ['babysitter'], fact: 'J22 is Oreo, and her sons were Doublestuff and Cookie.', notes: ['Babysat J38 and J39 together when they were calves.'] },
      J38: {
        traits: ['Tall, wide, hooked dorsal fin that rounds at the top.', 'Saddles like his mother\'s, with a clear finger on both sides.'],
        travelsWith: ['J39'],
        notes: ['Took researchers until 2009 to confirm he was male.'],
      },
    },
  }),

  // ---- K Pod --------------------------------------------------------------------------
  srkw('K', {
    key: 'K12s', matriarch: 'K12',
    members: [
      'K12 | Sequim | F | ~1972',
      'K22 | Sekiu | F | 1987 | mom=K12',
      'K33 | Tika | M | 2001 | mom=K22 dad=L41',
      'K37 | Rainshadow | M | 2003 | mom=K12 dad=J1',
      'K43 | Saturna | F | 2010 | mom=K12 dad=J1',
      'K47 | | F | 2025 | mom=K43',
    ],
    notes: ['K Pod is the smallest pod and ranges from BC to Northern California; it visited Monterey Bay twice in March 2025.'],
    details: {
      K12: {
        behaviors: ['matriarch'],
        fact: 'K12 Sequim\'s eye patch was printed on the base of a pro snowboard. Three K12s have been on that board!',
        notes: ['Oldest female in K Pod. Was close to J1 and J2.', 'Her eye patch was on the 2021-22 Lib Tech Orca snowboard.'],
      },
      K22: {
        traits: ['Right saddle very open, like K20\'s; left slightly less open and darker. Thin black sweeping lines through both.'],
        behaviors: ['adopter'],
        notes: ['Cared for her orphaned niece K39 in 2006.'],
      },
      K33: { traits: ['Tall adult-male fin; closed saddles on both sides.'], notes: ['Name means "swift" in Chinook Jargon.', 'Eye patch on the 2022-23 Lib Tech snowboard.'] },
      K37: {
        traits: ['Fresh notch in the middle of his dorsal fin\'s trailing edge since summer 2024, probably from orca teeth.'],
        notes: ['Wore a research suction-cup tag in Sept 2020.', 'Eye patch on the 2020-21 Lib Tech snowboard.'],
      },
      K43: { traits: ['Open saddles on both sides with dark, brushstroke-like streaks.'], notes: ['Named after Saturna Island.', 'Mother of K47, the first K Pod calf since 2022 (CWR 2026 census).'] },
      K47: { travelsWith: ['K43', 'K36'], notes: ['Found from shore in Shoreline, WA on Dec 9, 2025. The CWR 2026 census confirmed her as a female and K43\'s calf.'] },
    },
  }),
  srkw('K', {
    key: 'K13s', matriarch: 'K20',
    members: [
      'K20 | Spock | F | 1986 | mom=K13',
      'K27 | Deadhead | F | 1994 | mom=K13 dad=J1',
      'K38 | Comet | M | 2004 | mom=K20 dad=L41',
      'K45 | Prosper | F | 2022 | mom=K20',
    ],
    past: ['K13 | | F | -?', 'K44 | | M | 2011-2022 | mom=K27'],
    details: {
      K20: {
        traits: ['Open, pigmented saddles on both sides.', 'Straight-backed "sprouting" fin like a young male\'s. Researchers thought she was male until 2004.'],
        notes: ['Named after Spock from Star Trek.'],
      },
      K27: { traits: ['Closed saddles on both sides, unlike her siblings.'], notes: ['Named for Grateful Dead fans, not the floating-log boating term.'] },
      K38: { traits: ['Closed saddles on both sides, like his father L41.'] },
      K45: {
        fact: 'K45 is Prosper, daughter of Spock. Live long and prosper!',
        notes: ['First filmed by a fisherman off Oregon in April 2022; first K Pod calf since 2011.', 'Confirmed female from a photo of her belly mid-breach.'],
      },
    },
  }),
  srkw('K', {
    key: 'K14s', matriarch: 'K14', travelsWith: ['K16s'],
    members: [
      'K14 | Lea | F | 1977 | mom=K3',
      'K36 | Yoda | F | 2003 | mom=K14 dad=L41',
      'K42 | Kelp | M | 2008 | mom=K14 dad=L41',
    ],
    notes: ['K14 and K16 are sisters who each lead their own matriline, which is unusual.'],
    details: {
      K14: { traits: ['Pointed fin tip that looks like a Bigg\'s, with a small nick at the top.'], notes: ['Her name went Leia → Leon (thought male) → Lea.'] },
      K36: {
        behaviors: ['babysitter'],
        traits: ['Left saddle slightly open; right nearly closed with a thin finger.', 'Noticeable bend at the top back of her fin.'],
        travelsWith: ['K47'],
        notes: ['Named after Yoda. Often spends time with young whales.'],
      },
      K42: { traits: ['Tall, narrow sprouting fin with a slight curve on the back edge; closed saddles both sides.'], notes: ['Named after bull kelp.'] },
    },
  }),
  srkw('K', {
    key: 'K16s', matriarch: 'K16', travelsWith: ['K14s'],
    members: ['K16 | Opus | F | 1985 | mom=K3', 'K35 | Sonata | M | 2002 | mom=K16 dad=L41'],
    past: ['K21 | Cappuccino | M | -?'],
    details: {
      K16: { notes: ['"Adopted mother" of unrelated male K21 Cappuccino.', 'Seen in the rare Sept 2021 clash where Residents chased off the T65As and T65Bs.'] },
      K35: {
        traits: ['Tall, narrow fin with a more pointed tip and straight back edge than most Resident males; closed saddles.'],
        behaviors: ['hunter'],
        fact: 'Researchers tagged K35 Sonata and recorded him diving 500 feet to catch a salmon: echolocation clicks, a buzz, then a crunch!',
      },
    },
  }),

  // ---- L Pod --------------------------------------------------------------------------
  srkw('L', {
    key: 'L-ancestors',
    members: [],
    past: [
      'L41 | Mega | M | -2019',
      'L78 | Gia | M | -?',
      'L79 | Skana | M | -?',
      'L57 | Faith | M | -?',
      'L85 | Mystery | M | -2024',
    ],
    notes: ['Not a family group: L Pod males who fathered many living whales.'],
    details: {
      L41: { notes: ['Fathered many living whales across all three pods (J36, J44, J45, J53, K33, K35, K36, K38, K42, L106, L116...).'] },
      L85: { notes: ['Last of the original L12 matriline; declared deceased in 2024.'] },
    },
  }),
  srkw('L', {
    key: 'L4s', matriarch: 'L55',
    members: [
      'L55 | Nugget | F | 1977 | mom=L4',
      'L82 | Kasatka | F | 1990 | mom=L55',
      'L86 | Surprise | F | 1991 | mom=L4',
      'L103 | Lapis | F | 2003 | mom=L55 dad=J1',
      'L106 | Pooka | M | 2005 | mom=L86 dad=L41',
      'L109 | Takoda | M | 2007 | mom=L55',
      'L116 | Finn | M | 2010 | mom=L82 dad=L41',
      'L118 | Jade | F | 2011 | mom=L55 dad=J26',
      'L123 | Lazuli | M | 2015 | mom=L103',
      'L125 | Element | F | 2021 | mom=L86',
    ],
    past: ['L4 | | F | -?', 'L96 | Bernardo | ? | -1997 | mom=L55', 'L112 | Sooke | F | -? | mom=L86'],
    notes: ['L Pod is the largest pod and ranges from BC to Monterey Bay.', 'L55\'s line has gemstone names: Nugget, Lapis, Jade, Lazuli.'],
    details: {
      L55: { behaviors: ['matriarch'], notes: ['Had her first calf at 13.', 'One of 19 orcas that spent 30 days in Dyes Inlet in Oct 1997.'] },
      L82: { notes: ['Name is Russian for both "darling" and "killer whale".', 'Researchers saw other whales tail-slap and toss her around right after her birth.'] },
      L86: {
        fact: 'L86 is named Surprise because her mom wasn\'t thought to be having calves anymore. Her own calf L125 is named Element, as in "element of surprise".',
        notes: ['One header in the guide says born 1995; the text says 1991.', 'The skeleton of her calf L112 Sooke is on display at The Whale Museum in Friday Harbor.'],
      },
      L106: { traits: ['Tall sprouting fin with a pronounced kink near the top, a family trait.', 'Closed bump saddles. Easy to confuse with L109.'] },
      L109: { traits: ['More triangular fin than L106, with closed bump saddles and a slight attached finger on each side.'], notes: ['Name means "friend to everyone". First seen near Monterey Bay.'] },
      L116: { traits: ['Kink near the top of his fin, like many L4s.'] },
      L118: { traits: ['Mostly closed saddles with a small finger each side, and a black gap between the ridge and the saddle.'] },
      L125: { traits: ['Big eye patch, like her grandmother L55\'s.'], notes: ['Sex confirmed from a breach photo.'] },
    },
  }),
  srkw('L', {
    key: 'L11s', matriarch: 'L77', travelsWith: ['L25s', 'L32s'],
    members: [
      'L77 | Matia | F | 1987 | mom=L11',
      'L94 | Calypso | F | 1995 | mom=L11',
      'L113 | Cousteau | F | 2009 | mom=L94',
      'L119 | Joy | F | 2012 | mom=L77 dad=L78',
      'L121 | Windsong | M | 2015 | mom=L94',
      'L124 | Whistle | F | 2018 | mom=L77',
      'L126 | Ken | M | 2023 | mom=L119',
      'L127 | Scuba | F | 2023 | mom=L94',
    ],
    past: ['L11 | | F | -?'],
    notes: ['Part of the "Greater L12s" with L22 and L25.', 'L94\'s family is named after Jacques Cousteau: Calypso, Cousteau, Windsong, Scuba.'],
    details: {
      L77: { traits: ['Small notch near the top of her fin; fully open hook saddle on one side, slightly open notch saddle on the other.'] },
      L94: { traits: ['Small nick near the top of her fin; left saddle is a checkmark-shaped open hook, right is a finger saddle.'] },
      L113: { traits: ['Similar saddles on both sides with a short, pointed finger.'] },
      L119: {
        fact: 'Three months after she was first seen in 2012, baby L119 vanished and was presumed dead. She turned up again a year later, so they named her Joy.',
      },
      L124: { notes: ['Spotted on live TV aerial footage in January 2019.', 'Named for orca whistles.'] },
      L126: { notes: ['Named Ken after researcher Ken Balcomb, who started the Southern Resident census.'] },
    },
  }),
  srkw('L', {
    key: 'L32s', matriarch: 'L22', travelsWith: ['L11s', 'L25s'],
    members: ['L22 | Spirit | F | ~1971 | mom=L32', 'L87 | Onyx | M | 1992 | mom=L32'],
    past: ['L32 | Olympia | F | -2005', 'L89 | Solstice | M | -2022 | mom=L22'],
    details: {
      L22: { behaviors: ['babysitter'], notes: ['All three of her calves have died. She now travels with the Greater L12s and helps look after young L127.'] },
      L87: {
        behaviors: ['pod-switcher'],
        traits: ['Tall, fully grown fin with a wide triangular base and a kink near the top.', 'One saddle fully open, the other fully closed.'],
        fact: 'L87 Onyx is the only Southern Resident known to switch pods. After his mom died he spent years with K Pod, then J Pod, before going back to L Pod.',
        notes: ['Traveled with K7 Lummi until she died in 2008, then about six years with J Pod elders J2, J8 and J17, then back with L Pod by 2022.'],
      },
    },
  }),
  srkw('L', {
    key: 'L47s', matriarch: 'L83',
    members: [
      'L83 | Moonlight | F | 1990 | mom=L47',
      'L91 | Muncher | F | 1995 | mom=L47',
      'L110 | Midnight | M | 2007 | mom=L83',
      'L115 | Mystic | M | 2010 | mom=L47',
      'L122 | Magic | M | 2015 | mom=L91',
      'L130 | | ? | 2026 | mom=L91',
    ],
    past: ['L47 | Marina | F | -?', 'L21 | | F | -?'],
    notes: ['Every L47 has a name starting with M.'],
    details: {
      L91: { traits: ['Fully closed saddles; a very small nick near the top of her fin\'s trailing edge.'], travelsWith: ['L130'] },
      L130: {
        traits: ['Right eye patch has a jagged, scratch-like mark off the top.'],
        travelsWith: ['L91'],
        notes: ['First seen June 14, 2026 traveling with L91. The CWR 2026 census lists L91 as the mother.'],
      },
      L110: { behaviors: ['vulnerable'] },
      L115: { traits: ['Left saddle closed; right fully open with an hourglass shape near the base and a short, thick finger.'] },
      L122: { traits: ['One saddle partly open with a short pointed finger; the right is closed with a small finger at the top.'] },
    },
  }),
  srkw('L', {
    key: 'L54s', matriarch: 'L54', travelsWith: ['L2s'],
    members: ['L54 | Ino | F | 1977', 'L108 | Coho | M | 2006 | mom=L54', 'L117 | Keta | M | 2010 | mom=L54'],
    past: ['L100 | Indigo | ? | 2001-2014 | mom=L54'],
    notes: ['L54\'s sons are named after salmon (coho and keta, the chum salmon).'],
    details: {
      L54: {
        behaviors: ['matriarch', 'adopter'],
        fact: 'L54 Ino is known for adopting orphaned males, like L88 Wave Walker, who still travels with her family.',
      },
      L108: { travelsWith: ['L88'] },
    },
  }),
  srkw('L', {
    key: 'L72s', matriarch: 'L72',
    members: ['L72 | Racer | F | 1986 | mom=L43', 'L105 | Fluke | M | 2004 | mom=L72 dad=L57'],
    past: ['L43 | Jellyroll | F | -2006'],
    details: {
      L72: {
        traits: ['Open hook saddle with a thin dark line running from the ridge down through it, on both sides.'],
        behaviors: ['grieving'],
        notes: ['Named after Race Rocks, where she was first seen in 1986.', 'Carried a dead calf for hours in Sept 2010.'],
      },
      L105: { traits: ['Tall adult-male fin and a brightly pigmented open hook saddle.'], notes: ['Called Fluke because nobody could work out who his mother was at first.'] },
    },
  }),
  srkw('L', {
    key: 'L25s', travelsWith: ['L11s', 'L32s'],
    members: ['L25 | Ocean Sun | F | ~1928'],
    details: {
      L25: {
        fact: 'L25 Ocean Sun is about 95 years old, the oldest Southern Resident. She was alive during the 1970 Penn Cove captures.',
        notes: ['Last of her matriline; travels with the Greater L12s.', 'Many believe she was the mother of Tokitae (Lolita), though there is no scientific evidence.'],
      },
    },
  }),
  srkw('L', {
    key: 'L2s', travelsWith: ['L54s'],
    members: ['L88 | Wave Walker | M | 1993 | mom=L2'],
    past: ['L2 | Grace | F | -2012'],
    details: {
      L88: {
        traits: ['Tall, ruffly fin with a hard return down the trailing edge.', 'Left saddle: vertical notch. Right: checkmark-shaped open hook.'],
        travelsWith: ['L54s', 'L108'],
        notes: ['Named because he seemed to glide over the water in his mother\'s slipstream.', 'Has traveled with L54\'s family since his mother died in 2012.'],
      },
    },
  }),
  srkw('L', {
    key: 'L26s', travelsWith: ['L4s', 'L47s'],
    members: ['L90 | Ballena | F | 1993 | mom=L26'],
    past: ['L26 | Baba | F | -?', 'L128 | | ? | 2024-2024 | mom=L90'],
    details: {
      L90: {
        behaviors: ['vulnerable'],
        notes: ['Notably small for her age.', 'Had her first calf (L128) in Sept 2024; it died within a month.', 'Name is Spanish for whale.'],
      },
    },
  }),
  srkw('L', {
    key: 'L-unassigned',
    members: [],
    past: ['L129 | | ? | 2026-2026'],
    details: {
      L129: { notes: ['Photographed in a single encounter in 2026 and never seen again. Its mother was never confirmed; L55 or L103 is most likely (CWR 2026 census).'] },
    },
  }),
];
