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
];
