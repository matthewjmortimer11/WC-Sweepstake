# Christmas in Edinburgh

The party app runs inside Wheesht at /christmas/. The guest QR opens the private event link. The host phone edits the menu and manages orders. The paired TV shows the Edinburgh display, QR, and order announcements.

## Local rehearsal

Use Python 3.11, Node 20.19 or newer, and a dedicated local PostgreSQL database. Set `DATABASE_URL` to that database before running the migration and event setup. SQLite works for the default automated tests.

```sh
pip install -r requirements-dev.txt
npm ci
npm run build
python scripts/db_upgrade.py
python -m party.seed
```

Set `PARTY_ENABLED=1` and set `PARTY_HOST_SECRET` to a generated passphrase of at least 24 characters. Keep the passphrase in your local environment or the deployment secret manager.

```sh
uvicorn main:app --host 127.0.0.1 --port 8765
```

Open `http://127.0.0.1:8765/christmas/host/christmas` and sign in. The **Party** tab opens ordering and displays the guest link. The **TV** tab generates a five-minute, single-use code for `/christmas/display/christmas`. Pairing grants access to display data only. Press F on the display to enter or leave fullscreen. The signal for a connected TV appears in the phone controls.

The starting menu is `party/menu.json`, based on the current Christmas drinks list. After setup, make edits in the **Drinks** tab and publish. It is safe to change the menu when guests already have orders. Their receipts keep the original items and choices. To check ambient layout without pairing, use the TV URL with `?preview=1&menu=off`.

## TV designs

**Settings → TV designs** switches between interchangeable looks. Every earlier design stays available, so switching never removes a feature.

- **Game rules.** *Presentation* (default) pages the card in large type: a worked hand chart for poker, character cards for Coup and numbered steps for the rest, advancing every 14 seconds (20 for the Coup characters). *Spotlight* shows the whole card and lights one step every 6 seconds. *Card* is the original illustrated quick-reference card. Custom cards work in all three; long ones shrink to fit.
- **Opening animation.** Plays when the TV page loads. *Crystal* grows an ice crystal with the load counter, shatters it into snow and opens the photo with an iris. *Frost* fogs the screen with ice ferns and a counter, then wipes it clear. *None* goes straight to the photos.
- **Photo change.** *Crystal* (default) grows and shatters a crystal, then opens the next photo from it. *Iris*, *Slices* and *Blur* are quieter. *Crossfade* is the original slow fade.

**Motion.** When the minute turns, each clock digit that changes crumbles into frost dust and snowflakes that drift down with the snowfall (in the snow's wind), and the new digit frosts into place. Everything else that appears on the TV (order cards, timers, last orders, the QR, game cards, the menu) settles in softly from above, and leaves by melting away rather than vanishing. The date and Christmas countdown change with the same soft settle. Reduced-motion displays switch instantly.

For a quick look without the host phone, add `?preview=1&menu=off` with `rules=`, `intro=` or `transition=` to the TV URL, for example `&intro=frost&transition=slices&photoMinutes=1`. Reduced-motion displays skip the opening and use the crossfade.

## Guest and host phones

- **Guests** pick drink options by tapping (required groups say *Choose one*; sold-out choices stay visible but can't be picked) and set the quantity with − and +, capped at the per-order limit. Each order shows a four-step tracker (Received, Accepted, Making, On its way) with the time it was placed. When the host asks for a change, the order shows the reason in a highlighted box and *Edit order* becomes the main button. The songs page explains when requests are paused, used up or Spotify is offline, and search results show year, length and version words such as *Live* or *Acoustic*.
- **Hosts** get icons on the tab bar. Each waiting order shows how long it has waited, and with two or more waiting the oldest is outlined and marked *longest wait*. Marking a drink or ingredient sold out while it is in an open order asks for a second tap and names the orders it touches.

## Make it snow and song limits

- **Make it snow.** Guests tap *Make it snow* on the party menu. The TV gets about 20 seconds of heavier snow with turning crystals, a frostier edge and a short credit at the top ("Isla made it snow"), and the guest's phone gets a brief flurry of its own. One snowfall at a time: after one starts, nobody can start another until the wait is over (45 seconds by default). The host can switch it off or change the wait under **TV → Settings → Make it snow**.
- **Song requests.** Each guest gets a number of requests (5 by default), and each used request comes back a set time after it was made (30 minutes by default, or *Never*). Guests see how many they have left and when the next one comes back. Change both under **TV → Settings → Song requests**.

## Naughty or Nice (Coup)

Coup with its exact rules, Christmas themed: Santa is the Duke (take 3, blocks the Christmas bonus), the Naughty Elf the Assassin (pay 3 to give someone coal), Krampus the Captain (pinch 2, blocks a pinch), the Reindeer the Ambassador (swap cards with the sack, blocks a pinch) and the Snowman the Contessa (blocks coal). Take 1, take 2 and the naughty list (pay 7, a coup) are open to anyone, and 10 coins forces the naughty list. 2 to 6 players; with two, the starting player begins with 1 coin.

- **Host.** **TV → Naughty or Nice → Open the table.** Guests join from *Naughty or Nice* on their party menu, then **Start**. Time to answer (12 seconds by default) and time for a turn (90 seconds, or no limit) can change at any point. **Hurry up** runs the clock out for someone slow, **Take out** removes someone who has gone, **End this game** goes back to the lobby, and after a game **Play again** keeps the same players. **Close the table** puts the party back on the TV.
- **TV.** The whole screen becomes the table: the bank and the sack in the middle, everyone's cards and coins around it, coins flying to and from the bank, a card flipping over when it is shown or lost, and the last few moves in the corner. Lines say only what happened ("Matt takes 3", "Jo blocks"), never which character was claimed. Hidden cards are never sent to the TV. The clock stays up and a small note shows drink orders waiting.
- **Phones.** Your two cards stay face down until you hold them. On your turn every move is offered (bluffing is the point), and while you hold your cards each character move is marked *You have it* or *Bluff*. When someone makes a claim you get **Challenge**, **Block** where the rules allow it, and **Let it go**. Losing a card and swapping with the sack are taps on the cards. *Who does what* is always at the bottom.
- **Rules engine.** `party/coup.py` is a pure state machine that follows the rulebook: challenges are settled before blocks, a shown card is shuffled into the sack and replaced, a caught bluff refunds coal, a blocked coal stays paid, a target can lose two cards in one turn, and a player who is out returns their coins to the bank. When a clock runs out the player takes 1 (or uses the naughty list at 10 coins), lets it go, loses a random card or keeps their cards. `tests/test_coup_engine.py` checks each rule and plays hundreds of random games checking that coins and cards always add up.

## House menu updates

`party/menu.json` and `party/stock-defaults.json` are the house menu. New parties start from it. A party that already exists picks up later additions from a **New on the house menu** panel at the top of the host **Drinks** tab: it lists new stock ingredients, the new drinks (each can be unticked) and new option choices for drinks already on the menu, and **Add to the menu** applies them. It adds without touching what the host has set: existing drinks, names and stock links stay as they are, and an ingredient the host already has under the same name is reused rather than duplicated. When the house menu replaces a drink, the panel also offers the old one under **Take off the menu**, and it only goes if it stays ticked.

December 2026 additions: Squirty cream, Limes and Lemons on the stock list; a Garnish choice (Lime, Lemon or No garnish) on the gin, vodka, rum and Honey Jack mixes; a Squirty cream choice on the hot chocolates, Baileys coffees and iced drinks; and four new drinks: Honey Jack Sour, Vodka, Lime & Lemonade, Baileys over Ice and an alcohol-free Hot Chocolate. When limes, lemons or squirty cream run out, only that choice greys out, so the drinks stay orderable.

The wine list: I Heart Prosecco Extra Dry and eight reds (Benjamin Darnault Côtes du Rhône, Galodoro Reserva Lisboa, Kruger Maxime Reserve, The Feather Plucker’s Daughter Merlot, Jen Pfeiffer The Diamond Shiraz, Carmen Stevens Angel’s Selection Shiraz, Villion Syrah 33 Barrels and Dominic Hentall Sangiovese & Negroamaro) in Wine & fizz, with origin and tasting notes. They replace the generic Prosecco and Red wine entries. Mark a bottle sold out on its own row when it's finished; the Prosecco also follows the Prosecco stock item.

The cola mixes are now Vodka & Cola, Spiced Rum & Cola and Honey Jack & Cola, with a required Mixer choice of Pepsi Max or Coke, each linked to its own stock item so one running out leaves the other. A live party gets Coke on the stock list and the Mixer choice from the same panel, and a drink still carrying its old house name (Vodka & Pepsi and so on) moves to the new name; a drink the host renamed keeps its name.

## Railway preview and live checks

1. Confirm the Wheesht service and custom domain in Railway. Verify the existing root, `/healthz`, and `/readyz`. Use a staging environment with its own database for rehearsal.
2. Set `PARTY_ENABLED=1`, `PARTY_HOST_SECRET` and `PARTY_PUBLIC_ORIGIN` on that service. The public origin is the environment's HTTPS hostname with no path. The existing `DATABASE_URL` configures storage. The deployment startup command runs the additive migrations.
3. Run `python -m party.seed` once on the intended database. Events start paused. Sign in on the host phone, pair the display, check the menu and scan the QR from a second device. For the live event, the QR link must begin with `https://wheesht.xyz/christmas/e/`.
4. Test a custom drink request, a duplicate tap, a stock toggle, a ready announcement, a TV reconnect and a host queue refresh. The host can **Pause orders** at any time while continuing the queue. **End party** closes submissions permanently for that event.
5. If a code regression needs a rollback, pause orders first and preserve the database. Disable `PARTY_ENABLED` to hide the whole module when needed. The additive tables can stay in place during an application rollback.

## Verification

```sh
npm run build
npm run typecheck:party
npm run test:party
python -m pytest tests/ -q
```

For the concurrent order checks on PostgreSQL, set `TEST_DATABASE_URL` to a disposable database, then run:

```sh
python -m pytest tests/test_christmas_party.py -q \
  -o asyncio_default_test_loop_scope=session \
  -o asyncio_default_fixture_loop_scope=session
```

The test fixture creates and drops tables in its test database. Never point it at the staging or production event database.

The app uses three-second snapshot polling while the page is visible. The TV should be rehearsed on the actual HDMI setup, including fullscreen, QR scan distance, Wi-Fi reconnection and the handover's 12-hour stability run. Photo credits are in PHOTO-CREDITS.md.

## Music requests and Spotify

Set `PARTY_MUSIC_ENABLED=1` to show **Music** to the host and guests. The host opens song requests from **Music** independently of drinks. Guests can send a song and artist or include a Spotify track link. The host can open a track in Spotify and mark it added manually.

For direct queueing, use a Personal Web API app owned by the host's Premium account. Register the exact callback in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard).

- Staging callback is `https://sincere-rejoicing-christmas-staging.up.railway.app/christmas/api/host/christmas/music/callback`.
- Production callback is `https://wheesht.xyz/christmas/api/host/christmas/music/callback`.

Set `PARTY_SPOTIFY_CLIENT_ID` and `PARTY_SPOTIFY_CLIENT_SECRET` in the target service's secret settings. The Client Secret must stay server-side. Sign in as the party host, open **Music → Connect Spotify**, and authorize with the account playing the music. Start playback in Spotify, select **Find devices**, choose the speaker or player, then confirm a staging request appears in that player's queue. Guests use Wheesht's own guest session.

Changing the Client Secret requires reconnecting the host account. If Spotify cannot confirm a queue write, check the actual queue before marking that request added.

## Party profiles, messages and TV controls

The guest welcome page keeps drinks and song requests open to guests. For optional
Google sign-in, the service uses `PARTY_GOOGLE_CLIENT_ID` when set and otherwise
uses the existing `WC_GOOGLE_CLIENT_ID`. Use a Google web client whose allowed
JavaScript origins include the exact event site origin. Google sign-in uses a
Christmas guest cookie and creates a separate party profile. It only verifies
identity and does not request access to a guest’s Google services.

A profile has a stable party ID and a display name, avatar and per-event stats.
Signing in brings over orders and song requests already made on that browser for
that event. Photos are resized and stored with the profile. Guests who opt into
messages are visible to other opted-in guests in the same event. The host can
pause messaging in **Party** without affecting drink or song requests.

In **TV**, choose a game rules card or write your own. **Show on TV** and **Hide
rules** update the paired screen. The timer supports a custom label, pause,
resume, restart and hide. **TV appearance and widgets** controls the permanent
display elements. **Orders** can still dismiss drink alerts centrally.

The rules cards are short table references. Presets draw on the
[poker hand reference](https://bicyclecards.com/how-to-play/basics-of-poker),
[original Coup rulebook](https://northstreetgames.com/images/Rulebooks/Coup-Rules.pdf),
[Secret Hitler rulebook](https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf),
[Shithead reference](https://www.pagat.com/beating/shithead.html),
[Switch reference](https://blogs.glowscotland.org.uk/re/public/west/uploads/sites/2327/2019/02/Card-Games.pdf)
and [Bicycle’s basic rummy rules](https://bicyclecards.com/how-to-play/rummy-rum).

## Drink library and Bring a bottle

- `party/library_data.py` holds the drink library (about 680 drinks, one per line: name, section, ingredient types, method).
  `party/library_types.py` lists the ingredient types, what each counts as (spiced rum is also rum), and the words that
  recognise a stock item by name. A host can correct any guess on the Drinks tab under Drink library → Your bottles.
- `GET /host/{id}/library` returns what the stock can make, what is one ingredient away, and search results.
  `POST /host/{id}/library/add` puts library drinks on the menu, linked to the stock they use. Several brands of the
  same thing (Coke and Pepsi Max) become a required choice. The menu now holds up to 150 drinks and 150 stock items.
- Guests add what they brought at `#bring` (`POST /guest/{public}/bring`). It goes into stock straight away. Beer, cider,
  wine and fizz also become a drink in "Brought by guests". Beer and cider count down as people order and come back
  when an order is cancelled or declined (`party/counts.py`). Guests can mark their own things finished; the host can
  remove any of them.
- The TV shows a short moment when someone brings something or says thanks (`moments` in the display view).
- After ordering a drink made with someone else's bottle, a guest can send a thank you from the receipt. The other guest
  sees it in Bring a bottle and the TV shows it. Stats lists the top bringers.
