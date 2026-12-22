# Whale Watcher: all on-screen text

Every sentence the game can show, in play order, copied from the code (December 22, 2026).
`{curly}` marks a value filled in at runtime. "One of" means the game picks one at random.
Each section names the file to edit.

Not listed: the ~680 whale facts from the ID guides. One shows on the ID reveal screen for the
whale Sam identified (see [Whale ID](#whale-id)). They live in `src/data/catalog/`.

---

## Title screen
`src/scenes/TitleScene.ts`

- WHALE WATCHER
- A Day in the Life of Sam the Naturalist
- PRESS E OR CLICK TO BOARD

---

## On the boat: HUD and prompts
`src/scenes/UIScene.ts`, prompts in `src/scenes/BoatScene.ts` (`nearestInteractable`)

**Top bar:** `{h}:{mm} LEFT   NEAR {LOCATION}   GUESTS {n}   CAPT {n}   PTS {n} ⭐{stars}`
(the stars only show once Sam has one)

**Location names** (in the top bar, `src/data/locations.ts`):
Cap Sante Marina, Anacortes · Guemes Channel · Rosario Strait · Thatcher Pass ·
Cattle Point / Whale Rocks · Salmon Bank · Lime Kiln Point (Haro Strait) ·
Turn Point, Stuart Island · Smith & Minor Islands

Each location also has a one-line blurb in that file, but the blurbs aren't shown anywhere in the game.

**Minimap label:** [M] CHART

**Interaction prompts** (bottom of the screen, as `[E] {prompt}`):
- Scan for whales
- Chat with the captain
- Take ID photos
- Answer question
- Mop up *(hold)*
- Scrub the head *(hold)*
- Mini-games only: Grab a blanket ({n}/3) · Give blanket · Grab binoculars ({n}/3) · Give binoculars

**Binoculars hint:** Click a blow!   [E]/[ESC] lower binoculars

---

## The captain
`src/data/puns.ts`, `src/scenes/BoatScene.ts` (`captainPun`, `endTrip`)

**Pun:** the speaker is "CAPTAIN" when Sam chats, or "📢 CAPTAIN (on the PA)" as a random event. One of:
- Whale, whale, whale... what do we have here?
- Everyone hold on to your hats — this trip is going to be a whale of a time!
- Those orcas are really making a splash. Their music? Orca-stral.
- I'd tell you a joke about sea lions, but I'm afraid you'd find it ar-ar-arguable.
- Don't be shellfish — share the binoculars!
- Seal of approval from the captain on that sighting.
- Water you all looking at? Oh. Right. Whales.
- Porpoise-ly, I saved the best pun for last.
- Krill me now — that's the last of the coffee.
- That humpback is just fluking around.

**Sam's choices:** \*polite chuckle\* · \*groan loudly\* · Pun back!

**If "Pun back!":** SAM says one of:
- Captain, I think you're just fishing for compliments.
- That one was a little under-whale-ming.
- I'm not saying that pun was bad, but the harbor seals left.
- Orca-n we get back to the whales now?

…then CAPTAIN: "Ha! Touché."

**End of the trip:** CAPTAIN: "And we're back at Cap Sante! Thanks for riding with us, folks."

---

## Guest questions
`src/data/questions.ts`. The guest's question shows with their description as the speaker, then two answers in random order.
After Sam answers, a dialog shows the reaction plus "+1 point", or "+1 point ⭐ sass star!" for the sassy answer.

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
- ⭐ The captain has a remote. They're animatronic, like at Disneyland. → *They ask to see the remote. The captain plays along.*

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
- ⭐ Just use the ocean. Everybody does. → *The captain hears this over the radio. The captain is not amused.*

---

## Chores and random events
`src/scenes/BoatScene.ts`

**Seasick guest:**
- 😵 A guest is looking a little green...
- Over the guest while vomiting, one of: HURK! · BLEGH! · HUURP!
- When a puddle appears, one of:
  - 🤢 They didn't make it to the rail. Grab the mop!
  - 🤢 "I never get seasick," they said. Mop time!
  - 🤢 Someone got seasick! Find the mess and mop it up.
- After mopping: All clean! ✨

**The head:**
- 🚽 A guest reports the head is "not great."
- After scrubbing: The head sparkles. Nobody will ever thank you.

---

## Whale sightings
`src/scenes/BoatScene.ts` (`tickMinute`, `spawnDistantThing`, `spotted`, `startEncounter`, `endEncounter`)

- A guest shouts: "I think I saw a splash!"
- Clicking a decoy in the binoculars, one of: Just a whitecap. · A crab pot buoy. · A drifting log. · A diving gull.
- After spotting:
  - SAM (on the PA): "Blow! Whales at {hour} o'clock, folks!"
  - CAPTAIN: "Nice spot, Sam. Slowing down — we'll keep our distance and let them come by on the {port/starboard} side."
- Go to the {port/starboard} rail and grab your camera! 📷
- For species with no drawable whale: {Species}! Enjoy the view.
  - Species names: Southern Resident killer whale · Bigg's (transient) killer whale · Humpback whale · Gray whale · Minke whale
- Just one tall fin. A lone male!
- Breach seen from the deck, one of: BREACH! · Whoa, a full breach!
  - For show-offs like Jack, one of: BREACH! Right off the rail! · He did it AGAIN! · Another breach! The whole boat is screaming. · Is he... showing off for us?
- When the encounter ends: The whales head off on a long dive. Back up to speed!

---

## Photo close-up
`src/scenes/PhotoScene.ts`

**On screen:** GET THE FIN + SADDLE PATCH! · Shots left: {n}

**Whale behavior:**
- BREACH! (or, for a farther whale: A breach out there!)
- Spy-hop! Someone's checking us out.
- Lunge feeding!
- Gulls are diving: there's bait fish here!
- They're hunting! A harbor seal is in big trouble…
- …and the seal is gone. Nature is metal.
- They're chasing salmon!

**After each shot** (the first that applies):
- PINK FLOYD! 📸 The whole boat saw that. *(Jack's breach)*
- BREACH SHOT! 📸 · Spy-hop shot! · Lunge shot!
- Great ID shot! · Okay shot… · Too far, or mostly splash.
- BALD EAGLE! 🦅 +50
- Nice {animal}! · Another {animal}.
- Just water. 🌊

**When the shots run out or the whales dive:** Long dive… let's check the photos!

---

## Whale ID
`src/scenes/IdentifyScene.ts`

- PHOTO QUALITY: {n}%

**Step 1** (orcas only):
- STEP 1: WHICH FAMILY IS THIS?
- Family cards: `{family}` and `{pod} pod · {matriarch}'s family · {n} whales` (plus `+{n}` when it has more members than fit)
- YES! That's the {family}. Now, which one of them?
- NOT QUITE: this whale is one of the {family} ({pod} pod · {matriarch}'s family · {n} whales). Now, which one?
- Button: Which whale? ▶

**Step 2:**
- Orcas: STEP 2: WHICH OF THE {family}?
- Humpbacks and gray whales: WHO IS IT? CHECK THE ID GUIDE
- Whale cards: `{ID}` and `"{nickname}"`

**Answer:**
- Right whale: {YES! / Got there!} That's {ID} "{nickname}", a {species} ({family}). Then {whale fact} and, when the catalog knows it, Mom: {ID} "{name}"
- Wrong whale: NOT QUITE: that was {ID}. Look closely at the nicks and the saddle patch!
- Button: Back to work

---

## Mini-games
`src/scenes/BoatScene.ts` (`MINI_GAMES` table)

**Both games:**
- Pop-up buttons: {yes button} · I don't care about them
- A guest: "WHOA, what was THAT?!" *(the whale splash at the start)*
- Arms full!

### Blanket run
- **Title:** 🧺 MINI GAME: BLANKET RUN! 🧺
- **Intro:** The boat is speeding up and the guests are FREEZING! Grab blankets from the basket in the cabin (back corner, by the door) with SPACE, up to 3 at a time, and wrap up as many guests as you can in 30 seconds.
- **Yes button:** Make them cozy!
- **If declined:** Back to whale spotting. The guests shiver in silence.
- **Banner:** BLANKET RUN  🧺 {n}   0:{ss}
- **Each delivery:** +1 cozy!
- **Result** (speaker BLANKET RUN), by count:
  - 0: Zero blankets. The guests will be telling this story for years.
  - 1–4: {n} blanket(s) delivered. Somewhere, someone is still shivering.
  - 5–9: {n} blankets delivered! The cabin is officially cozy.
  - 10+: {n} blankets!! You are a blanket legend. The captain is impressed.

### Binocular rush
- **Title:** 🔭 MINI GAME: BINOCULAR RUSH! 🔭
- **Intro:** The whales went down for a long dive and EVERYONE wants to be the first to spot them! Grab loaner binoculars from the crate on the snack bar with SPACE, up to 3 at a time, and hand out as many as you can in 30 seconds.
- **Yes button:** Hand them out!
- **If declined:** Back to whale spotting. The guests squint at the horizon.
- **Banner:** BINOCULAR RUSH  🔭 {n}   0:{ss}
- **Each delivery:** +1 eagle eyes!
- **Result** (speaker BINOCULAR RUSH), by count:
  - 0: Zero binoculars. Everyone is squinting. Somebody is using a paper towel tube.
  - 1–4: {n} pair(s) handed out. The rest are sharing, badly.
  - 5–9: {n} pairs handed out! The whole boat is scanning the horizon.
  - 10+: {n} pairs!! A boat full of naturalists. The captain is impressed.

---

## Trip report
`src/scenes/SummaryScene.ts`; log lines from `BoatScene.ts`, `PhotoScene.ts`, `IdentifyScene.ts`

- TRIP REPORT
- SCORE: {n}
- SASS STARS: {⭐⭐…} *or* none (so professional!)
- WHALES ID'D: {IDs} *or* none (it happens!)
- GUEST HAPPINESS: {n}/100
- CAPTAIN MORALE: {n}/100
- Button: Another trip!

**Trip log** (the last 8 entries, each as "- {line}"):
- Answered a guest with sass ⭐
- Mopped up after a seasick guest
- Scrubbed the head
- Encounter: {species}
- Started a mini-game: blanket run / binocular rush
- Blanket run: {n} cozy guest(s)
- Binocular rush: {n} pair(s) handed out
- Photographed {name}'s Pink Floyd breach
- Photographed a {breach/spyhop/lunge} ({ID})
- Photographed a {animal}
- Matched the family: {family}
- ID'd {ID} ({nickname})

---

## Chart (M)
`src/scenes/ChartScene.ts`, `src/data/mapLabels.ts`

- TODAY'S CHART
- Salish Sea · San Juan Islands
- The stop list: the location names above, numbered (H = home)
- Route {n} km · {n}% done
- [M]/[ESC] back to the boat
- 5 km
- Map data © OpenStreetMap contributors

**Map labels:**
- Islands: San Juan, Orcas, Lopez, Shaw, Fidalgo, Guemes, Cypress, Blakely, Decatur, Stuart, Spieden, Henry, Sucia, Lummi, Waldron, Sinclair, Saturna, Sidney, South Pender, Whidbey, Vancouver I.
- Towns: Anacortes, Friday Harbor, Roche Harbor, Eastsound
- Water: HARO STRAIT, ROSARIO STRAIT, STRAIT OF JUAN DE FUCA, BOUNDARY PASS
