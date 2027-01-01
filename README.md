# PomoCraft

A pomodoro timer beside a quiet koi pond: https://pomocraft.luasoftware.com/

Pick a task and press start. The plan slides away, the pond wakes up, and lotus flowers open as the session goes on.
Every finished session adds a koi, and the ninth is the king.
A lotus opens to celebrate it, with a soft sound, and lets its petals go before the plan returns.
No two in a row look the same.
Petals keep blowing over the pond until the next focus. Breaks are for feeding them.
Frogs sit on the lily pads, and hop or swim to another now and then.
Fairies come out to play. They wonder why you paused, sulk or play a trick when you stop early, and dance when you finish.
You hear them only then, never during a focus.

- Tasks in four lists (Active, Keep, Completed, Deleted), with projects, colours and drag to reorder
- A note and a checklist of todos on each task, which open in the list and beside the running clock
- Copy todos from another task, choosing which, or untick them all to start over
- A long list shows the five most recent tasks first. Type in the box to find any other, or to add a new one
- Sessions are saved the moment they finish, even if the tab was closed or in the background
- Pause, switch to another task halfway, or go back to the plan while the timer runs
- Today, yesterday, the last 7 days and a 30-day average
- A notification that stays when a session or break ends, and sounds while it waits for you, soft ones once you dismiss it
- Music, water sounds and chimes, each with its own switch
- Different music and ambience for focus and break, which fade into each other. Choose from four of each, such as
  felt piano, guitar, birds or crickets
- A pond that saves power (chill) or moves more smoothly (performance), and can pause with the timer or keep going
- Frogs that climb onto the lily pads or jump off them at the press of a button, and croak softly and splash when the ambience is on
- Fairies that have a button too: one waves hello or goodbye
- Water that moves with the sun on it, plants that sway in the wind, and a sound for whatever you touch: frogs, leaves, plants, water and food
- A quote for every focus that surfaces from the water, a different one each time until all were shown.
  Write your own, change them, paste a whole list as “quote — author” lines, or export it in the same format
- A second scene with motivational pictures and a miner
- Backup to a file and restore

Everything is stored in your browser. There is no account and nothing is sent anywhere.

Shortcuts: Space starts, pauses and resumes. Escape goes back to the plan while the timer keeps running.

## Development

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run check    # types, unit tests, build and browser tests
```

See [AGENTS.md](AGENTS.md) for how the code is organised.

## Deployment

Cloudflare Pages builds and deploys `main` when a push changes [DEPLOY.md](DEPLOY.md): update the time in it to
release. Its settings:

- Build command: `npm run build`
- Build output: `dist`
- Node version: read from `.node-version`

Keep the site at the same address. Browsers tie stored data to it, so moving would leave everyone's history behind.

## Credits

The pond is Stillwater by AmbientXP. The quotes are set in Cormorant Garamond and LXGW WenKai, both under the SIL Open
Font License.
