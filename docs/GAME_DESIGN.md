# All Dogs Go to Yvonne — Game Design & Script

> A classic Pokémon-style browser game made as a birthday gift for **Yvonne**, from **Abigail**.
> Built with Phaser 3 + Vite. ~30 minutes of gameplay.

---

## 1. Premise

In a fantasy world (with bits of real life scattered in), **Yvonne** and **Abigail** are
married. Abigail asks Yvonne to bring home a dog — but won't say what kind ("you'll *feel*
it"). What Abigail secretly wants is a **German Shepherd**.

Out in the world, Yvonne uncovers a fake animal shelter — **Pawsitive Futures Rescue
Shelter** — that's a front for **Team Fur-ocket**, a criminal org running illegal dog
fights and harvesting fur. Yvonne catches dogs, fights through the grunts, and rescues a
"legendary" German Shepherd, bringing it home to Abigail.

**Tone:** Whimsical, funny, hyperbolic humor (Yvonne's favorite). Heartfelt at the end.

---

## 2. Core Mechanics

Catching works like the **Safari Zone** in classic Pokémon — no HP-based combat.

- Dogs have a **Scare Meter** instead of HP. When it fills, the dog **flees**.
- The player can:
  - **Throw a treat** → dog trusts you more → easier to collar, less likely to flee.
  - **Use the squeaky toy** → spooks the dog → more catchable but more skittish.
  - **Throw a collar** → attempt to catch. Success = the dog joins your party as a pet.
  - **Send in your own dog** to "dominate"/scare a wild dog (raises *its* scare meter).
- Your own dog also has a scare meter; if it fills, that dog "faints" (flees/retreats)
  and you send in the next one or flee.
- **Caught dogs join your party** and follow you on adventures (like Pokémon).

**Confirmed mechanics:** turn-based encounters, catching, items/inventory.
**Not included:** leveling/evolution.

**Pokéball equivalent:** a **collar**. Catching = getting a collar on the dog.

---

## 3. Characters

| Character | Role | Notes |
|---|---|---|
| **Yvonne** | Player character | Plays as herself. Silent-ish protagonist; her lines are scripted & automatic (not player choices). Dry, smart, exasperated-but-loving. |
| **Abigail** | Wife at home | Gives the quest; reappears at the ending. Earnest, a little ridiculous, smart, committed to the bit. Calls Yvonne "babe." |
| **Mrs. Wuffington** | Tutorial NPC | Nosy neighbor with ~6 dogs. Gives starter items. Reappears at the shelter for the finale. |
| **Baron Von Woofer** | Final boss | Theatrical villain in a teal suit, tiny Chihuahua "associate." Obsessed with paperwork. |
| **Team Fur-ocket grunts** | Enemies | 20 named grunts across 4 personality types (below). |

**The starter dog:** a **Rhodesian Ridgeback** (the breed Yvonne wants IRL). The player
**names** it at the start. It's Yvonne's companion the whole game.

**The legendary:** a **German Shepherd** (the breed Abigail wants IRL). Rescued at the
climax; the player names it too.

---

## 4. Villain Org — Team Fur-ocket 🚀

Front: **"Pawsitive Futures Rescue Shelter"** — pastel logo, stock-photo volunteers.
Behind it: illegal dog fights, fur harvesting, suspicious finances. Grunts wear turquoise
volunteer vests over black-and-teal jumpsuits; badge is a rocket with a pawprint nose cone.

**Team Fur-ocket Motto** (recited dramatically before battles):
> "To bark at the moon for profit and gain!"
> "To sell what we steal from the furry domain!"
> "Team Fur-ocket, blasting off with your pet!"
> "Surrender your dogs, or you'll be upset!"
> "Gretchen!"
> "...and Brent!"
> "Team Fur-ocket, we're not done yet!"

### Grunt roster (20 grunts, 4 types)

| Type | Names |
|---|---|
| **True Believer** | Brad, Gretchen, Brent, Chad, Tiffany |
| **Checked Out** | Todd, Janet, Mitchell, Wanda, Larry |
| **Overcorrector** | Karen, Deborah, Trevor, Pamela, Cheryl |
| **Suck-Up** | Kyle, Dustin, Derek, Brenda, Susan |

---

## 5. Areas & Dog Roster

| Area | Story beat | Catchable breeds |
|---|---|---|
| **Home** | Opening (Abigail's quest) + ending | — |
| **Neighborhood** | Catch first dogs; hear shelter rumors | Golden Retriever, Beagle, Corgi |
| **Barkside Meadow (Park)** | Something's wrong; frightened dog w/ shelter tag | Husky, Dalmatian, Shiba Inu |
| **Shelter grounds + interior** | Grunt battles; the big reveal | Doberman, Great Dane |
| **Legendary** | Final rescue (scripted) | German Shepherd |
| **Starter** | Caught at home/neighborhood start | Rhodesian Ridgeback |

---

## 6. Asset Specs

Game runs at **480×320 internal resolution**, scaled up to fill the window, with black
borders around interiors (Pokémon-style).

| Asset | Size | Notes |
|---|---|---|
| Interior backgrounds | 480×320 (room + black border baked in) | e.g. `house-interior.png` ✅ provided |
| Overworld map | built from tilesets | no asset needed from Abigail |
| Character overworld sprites | 48×64 per frame, 4 directions | Yvonne, Abigail, grunt ×3–4 variants, Von Woofer |
| Character battle sprites | 128×128 | Yvonne (back), grunts (front), Von Woofer (front) |
| Dialogue portraits | 64×64 | Yvonne, Abigail, grunt ×3–4, Von Woofer |
| Dog battle sprites | 96×96, **front + back each** | 10 breeds × 2 = 20 images |
| Dog overworld sprites | 24×24, 3 sizes (sm/md/lg) reused across breeds | — |

---

## 7. FULL SCRIPT

> Yvonne's lines are **automatic** (no player choices). `[brackets]` = stage direction /
> placeholder. `[NAME]` = player-chosen dog name.

### TITLE SCREEN
> *In a world not entirely unlike our own... dogs roam free.*
> *They are noble. They are loyal. They shed on everything.*
> *One woman has been asked to find a very specific one.*
> *She has no idea what she's looking for. Her wife was not helpful.*
>
> **ALL DOGS GO TO YVONNE**
> *Press any button to begin.*

### ACT 1 — HOME

*Living room. A shelf with a mug collection + a Chemex. A green toy dinosaur named **AN**
(with a Santa hat) on the couch. A toy van by the bookshelf. Abigail on the couch with a mug.*

- **ABIGAIL:** "Babe. Sit down. I need to tell you something."
- **ABIGAIL:** "No, don't sit in the other chair, sit next to me. This is a big moment."
- **ABIGAIL:** "I've been thinking. About us. About this house. About the future."
- **ABIGAIL:** "And I've come to a conclusion."
- **ABIGAIL:** "We need a dog."
- **ABIGAIL:** "Not just any dog, though. That's the thing. It has to be THE dog. The one. The right one."
- **YVONNE:** "What kind of dog?"
- **ABIGAIL:** "I can't tell you that."
- **YVONNE:** "...Why not."
- **ABIGAIL:** "Because if I tell you, it becomes a transaction. You go, you get the dog, you come back. Fine. Whatever. But that's not what I'm asking for."
- **ABIGAIL:** "I'm asking you to FIND the dog. To feel it. To know in your bones that THIS is our dog, and bring it home."
- **YVONNE:** "Abigail. I'm going to need more information than 'feel it.'"
- **ABIGAIL:** "Okay. Clues. I'll give you clues."
- **ABIGAIL:** "It's a dog."
- **ABIGAIL:** "It has four legs."
- **YVONNE:** "Those are not clues."
- **ABIGAIL:** "It is noble. It is loyal. It has a strong moral compass for a dog."
- **ABIGAIL:** "You will look at this dog and you will think: yes. That is Abigail's dog."
- **YVONNE:** "What if I get the wrong dog?"
- **ABIGAIL:** "You won't."
- **YVONNE:** "But hypothetically—"
- **ABIGAIL:** "You. Won't."
- **YVONNE:** "Fine. But you owe me."
- **ABIGAIL:** "I'll make dinner for a week."
- **ABIGAIL:** "...Okay two dinners. But they'll be GREAT dinners."
- **ABIGAIL:** "Oh — and babe?"
- *(Yvonne turns at the door.)*
- **ABIGAIL:** "Thank you. I mean it."

**Examine text (home objects):**
- **AN:** "AN sits on the shelf with the quiet dignity of someone who has seen a lot. / AN does not judge. AN has never judged. / You find this comforting."
- **Chemex:** "Abigail's Chemex. She handles it with the care most people reserve for heirlooms. / You think that's romantic. You've never told her that. / You probably should."
- **Mugs:** "An impressive collection. Every mug tells a story. / The story of someone who really, really likes coffee. / And buys a new mug whenever she finds one she likes. Which is often."
- **Toy van:** "A toy van. It has always been here. / You've decided that's fine."

### ACT 1 — TUTORIAL: MRS. WUFFINGTON

- **MRS. WUFFINGTON:** "Oh! You must be Yvonne from next door. I've seen you through my window."
- **MRS. WUFFINGTON:** "Don't worry, that's not weird. I watch everyone on this street. It's called neighborhood watch and I take it very seriously."
- **YVONNE:** "Is that a Ridgeback?"
- **MRS. WUFFINGTON:** "That one? She's been hanging around here for weeks. Hasn't let anyone near her. Very dignified about it."
- **MRS. WUFFINGTON:** "Been waiting for something, if you ask me. Dogs know things."
- **MRS. WUFFINGTON:** "Here — I've got supplies. Treats, a squeaky toy, and a few collars. You get a collar on a dog, it's yours. Simple as that."
- *(Received: TREAT ×5, SQUEAKY TOY ×1, COLLAR ×3)*
- **MRS. WUFFINGTON:** "Treats make a dog trust you — better shot at the collar, and they're less likely to bolt. The squeaky toy spooks them a bit, makes them nervous, but a nervous dog sometimes accepts a collar faster. Mix and match."
- **MRS. WUFFINGTON:** "Your own dog can help too — a good dominant posture goes a long way. Just don't wear 'em out."
- **MRS. WUFFINGTON:** "That Ridgeback's still watching you."
- **MRS. WUFFINGTON:** "I think she's yours."

**Catching the Ridgeback:**
> *A wild RHODESIAN RIDGEBACK appeared! She is sitting perfectly still and staring at you
> with the quiet confidence of someone who already knows how this ends.*

> *You got a COLLAR on the RHODESIAN RIDGEBACK! She looks at the collar. Looks at you.
> She seems... satisfied. What will you name her?*  → `[NAME ENTRY]`

> *[NAME] joined your party! [NAME] gives you one slow, regal blink. You're going to be okay.*

### ACT 1 — NEIGHBORHOOD NPCs
- **Neighbor kid:** "My dog ran away last week and I found him in the park eating someone's sandwich. He was really proud of himself. I gave him a treat because honestly? Good hustle."
- **Jogger:** "Have you heard about that new shelter that opened up? Pawsitive Futures? Super cute logo. I tried to volunteer but they said they were fully staffed and then the guy kept looking over his shoulder the whole time. Very efficient operation."
- **Dog walker:** "The trick with a new dog is to let THEM think THEY chose YOU. My therapist said that's also true of most relationships and I've been sitting with that for six months."
- **Neighbor with newspaper:** "Something weird on Maple — I saw a couple people in matching teal outfits loading kennels into a van. Assumed it was a catering company. Very strange menu if so."
- **Older man on steps:** "I've had seventeen dogs in my life. Do I remember all their names? No. Do they remember mine? Also no. It's a beautiful relationship."

### ACT 2 — BARKSIDE MEADOW
- **Picnicker:** "A couple of those shelter volunteers came through here earlier asking if any of our dogs were 'purebred.' Real weird vibe. One of them recited something that sounded like a poem. I didn't ask."
- **Woman with stroller:** "My son keeps saying he wants a dog. I've told him we have to find the RIGHT dog. He's four. He keeps pointing at raccoons and saying 'that one.' He's not wrong that they're dog-shaped."
- **Tired jogger:** "I came out here to clear my head and instead I watched a man in a teal vest try to lure a Dalmatian with what I'm pretty sure was a piece of deli meat from his pocket. He had a lot of it. Too much."

*(A frightened BEAGLE runs past with a teal shelter tag. Tag reads:)*
> **PAWSITIVE FUTURES RESCUE SHELTER** — *"We take care of dogs so you don't have to!"™* — Tag ID: PF-0047
> *That's... a weird thing to put on a tag. Something is off about this.*

- **Suspicious figure:** "NOTHING IS HAPPENING HERE. This is a normal dog walk. I walk dogs. It's my hobby. The vest is also just a hobby."

### ACT 3 — PAWSITIVE FUTURES (EXTERIOR)

**Grunt Brad (gate):**
- **GRUNT BRAD:** "HALT."
- **GRUNT BRAD:** "This is a PRIVATE SHELTER. Members of the PUBLIC are not welcome unless they are ADOPTING, DONATING, or LEAVING."
- *(Yvonne: "I'd like to adopt.")* — **BRAD:** "...Oh. Our waitlist is currently eighteen months."
- *(Yvonne: "I'd like to donate.")* — **BRAD:** "We only accept wire transfers. From corporations. That you own."
- *(Yvonne: "I'm leaving then, I guess.")* — **BRAD:** "GOOD." *(steps aside, then back)* "Wait. Are you... snooping?"
- **GRUNT BRAD:** "That's EXACTLY what a snooper would say."
- **GRUNT BRAD:** "Prepare yourself. TEAM FUR-OCKET NEVER BACKS DOWN FROM A CHALLENGE."
- *(After defeat)* **BRAD:** "HOW. My dog was PROFESSIONALLY TRAINED." / "This isn't over. I'm going to... go inside and tell someone."

**Grunt Gretchen (recites the motto):** *(see motto above; Brent misses his cue —* "SORRY I'M GETTING A SNACK" *)*
- *(After defeat)* **GRETCHEN:** "You're going to regret this. We have INFRASTRUCTURE."

### ACT 4 — SHELTER INTERIOR (lobby grunts)
- **GRUNT TODD** (Checked Out, eating a granola bar): "Oh good, an intruder. I'm supposed to battle you. ... Look, I'm only here for the dental. Baron Von Woofer offers INCREDIBLE dental. ... Fine. But I want you to know I have mixed feelings about all of this." → *(defeat)* "Yeah. That tracks. Go ahead. I'm gonna finish my granola bar."
- **GRUNT KAREN** (Overcorrector): "Excuse me? EXCUSE ME. This area is RESTRICTED... I have sent ELEVEN EMAILS about this." → *(defeat)* "I am going to write such a strongly worded incident report about you."
- **GRUNT KYLE** (Suck-Up): "HALT. I am GRUNT KYLE and I have been rated TOP PERFORMER... I have a CERTIFICATE. Would you like to see my certificate? It's laminated. The lamination was MY idea." → *(defeat)* "...I'm going to spin this. This was a learning experience. Growth mindset."
- **GRUNT JANET** (Checked Out): "You're going the wrong way. ... Probably not [going to stop you]. I've got a lot going on. Bradley in accounting keeps sending me passive aggressive messages... Fine. Briefly." → *(defeat)* "Cool. Yeah. Sure. Great."
- **GRUNT DEREK** (Suck-Up, guarding a door): "...the fur processing wing. I mean — the... dog wellness... center. ...which also processes fur. For warmth. For the dogs." / "A LOT OF THINGS DON'T MAKE SENSE AND WE MAKE DO." → *(defeat)* "You didn't hear the fur processing thing from me."
- **GRUNT PAMELA** (Overcorrector, "FIGHT RING" door): "The 'fight ring' is just what we call the agility circle... Please don't go in there." → *(defeat)* "It's not what it looks like in there." *(It is exactly what it looks like.)*

*(Back room: kennels, scared-but-okay dogs, and one kennel apart — the GERMAN SHEPHERD.)*
> *The German Shepherd regards you with the calm energy of someone who has been waiting
> for precisely this moment and has already decided it would go well.*

### ACT 5 — BARON VON WOOFER
- **BARON VON WOOFER:** "Impressive." *(Chihuahua yips)* "My associate agrees."
- **VON WOOFER:** "You've defeated fourteen of my grunts... and you've made it all the way to my prize acquisition."
- **VON WOOFER:** "That dog is worth more than you can imagine. Buyer in the eastern district. Very specific requests. Won't tell me what the fur is for. Frankly I respect the mystery."
- *(Yvonne: "You're selling dog fur.")* — "I'm running a BUSINESS, young lady. Do you know what I went through to get the nonprofit status for this shelter? The PAPERWORK? Forty-seven forms. ... I wrote six hundred [words]. They asked me to cut it down. I was LIVID."
- *(Yvonne: "You're also running illegal dog fights.")* — "The fights are COMPETITIVE CANINE ATHLETICS. Semantics, really."
- *(Yvonne: "I'm taking the German Shepherd.")* — "Over my extremely well-dressed body."
- **VON WOOFER:** "I, Baron Von Woofer, have built this empire from NOTHING. Well — from my inheritance. And the nonprofit grant money. And a small loan from my mother. But EMOTIONALLY from nothing. And I will not be undone by some woman with a Rhodesian Ridgeback and a COLLAR."

**Battle taunts:** "My dog has been trained by professionals! I paid a LOT of money!" / "The Chihuahua is ALSO a fighter!" / "I want you to know I have a lawyer!" / *(first dog falls)* "This is a temporary setback. I am recalibrating." / *(your dog tired)* "Ha! Your dog needs a NAP!"

**After defeat:**
- **VON WOOFER:** "This... this is outrageous. Do you know what I sacrificed? I missed THREE birthday parties. ... My cousin Gerald is still upset. Tell Gerald I'm sorry."
- *(Yvonne: "I'm not telling Gerald anything.")* — "Then I shall carry that burden ALONE."
- *(He clicks a tiny remote ~17 times; nothing.)* "The smoke machine is supposed to go off when I do that." *(shouts)* "KYLE. THE SMOKE MACHINE." — *(distant)* "SHE DEFEATED ME, SIR, I'M NOT AT MY STATION."
- **VON WOOFER:** *(with dignity)* "I'll be back." *(walks away slightly too fast)*

**Rescue:**
> *The GERMAN SHEPHERD steps toward you. You don't need a collar for this one. He has
> already decided.* → `[NAME ENTRY]` → *[NAME] looks up at you. And then, for the first time
> since you found him, he wags his tail.*

### ACT 6 — ENDING

*(Outside, Mrs. Wuffington appears.)*
- **MRS. WUFFINGTON:** "Oh my. You actually did it. ... that dog looks like he's been waiting a very long time. Some dogs just know who they belong to." / "...You're going to need a bigger couch."

*(Home. Abigail sees Yvonne and the two dogs, puts her mug down slowly.)*
- **ABIGAIL:** "...Babe."
- **YVONNE:** "I found him."
- **ABIGAIL:** "That's him. Yvonne. That is HIM."
- **YVONNE:** "You could have just told me German Shepherd."
- **ABIGAIL:** "...I know."
- **YVONNE:** "That information was available. It was very available."
- **ABIGAIL:** "I know, babe."
- **YVONNE:** "I dismantled a criminal organization."
- **ABIGAIL:** "You—" *(beat)* "Wait, you WHAT?"
- *(The Shepherd sits in front of Abigail. She looks like she might cry, which she'd deny.)*
- **ABIGAIL:** "Hi." *(He wags once, slowly.)* "Yeah. You're the one."
- **ABIGAIL:** "What did you name him?"
- **YVONNE:** "[NAME]."
- **ABIGAIL:** "...That's a great name."
- **ABIGAIL:** "I love you to infinity and beyond."
- **YVONNE:** "I love you forever and always."
- **ABIGAIL:** "...Who exactly did you dismantle?"

**Epilogue text:**
> *Abigail made masala chicken with pickled yogurt rice and masala green beans. It was the
> best meal you'd had in months. She made it four more times after that, actually. She'd
> never admit it, but she was showing off.*
>
> *[RIDGEBACK NAME] stole a sock three days later. [SHEPHERD NAME] pretended not to notice.
> He noticed.*
>
> *Team Fur-ocket was never heard from again. Except for one more email from Karen. It was
> very strongly worded.*
>
> **THE END**
> *(You're a good girl, Yvonne.)*

### Appendix A — Wild dog encounter intros
- **Golden Retriever:** "A wild GOLDEN RETRIEVER appeared! It is already your friend. It decided this before you arrived."
- **Beagle:** "A wild BEAGLE appeared! It is making direct eye contact with your treat bag. It knows what you have."
- **Corgi:** "A wild CORGI appeared! It is approximately eleven inches tall and completely unbothered by this."
- **Husky:** "A wild HUSKY appeared! It is howling. There is no moon. There is no reason for this. It does not care."
- **Dalmatian:** "A wild DALMATIAN appeared! You try to count the spots. You lose count. You try again. Don't."
- **Shiba Inu:** "A wild SHIBA INU appeared! It is aware of your presence and has chosen, at this time, not to acknowledge it."
- **Doberman:** "A wild DOBERMAN appeared! It is professionally intimidating. This is its job and it takes it seriously."
- **Great Dane:** "A wild GREAT DANE appeared! You look up to make eye contact. It does not look back down. You are on different levels now. Literally."
- **German Shepherd:** "The GERMAN SHEPHERD steps forward. It is not wild. It has never been wild. It has simply been waiting for the right person. It seems to think you might be her."

### Appendix B — Battle event lines
- **Collar success:** "You got the collar on! [DOG] is yours now!" / "[DOG] accepted the collar. Welcome to the party." / "Collar on! [DOG] looks at it, then at you, then decides this is fine."
- **Collar fail:** "[DOG] dodged the collar! It looked almost offended." / "Too quick! [DOG] is not ready for commitment." / "Missed! [DOG] took three steps back and reconsidered you."
- **Dog flees:** "[DOG] ran off! It had places to be." / "[DOG] bolted. You respect the energy." / "[DOG] is gone. Some dogs are like that."
- **Your dog too tired (faint):** "[YOUR DOG] is too tired to go on! They flop down dramatically." / "[YOUR DOG] has had enough of this. They sit down and refuse to move. Respect."
- **Treat:** "You tossed a treat! [DOG] eyeballed it suspiciously... then ate it." / "[DOG] inhaled the treat. Was it even tasted? Unclear."
- **Squeaky toy:** "SQUEAAAK. [DOG]'s ears pinned back. Threat level: elevated." / "The squeaky toy has been deployed. [DOG] is Thinking About It."

### Appendix C — Generic grunt lines (by type)
- **True Believer** (Brent, Chad, Tiffany): *(pre)* "TEAM FUR-OCKET NEVER SURRENDERS. This is what I've trained for. Well — I've mostly trained my dog. But EMOTIONALLY I have been ready for this for years." *(defeat)* "This changes nothing. My commitment is UNWAVERING." / "...please don't tell Baron Von Woofer."
- **Checked Out** (Mitchell, Wanda, Larry): *(pre)* "I'll do this. But I want to be clear that I have no strong feelings about the outcome. None. Zero feelings." *(defeat)* "Yeah. There's leftover food in the break room if you want some. / Actually never mind. Don't go in the break room."
- **Overcorrector** (Deborah, Trevor, Cheryl): *(pre)* "Oh, you think you can just WALK through here? ... I have SIGNAGE. The signage says RESTRICTED. There is a LAMINATED SIGN." *(defeat)* "I'm writing this up. All of it. There will be documentation. I have a system."
- **Suck-Up** (Dustin, Brenda, Susan): *(pre)* "Baron Von Woofer personally assigned me to this spot. PERSONALLY. He looked right at me and said my name correctly on the first try. That means something." *(defeat)* "I'm spinning this. I let you through strategically. To gather intel. / Baron Von Woofer will understand. / He'll probably promote me."

---

## 8. Tech & How to Run

- **Stack:** Phaser 3 (browser game engine) + Vite (dev server / bundler). No installs for the
  player in the final build — it'll be a folder/URL.
- **Dev server:** `npm run dev` → open `http://localhost:5173`
- **Internal resolution:** 480×320, CSS-scaled to fill the window, black borders preserved.

### Project structure
```
index.html
src/
  main.js              # Phaser config, scaling, dev-tools bootstrap
  gameState.js         # flags, party, inventory (single source of truth)
  scenes/
    HomeScene.js       # opening + home (done)
  ui/
    DialogueBox.js     # typewriter dialogue box w/ name tags
  data/
    homeCollision.js   # auto-generated walkability grid for the home
  dev/
    devTools.js        # in-browser dev menu (backtick to open)
assets/images/
  house-interior.png   # provided by Abigail
docs/
  GAME_DESIGN.md       # this file
```

### Collision approach (home)
The home walkability is a **60×40 grid (8px cells)** generated from the background art by
classifying wood-floor + rug pixels and subtracting hand-placed couch rectangles. Press **D**
in-game to see the green walkable overlay. (Regeneration is done via an offline Python/Pillow
script; the output lives in `src/data/homeCollision.js`.)

---

## 9. Developer Tools

Press **`` ` ``** (backtick) in dev mode to open the dev menu:
- **Warp** to any scene/story point (list grows as scenes are built)
- **Click-to-teleport** the player + live coordinate readout
- Toggle the **collision overlay**
- Toggle **story flags**, grant **items**, add **dogs to the party**
- **New game** reset

**URL deep-links** (bookmark a state):
- `?scene=HomeScene&skipIntro=1` — boot straight past the opening
- `?dev=1` — force dev tools on

Dev tools are gated to dev mode, so they won't appear in the final build given to Yvonne.

---

## 10. Build Status & Next Steps

**Done:**
- [x] Project scaffold (Phaser + Vite), 480×320 with black borders
- [x] Home scene: background, Abigail NPC, player movement
- [x] Dialogue box (typewriter, name tags), full opening dialogue (automatic)
- [x] Pixel-accurate home collision (floor + walkable rug, couches blocked)
- [x] Examine spots (AN, Chemex; mugs/van are placeholders pending art)
- [x] Game state module + developer tools + URL deep-links

**Next:**
- [ ] Front-door → Neighborhood transition (welcome mat exit)
- [ ] Overworld character sprites to replace placeholders
- [ ] Neighborhood scene + first catchable dogs
- [ ] Safari-style catching/battle scene (scare meter, treat/toy/collar)
- [ ] Park, Shelter scenes + grunt battles
- [ ] Boss battle (Von Woofer) + rescue + ending
- [ ] Title screen, music/SFX

**Open asset questions:**
- Mugs & toy van aren't in the current home art — point to them, drop the examine spots, or add to art later.
- Dog sprites (20) are the biggest art lift; Ridgeback + German Shepherd matter most.
