# Llara y Eva

A simple jumping game for small children, for one or two players on the same keyboard.
It is written in TypeScript, CSS and HTML, with no images or game engine.

## How to play

| Girl | Left | Right | Jump |
| --- | --- | --- | --- |
| Dark hair (taller) | `A` | `D` | `W` |
| Blonde (shorter) | `←` | `→` | `↑` |

When one girl plays alone, both sets of keys work, and so does the space bar.
Touch screens show buttons instead.

### Controllers

The browser reads controllers directly, so no key-mapping program is needed once the computer
recognises them. Press a button on each one: the first to be pressed is the dark-haired girl's.
Move with the stick or the D-pad and jump with almost any button.

If an unofficial controller has its buttons mixed up, open **Mandos** in the menu and choose
**Enseñar botones**. The game asks for left, right and jump, and remembers them for that model.

- Each girl has 5 hearts. Touching a baddie takes one, and jumping on it squashes it.
- Falling in the water costs nothing: a bubble carries her back.
- Losing every heart does not end the game. She floats back with all 5.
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
| Controllers | `src/gamepads.ts` |
