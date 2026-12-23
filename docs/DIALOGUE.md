# Whale Watcher: all on-screen text

Every sentence the game can show, in play order, rebuilt from the code on December 22, 2026.

- `{curly}` marks a value the game fills in. "One of" means the game picks one at random.
- Where phones show different text, it's noted as "phones:".
- Each section names the file to edit.

Not listed:
- **Whale facts:** the ~680 facts from the ID guides. One shows on the ID result screen (see [Whale ID](#whale-id)). They live in `src/data/catalog/`.
- **The gift:** it's encrypted. Only its question is listed (see [The gift](#the-gift)).

---

## Title screen
`src/scenes/TitleScene.ts`

- WHALE WATCHER
- A Day in the Life of Sam the Naturalist
- PRESS E OR CLICK TO BOARD *(phones: TAP TO BOARD)*
- iPhones only: Fullscreen: tap Share, then "Add to Home Screen"
- After the gift is unlocked, a button: 🎁 Your gift

---

## On the boat: HUD and prompts
`src/scenes/UIScene.ts`, prompts in `src/scenes/BoatScene.ts` (`nearestInteractable`)

**Top bar:** `{h}:{mm} LEFT   NEAR {LOCATION}   GUESTS {n}   TYSON {n}   PTS {n} ⭐{stars}`
- The stars only show once Sam has one.
- On phones, "NEAR" is dropped and the location name is shortened.

**Location names** (in the top bar and on the chart, `src/data/locations.ts`):
Cap Sante Marina, Anacortes · Guemes Channel · Rosario Strait · Thatcher Pass ·
Cattle Point / Whale Rocks · Salmon Bank · Lime Kiln Point (Haro Strait) ·
Turn Point, Stuart Island · Smith & Minor Islands

Each location also has a one-line blurb in that file, but the blurbs aren't shown anywhere in the game.

**Minimap label:** [M] CHART *(phones: TAP: CHART)*

**Interaction prompts** (bottom of the screen; on a computer they start with "[E] "):
- Scan for whales
- Chat with Tyson
- Take ID photos
- Answer question
- Mop up (hold)
- Scrub the head (hold)
- Mini-games only: Grab a blanket ({n}/3) · Give blanket · Grab binoculars ({n}/3) · Give binoculars

**Binoculars hint:** Click a blow!   [E]/[ESC] lower binoculars *(phones: Tap a blow!   (button) lower binoculars)*

**Phones only:**
- The on-screen button while using the binoculars: LOWER
- Under the dialog choices: Tap again to choose

---

## Tyson (the captain)
`src/data/puns.ts`, `src/scenes/BoatScene.ts` (`captainPun`, `endTrip`)

**Pun:** the speaker is "TYSON" when Sam chats with him, or "📢 TYSON (on the PA)" as a random event. The game deals all of them before repeating any. One of:
- Whale, whale, whale... what do we have here?
- Everyone hold on to your hats — this trip is going to be a whale of a time!
- Those orcas are really making a splash. Their music? Orca-stral.
- Water you all looking at? Oh. Right. Whales.
- Porpoise-ly, I saved the best pun for last.
- Krill me now — that's the last of the coffee.
- That humpback is just fluking around.
- Whale hello there, folks!
- Orca-nize yourselves along the rail, please. Plenty of room for everybody.
- Let minnow if you spot anything out there.
- Those Dall's porpoises are the fastest little guys out here. No real porpoise in life except speed.
- Steller job spotting, everyone. That's Steller with an E. Like the sea lion.
- What did the ocean say to the boat? Nothing. It just waved.
- What do you call a whale that won't stop talking? A blubber-mouth.
- Starboard is right, port is left. And I'm always right. Draw your own conclusions.
- If you're feeling queasy, head to the back and aim downwind. Trust me, the wind always wins.
- Some of you are looking a little green. Don't worry, it's just a phase. A sea-sonal phase.
- Today's forecast: Pacific Northwest drizzle with a high chance of whale.
- Next stop, Friday Harbor. Unless it's Thursday. Then it's Thursday Harbor.
- Folks, that fog isn't lifting anytime soon. It's just mist-ifying.
- I asked a harbor seal how it was doing. It said, "Can't complain. Just hauling out."
- Anacortes: where the seafood is fresh and the puns are not.
- A big male orca's dorsal fin can grow six feet tall. Fin-tastic.
- Don't worry about the current, folks. It's just going with the flow.
- Remember, no bananas on the boat. Old sailor rule. I don't make the rules. I just enforce them with puns.
- These orcas are a whole pod-cast. New episode every surfacing.
- Why don't whales play cards out here? Too many card sharks.
- I've been on the water so long I'm getting krill-tical of my own jokes. Just kidding. They're perfect.
- Bald eagle off the port side! Very majestic. Very American. Very much stealing that fish.

**Sam's three choices:**
1. One of: \*polite chuckle\* · \*fake laugh\* · \*snort despite yourself\* · \*finger guns\*
2. One of: \*groan loudly\* · \*facepalm\* · \*pretend you didn't hear\* · \*stare at the horizon\*
3. Pun back!

**If "Pun back!":** SAM says one of:
- Tyson, I think you're just fishing for compliments.
- That one was a little under-whale-ming.
- I'm not saying that pun was bad, but the harbor seals left.
- Orca-n we get back to the whales now?
- Sea-riously, Tyson?
- That pun had a lot of porpoise and no point.
- Your puns are like the fog. Thick, and they never leave.
- Keep that up and the orcas will file a noise complaint.
- I'm logging that one under "hazards to navigation."
- I'd laugh, but we've got three more hours and I can't encourage you.
- That landed like a breaching humpback. Loud, wet, and everybody saw it.
- Was that a joke or the foghorn? Hard to tell.
- Tyson, with all due respect: bilge.

…then TYSON replies with one of the lines below. Now and then a reply also earns a sass star, and then "⭐ sass star!" follows it.
- Ha! Touché.
- Mutiny! I'm going back to the wheelhouse.
- Ooh. I'm stealing that one for the PA.
- I taught you well.
- Okay, okay. You win this tide.
- \*slow clap from the wheelhouse\*
- Ouch. Right in the hull.

**End of every trip:** TYSON: "And we're back at Cap Sante! Thanks for riding with us, folks."

**End of the gift trip (the 5th)**, all from 📢 TYSON (on the PA):
- Actually, folks, hang on a second. One more announcement before you head ashore.
- Our naturalist Sam found every whale, answered every question, and laughed at most of my puns. Mostly.
- Somebody left a little something for her in the wheelhouse. Sam, come on up! Everybody, a big hand for Sam!
- Then: 🎉 The whole boat cheers!

---

## Guest questions
`src/data/questions.ts`

- The guest's question shows with their description as the speaker, then two answers in random order.
- After Sam answers, a dialog shows the reaction plus "+1 point", or "+1 point ⭐ sass star!" for the sassy answer.

**1. Guy in a Seahawks hoodie:** "So... where are the whales?"
- ✅ They roam a huge area, so we search. Watch the horizon for blows! → *He grabs his binoculars, inspired.*
- ⭐ Honestly? They haven't texted me back. → *He laughs. Then checks his own phone, just in case.*

**2. Kid with a stuffed orca:** "Are orcas whales or dolphins?"
- ✅ They're the largest member of the dolphin family! → *Mind = blown. Stuffed orca is squeezed tightly.*
- ⭐ They're actually big penguins. That's why they're black and white. → *The stuffed orca looks deeply betrayed.*

**3. Retiree in matching windbreakers:** "Do these orcas eat salmon?"
- ✅ Residents eat fish, mostly Chinook. Bigg's eat marine mammals like seals! → *They glance nervously at a harbor seal.*
- ⭐ They mostly eat tourists. → *Matching windbreakers zip up in unison.*

**4. Influencer filming a reel:** "When do they turn the whales on?"
- ✅ They're wild animals. We never know exactly when they'll surface. That's the magic! → *"Omg wild!" (Posted.)*
- ⭐ Tyson has a remote. They're animatronic, like at Disneyland. → *They ask to see the remote. Tyson plays along.*

**5. Couple from Ohio:** "What's the difference between a seal and a sea lion?"
- ✅ Sea lions have ear flaps and can "walk" on their flippers. Seals scoot on their bellies. → *They do the seal scoot. Adorable.*
- ⭐ Sea lions are seals that won a lottery. Same animal, bigger house. → *They will tell everyone back in Ohio.*

**6. Nervous first-timer:** "Will the orcas tip the boat over?"
- ✅ Nope! Wild orcas here have never hurt anyone. Plus we keep our distance: Be Whale Wise. → *Grip on the railing loosens slightly.*
- ⭐ Only if you don't tip your naturalist. → *Grip loosens. A dollar appears in the tip jar.*

**7. Lady with a giant camera lens:** "How do you tell them all apart?"
- ✅ By the dorsal fin: its shape, nicks and scars, plus the gray saddle patch behind it. → *She zooms in on every fin for the rest of the trip.*
- ⭐ We write their names on them with a Sharpie every spring. → *She asks if she can help next spring.*

**8. Excited dad pointing at the water:** "Is THAT a whale?!"
- ✅ That's a log, but great eye! Keep watching for a blow or a fin. → *He keeps watching. Every log is now a suspect.*
- ⭐ Yes! A rare wooden whale. They only surface every hundred years. → *He films the log for twenty minutes.*

**9. Sleepy teenager:** "Do whales even sleep?"
- ✅ Kind of! They rest one half of the brain at a time, so they can keep coming up to breathe. → *The teenager looks up from their phone. Briefly.*
- ⭐ Never. They have been awake since 1987. → *The teenager posts "whales are built different."*

**10. Guy doing a little dance:** "Where's the bathroom??"
- ✅ On a boat it's called the head! Inside the cabin, toward the back. → *He speed-walks to the stern. Godspeed.*
- ⭐ Just use the ocean. Everybody does. → *Tyson hears this over the radio. Tyson is not amused.*

**11. Man squinting at the shoreline:** "Wait, is that Canada?"
- ✅ Yep! That's Vancouver Island. The border runs right down the middle of Haro Strait. → *He waves at Canada. Canada does not wave back.*
- ⭐ That's Canada. Say sorry to it. It's polite. → *He says sorry to Canada. Quietly.*

**12. Kid holding a bag of goldfish crackers:** "Can we feed the whales?"
- ✅ Nope! It's illegal to feed wild marine mammals, and they hunt just fine on their own. → *The kid eats the goldfish crackers in solidarity.*
- ⭐ Only if you brought two dozen salmon. Per whale. Per day. → *The kid counts the crackers. Not enough.*

**13. Man in a fishing vest:** "How deep is the water out here?"
- ✅ Hundreds of feet in spots! The glaciers carved these channels deep. → *He peers over the rail, recalculating his whole life.*
- ⭐ Deep enough that we don't talk about it. → *He takes one step back from the rail.*

**14. Tourist from Arizona:** "Is this the ocean or a lake?"
- ✅ It's the Salish Sea! Real saltwater, connected to the Pacific by the Strait of Juan de Fuca. → *She licks her finger to check. Confirmed.*
- ⭐ It's a very salty lake. It's had a rough week. → *She nods with deep sympathy for the lake.*

**15. Grandma in a sun visor:** "Why do they call them killer whales?"
- ✅ Sailors saw them hunt other whales and called them "whale killers." The name got flipped. → *"Well, that's just a branding problem," she says.*
- ⭐ Their stand-up sets absolutely kill. → *She would like tickets to the next show.*

**16. Couple on their honeymoon:** "How long do orcas live?"
- ✅ Females can live 80 years or more. Males usually less, around 30 to 50. → *"So the girls win," she says. He does not argue.*
- ⭐ Forever, if they eat their veggies. They do not eat their veggies. → *He quietly orders a salad for dinner.*

**17. Guy with a brand-new GoPro:** "How close can we get to them?"
- ✅ Southern Residents: 1,000 yards, by law. Others: we keep back and stop if they come to us. → *He zooms in. The GoPro does not zoom.*
- ⭐ Close enough to smell their breath. Trust me, you do not want that. → *He lowers the GoPro, suddenly less eager.*

**18. Boy with a dinosaur backpack:** "Does the humpback have teeth?"
- ✅ Nope! It has baleen: big bristly plates that strain krill and little fish out of the water. → *"Like a giant mustache?" Basically, yes.*
- ⭐ Just one. It is very self-conscious about it. → *The boy promises not to stare at the tooth.*

**19. Woman in a "Free Willy" t-shirt:** "Is that the orca from Free Willy?"
- ✅ That orca, Keiko, came from Iceland. These are local whales, wild and already free! → *She tears up a little. Happy tears.*
- ⭐ Yes, and he'd like you to stop asking. He's retired. → *She respects his privacy. Takes 400 photos anyway.*

**20. Excited mom with binoculars:** "Was that a baby orca?!"
- ✅ Close! That's a Dall's porpoise. Black and white, super fast, kicking up a rooster tail. → *She is equally thrilled. Dall's porpoise fan club: +1.*
- ⭐ Yes, and it has a job interview, so it is in a hurry. → *She wishes it luck. It is very fast. It got the job.*

**21. Man covering his nose:** "Ugh, what is that SMELL?"
- ✅ Whale breath! A blow is a big exhale from the lungs, and it smells like old fish. → *He is horrified. He is also delighted.*
- ⭐ That's Tyson's lunch. → *Tyson hears this over the radio. Tyson is wounded.*

**22. Student in a university sweatshirt:** "Is the spout water from its mouth?"
- ✅ It's breath! The blowhole is its nose. The warm, wet air makes a misty cloud when it exhales. → *She writes "WHALES = NOSE ON HEAD" in her notes.*
- ⭐ It's a built-in sprinkler. Very practical. → *She writes "sprinkler??" in her notes.*

**23. Toddler on a shoulder ride:** "Why is it called a humpback?"
- ✅ Watch when it dives: it arches its back way up into a hump before the tail comes out. → *The toddler arches their back. The parent regrets this.*
- ⭐ It lifts weights. Mostly back day. → *Dad flexes. Nobody asked, Dad.*

**24. Shivering guy in shorts:** "How cold is the water? Don't they get cold?"
- ✅ Around 50°F all year! Whales have a thick layer of blubber to keep warm. → *He looks at his shorts. He has made choices.*
- ⭐ Freezing. That is why they wear those little tuxedos. → *He asks where he can rent a tuxedo.*

**25. Guest with a laminated whale ID chart:** "Who gives the whales their names?"
- ✅ Researchers give each one an ID like J27. Nicknames come from groups like The Whale Museum. → *She circles J27 on her laminated chart.*
- ⭐ They pick their own. That one is named Kevin. → *She writes KEVIN on the chart in Sharpie.*

**26. Seasick guy hugging a trash can:** "Will it get any smoother?"
- ✅ Look at the horizon, get some fresh air at the back, and keep sipping water. It helps! → *He stares at the horizon like it owes him money. It works.*
- ⭐ Sure! In about four hours. When we're back at the dock. → *He hugs the trash can a little tighter.*

**27. Very serious man with a clipboard:** "Why do whales jump out of the water?"
- ✅ Nobody knows for sure! Maybe to communicate, play, or shake off parasites. → *He writes "UNKNOWN" and underlines it twice.*
- ⭐ To check on us. They worry. → *He writes "THEY WORRY" and underlines it twice.*

**28. Lady pointing at a tree on the shore:** "Is that a real bald eagle?!"
- ✅ Very real! Bald eagles nest all over the San Juans. Look for the white head and yellow beak. → *She salutes. Nobody knows why.*
- ⭐ No, it's a decoy. The real ones are on strike. → *The eagle flies off. She feels lied to. And amazed.*

---

## Chores and seasick guests
`src/scenes/BoatScene.ts`

**Seasick guest:**
- Over the guest while vomiting, one of: HURK! · BLEGH! · HUURP!
- If they make it over the side, one of:
  - A guest made it to the rail just in time. Over the side it goes.
  - Textbook: straight to the rail, downwind. The gulls approve.
  - Someone sprinted for the rail and made it. Respect.
- If they don't, one of:
  - 🤢 They didn't make it to the rail. Grab the mop!
  - 🤢 "I never get seasick," they said. Mop time!
  - 🤢 Someone got seasick! Find the mess and mop it up.

**The head:**
- 🚽 A guest reports the head is "not great."
- After scrubbing: The head sparkles. Nobody will ever thank you.

---

## Colin
`src/data/colin.ts`, `src/scenes/BoatScene.ts`

**Snacks:** COLIN brings Sam a snack and says one of:
- Brought you a marionberry scone. Still warm. Don't ask how it's still warm.
- Cinnamon roll. It's the size of your head. I measured.
- Banana bread! The bananas were very, VERY ready.
- Blackberry hand pie. I picked the blackberries off the fence by the marina.
- Cookies. There were twelve. There are now nine. The engine room is hungry work.
- Lemon bars. I put powdered sugar on them, and on myself, and on the engine.
- One slice of apple pie. There is only one slice. Do NOT let the guests see.
- I brought you a whole loaf of sourdough. Is it a snack? Is it lunch? You decide.
- Pumpkin muffin. I hid it in my bibs all morning so it'd stay warm.
- Morning bun! Sugary on the outside, sugary on the inside.
- Gingersnap? Gingersnap. I made them orca-shaped. They came out potato-shaped.
- Huckleberry galette. A "galette" is a pie that gave up. I respect it.

Sam's choices are one of "Eat it right now" · "Thank you!! \*inhales it\*" · "Eat it in one bite", or "Share it with the guests". What happens next:
- **Eat it:** {snack emoji} SUGAR RUSH!
- **Share it:** The guests are charmed. One asks if Colin does birthdays.
- **Sam was busy too long:** Colin left a snack for you on the naturalist station. A guest ate it.

**Fixing things:** while he works, one of these floats over him: CLANK! · BONK! · \*whistling\* · BZZT! · hmm. · there we go. · CLUNK! · whoops.

When he's done, one of:
- Colin fixed the coffee maker. It now makes one (1) perfect espresso per hour.
- Colin fixed the head's flusher. The flush is now described as "aggressive."
- Colin tightened the bow binoculars. They now spin freely. And faster.
- Colin "fixed" the radar. TYSON: "It wasn't broken." COLIN: "Now it's MORE not broken."
- Colin re-zip-tied the rail cover. He brought his own zip ties. He always has his own zip ties.
- Colin fixed a wobbly table. One guest liked the wobble and is upset.
- Colin duct-taped the stern flag back on. It's mostly tape now. It looks great.
- Colin oiled a squeaky hinge that nobody else could hear. He seems at peace.
- If the head really was dirty: Colin unclogged the head. He would like everyone to know it was "a real situation."

**Swimming with the whales:**
- Over Colin: CANNONBALL!
- 🏊 CANNONBALL! Colin just jumped in with the whales!
- SAM: "COLIN!! There are LAWS about this!"
- Back aboard, one of:
  - Colin hauls himself back over the rail. Dripping. Grinning. "Water's great!"
  - Colin is back aboard, soaking wet. He climbed the rail like it was a ladder. It is not a ladder.
  - Colin flops over the rail onto the deck. "Did you get a picture? Tell me you got a picture."

(What he does in the photo close-up is under [Photo close-up](#photo-close-up).)

---

## Whale sightings
`src/scenes/BoatScene.ts` (`tickMinute`, `spawnDistantThing`, `spotted`, `startEncounter`, `endEncounter`)

- A guest shouts: "I think I saw a splash!"
- Clicking a decoy in the binoculars, one of: Just a whitecap. · A crab pot buoy. · A drifting log. · A diving gull.
- After spotting:
  - SAM (on the PA): "Blow! Whales at {hour} o'clock, folks!"
  - TYSON: "Nice spot, Sam. Slowing down — we'll keep our distance and let them come by on the {port/starboard} side."
- Go to the {port/starboard} rail and grab your camera! 📷
- For species with no drawable whale: {Species}! Enjoy the view.
  - Species names: Southern Resident killer whale · Bigg's (transient) killer whale · Humpback whale · Gray whale · Minke whale
- Breach seen from the deck, one of: BREACH! · Whoa, a full breach!
  - For show-offs like Jack, one of: BREACH! Right off the rail! · He did it AGAIN! · Another breach! The whole boat is screaming. · Is he... showing off for us?
- When the encounter ends: The whales head off on a long dive. Back up to speed!

---

## Photo close-up
`src/scenes/PhotoScene.ts`, Colin's lines in `src/data/colin.ts`

**On screen:**
- Goal, one of: GET THE DORSAL FIN! · GET THE FIN + SADDLE, OR AN EYE PATCH! · WAIT FOR THE FLUKE!
- Phones: Drag to aim, 📷 to shoot
- Shots left: {n}

**Whale behavior** (only for the main whale or a close one):
- BREACH!
- Spy-hop! Someone's checking us out.
- Big arch… here comes the tail!
- Fluke up! Deep dive…
- Gulls are diving: there's bait fish here!
- They're chasing salmon!

**Bigg's hunt** (the prey is a harbor seal, harbor porpoise or Steller sea lion):
- One of:
  - They're hunting! A {prey} is in big trouble…
  - They're hunting! A {prey} is running for its life…
  - They're going after a {prey}! This could get wild…
- The sea lion is fighting back!
- Tail slap!
- RAM!
- WHOA! They launched the seal! · WHOA! The porpoise is airborne!
- At the end, by prey:
  - …and the seal is gone. He's probably taking a nap, right? ... right?
  - …and the porpoise is gone. It's probably just swimming really fast, right? ... right?
  - …and the sea lion is gone. He's probably just hauled out somewhere, right? ... right?

**Colin in the water:**
- Colin is in the water, waving at the boat. Of course he is.
- Riding a breach: Is that... COLIN?! → YEEEHAW! 🤠 → Colin has been ejected.
- On a spy-hopping whale: Colin is doing a SeaWorld show! → Ta-da! 🙌 → He bows. The whale does not.

**After each shot** (the first that applies):
- Jack's breach, one of: THAT'S NOT A DORSAL FIN! 📸 · WELL, HE'S DEFINITELY A MALE! 📸 The whole boat saw that.
- COLIN RODE A BREACH! 📸 That one's going on the fridge.
- SEAWORLD COLIN! 📸 Sam will never live this down.
- BREACH SHOT! 📸 · Spy-hop shot! · Lunge shot! · TAIL SLAP SHOT! 📸
- SEAL LAUNCH! 📸 Nobody will believe this. · PORPOISE LAUNCH! 📸 Unreal.
- Colin, waving from the water. 📸 *(first photo of him swimming)*
- COLIN? What are you doing over there? *(every photo of him swimming after that)*
- Great ID shot! · Great eye patch shot! · FLUKE SHOT! 📸 Perfect for ID.
- Okay shot… · Too far, or mostly splash.
- BALD EAGLE! 🦅 +50
- Nice {animal}! · Another {animal}.
- Just water. 🌊
- A great shot can also earn a shot back, which adds " +1 📸" to its message.

**When the shots run out or the whales dive:** Good Job! Now let's check the photos!

---

## Whale ID
`src/scenes/IdentifyScene.ts`, labels in `src/data/whales.ts`

**Photo strip:** Photo {i}/{n} · tap it to zoom

**Step 1: ecotype** (orcas only)
- STEP 1: RESIDENTS OR BIGG'S?
- Look through your photos. Which kind of orcas are these?
- Buttons: Southern Residents · Bigg's · ⓘ Ecotype cues
- The cues panel:
  - ECOTYPE CUES
  - • Bigg's: pointed fin tips, solid gray saddle patches, small quiet groups. They hunt seals, sea lions and porpoises.
  - • Residents: rounder fin tips, often an "open" saddle (a black finger in the gray), bigger spread-out groups. They chase salmon.
- Right: YES! {Southern Residents / Bigg's}. +25 Clues: {clues}.
- Wrong: Not quite: these are {Southern Residents / Bigg's}. Clues: {clues}.
  - The clues, from what was seen: they hunted a {prey} · they were chasing salmon · pointed fin tips · rounded fin tips · a solid gray saddle patch · an open saddle patch · a small group · a big, spread-out group
- Button: Count the group ▶

**Step 2: count**
- STEP 2: COUNT THE GROUP
- How many of each did you see? Count each whale once: the same whale can be in more than one photo.
- Rows:
  - Adult male: tall, straight fin
  - Female / juvenile: shorter, curved fin
  - Calf: small, sticks close to mom
- Families that fit: {n} of {total}
- If none fit: None! Did you count someone twice?
- Button: Done counting ▶
- If nothing is counted: Count at least one whale first!

**Step 3: family**
- STEP 3: WHICH FAMILY?
- Tap a family to compare its members with your photos. Guess {n} of 2.
- Family list: {family}, with " ✗" after a wrong guess
- If none fit: No families fit your count. · Button: ◀ Recount · None of these? Maybe you counted someone twice.
- Family page:
  - Member labels: {ID} "{nickname}" b. {year}
  - Members {a}–{b} of {n}
  - Buttons: ◀ Back · It's this family ✓
- Right: YES! It's the {family} ({pod} pod · {matriarch}'s family · {n} whales). +{points} Now, which one of them?
- First wrong guess: Not the {family}. Compare again: one more guess! · Button: ◀ Back to the list
- Second wrong guess: Not the {family} either: this is the {family} ({pod} pod · {matriarch}'s family · {n} whales). Now, which one of them?
- Button: Which whale? ▶

**Step 4: which whale**
- Orcas: STEP 4: WHICH WHALE? (then STEP 4: WHICH OF THE {family}?)
- Humpbacks: WHO IS IT? MATCH THE FLUKE · Gray whales: WHO IS IT? CHECK THE ID GUIDE
- Picking one of your best shots…
- Photo label: {quality}% · {dorsal fin + saddle patch / eye patch / fluke underside}
- Candidate cards: {ID} "{nickname}" b. {year}
- Paging: {a}–{b} of {n} · Buttons: ◀ More · More ▶

**Result**
- IDENTIFIED! or NOT QUITE
- The answer card: {ID} "{nickname}" / {species} / {family} / born {year} ({age})
  - {family} is "{pod} pod, {family}" for Southern Residents, and "often travels solo" for loners like Jack.
- Right: {YES! / Got there!} That's {ID} "{nickname}". Then {whale fact} and, when the catalog knows it, Mom: {ID} "{name}"
- Wrong: That was {ID}, not {your guess}. Then one of:
  - Compare the nicks in the fin and the shape of the saddle patch!
  - Compare the eye patch: its size, how long it is, and the shape of its ends!
  - Compare the black-and-white pattern and the ragged trailing edge!
- Button: Back to work

---

## Mini-games
`src/scenes/BoatScene.ts` (`MINI_GAMES` table)

**Both games:**
- Pop-up buttons: {yes button} · I don't care about them
- A guest: "WHOA, what was THAT?!" (the whale splash at the start)
- Arms full!

### Blanket run
- **Title:** 🧺 MINI GAME: BLANKET RUN! 🧺
- **Intro:** The boat is speeding up and the guests are FREEZING! Grab blankets from the basket on the naturalist station with SPACE (phones: the button), up to 3 at a time, and wrap up as many guests as you can in 30 seconds.
- **Yes button:** Make them cozy!
- **If declined:** Back to whale spotting. The guests shiver in silence.
- **Banner:** BLANKET RUN  🧺 {n}   0:{ss}
- **Each delivery:** +1 cozy!
- **Result** (speaker BLANKET RUN), by count:
  - 0: Zero blankets. The guests will be telling this story for years.
  - 1–4: {n} blanket(s) delivered. Somewhere, someone is still shivering.
  - 5–9: {n} blankets delivered! The cabin is officially cozy.
  - 10+: {n} blankets!! You are a blanket legend. Tyson is impressed.

### Binocular rush
- **Title:** 🔭 MINI GAME: BINOCULAR RUSH! 🔭
- **Intro:** The whales went down for a long dive and EVERYONE wants to be the first to spot them! Grab loaner binoculars from the crate on the naturalist station with SPACE (phones: the button), up to 3 at a time, and hand out as many as you can in 30 seconds.
- **Yes button:** Hand them out!
- **If declined:** Back to whale spotting. The guests squint at the horizon.
- **Banner:** BINOCULAR RUSH  🔭 {n}   0:{ss}
- **Each delivery:** +1 eagle eyes!
- **Result** (speaker BINOCULAR RUSH), by count:
  - 0: Zero binoculars. Everyone is squinting. Somebody is using a paper towel tube.
  - 1–4: {n} pair(s) handed out. The rest are sharing, badly.
  - 5–9: {n} pairs handed out! The whole boat is scanning the horizon.
  - 10+: {n} pairs!! A boat full of naturalists. Tyson is impressed.

---

## Trip report
`src/scenes/SummaryScene.ts`; log lines come from `BoatScene.ts`, `PhotoScene.ts` and `IdentifyScene.ts`

- TRIP REPORT
- SCORE: {n}
- SASS STARS: {⭐⭐…} *or* none (so professional!)
- WHALES ID'D: {IDs} *or* none (it happens!)
- GUEST HAPPINESS: {n}/100
- TYSON'S MORALE: {n}/100
- Button: Another trip!

**Trip log** (the last 8 entries, each shown as "- {line}"):
- Answered a guest with sass ⭐
- Out-punned Tyson ⭐
- A seasick guest made it to the rail
- Mopped up after a seasick guest
- Scrubbed the head
- Colin brought a snack 🥐
- Colin fixed something 🔧
- Colin went swimming with the whales 🏊
- Encounter: {species}
- Started a mini-game: blanket run / binocular rush
- Blanket run: {n} cozy guest(s)
- Binocular rush: {n} pair(s) handed out
- Photographed {name}'s very revealing breach
- Photographed a {breach/spyhop/lunge} ({ID})
- Photographed a Bigg's hunt: {tail slap shot / seal launch / porpoise launch}
- Watched a Bigg's hunt
- Photographed Colin riding a breaching whale
- Photographed Colin standing on a spy-hopping whale
- Photographed Colin in the water
- Photographed a {animal}
- Earned a shot back
- Called the ecotype: {species}
- Matched the family: {family}
- ID'd {ID} ({nickname})

---

## The gift
`src/scenes/GiftScene.ts`, `src/data/gift.ts` (encrypted; edit `gift.local.json` and run `npm run gift:seal`)

- MERRY CHRISTMAS, SAM!
- Before you go ashore, the crew has one more question for their favorite naturalist:
- The question: Who is the mortal enemy of Quinn, whomst resides under your foot?
- Answer box placeholder: Your answer
- Buttons: Unlock 🎁 · Skip for now
- Checking… 🔐
- Wrong answer: Hmm, that's not it. Try again!
- Right answer:
  - You did it! Here's a little something for all those whales, questions and puns. ❤️
  - Scan the code with your phone, or open it here:
  - Button: Open your gift 🎁
- Only if the gift hasn't been sealed yet: The gift isn't wrapped yet! (Run npm run gift:seal.)

---

## Chart (M)
`src/scenes/ChartScene.ts`, `src/data/mapLabels.ts`

- TODAY'S CHART
- Salish Sea · San Juan Islands
- The stop list: the location names above, numbered (H = home)
- Route {n} km · {n}% done
- [M]/[ESC] back to the boat *(phones: Tap to go back)*
- 5 km
- Map data © OpenStreetMap contributors

**Map labels:**
- Islands: San Juan, Orcas, Lopez, Shaw, Fidalgo, Guemes, Cypress, Blakely, Decatur, Stuart, Spieden, Henry, Sucia, Lummi, Waldron, Sinclair, Saturna, Sidney, South Pender, Whidbey, Vancouver I.
- Towns: Anacortes, Friday Harbor, Roche Harbor, Eastsound
- Water: HARO STRAIT, ROSARIO STRAIT, STRAIT OF JUAN DE FUCA, BOUNDARY PASS
