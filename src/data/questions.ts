// Passenger questions for the "Answer the Guests" mini-game.
// Each has one good naturalist answer and some... less good ones.
// Add the REAL questions your sister gets — those will be the funniest part.

export interface PassengerQuestion {
  asker: string;
  question: string;
  answers: { text: string; good: boolean; reaction: string }[];
}

export const QUESTIONS: PassengerQuestion[] = [
  {
    asker: 'Guy in a Seahawks hoodie',
    question: 'So... where are the whales?',
    answers: [
      { text: "In the ocean! We'll keep scanning — look for blows on the horizon.", good: true, reaction: 'He grabs his binoculars, inspired.' },
      { text: "We keep them in a pen behind the island.", good: false, reaction: 'He believes you. Uh oh.' },
      { text: '*sigh*', good: false, reaction: 'He asks again, louder.' },
    ],
  },
  {
    asker: 'Kid with a stuffed orca',
    question: 'Are orcas whales or dolphins?',
    answers: [
      { text: "They're the largest member of the dolphin family!", good: true, reaction: 'Mind = blown. Stuffed orca is squeezed tightly.' },
      { text: "They're sharks.", good: false, reaction: 'The stuffed orca looks betrayed.' },
      { text: 'Ask your parents.', good: false, reaction: 'Parents do not know.' },
    ],
  },
  {
    asker: 'Retiree in matching windbreakers',
    question: 'Do these orcas eat salmon?',
    answers: [
      { text: "Residents eat fish — mostly Chinook. Bigg's eat marine mammals like seals!", good: true, reaction: 'They glance nervously at a harbor seal.' },
      { text: 'They mostly eat tourists.', good: false, reaction: 'Matching windbreakers zip up in unison.' },
      { text: 'Only on Fridays.', good: false, reaction: 'They write this down.' },
    ],
  },
  {
    asker: 'Influencer filming a reel',
    question: 'When do they turn the whales on?',
    answers: [
      { text: "They're wild animals — we never know exactly when they'll surface. That's the magic!", good: true, reaction: '"Omg wild!" (Posted.)' },
      { text: 'Right after the commercial break.', good: false, reaction: 'They check their watch.' },
    ],
  },
  {
    asker: 'Couple from Ohio',
    question: "What's the difference between a seal and a sea lion?",
    answers: [
      { text: 'Sea lions have ear flaps and can "walk" on their flippers. Seals scoot on their bellies.', good: true, reaction: 'They do the seal scoot. Adorable.' },
      { text: 'About $40 at the gift shop.', good: false, reaction: 'Confused silence.' },
    ],
  },
  {
    asker: 'Nervous first-timer',
    question: 'Will the orcas tip the boat over?',
    answers: [
      { text: "Nope! There are no records of wild orcas fatally attacking people. Plus we keep our distance — Be Whale Wise.", good: true, reaction: 'Grip on the railing loosens slightly.' },
      { text: 'Only if they hear you scream.', good: false, reaction: 'Grip on the railing becomes permanent.' },
    ],
  },
];
