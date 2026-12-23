# Pixel Pub

A cosy pixel-art pub in your browser where friends meet up, order a drink, chat, clink glasses and play minigames together, head to head or as a team.

**[Play it here: valerykurchev-bit.github.io/pixel-pub](https://valerykurchev-bit.github.io/pixel-pub/)**. No account and no install: send the link to your friends and you're in the same pub.

![Friends at the bar of the Pixel Pub, chatting in speech bubbles while someone dances by the fireplace](docs/1-pub.png)

## What you can do

- **Walk around the pub.** It has a bartender who pours your order, shelves of bottles, a crackling fireplace and snow falling past the windows.
- **Pick the music.** The jukebox has five chiptune songs, from the slow *Snowfall Waltz* to the fast *Polka Night*. Your pick plays for everyone in the pub, in time with each other, and the **Music** button turns it on or off just for you.
- **Order a drink** at the bar: lager, stout, IPA, cider, or the alcohol-free zero lager and lemonade. Hold **Sip** to drink. A few pints make your walk wobble a little and your darts aim worse (it's only cosmetic).
- **Talk.** Chat appears in speech bubbles over your head and in the chat log.
- **Raise a glass.** Stand next to a friend and both press **Cheers** at about the same moment to clink.
- **Pick a name** when you walk in, and change it any time with **Name & look** (or click your name in the sidebar). Everyone in the pub sees the change.
- **Wave and dance**, and dress up: eight shirt colours, four skin tones, and six hats (beanie, cap, top hat, viking helmet, party hat).
- **Meet the regulars.** Kalju, Aino, Ruslan, Merike, Jaak and Olga wander between the bar, the fire, the dance floor and the darts line, chatting as they go. Walk up and press **Use** to talk to one, or **Cheers** next to one with a drink and they'll clink back. Muki, the pub dog, naps by the fire and loves being petted. Everyone in the pub sees the regulars in the same places.
- **See who's around.** The top bar shows how many people are in your pub and how many are online across every Pixel Pub, private pubs included.
- **Keep score.** The sidebar shows who's in, what they're drinking, how many cheers they've shared and how many games they've won.

## Minigames

Walk up to a table and press **Use**. Everyone at the table plays the same round at the same time. The first person who sat down starts it.

| Table | Mode | How to play |
|---|---|---|
| **Darts** | Versus | Three darts each, highest total wins. The crosshair sways, and it sways more with every pint. |
| **Chug race** | Versus | Mash Space (or tap) to empty your mug first. Fastest time wins. |
| **Perfect pour** | Co-op | Pour five pints to the line, foam included. The team wins with an average of 70 points a pint. |
| **Pub quiz** | Co-op | Six questions, twelve seconds each. The team wins with 60% right answers between you. |
| **Beer pong** | Versus | Eight balls, six cups. Press once to lock your aim and again to set the power. Most cups wins. |
| **Karaoke** | Co-op | Press Space as each note hits the line, but mashing costs points. The team wins with 65% of the notes. |
| **Remember the round** | Co-op | Watch an order of drinks, then repeat it with 1 to 4. Five rounds, each one longer. The team wins with 70% of the drinks right. |

<p>
  <img src="docs/2-darts.png" alt="A darts round between two players, with the results" width="49%">
  <img src="docs/3-quiz.png" alt="The pub quiz with three players at the table" width="49%">
</p>

## Controls

| | Keyboard | Mouse or touch |
|---|---|---|
| Walk | WASD or the arrow keys | Click or tap where you want to go. Click a table, the bar or the jukebox to walk there and use it. |
| Use (bar, table, jukebox) | E | Use |
| Sip your drink | Hold Space | Hold Sip |
| Cheers | C | Cheers |
| Wave, dance | 1, 2 | Wave, Dance |
| Chat | Enter | Chat |
| Leave a table | Esc | × |

## Playing with friends

- Everyone who opens [the link](https://valerykurchev-bit.github.io/pixel-pub/) lands in the **main pub**.
- To get a pub of your own, click **Open a private pub** in the sidebar, then **Copy invite link** and send it to your friends. A private pub is just a name after `#` in the link (for example `.../pixel-pub/#fridaycrew`). Anyone with that link can come in.
- Each player's browser sends its own state (where you stand, your drink, your chat line, your minigame score) to everyone else through two public MQTT brokers ([EMQX](https://www.emqx.com/en/mqtt/public-mqtt5-broker) and [HiveMQ](https://www.hivemq.com/mqtt/public-mqtt-broker/)). There's no game server and nothing is stored.
- **Chat is not private.** The public brokers are open to anyone, so don't type anything you wouldn't say out loud in a real pub.
- If the brokers can't be reached, the pub still works for you on your own.

The same code also runs as a claude.ai artifact. There it uses the artifact's built-in live room instead of the brokers.

## Run it yourself

It's plain HTML, CSS and JavaScript modules, with no build step:

```bash
git clone https://github.com/valerykurchev-bit/pixel-pub.git
cd pixel-pub
python3 -m http.server 8000
# open http://localhost:8000
```

Before pushing a change, run `tools/version.sh`. It stamps every file link with a new version, so browsers never mix cached old files with new ones.

| File | What it does |
|---|---|
| `index.html`, `pub.css` | Page layout, menus and styles |
| `js/main.js` | Movement, drinks, chat, cheers, other players, minigame tables |
| `js/art.js` | All the pixel art: the pub, the people, hats and mugs, drawn in code |
| `js/npcs.js` | The regulars and the pub dog |
| `js/games.js` | The seven minigames and the quiz questions |
| `js/net.js` | Multiplayer: claude.ai live room or public MQTT brokers |
| `js/sfx.js` | Sound effects and the five jukebox songs (Web Audio) |
| `lib/mqtt.esm.js` | [MQTT.js](https://github.com/mqttjs/MQTT.js) (MIT licence) |

Drink responsibly in real life. In the Pixel Pub you can have as many as you like.
