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

- Each girl has 7 hearts. Touching a baddie breaks one, and jumping on it squashes it.
- Falling in the water costs nothing: a bubble carries her back.
- Losing every heart does not end the game. She floats back with all 7.
- Presents hold a surprise for both girls: rainbow power, giant size or a rain of stars.
- Mushrooms throw them up high, and on the Moon everybody jumps higher.
- From December to 6 January the girls wear Christmas hats.
- A girl who is left behind is carried to her friend.

Each girl has a cat that follows her everywhere: a brown one and an orange one. Nothing can hurt them.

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
| Levels | `src/levels.ts`, drawn with letters |
| Speed, jump, hearts, difficulty | the constants at the top of `src/world.ts` |
| Keys | `src/input.ts` |
| Controllers | `src/gamepads.ts`, and `src/menu-nav.ts` for the menus |
