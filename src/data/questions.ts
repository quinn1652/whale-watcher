// Passenger questions for the "Answer the Guests" mini-game.
// Every question has two answers, shown in a random order:
//   correct: the good naturalist answer (+1 point)
//   sassy:   pure attitude, the sillier the better (+1 point and a star)
// Add the REAL questions guests ask on the boat; those will be the funniest part.

export interface Answer {
  text: string;
  reaction: string;
}

export interface PassengerQuestion {
  asker: string;
  question: string;
  correct: Answer;
  sassy: Answer;
}

export type AnswerKind = 'correct' | 'sassy';

export const QUESTIONS: PassengerQuestion[] = [
  {
    asker: 'Guy in a Seahawks hoodie',
    question: 'So... where are the whales?',
    correct: { text: 'They roam a huge area, so we search. Watch the horizon for blows!', reaction: 'He grabs his binoculars, inspired.' },
    sassy: { text: "Honestly? They haven't texted me back.", reaction: 'He laughs. Then checks his own phone, just in case.' },
  },
  {
    asker: 'Kid with a stuffed orca',
    question: 'Are orcas whales or dolphins?',
    correct: { text: "They're the largest member of the dolphin family!", reaction: 'Mind = blown. Stuffed orca is squeezed tightly.' },
    sassy: { text: "They're actually big penguins. That's why they're black and white.", reaction: 'The stuffed orca looks deeply betrayed.' },
  },
  {
    asker: 'Retiree in matching windbreakers',
    question: 'Do these orcas eat salmon?',
    correct: { text: "Residents eat fish, mostly Chinook. Bigg's eat marine mammals like seals!", reaction: 'They glance nervously at a harbor seal.' },
    sassy: { text: 'They mostly eat tourists.', reaction: 'Matching windbreakers zip up in unison.' },
  },
  {
    asker: 'Influencer filming a reel',
    question: 'When do they turn the whales on?',
    correct: { text: "They're wild animals. We never know exactly when they'll surface. That's the magic!", reaction: '"Omg wild!" (Posted.)' },
    sassy: { text: "The captain has a remote. They're animatronic, like at Disneyland.", reaction: 'They ask to see the remote. The captain plays along.' },
  },
  {
    asker: 'Couple from Ohio',
    question: "What's the difference between a seal and a sea lion?",
    correct: { text: 'Sea lions have ear flaps and can "walk" on their flippers. Seals scoot on their bellies.', reaction: 'They do the seal scoot. Adorable.' },
    sassy: { text: 'Sea lions are seals that won a lottery. Same animal, bigger house.', reaction: 'They will tell everyone back in Ohio.' },
  },
  {
    asker: 'Nervous first-timer',
    question: 'Will the orcas tip the boat over?',
    correct: { text: 'Nope! Wild orcas here have never hurt anyone. Plus we keep our distance: Be Whale Wise.', reaction: 'Grip on the railing loosens slightly.' },
    sassy: { text: "Only if you don't tip your naturalist.", reaction: 'Grip loosens. A dollar appears in the tip jar.' },
  },
  {
    asker: 'Lady with a giant camera lens',
    question: 'How do you tell them all apart?',
    correct: { text: 'By the dorsal fin: its shape, nicks and scars, plus the gray saddle patch behind it.', reaction: 'She zooms in on every fin for the rest of the trip.' },
    sassy: { text: 'We write their names on them with a Sharpie every spring.', reaction: 'She asks if she can help next spring.' },
  },
  {
    asker: 'Excited dad pointing at the water',
    question: 'Is THAT a whale?!',
    correct: { text: "That's a log, but great eye! Keep watching for a blow or a fin.", reaction: 'He keeps watching. Every log is now a suspect.' },
    sassy: { text: 'Yes! A rare wooden whale. They only surface every hundred years.', reaction: 'He films the log for twenty minutes.' },
  },
  {
    asker: 'Sleepy teenager',
    question: 'Do whales even sleep?',
    correct: { text: 'Kind of! They rest one half of the brain at a time, so they can keep coming up to breathe.', reaction: 'The teenager looks up from their phone. Briefly.' },
    sassy: { text: 'Never. They have been awake since 1987.', reaction: 'The teenager posts "whales are built different."' },
  },
  {
    asker: 'Guy doing a little dance',
    question: "Where's the bathroom??",
    correct: { text: "On a boat it's called the head! Inside the cabin, toward the back.", reaction: 'He speed-walks to the stern. Godspeed.' },
    sassy: { text: 'Just use the ocean. Everybody does.', reaction: 'The captain hears this over the radio. The captain is not amused.' },
  },
  {
    asker: 'Man squinting at the shoreline',
    question: 'Wait, is that Canada?',
    correct: { text: "Yep! That's Vancouver Island. The border runs right down the middle of Haro Strait.", reaction: 'He waves at Canada. Canada does not wave back.' },
    sassy: { text: "That's Canada. Say sorry to it. It's polite.", reaction: 'He says sorry to Canada. Quietly.' },
  },
  {
    asker: 'Kid holding a bag of goldfish crackers',
    question: 'Can we feed the whales?',
    correct: { text: "Nope! It's illegal to feed wild marine mammals, and they hunt just fine on their own.", reaction: 'The kid eats the goldfish crackers in solidarity.' },
    sassy: { text: 'Only if you brought two dozen salmon. Per whale. Per day.', reaction: 'The kid counts the crackers. Not enough.' },
  },
  {
    asker: 'Man in a fishing vest',
    question: 'How deep is the water out here?',
    correct: { text: 'Hundreds of feet in spots! The glaciers carved these channels deep.', reaction: 'He peers over the rail, recalculating his whole life.' },
    sassy: { text: "Deep enough that we don't talk about it.", reaction: 'He takes one step back from the rail.' },
  },
  {
    asker: 'Tourist from Arizona',
    question: 'Is this the ocean or a lake?',
    correct: { text: "It's the Salish Sea! Real saltwater, connected to the Pacific by the Strait of Juan de Fuca.", reaction: 'She licks her finger to check. Confirmed.' },
    sassy: { text: "It's a very salty lake. It's had a rough week.", reaction: 'She nods with deep sympathy for the lake.' },
  },
  {
    asker: 'Grandma in a sun visor',
    question: 'Why do they call them killer whales?',
    correct: { text: 'Sailors saw them hunt other whales and called them "whale killers." The name got flipped.', reaction: '"Well, that\'s just a branding problem," she says.' },
    sassy: { text: 'Their stand-up sets absolutely kill.', reaction: 'She would like tickets to the next show.' },
  },
  {
    asker: 'Couple on their honeymoon',
    question: 'How long do orcas live?',
    correct: { text: 'Females can live 80 years or more. Males usually less, around 30 to 50.', reaction: '"So the girls win," she says. He does not argue.' },
    sassy: { text: 'Forever, if they eat their veggies. They do not eat their veggies.', reaction: 'He quietly orders a salad for dinner.' },
  },
  {
    asker: 'Guy with a brand-new GoPro',
    question: 'How close can we get to them?',
    correct: { text: "Southern Residents: 1,000 yards, by law. Others: we keep back and stop if they come to us.", reaction: 'He zooms in. The GoPro does not zoom.' },
    sassy: { text: 'Close enough to smell their breath. Trust me, you do not want that.', reaction: 'He lowers the GoPro, suddenly less eager.' },
  },
  {
    asker: 'Boy with a dinosaur backpack',
    question: 'Does the humpback have teeth?',
    correct: { text: 'Nope! It has baleen: big bristly plates that strain krill and little fish out of the water.', reaction: '"Like a giant mustache?" Basically, yes.' },
    sassy: { text: 'Just one. It is very self-conscious about it.', reaction: 'The boy promises not to stare at the tooth.' },
  },
  {
    asker: 'Woman in a "Free Willy" t-shirt',
    question: 'Is that the orca from Free Willy?',
    correct: { text: "That orca, Keiko, came from Iceland. These are local whales, wild and already free!", reaction: 'She tears up a little. Happy tears.' },
    sassy: { text: "Yes, and he'd like you to stop asking. He's retired.", reaction: 'She respects his privacy. Takes 400 photos anyway.' },
  },
  {
    asker: 'Excited mom with binoculars',
    question: 'Was that a baby orca?!',
    correct: { text: "Close! That's a Dall's porpoise. Black and white, super fast, kicking up a rooster tail.", reaction: 'She is equally thrilled. Dall\'s porpoise fan club: +1.' },
    sassy: { text: 'Yes, and it has a job interview, so it is in a hurry.', reaction: 'She wishes it luck. It is very fast. It got the job.' },
  },
  {
    asker: 'Man covering his nose',
    question: 'Ugh, what is that SMELL?',
    correct: { text: 'Whale breath! A blow is a big exhale from the lungs, and it smells like old fish.', reaction: 'He is horrified. He is also delighted.' },
    sassy: { text: "That's the captain's lunch.", reaction: 'The captain hears this over the radio. The captain is wounded.' },
  },
  {
    asker: 'Student in a university sweatshirt',
    question: 'Is the spout water from its mouth?',
    correct: { text: "It's breath! The blowhole is its nose. The warm, wet air makes a misty cloud when it exhales.", reaction: 'She writes "WHALES = NOSE ON HEAD" in her notes.' },
    sassy: { text: "It's a built-in sprinkler. Very practical.", reaction: 'She writes "sprinkler??" in her notes.' },
  },
  {
    asker: 'Toddler on a shoulder ride',
    question: 'Why is it called a humpback?',
    correct: { text: 'Watch when it dives: it arches its back way up into a hump before the tail comes out.', reaction: 'The toddler arches their back. The parent regrets this.' },
    sassy: { text: 'It lifts weights. Mostly back day.', reaction: 'Dad flexes. Nobody asked, Dad.' },
  },
  {
    asker: 'Shivering guy in shorts',
    question: "How cold is the water? Don't they get cold?",
    correct: { text: 'Around 50°F all year! Whales have a thick layer of blubber to keep warm.', reaction: 'He looks at his shorts. He has made choices.' },
    sassy: { text: 'Freezing. That is why they wear those little tuxedos.', reaction: 'He asks where he can rent a tuxedo.' },
  },
  {
    asker: 'Guest with a laminated whale ID chart',
    question: 'Who gives the whales their names?',
    correct: { text: 'Researchers give each one an ID like J27. Nicknames come from groups like The Whale Museum.', reaction: 'She circles J27 on her laminated chart.' },
    sassy: { text: 'They pick their own. That one is named Kevin.', reaction: 'She writes KEVIN on the chart in Sharpie.' },
  },
  {
    asker: 'Seasick guy hugging a trash can',
    question: 'Will it get any smoother?',
    correct: { text: "Look at the horizon, get some fresh air at the back, and keep sipping water. It helps!", reaction: 'He stares at the horizon like it owes him money. It works.' },
    sassy: { text: "Sure! In about four hours. When we're back at the dock.", reaction: 'He hugs the trash can a little tighter.' },
  },
  {
    asker: 'Very serious man with a clipboard',
    question: 'Why do whales jump out of the water?',
    correct: { text: 'Nobody knows for sure! Maybe to communicate, play, or shake off parasites.', reaction: 'He writes "UNKNOWN" and underlines it twice.' },
    sassy: { text: 'To check on us. They worry.', reaction: 'He writes "THEY WORRY" and underlines it twice.' },
  },
  {
    asker: 'Lady pointing at a tree on the shore',
    question: 'Is that a real bald eagle?!',
    correct: { text: 'Very real! Bald eagles nest all over the San Juans. Look for the white head and yellow beak.', reaction: 'She salutes. Nobody knows why.' },
    sassy: { text: "No, it's a decoy. The real ones are on strike.", reaction: 'The eagle flies off. She feels lied to. And amazed.' },
  },
];
