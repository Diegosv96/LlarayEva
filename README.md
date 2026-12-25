# Llara y Eva

A simple jumping game for small children, for one or two players on the same keyboard.
It is written in TypeScript, CSS and HTML, with no images or game engine.

## How to play

| Girl | Left | Right | Jump |
| --- | --- | --- | --- |
| Dark hair (taller) | `A` | `D` | `W` |
| Blonde (shorter) | `←` | `→` | `↑` |

Without controllers, both girls play on the keyboard.
Touch screens show buttons instead.

### Controllers

The browser reads controllers directly, so no key-mapping program is needed once the computer
recognises them. Press a button on each one to join. One controller means one girl, and two mean both.
The first to join is the dark-haired girl, unless you swap them in **Mandos**. The second girl can also
join in the middle of a game.
Move with the stick or the D-pad and jump with almost any button.

The menus work with the controllers too: move the yellow frame with the D-pad or the stick and press
any button to choose. Holding **Start** for a second and a half during a game goes back to the menu.

If an unofficial controller has its buttons mixed up, open **Mandos** in the menu and choose
**Enseñar botones**. The game asks for left, right and jump, and remembers them for that model.

- There are seven levels, each a bit harder than the one before. The menu lets them play again any
  level they have reached, and goes on from the last one.
- Levels passed and stars are kept in the browser (`localStorage`), so each browser has its own game.
  Stars from different tries add up, and those they already have show as a faint shadow.
- Each girl has 7 hearts, and keeps the ones she has left for the next level. Touching a baddie breaks one, and jumping
  on it squashes it. Hedgehogs can't be jumped on.
- Falling in the water costs nothing: a bubble carries her back.
- A girl without hearts floats beside her friend until one of them gets a heart, or until the next level.
  When nobody has hearts left, that level starts again with all 7.
- The boxes with a lightning bolt give both girls a power: rainbow or giant (baddies pop when touched),
  fireballs, wings (press jump in the air) or a shield that takes one hit.
- Mushrooms throw them up high. On the Moon they wear space suits, jump higher and float down.
- In the last level their uncle throws flip-flops as he paces around his room. They have to reach him and
  jump on his head. Each time he gets up he sends them flying back, and near the end he gets angry and
  throws faster. Six bumps and he gives up,
  and the three of them celebrate. There are no power boxes there.
- After three falls in a row into the same water, a mushroom grows beside it and takes them across.
- After losing three times in a level, a power box waits for them at the beginning of it.
- With every star in the game, their grandmother comes to help with the uncle. Her slippers send him flying
  and take health from him, but the last bump has to come from the girls. The counter shows the stars they
  have in the level and how many there are.
- A girl who is left behind is carried to her friend.

Each girl has a cat that follows her everywhere but into the uncle's room: a brown one and an orange one. Nothing can hurt them.

### Admin mode

**Administrador**, in the corner of the menu, asks for a password and then opens every level and offers to delete the
progress. Nothing the admin plays is saved.
It only keeps the children out: the page is public, so it protects nothing. `src/admin.ts` holds a hash.

### On the television

Connect the computer to the television, open the game there and press the full-screen button in the
corner. `Esc` leaves full screen. The screen stays on while a game is running.

## Publish on GitHub Pages

1. In **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
2. Push to `main`. The workflow tests, builds and publishes the game.

The game is then at <https://diegosv96.github.io/LlarayEva/>.

## Work on it

```sh
npm install
npm run dev     # play it locally
npm test        # a simulated player finishes every level
npm run build   # create dist/
```

| To change | Edit |
| --- | --- |
| Hair, dresses, sizes | `src/girls.ts` |
| Cats | `src/cats.ts` |
| The uncle | `src/uncle.ts` for his looks, `src/boss.ts` for what he does |
| The grandmother | `src/granny-look.ts` for her looks, `src/granny.ts` for what she does |
| Powers | `src/powers.ts` for the pictures, `src/world.ts` for what they do |
| Levels | `src/levels.ts`, drawn with letters |
| Speed, jump, hearts, difficulty | the constants at the top of `src/world.ts` |
| Keys | `src/input.ts` |
| Controllers | `src/gamepads.ts`, and `src/menu-nav.ts` for the menus |
