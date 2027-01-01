import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';

const MIN = 60_000;
const time = (page: Page) => page.getByRole('timer');
const status = (page: Page) => page.locator('.clock [role=status]');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const pick = (page: Page, name: string) =>
  page.locator('.tasks').getByRole('button', { name: new RegExp(`^${name}`) });

const row = (page: Page, name: string) =>
  page.locator('.tasks li').filter({ has: page.getByRole('button', { name, exact: true }) });

async function add(page: Page, text: string) {
  await page.getByLabel('New task').fill(text);
  await page.getByLabel('New task').press('Enter');
  await expect(page.getByLabel('New task')).toHaveValue('');
}

async function show(page: Page, section: string) {
  await page.locator('.section').click();
  await page.getByRole('menuitem', { name: section, exact: true }).click();
}

async function option(page: Page, task: string, item: string) {
  await button(page, `Options for ${task}`).click();
  await page.getByRole('menuitem', { name: item, exact: true }).click();
}

/** Waits for the end of a focus, and skips its celebration. */
async function finished(page: Page) {
  await expect(page.locator('.praise')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('New task')).toBeVisible();
}

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.clock.install({ time: new Date(2026, 5, 10, 10) });
  await page.goto('/');
});
test.afterEach(() => expect(errors).toEqual([]));

test('a full session: focus, saved, break, next', async ({ page }) => {
  await add(page, 'Write the intro #Vlog');
  await expect(status(page)).toHaveText('2 koi in the pond today');
  // The sessions of 30 and 10 seconds are only for development.
  await expect(page.locator('.lengths button')).toHaveText(['25 / 5', '50 / 10', '15 / 3']);
  await button(page, 'Start focus').click();
  await expect(status(page)).toHaveText('Focus');
  const color = () => time(page).evaluate((clock) => getComputedStyle(clock).color);
  const focusColor = await color();
  await expect(page.getByLabel('New task')).toBeHidden();
  await page.clock.fastForward(10 * MIN);
  await expect(time(page)).toHaveText(/^(15:00|14:5\d)$/);
  await expect(page).toHaveTitle(/Write the intro$/);

  await page.clock.fastForward(15 * MIN);
  await expect(status(page)).toHaveText(
    'Time for a break Focus done. A new koi has joined the pond.',
  );

  // The plan is back by itself after the celebration, with the progress.
  await expect(page.getByLabel('New task')).toBeVisible({ timeout: 15_000 });
  // Leaving without pressing anything still keeps the session.
  await button(page, 'Not now').click();
  await expect(page.locator('.week strong')).toHaveText('1 today');
  await expect(row(page, 'Write the intro')).toContainText('1 session');
  await expect(status(page)).toHaveText('3 koi in the pond today');

  await button(page, 'Start focus').click();
  await page.clock.fastForward(26 * MIN);
  await finished(page);
  await button(page, 'Take a 5 minute break').click();
  // The plan stays, until the pond is asked for.
  await expect(status(page)).toContainText('Click the water to feed the koi');
  expect(await color()).not.toBe(focusColor);
  await expect(page.getByLabel('New task')).toBeVisible();
  await button(page, 'Go to the pond').click();
  await expect(page.getByLabel('New task')).toBeHidden();
  await expect(button(page, 'Feed')).toHaveAttribute('aria-pressed', 'true');
  await page.clock.fastForward(5 * MIN + 1000);
  await expect(status(page)).toContainText('Break over');
  await button(page, 'Start next focus').click();
  await expect(status(page)).toHaveText('Focus');
  expect(await color()).toBe(focusColor);
});

test('a cup of tea means a break, on the screen and on the tab', async ({ page }) => {
  const cup = page.locator('.teacup');
  const icon = page.locator('link[rel=icon][type="image/svg+xml"]');
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect(cup).toBeHidden();
  await expect(icon).toHaveAttribute('href', /logo\.svg$/);
  await page.clock.fastForward(25 * MIN);
  await expect(page.locator('.praise')).toContainText('Time for a break');
  await expect(icon).toHaveAttribute('href', /break\.svg$/);
  await finished(page);
  await expect(cup).toBeVisible();
  await button(page, 'Take a 5 minute break').click();
  await expect(cup).toBeVisible();
  await page.clock.fastForward(5 * MIN);
  await expect(status(page)).toContainText('Break over');
  await expect(cup).toBeHidden();
  await expect(icon).toHaveAttribute('href', /logo\.svg$/);
});

test('the break can be skipped, during the celebration and after it', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await page.clock.fastForward(25 * MIN);
  await expect(page.locator('.praise')).toBeVisible();
  await button(page, 'Skip break').click();
  await expect(time(page)).toHaveText(/^2[45]:/);
  await expect(button(page, 'Pause')).toBeVisible();
  // The next focus has the whole window.
  await expect(page.getByLabel('New task')).toBeHidden();
  await expect(page.locator('.praise')).toBeHidden();

  await page.clock.fastForward(25 * MIN);
  await finished(page);
  await button(page, 'Skip break').click();
  await expect(page.getByLabel('New task')).toBeHidden();
  await expect(time(page)).toHaveText(/^2[45]:/);
  await page.clock.fastForward(25 * MIN);
  await finished(page);
  await expect(page.locator('.week').getByTitle('Today: 3 sessions')).toBeAttached();
});

test('pause, reload and stop', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await page.clock.fastForward(5 * MIN);
  await page.keyboard.press('Space');
  await expect(status(page)).toHaveText('Paused');
  const left = await time(page).textContent();
  await page.clock.fastForward(60 * MIN);
  await expect(status(page)).toHaveText('Paused');
  await expect(time(page)).toHaveText(left!);

  await page.reload();
  await expect(time(page)).toHaveText(left!);
  await button(page, 'Resume').click();
  await button(page, 'Stop').click();
  await expect(time(page)).toHaveText('25:00');
  await expect(page.locator('.week strong')).toHaveText('0 today');
});

test('a session that ends while the page is closed is still counted', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect(status(page)).toHaveText('Focus');
  await page.goto('about:blank');
  await page.clock.fastForward(27 * MIN);
  await page.goto('/');
  await finished(page);
  await button(page, 'Not now').click();
  await expect(page.locator('.week strong')).toHaveText('1 today');
});

test('two open tabs count a session once', async ({ page, context }) => {
  await add(page, 'One');
  const other = await context.newPage();
  await other.clock.install({ time: new Date(2026, 5, 10, 10) });
  await other.goto('/');
  await button(page, 'Start focus').click();
  await expect(status(other)).toHaveText('Focus');
  await Promise.all([page.clock.fastForward(26 * MIN), other.clock.fastForward(26 * MIN)]);
  await expect(status(page)).toContainText('Focus done');
  await expect(status(other)).toContainText('Focus done');
  await finished(page);
  await button(page, 'Not now').click();
  await expect(page.locator('.week strong')).toHaveText('1 today');
});

test('switching task mid-session credits the new one', async ({ page }) => {
  await add(page, 'One');
  await add(page, 'Two');
  await button(page, 'Start focus').click();
  await page.locator('.task-name').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Two' }).click();
  await page.clock.fastForward(26 * MIN);
  await finished(page);
  await button(page, 'Not now').click();
  await expect(row(page, 'Two')).toContainText('1 session');
  await expect(row(page, 'One')).not.toContainText('session');
});

test('the plan can be opened while the timer keeps running', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await button(page, 'Back to plan').click();
  await add(page, 'Two');
  await page.clock.fastForward(10 * MIN);
  await expect(time(page)).toHaveText(/^(15:00|14:5\d)$/);

  await button(page, 'Back to focus').click();
  await expect(page.getByLabel('New task')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.getByLabel('New task')).toBeVisible();

  // Completing the task early still credits it, and the session can end on the plan.
  await option(page, 'One', 'Mark completed');
  await page.clock.fastForward(16 * MIN);
  await expect(page.locator('.week strong')).toHaveText('1 today');
  await button(page, 'Not now').click();
  await expect(button(page, 'Start focus')).toBeVisible();
  await show(page, 'Completed 1');
  await expect(page.locator('.tasks li')).toContainText('1 session');
});

test('timer, plan and scene controls are apart, and hide together', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  const timer = page.getByRole('navigation', { name: 'Timer controls' });
  const scene = page.getByRole('navigation', { name: 'Scene controls' });
  const plan = page.getByRole('navigation', { name: 'Plan' });
  await expect(timer.getByRole('button')).toHaveText(['Pause', 'Stop']);
  await expect(plan.getByRole('button', { name: 'Back to plan' })).toHaveText('Plan');
  await expect(scene.getByRole('button')).toHaveText([
    'Feed',
    'Frogs',
    'Fairies',
    'Music',
    'Ambience',
    '',
    '',
  ]);
  for (const name of ['Settings', 'Fullscreen'])
    await expect(scene.getByRole('button', { name })).toBeVisible();

  await page.clock.fastForward(5000);
  for (const bar of [timer, plan, scene]) await expect(bar).toHaveCSS('opacity', '0');
  await page.mouse.move(300, 300);
  for (const bar of [timer, plan, scene]) await expect(bar).toHaveCSS('opacity', '1');
});

test('the clock stays in place while it counts', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  /** Where each digit is, from the middle of the clock, which itself moves as the plan closes. */
  const places = () =>
    page.locator('.clock').evaluate((clock) => {
      const box = clock.getBoundingClientRect();
      return [...clock.querySelectorAll('.time span')].map((digit) =>
        Math.round(digit.getBoundingClientRect().x - box.x - box.width / 2),
      );
    });
  await page.clock.pauseAt(new Date(2026, 5, 10, 10, 5));
  const [text, before] = [await time(page).textContent(), await places()];
  // Narrow and wide digits.
  await page.clock.fastForward(8 * MIN + 49_000);
  await expect(time(page)).not.toHaveText(text!);
  expect(await places()).toEqual(before);
});

test('the pond has its own settings', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  const open = page.locator('.scene-bar').getByRole('button', { name: 'Settings' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Pond settings' });
  await expect(dialog.getByRole('button', { name: 'Chill' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await dialog.getByRole('button', { name: 'Performance' }).click();
  await dialog.getByLabel('Music volume').fill('10');
  await page.keyboard.press('Escape');
  // Escape closed the settings and nothing else.
  await expect(dialog).toBeHidden();
  await expect(button(page, 'Back to plan')).toBeVisible();

  await page.reload();
  await open.click();
  await expect(dialog.getByRole('button', { name: 'Performance' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(dialog.getByLabel('Music volume')).toHaveValue('10');
});

test('the pond pauses with the timer, or keeps moving', async ({ page }) => {
  // Whether the fish and water are drawn differently after a while. This reads the canvas itself: a
  // screenshot also holds the photo behind it, which may still be loading.
  const moves = async () => {
    const look = () =>
      page.getByLabel('Koi pond').evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await page.clock.runFor(1000);
    const before = await look();
    await page.clock.runFor(1000);
    return before !== (await look());
  };
  await add(page, 'One');
  await expect(row(page, 'One')).toBeVisible();
  // The first koi may still arrive on a slow machine. A pond that is asleep then comes to rest.
  await expect.poll(moves).toBe(false);
  await button(page, 'Start focus').click();
  expect(await moves()).toBe(true);
  await button(page, 'Pause').click();
  expect(await moves()).toBe(false);

  await page.locator('.scene-bar').getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Pause the pond with the timer').uncheck();
  await page.keyboard.press('Escape');
  expect(await moves()).toBe(true);
  await button(page, 'Stop').click();
  expect(await moves()).toBe(true);
});

test('the frogs can be switched off, and stay off', async ({ page }) => {
  const visible = () =>
    page
      .locator('.pond canvas')
      .last()
      .evaluate((c: HTMLCanvasElement) =>
        c
          .getContext('2d')!
          .getImageData(0, 0, c.width, c.height)
          .data.some((value) => value > 0),
      );
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect(button(page, 'Frogs')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(visible).toBe(true);
  // Also while the pond is asleep.
  await button(page, 'Pause').click();
  await button(page, 'Frogs').click();
  await expect.poll(visible).toBe(false);
  await page.reload();
  await expect(button(page, 'Frogs')).toHaveAttribute('aria-pressed', 'false');
  expect(await visible()).toBe(false);
  await button(page, 'Frogs').click();
  await expect.poll(visible).toBe(true);
});

test('fairies wonder about a pause, mind a stop and celebrate the end', async ({ page }) => {
  const fairies = page.locator('.fairies');
  await add(page, 'One');
  await button(page, 'Start focus').click();
  // One waves it off, and is soon gone.
  await expect(fairies).toHaveAttribute('data-act', 'start');
  await expect(fairies).toHaveAttribute('data-act', '');
  // They play now and then, also without being called.
  await page.clock.fastForward(2 * MIN);
  await expect(fairies).toHaveAttribute('data-act', 'chase chase');

  await button(page, 'Pause').click();
  await expect(fairies).toHaveAttribute('data-act', /ask/);
  await button(page, 'Resume').click();
  await expect(fairies).toHaveAttribute('data-act', /^leave/);
  await expect(fairies).toHaveAttribute('data-act', '');

  await button(page, 'Stop').click();
  await expect(fairies).toHaveAttribute('data-act', /^(sulk|splash|kick)$/);
  // Whatever she does, the clock and its button stay in reach.
  await button(page, 'Start focus').click();
  await page.clock.fastForward(26 * MIN);
  await expect(fairies).toHaveAttribute('data-act', 'cheer cheer cheer');
  await finished(page);
  await expect(fairies).toHaveAttribute('data-act', '');
});

test('fairies are heard when the timer changes, and never while they play', async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { log: string[] }).log = []);
    HTMLMediaElement.prototype.play = async function () {
      const name = this.src.match(/fairy-(\w+)-[^/]*$/)?.[1];
      if (name) log.push(name);
    };
  });
  await page.reload();
  const heard = () => page.evaluate(() => (window as unknown as { log: string[] }).log.splice(0));
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect.poll(heard).toEqual(['start']);
  await expect(page.locator('.fairies')).toHaveAttribute('data-act', '');
  await page.clock.fastForward(2 * MIN);
  await expect(page.locator('.fairies')).toHaveAttribute('data-act', 'chase chase');
  expect(await heard()).toEqual([]);
  await button(page, 'Pause').click();
  await expect.poll(heard).toEqual(['pause']);
  // A page that opens during a pause is silent.
  await page.reload();
  await expect(page.locator('.fairies')).toHaveAttribute('data-act', 'ask');
  expect(await heard()).toEqual([]);
  await button(page, 'Resume').click();
  await button(page, 'Stop').click();
  await expect.poll(async () => (await heard()).join()).toMatch(/^(sulk|splash|kick)$/);
  await button(page, 'Start focus').click();
  await expect.poll(heard).toEqual(['start']);
  await page.clock.fastForward(26 * MIN);
  await expect.poll(heard).toEqual(['complete']);
});

test('the fairies say goodbye when they are switched off, and hello again', async ({ page }) => {
  const fairies = page.locator('.fairies');
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { log: string[] }).log = []);
    HTMLMediaElement.prototype.play = async function () {
      const name = this.src.match(/fairy-(\w+)-[^/]*$/)?.[1];
      if (name) log.push(name);
    };
  });
  await page.reload();
  const heard = () => page.evaluate(() => (window as unknown as { log: string[] }).log.splice(0));
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect.poll(heard).toEqual(['start']);
  await expect(fairies).toHaveAttribute('data-act', '');
  await button(page, 'Fairies').click();
  await expect(fairies).toHaveAttribute('data-act', 'bye');
  expect(await heard()).toEqual(['bye']);
  await expect(fairies).toHaveAttribute('data-act', '');

  // Off, they mind nothing, and stay off.
  await button(page, 'Pause').click();
  await expect(status(page)).toHaveText('Paused');
  await expect(fairies).toHaveAttribute('data-act', '');
  await page.reload();
  await expect(button(page, 'Fairies')).toHaveAttribute('aria-pressed', 'false');
  expect(await heard()).toEqual([]);
  await button(page, 'Fairies').click();
  await expect(fairies).toHaveAttribute('data-act', 'hello');
  expect(await heard()).toEqual(['start']);
});

test('the frogs croak only with the ambience on and the frogs in sight', async ({ page }) => {
  await page.addInitScript(() => {
    const playing: Set<string> = ((window as unknown as { playing: Set<string> }).playing =
      new Set());
    const name = (audio: HTMLMediaElement) => audio.src.match(/(\w+)-[^/]*$/)![1];
    const proto = HTMLMediaElement.prototype;
    proto.play = async function () {
      playing.add(name(this));
    };
    proto.pause = function () {
      playing.delete(name(this));
    };
  });
  const croaking = () =>
    page.evaluate(() => (window as unknown as { playing: Set<string> }).playing.has('frogs'));
  await page.reload();
  await add(page, 'One');
  expect(await croaking()).toBe(false);
  await button(page, 'Start focus').click();
  await expect.poll(croaking).toBe(true);
  for (const name of ['Frogs', 'Ambience']) {
    await button(page, name).click();
    await expect.poll(croaking).toBe(false);
    await button(page, name).click();
    await expect.poll(croaking).toBe(true);
  }
  await button(page, 'Pause').click();
  await expect.poll(croaking).toBe(false);
});

test('a break has its own music and ambience, and all sounds fade', async ({ page }) => {
  await page.addInitScript(() => {
    const all: Set<HTMLMediaElement> = ((window as unknown as { all: Set<HTMLMediaElement> }).all =
      new Set());
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      all.add(this);
      return play.call(this);
    };
  });
  await page.reload();
  /** The volume in percent of each background sound that plays. */
  const heard = () =>
    page.evaluate(() =>
      Object.fromEntries(
        [...(window as unknown as { all: Set<HTMLMediaElement> }).all]
          .filter((audio) => audio.loop && !audio.paused)
          .map((audio) => [
            audio.src.match(/([\w-]+?)-[^/]{8}\.mp3$/)![1],
            Math.round(audio.volume * 100),
          ]),
      ),
    );
  const focus = { music: 40, 'water-ambience': 30, frogs: 30 };
  const rest = { 'music-piano': 40, 'ambience-birds': 30, frogs: 30 };
  await add(page, 'One');
  await button(page, 'Start focus').click();
  expect((await heard()).music).toBeLessThan(20);
  await expect.poll(heard, { timeout: 10_000 }).toEqual(focus);

  await page.clock.fastForward(25 * MIN);
  await finished(page);
  // Still on its way out when the break begins, so that one takes over from the other.
  await button(page, 'Take a 5 minute break').click();
  const both = await heard();
  expect(both.music).toBeLessThan(40);
  expect(both['music-piano']).toBeLessThan(20);
  await expect.poll(heard, { timeout: 10_000 }).toEqual(rest);

  await button(page, 'Go to the pond').click();
  await button(page, 'Music').click();
  await expect.poll(heard).toEqual({ 'ambience-birds': 30, frogs: 30 });
  await button(page, 'Music').click();
  await expect.poll(heard).toEqual(rest);
  await button(page, 'Pause').click();
  await expect.poll(heard).toEqual({});
  await button(page, 'Resume').click();
  await expect.poll(heard).toEqual(rest);

  await page.clock.fastForward(5 * MIN);
  await expect.poll(heard, { timeout: 10_000 }).toEqual({});
});

test('music and ambience can be chosen, are heard at once, and stay', async ({ page }) => {
  await page.addInitScript(() => {
    const playing: Set<string> = ((window as unknown as { playing: Set<string> }).playing =
      new Set());
    const name = (audio: HTMLMediaElement) => audio.src.match(/([\w-]+?)-[^/]{8}\.mp3$/)![1];
    const { play, pause } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function () {
      if (this.loop) playing.add(name(this));
      return play.call(this);
    };
    HTMLMediaElement.prototype.pause = function () {
      playing.delete(name(this));
      pause.call(this);
    };
  });
  await page.reload();
  const heard = () =>
    page.evaluate(() =>
      [...(window as unknown as { playing: Set<string> }).playing]
        .filter((name) => name !== 'frogs')
        .sort(),
    );
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await page.locator('.scene-bar').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel('Break music')).toHaveValue('piano');
  await expect(page.getByLabel('Break ambience')).toHaveValue('birds');
  await page.getByLabel('Focus music').selectOption('Garden guitar');
  await expect.poll(heard).toEqual(['music-guitar', 'water-ambience']);
  // A sound for breaks is heard for a while, and then the focus goes on.
  await page.getByLabel('Break music').selectOption('Two kalimbas');
  await expect.poll(heard, { timeout: 10_000 }).toEqual(['ambience-birds', 'music-kalimba']);
  await page.clock.fastForward(12_000);
  await expect.poll(heard, { timeout: 10_000 }).toEqual(['music-guitar', 'water-ambience']);

  await page.reload();
  await page.locator('.scene-bar').getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel('Focus music')).toHaveValue('guitar');
  await expect(page.getByLabel('Break music')).toHaveValue('kalimba');
});

test('the plants and the water move only with the pond', async ({ page }) => {
  // They keep still without a graphics card, which test machines seldom have.
  await page.addInitScript(() => {
    const proto = WebGL2RenderingContext.prototype,
      original = proto.getParameter,
      UNMASKED_RENDERER = 0x9246;
    proto.getParameter = function (name) {
      return name === UNMASKED_RENDERER ? 'A graphics card' : original.call(this, name);
    };
  });
  await page.reload();
  // Ferns and the water beside them, where no koi or lily pad comes.
  const ferns = () => page.screenshot({ clip: { x: 1180, y: 560, width: 100, height: 100 } });
  const sway = async () => {
    const before = await ferns();
    await page.clock.runFor(1500);
    return !before.equals(await ferns());
  };
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect.poll(sway).toBe(true);
  await button(page, 'Pause').click();
  await expect.poll(sway).toBe(false);
});

test('whatever is touched in the pond has its own sound, also without the ambience', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { log: string[] }).log = []);
    HTMLMediaElement.prototype.play = async function () {
      log.push(this.src.match(/(\w+)-[^/]*$/)![1]);
    };
  });
  await page.reload();
  const heard = () => page.evaluate(() => (window as unknown as { log: string[] }).log.splice(0));
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await button(page, 'Ambience').click();
  await button(page, 'Music').click();
  await heard();

  // The plants of the shore are part of the picture, which covers the window.
  const vine = { x: 640 + (345 - 836) * (800 / 941), y: 400 + (72 - 470.5) * (800 / 941) };
  await page.mouse.click(vine.x, vine.y);
  expect(await heard()).toEqual(['rustle']);

  const frog = await page
    .locator('.pond canvas')
    .last()
    .evaluate((c: HTMLCanvasElement) => {
      const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < data.length; i += 4) {
        const x = ((i / 4) % c.width) * (innerWidth / c.width),
          y = Math.floor(i / 4 / c.width) * (innerHeight / c.height);
        if (data[i + 3] > 250 && document.elementFromPoint(x, y)?.ariaLabel === 'Koi pond')
          return { x, y };
      }
    });
  await page.mouse.click(frog!.x, frog!.y);
  expect(['ribbit', 'croak', 'knock']).toContain((await heard())[0]);

  await page.locator('.scene-bar').getByRole('button', { name: 'Settings' }).click();
  await page.getByLabel('Touch volume').fill('0');
  await page.keyboard.press('Escape');
  await heard();
  await page.mouse.click(vine.x, vine.y);
  expect(await heard()).toEqual([]);
});

test('reminds with sounds, ever further apart and louder, and notifications that stay', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { log: string[] }).log = []);
    HTMLMediaElement.prototype.play = async function () {
      const name = this.src.match(/(\w+)-[^/]*$/)![1];
      log.push(name === 'ping' ? `ping ${this.volume.toFixed(2)}` : name);
    };
    class Fake {
      static permission = 'granted';
      constructor(title: string, { requireInteraction }: NotificationOptions) {
        log.push(requireInteraction ? `${title}, stays` : title);
      }
      close() {}
    }
    Object.assign(window, { Notification: Fake });
  });
  await page.reload();
  // What was heard and shown since the last look, without the music and water.
  const heard = () =>
    page.evaluate(() =>
      (window as unknown as { log: string[] }).log
        .splice(0)
        .filter(
          (name) => !['music', 'water', 'ambience', 'frogs', 'splash', 'fairy'].includes(name),
        ),
    );
  await add(page, 'One');
  await button(page, 'Start focus').click();
  expect(await heard()).toEqual(['start']);
  // Nothing rings during the focus.
  for (let i = 0; i < 4; i++) {
    await page.clock.fastForward(6 * MIN);
    await page.waitForTimeout(600);
  }
  expect(await heard()).toEqual([]);
  await page.clock.fastForward(MIN);
  await expect(status(page)).toContainText('Focus done');
  expect(await heard()).toContain('Time for a break, stays');

  // Each look is some seconds after the end, and hears what came since the look before.
  const looks: [number, string[]][] = [
    [10, []],
    [30, ['ping 0.70']],
    [60, ['ping 0.76']],
    [120, ['ping 0.82']],
    [200, ['ping 0.88']],
    [302, ['Your break is waiting, stays']],
    [330, ['ping 0.94']],
    [540, ['ping 1.00']],
    [870, ['ping 1.00']],
    [900, []],
  ];
  let waited = 0;
  for (const [seconds, sounds] of looks) {
    await page.clock.fastForward((seconds - waited) * 1000);
    waited = seconds;
    await page.waitForTimeout(600);
    expect((await heard()).filter((name) => !name.startsWith('lotus'))).toEqual(sounds);
  }
  // The tab still blinks, a quarter of an hour later.
  await expect(page).toHaveTitle('●');
  await expect(page).toHaveTitle('Break time');

  await button(page, 'Take a 5 minute break').click();
  await page.clock.fastForward(2 * MIN);
  await page.waitForTimeout(600);
  expect(await heard()).toEqual([]);
  await page.clock.fastForward(3 * MIN);
  await expect.poll(heard).toContain('over');
  await button(page, 'Start next focus').click();
  await button(page, 'Stop').click();
  expect(await heard()).toEqual(['start', 'stop']);
});

test('after its notification is dismissed, soft sounds go on until the person does', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { log: string[] }).log = []);
    HTMLMediaElement.prototype.play = async function () {
      if (this.src.includes('ping')) log.push(this.volume.toFixed(2));
    };
    class Fake {
      static permission = 'granted';
      requireInteraction = true;
      onclose?: () => void;
      constructor(title: string) {
        log.push(title);
        Object.assign(window, { dismiss: () => this.onclose?.() });
      }
      close() {
        // A real one tells of this too, a little later.
        setTimeout(() => this.onclose?.());
      }
    }
    Object.assign(window, { Notification: Fake });
  });
  await page.reload();
  const heard = () => page.evaluate(() => (window as unknown as { log: string[] }).log.splice(0));
  const after = async (seconds: number) => {
    await page.clock.fastForward(seconds * 1000);
    await page.waitForTimeout(600);
    return heard();
  };
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await page.clock.fastForward(25 * MIN);
  await expect(status(page)).toContainText('Focus done');
  expect(await heard()).toEqual(['Time for a break']);
  expect(await after(25)).toEqual(['0.70']);

  await page.evaluate(() => (window as unknown as { dismiss: () => void }).dismiss());
  // Without the next of the louder ones, and without another notification after five minutes.
  expect(await after(100)).toEqual([]);
  expect(await after(25)).toEqual(['0.40']);
  expect(await after(200)).toEqual(['0.40']);
  expect(await after(310)).toEqual(['0.40']);

  await button(page, 'Take a 5 minute break').click();
  await page.clock.fastForward(5 * MIN);
  await expect(status(page)).toContainText('Break over');
  expect(await heard()).toEqual(['Break over']);
  // The next ending starts afresh.
  expect(await after(25)).toEqual(['0.70']);
});

test('the settings tell whether notifications are on, and show a test', async ({ page }) => {
  await page.addInitScript(() => {
    class Fake {
      static permission = 'default';
      static async requestPermission() {
        return (Fake.permission = 'granted');
      }
      constructor(title: string) {
        document.body.dataset.notified = title;
      }
      close() {}
    }
    Object.assign(window, { Notification: Fake });
  });
  await page.reload();
  const dialog = page.getByRole('dialog');
  await button(page, 'Settings').click();
  await dialog.getByRole('button', { name: 'Turn on' }).click();
  await expect(dialog).toContainText('On. One stays on the screen');
  await dialog.getByRole('button', { name: 'Show a test' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-notified', 'This is a test');

  await page.keyboard.press('Escape');
  await page.evaluate(() => Object.assign(Notification, { permission: 'denied' }));
  await button(page, 'Settings').click();
  await expect(dialog).toContainText('Blocked by the browser');
});

test('a long list shows recent tasks first, and typing finds the others', async ({ page }) => {
  const names = page.locator('.tasks .pick');
  for (let i = 1; i <= 7; i++) {
    await add(page, i === 1 ? 'Task 1 #Vlog' : `Task ${i}`);
    await page.clock.runFor(1000);
  }
  // The newest five, and the chosen one.
  await expect(names).toHaveText(['Task 7', 'Task 6', 'Task 5', 'Task 4', 'Task 3', 'Task 1']);

  await page.getByLabel('New task').fill('task 2');
  await expect(names).toHaveText(['Task 2']);
  await page.getByLabel('New task').press('Enter');
  await expect(page.locator('.task-name')).toHaveText('Task 2');
  await button(page, 'Start focus').click();
  await page.clock.fastForward(26 * MIN);
  await finished(page);
  await button(page, 'Not now').click();
  await expect(names).toHaveText(['Task 2', 'Task 7', 'Task 6', 'Task 5', 'Task 4']);

  await button(page, 'Show all 7 tasks').click();
  await expect(names).toHaveText([1, 2, 3, 4, 5, 6, 7].map((i) => `Task ${i}`));
  await page.getByLabel('New task').fill('nothing like it');
  await expect(page.locator('.tasks')).toHaveText('No task matches. Press Enter to add it.');
});

test('the options of a task take the place of its count', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await page.clock.fastForward(26 * MIN);
  await finished(page);
  await button(page, 'Not now').click();
  await page.mouse.move(900, 100);
  const count = row(page, 'One').locator('.count');
  const options = button(page, 'Options for One');
  await expect(count).toHaveCSS('opacity', '1');
  await expect(options).toHaveCSS('opacity', '0');
  await row(page, 'One').hover();
  await expect(count).toHaveCSS('opacity', '0');
  await options.click();
  await page.getByRole('menuitem', { name: 'Rename' }).hover();
  await expect(options).toHaveCSS('opacity', '1');
});

test('7 days and 30 days are compared with the average', async ({ page }) => {
  const week = page.locator('.week');
  /** Starts over with these sessions: how many, and how many days ago. */
  const restore = async (...history: [count: number, daysAgo: number][]) => {
    const pomo = history.map(([pomoCount, daysAgo], i) => ({
      id: i + 1,
      timestamp: new Date(2026, 5, 10 - daysAgo, 9).toISOString(),
      taskId: 1,
      projectId: 0,
      pomoCount,
      secondCount: pomoCount * 1500,
    }));
    const backup = { app: 'pomocraft', version: 1, pomo, task: [], project: [] };
    await button(page, 'Settings').click();
    await page.getByLabel('Restore backup').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    });
    await button(page, 'Replace everything').click();
    await expect(page.getByText('Backup restored.')).toBeVisible();
    await page.keyboard.press('Escape');
  };

  // An average needs more days than what is compared with it.
  await restore([1, 0]);
  await expect(week.locator('.ring')).toHaveCount(0);
  await week.locator('summary').click();
  await expect(week.getByTitle('Today: 1 session')).toBeVisible();
  await restore([3, 0], [2, 3], [5, 9]);
  await expect(week.locator('.rings li')).toHaveText([/5 in 7 days.*Average 7$/]);

  await expect(week.locator('summary')).toContainText('3 today1h');

  // 80 sessions in 40 days: 2 a day.
  await restore([3, 0], [13, 5], [16, 20], [48, 39]);
  await expect(week.locator('.rings li')).toHaveText([
    /16 in 7 days.*Average 14$/,
    /32 in 30 days.*Average 60$/,
  ]);
  // Only what is above the average goes round a second time.
  await expect(week.locator('.rings .beyond')).toHaveCount(1);
  await week.locator('summary').click();
  await expect(week.getByTitle('16 in 7 days, average 14')).toBeVisible();
  await expect(week.locator('.tomato:not(.faded)')).toHaveCount(3);
});

test('the time spent on each project', async ({ page }) => {
  await add(page, 'Edit #Video');
  await add(page, 'Read');
  for (const name of ['Edit', 'Edit', 'Read']) {
    await pick(page, name).click();
    await button(page, 'Start focus').click();
    await page.clock.fastForward(26 * MIN);
    await finished(page);
    await button(page, 'Not now').click();
  }
  await page.locator('.week summary').click();
  await button(page, 'Projects').click();
  const projects = page.locator('.by-project li');
  await expect(projects).toHaveText(['Video50m', 'No project25m']);

  // Ten days later they are no longer in the last 7 days.
  await page.clock.fastForward(10 * 24 * 60 * MIN);
  await expect(page.getByText('No sessions in this time.')).toBeVisible();
  await button(page, '1 year').click();
  await expect(projects).toHaveText(['Video50m', 'No project25m']);

  // More than a year later only All has them.
  for (let i = 0; i < 18; i++) await page.clock.fastForward(20 * 24 * 60 * MIN);
  await expect(page.getByText('No sessions in this time.')).toBeVisible();
  await button(page, 'All').click();
  await expect(projects).toHaveText(['Video50m', 'No project25m']);
  await button(page, 'Trend').click();
  await expect(page.locator('.bars')).toBeVisible();
});

test('organise tasks', async ({ page }) => {
  for (const name of ['One', 'Two', 'Three #Vlog']) await add(page, name);
  const list = page.locator('.tasks li .name');
  await option(page, 'Three', 'Move up');
  await expect(list).toHaveText([/^One/, /^Three/, /^Two/]);
  await page.locator('.tasks li').nth(2).dragTo(page.locator('.tasks li').nth(0));
  await expect(list).toHaveText([/^Two/, /^One/, /^Three/]);

  // Where a task can go is a group of its own.
  await button(page, 'Options for Two').click();
  await expect(page.locator('[role=menu] hr:last-of-type ~ button')).toHaveText([
    'Keep',
    'Mark completed',
    'Delete',
  ]);
  await page.keyboard.press('Escape');
  await option(page, 'Two', 'Rename');
  await page.getByLabel('Task name').fill('Second');
  await page.getByLabel('Task name').press('Enter');
  await option(page, 'Second', 'Set project');
  await page.getByRole('dialog').getByRole('button', { name: 'Vlog' }).click();
  await expect(list.first()).toHaveText('SecondVlog');

  await page.getByLabel('New task').fill('#vl');
  await expect(list).toHaveText([/^Second/, /^Three/]);
  await page.getByLabel('New task').press('Escape');

  await option(page, 'One', 'Mark completed');
  await expect(status(page)).toBeVisible();
  await expect(page.locator('.task-name')).toHaveText('Pick a task');
  await option(page, 'Second', 'Delete');
  await show(page, 'Deleted 1');
  await option(page, 'Second', 'Restore');
  await show(page, 'Active 2');
  await expect(list).toHaveText([/^Three/, /^Second/]);
});

test('notes and todos open under their task, and over the clock during a focus', async ({
  page,
}) => {
  const list = page.locator('.tasks');
  const note = page.getByLabel('Note', { exact: true });
  await add(page, 'One');
  await add(page, 'Two');
  const mark = button(page, 'Notes and todos of Two');
  await expect(mark).toBeHidden();
  await option(page, 'Two', 'Add todo');
  // Only what was asked for.
  await expect(note).toBeHidden();
  await expect(page.getByLabel('New todo')).toBeFocused();
  for (const text of ['Outline', 'Draft', 'Wrong']) {
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
    await expect(list.getByRole('checkbox', { name: text })).toBeVisible();
  }
  await list.getByRole('checkbox', { name: 'Outline' }).click();
  await expect(list.getByRole('checkbox', { name: 'Outline' })).toBeChecked();
  // What is done moves below the rest, and back when it is not. The focus goes along.
  const todos = list.getByRole('checkbox');
  const names = () => todos.evaluateAll((all) => all.map((t) => t.getAttribute('aria-label')));
  await expect.poll(names).toEqual(['Draft', 'Wrong', 'Outline']);
  await page.keyboard.press('Space');
  await expect.poll(names).toEqual(['Outline', 'Draft', 'Wrong']);
  await page.keyboard.press('Space');
  await expect.poll(names).toEqual(['Draft', 'Wrong', 'Outline']);
  await list.getByLabel('Todo', { exact: true }).nth(0).fill('First draft');
  await button(page, 'Remove Wrong').click();
  // Below everything, also what is done.
  const y = async (at: Locator) => (await at.boundingBox())!.y;
  expect(await y(page.getByLabel('New todo'))).toBeGreaterThan(await y(todos.last()));
  await expect(button(page, 'Add note')).toBeHidden();
  await option(page, 'Two', 'Add note');
  await expect(note).toBeFocused();
  await note.fill('Stopped at');
  // Neither key reaches the timer from here.
  await note.press('End');
  await page.keyboard.type(' chapter 2');
  await expect(note).toHaveValue('Stopped at chapter 2');
  await expect(status(page)).toHaveText('2 koi in the pond today');
  await page.keyboard.press('Escape');
  await expect(note).toBeHidden();
  await expect(mark).toHaveText('1/2');

  // The mark opens and closes them, without picking the task. Only one task is open.
  await mark.click();
  await expect(note).toHaveValue('Stopped at chapter 2');
  // With todos, the box for the next one is ready. With only a note, it is not there.
  await expect(page.getByLabel('New todo')).toBeFocused();
  await option(page, 'One', 'Add note');
  await expect(note).toHaveValue('');
  await expect(note).toBeFocused();
  await expect(page.getByLabel('New todo')).toBeHidden();
  await button(page, 'Notes and todos of One').click();
  await expect(note).toBeHidden();
  await expect(page.locator('.task-name')).toHaveText('One');
  // Writing goes on after what is there.
  await option(page, 'Two', 'Edit note');
  await page.keyboard.type('!');
  // Closed and opened at once, it still ends up showing what was stored.
  await page.keyboard.press('Escape');
  await button(page, 'Notes and todos of Two').click();
  await expect(note).toHaveValue('Stopped at chapter 2!');

  await page.reload();
  await pick(page, 'Two').click();
  await button(page, 'Start focus').click();
  await button(page, 'Notes and todos').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Note', { exact: true })).toHaveValue('Stopped at chapter 2!');
  await dialog.getByRole('checkbox', { name: 'First draft' }).click();
  await expect(dialog.getByLabel('New todo')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Notes and todos')).toHaveText('2/2');
  // The options of a task are out of reach here, so there is a button for its first todo.
  await page.locator('.task-name').click();
  await dialog.getByRole('button', { name: 'One' }).click();
  await button(page, 'Notes and todos').click();
  await dialog.getByRole('button', { name: 'Add todo' }).click();
  await expect(dialog.getByLabel('New todo')).toBeFocused();
  await page.keyboard.press('Escape');
  // Typing and closing left the timer alone.
  await expect(status(page)).toHaveText('Focus');
});

test('copy chosen todos from another task, and untick them all', async ({ page }) => {
  const dialog = page.getByRole('dialog');
  const todos = page.locator('.tasks').getByRole('checkbox');
  await add(page, 'Old');
  await add(page, 'New');
  await button(page, 'Options for New').click();
  // There is nothing to copy yet.
  await expect(page.getByRole('menuitem', { name: 'Add todo' })).toBeVisible();
  await expect(page.getByRole('menuitem', { name: 'Copy todos from…' })).toBeHidden();
  await page.keyboard.press('Escape');

  await option(page, 'Old', 'Add todo');
  for (const text of ['Cut', 'One-off', 'Upload']) {
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
  }
  await expect(todos).toHaveCount(3);
  await todos.first().click();
  await expect(button(page, 'Notes and todos of Old')).toHaveText('1/3');
  await option(page, 'Old', 'Mark completed');

  await option(page, 'New', 'Copy todos from…');
  await dialog.getByRole('button', { name: 'Old' }).click();
  await dialog.getByRole('checkbox', { name: 'One-off' }).uncheck();
  await dialog.getByRole('button', { name: 'Add 2 todos' }).click();
  await expect(dialog).toBeHidden();
  // It opens to show them, all still to do.
  await expect(button(page, 'Notes and todos of New')).toHaveText('0/2');
  await expect(todos).toHaveCount(2);

  // What is already there is not offered again.
  await option(page, 'New', 'Copy todos from…');
  await dialog.getByRole('button', { name: 'Old' }).click();
  await expect(dialog.getByRole('checkbox')).toHaveCount(1);
  await expect(dialog).toContainText('2 todos left out, already on this task.');
  await page.keyboard.press('Escape');

  await todos.first().click();
  await expect(button(page, 'Notes and todos of New')).toHaveText('1/2');
  await option(page, 'New', 'Untick all todos');
  await expect(button(page, 'Notes and todos of New')).toHaveText('0/2');
});

test('set a project on a task, creating the first one on the spot', async ({ page }) => {
  await add(page, 'One');
  await add(page, 'Two');
  await button(page, 'Project of Two: none').click();
  await page.getByLabel('New project').fill('Vlog');
  await page.getByLabel('New project').press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(row(page, 'Two')).toContainText('Vlog');
  // Opening the picker does not pick the task.
  await expect(page.locator('.task-name')).toHaveText('One');

  await button(page, 'Project of One: none').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Vlog' }).click();
  await expect(row(page, 'One')).toContainText('Vlog');
  await button(page, 'Project of One: Vlog').click();
  await page.getByRole('dialog').getByRole('button', { name: 'No project' }).click();
  await expect(row(page, 'One')).toContainText('Set project');
});

test('manage projects', async ({ page }) => {
  await show(page, 'Edit projects');
  await page.getByLabel('New project').fill('Vlog');
  await page.getByLabel('New project').press('Enter');
  await page.getByLabel('Project name').fill('Travel');
  await page.getByLabel('Project name').press('Enter');
  await button(page, 'Colour of Travel').click();
  await button(page, 'red').click();
  await expect(button(page, 'Colour of Travel').locator('i')).toHaveCSS(
    'background-color',
    'rgb(239, 68, 68)',
  );
  await button(page, 'Delete').click();
  await button(page, 'Restore').click();
  await page.keyboard.press('Escape');
  await add(page, 'One #travel');
  await expect(row(page, 'One')).toContainText('Travel');
});

test('settings, backup and restore', async ({ page }) => {
  await add(page, 'Keep me');
  await button(page, 'Settings').click();
  await page.getByLabel('Focus minutes').fill('40');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Download backup').click(),
  ]);
  const saved = await readFile(await file.path());
  await page.keyboard.press('Escape');
  await expect(time(page)).toHaveText('40:00');

  await add(page, 'Added later');
  await button(page, 'Settings').click();
  const backup = { name: 'backup.json', mimeType: 'application/json', buffer: saved };
  await page.getByLabel('Restore backup').setInputFiles({ ...backup, buffer: Buffer.from('{}') });
  await expect(page.getByText('That file is not a PomoCraft backup.')).toBeVisible();
  await page.getByLabel('Restore backup').setInputFiles(backup);
  await button(page, 'Replace everything').click();
  await expect(page.getByText('Backup restored.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.tasks li')).toHaveCount(1);
});

test('each focus has a quote of its own', async ({ page }) => {
  const quote = page.locator('.quote blockquote');
  await add(page, 'One');
  await expect(quote).toBeHidden();
  await button(page, 'Start focus').click();
  await expect(quote).toBeVisible();
  const first = (await quote.textContent())!;

  // The words surface one by one, but only as the focus begins.
  await expect(page.locator('.quote')).toHaveClass(/opening/);

  // It takes the place of the word above the clock, and gives it back when paused.
  await expect(page.locator('.clock p')).toHaveCSS('opacity', '0');
  const place = async () => (await time(page).boundingBox())!.y;
  const before = await place();
  await button(page, 'Pause').click();
  await expect(quote).toBeHidden();
  await expect(page.locator('.clock p')).toHaveCSS('opacity', '1');
  expect(await place()).toBe(before);
  await button(page, 'Resume').click();

  // It stays for the whole focus: later on, after a reload, and beside the plan.
  await page.clock.fastForward(10 * MIN);
  await page.reload();
  await expect(quote).toHaveText(first);
  await expect(page.locator('.quote')).not.toHaveClass(/opening/);
  await page.keyboard.press('Escape');
  await expect(quote).toHaveText(first);
  await button(page, 'Back to focus').click();
  await expect(quote).toHaveText(first);

  await page.clock.fastForward(16 * MIN);
  await finished(page);
  await button(page, 'Take a 5 minute break').click();
  await button(page, 'Go to the pond').click();
  await expect(quote).toBeHidden();
  await page.clock.fastForward(6 * MIN);
  await button(page, 'Start next focus').click();
  await expect(quote).toBeVisible();
  await expect(quote).not.toHaveText(first);
});

test('a finished focus is celebrated once, then the plan opens', async ({ page }) => {
  const praise = page.locator('.praise');
  const lotus = page.locator('.lotus');
  const plan = page.getByLabel('New task');
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await page.clock.fastForward(25 * MIN);
  await expect(praise).toHaveText(
    'Beautifully done Your first focus today. A new koi has joined the pond.Time for a break.',
  );
  await expect(lotus).toBeAttached();
  await expect(plan).toBeHidden();
  await expect(button(page, 'Take a 5 minute break')).toBeVisible();

  await page.clock.fastForward(10_000);
  await expect(plan).toBeVisible();
  await expect(lotus).toHaveCount(0);
  await page.reload();
  await expect(button(page, 'Not now')).toBeVisible();
  await expect(lotus).toHaveCount(0);

  // Starting the break ends it early, and brings the plan as always.
  await button(page, 'Not now').click();
  await button(page, 'Start focus').click();
  await page.clock.fastForward(25 * MIN);
  await expect(praise).toContainText('One step closer Your second focus today.');
  await page.keyboard.press('Space');
  await expect(status(page)).toContainText('Break');
  await expect(lotus).toHaveCount(0);
  await expect(plan).toBeVisible();
  await page.clock.fastForward(6 * MIN);

  // Someone who is using the plan keeps it.
  await button(page, 'Start next focus').click();
  await page.keyboard.press('Escape');
  await plan.fill('Two');
  await page.clock.fastForward(25 * MIN);
  await expect(lotus).toBeAttached();
  await expect(praise).toHaveCount(0);
  await expect(plan).toBeFocused();
  await expect(plan).toHaveValue('Two');
});

test('each lotus sounds and looks a little different, unless the chimes are off', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { log: string[] }).log = []);
    HTMLMediaElement.prototype.play = async function () {
      const name = this.src.match(/([\w-]+?)-[^/]{8}\.mp3$/)![1];
      if (!name.startsWith('fairy')) log.push(name);
    };
  });
  await page.reload();
  const heard = () =>
    page.evaluate(() =>
      (window as unknown as { log: string[] }).log
        .splice(0)
        .filter((name) => /complete|lotus/.test(name)),
    );
  const look = () =>
    page.locator('.petal-colors, .lotus').evaluateAll((e) => e.map((x) => x.innerHTML));
  await add(page, 'One');
  const focus = async () => {
    await button(page, 'Start focus').click();
    await page.clock.fastForward(26 * MIN);
    await expect(page.locator('.lotus')).toBeAttached();
    const seen = await look();
    await finished(page);
    await button(page, 'Not now').click();
    return seen;
  };
  const first = await focus();
  expect(await heard()).toEqual(['complete', 'lotus-2']);
  const second = await focus();
  expect(await heard()).toEqual(['complete', 'lotus-3']);
  expect(second[0]).not.toEqual(first[0]);
  expect(second[1]).not.toEqual(first[1]);

  await button(page, 'Settings').click();
  await page
    .getByRole('dialog')
    .getByLabel(/chime|sounds/i)
    .uncheck();
  await page.keyboard.press('Escape');
  await focus();
  expect(await heard()).toEqual([]);
});

test('petals blow over the pond until the next focus', async ({ page }) => {
  const petals = page.locator('.wind');
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect(petals).toHaveCount(0);
  await page.clock.fastForward(26 * MIN);
  await expect(petals).toBeAttached();
  // Also when the break cuts the celebration short.
  await page.keyboard.press('Space');
  await expect(status(page)).toContainText('Break');
  await page.clock.fastForward(6 * MIN);
  await expect(status(page)).toContainText('Break over');
  await expect(petals).toBeAttached();
  await page.reload();
  await expect(petals).toBeAttached();
  await button(page, 'Back to plan').click();
  await expect(petals).toBeAttached();

  await button(page, 'Start focus').click();
  await expect(petals).toHaveCount(0);
  // Stopping a focus is no reason for petals.
  await button(page, 'Stop').click();
  await expect(button(page, 'Start focus')).toBeVisible();
  await expect(petals).toHaveCount(0);
});

test('a focus that ends in a background tab is celebrated on coming back', async ({ page }) => {
  const look = (hidden: boolean) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await look(true);
  await page.clock.fastForward(27 * MIN);
  await expect(status(page)).toContainText('Focus done');
  await page.clock.fastForward(MIN);
  await expect(page.locator('.lotus')).toHaveCount(0);
  await look(false);
  await finished(page);
});

test('people keep their own quotes', async ({ page }) => {
  const quote = page.locator('.quote blockquote');
  const rows = page.locator('.quotes li');
  const text = (i: number) => rows.nth(i).getByLabel('Quote', { exact: true });
  const startFocus = async () => {
    await button(page, 'Start focus').click();
  };
  await add(page, 'One');
  await button(page, 'Settings').click();
  await button(page, 'Edit quotes').click();
  await expect(rows).toHaveCount(20);

  const box = page.getByLabel('New quotes');
  await box.fill('Slow is smooth - Someone');
  await box.press('Enter');
  await expect(rows).toHaveCount(21);
  await expect(text(0)).toHaveValue('Slow is smooth');
  await expect(rows.nth(0).getByLabel('Author')).toHaveValue('Someone');
  await text(0).fill('Slow is smooth, smooth is fast');

  await box.fill('First — Ada\nSecond');
  await button(page, 'Add 2 quotes').click();
  await expect(page.getByText('2 quotes added.')).toBeVisible();
  await expect(rows).toHaveCount(23);
  await button(page, 'Remove “First”').click();
  await expect(rows).toHaveCount(22);
  await button(page, 'Undo').click();
  await expect(text(0)).toHaveValue('First');
  await button(page, 'Remove “First”').click();
  await button(page, 'Remove “Procrastination is the thief of time.”').click();
  await button(page, 'Bring back the original quotes').click();
  await expect(text(21)).toHaveValue('Procrastination is the thief of time.');
  await page.keyboard.press('Escape');

  // New ones come first.
  await startFocus();
  await expect(quote).toHaveText('Second');
  // What is shown stays, whatever happens to the list.
  await page.getByRole('navigation', { name: 'Scene controls' }).getByLabel('Settings').click();
  await button(page, 'Edit quotes').click();
  await button(page, 'Remove “Second”').click();
  await page.keyboard.press('Escape');
  await expect(quote).toHaveText('Second');
  await button(page, 'Stop').click();
  await page.reload();
  await startFocus();
  await expect(quote).toHaveText('Slow is smooth, smooth is fast');
  await expect(page.locator('.quote figcaption')).toHaveText('Someone');
});

test('an exported list can be pasted back', async ({ page }) => {
  const rows = page.locator('.quotes li');
  const box = page.getByLabel('New quotes');
  await button(page, 'Settings').click();
  await button(page, 'Edit quotes').click();
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Export').click()]);
  expect(file.suggestedFilename()).toBe('pomocraft-quotes.txt');
  const saved = await readFile(await file.path(), 'utf8');

  await box.fill(saved);
  await button(page, 'Add 20 quotes').click();
  await expect(page.getByText('Already in your list.')).toBeVisible();
  await expect(rows).toHaveCount(20);

  await box.fill(saved.replace('Edward Young', 'E. Young') + 'One more\n');
  await button(page, 'Add 21 quotes').click();
  await expect(page.getByText('1 quote added, 1 quote updated.')).toBeVisible();
  await expect(rows).toHaveCount(21);
  await expect(rows.nth(1).getByLabel('Author')).toHaveValue('E. Young');
  await button(page, 'Undo').click();
  await expect(rows).toHaveCount(20);
  await expect(rows.nth(0).getByLabel('Author')).toHaveValue('Edward Young');
});

test('without quotes, a focus says so', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('pomocraft.quotes', '[]'));
  await page.reload();
  await add(page, 'One');
  await button(page, 'Start focus').click();
  await expect(page.locator('.quote')).toBeHidden();
  await expect(page.locator('.clock p')).toHaveCSS('opacity', '1');
  await expect(status(page)).toHaveText('Focus');
});

test('the picture scene replaces the pond during a session', async ({ page }) => {
  await add(page, 'One');
  await button(page, 'Scene: Koi pond').click();
  await button(page, 'Start focus').click();
  await expect(page.locator('.miner')).toBeVisible();
  await expect(page.locator('.pond')).toBeHidden();
  await expect(page.locator('.quote')).toBeHidden();
  await page.clock.fastForward(26 * MIN);
  await expect(status(page)).toHaveText('Time for a break Focus done. Good job!');
});

test('opens data saved by version 1, the Nuxt app', async ({ page }) => {
  await page.goto('/favicon.ico');
  await page.evaluate(async () => {
    await new Promise(
      (resolve) => (indexedDB.deleteDatabase('pomocraft-main').onsuccess = resolve),
    );
    await new Promise<void>((resolve, reject) => {
      // Dexie stores version 2 as 20.
      const open = indexedDB.open('pomocraft-main', 20);
      open.onerror = () => reject(open.error);
      open.onupgradeneeded = () => {
        const make = (name: string, indexes: string[]) => {
          const store = open.result.createObjectStore(name, { keyPath: 'id', autoIncrement: true });
          indexes.forEach((i) => store.createIndex(i, i));
          return store;
        };
        const now = new Date().toISOString();
        const total = { pomoCount: 1, secondCount: 1500 };
        make('pomo', ['timestamp', 'taskId', 'projectId']).add({
          timestamp: now,
          taskId: 1,
          projectId: 1,
          ...total,
        });
        const task = make('task', ['projectId', 'active', 'sortOrder']);
        task.add({ name: 'Old task', projectId: 1, active: 1, tags: [], sortOrder: 1, ...total });
        task.add({ name: 'Old habit', projectId: 0, active: 1, tags: ['keep'], sortOrder: 1 });
        task.add({ name: 'Oldest done', projectId: 0, active: 1, completed: 1 });
        make('project', ['active']).add({
          name: 'Old project',
          active: 1,
          colorId: 'red-500',
          ...total,
        });
      };
      open.onsuccess = () => {
        open.result.close();
        resolve();
      };
    });
  });
  await page.goto('/');
  await page.locator('.section').click();
  await expect(page.getByRole('menuitem')).toHaveText([
    'Active 1',
    'Keep 1',
    'Completed 1',
    'Deleted 0',
    'Edit projects',
  ]);
  await page.keyboard.press('Escape');
  await expect(row(page, 'Old task')).toHaveText('Old taskOld project1 session');
  await expect(page.locator('.week strong')).toHaveText('1 today');
});

test('search engines and new people can read what it is', async ({ page, request }) => {
  const title = 'PomoCraft: Koi Pond Pomodoro Timer with Tasks';
  await expect(page).toHaveTitle(title);
  const about = page.getByRole('link', { name: 'See how PomoCraft works' });
  await add(page, 'One');
  await expect(about).toBeHidden();
  await button(page, 'Start focus').click();
  await expect(page).toHaveTitle(/One$/);
  await button(page, 'Stop').click();
  await expect(page).toHaveTitle(title);

  await option(page, 'One', 'Delete');
  await expect(about).toBeHidden();
  const fresh = await page.context().browser()!.newPage();
  await fresh.goto(page.url());
  await fresh.getByRole('link', { name: 'See how PomoCraft works' }).click();
  await expect(fresh.getByRole('heading', { level: 1 })).toHaveText(/pomodoro timer/);
  await fresh.getByRole('link', { name: 'Open the timer' }).click();
  await expect(fresh.getByLabel('New task')).toBeVisible();
  await fresh.close();

  // Every page in the sitemap exists and names itself as the address to show.
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const pages = [...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map((m) => m[1]);
  expect(pages).toHaveLength(2);
  for (const url of pages) {
    const html = await (await request.get(new URL(url).pathname)).text();
    expect(html).toContain(`<link rel="canonical" href="${url}" />`);
  }
  expect(await (await request.get('/robots.txt')).text()).toContain('/sitemap.xml');
  expect((await request.get('/share.jpg')).headers()['content-type']).toBe('image/jpeg');

  // An unknown address can answer with a page, so check that each icon is a picture.
  const manifest = await (await request.get('/site.webmanifest')).json();
  const icons = manifest.icons.map((icon: { src: string }) => icon.src);
  for (const icon of ['/favicon.ico', '/logo.svg', '/apple-touch-icon.png', ...icons]) {
    expect((await request.get(icon)).headers()['content-type']).toMatch(/^image\//);
  }
});

test('fits a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await add(page, 'One');
  await expect(button(page, 'Start focus')).toBeInViewport({ ratio: 1 });
  await expect(pick(page, 'One')).toBeInViewport({ ratio: 1 });
  await button(page, 'Start focus').click();
  await expect(button(page, 'Stop')).toBeInViewport({ ratio: 1 });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test.describe('touch', () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true });
  test('tapping where Stop is hidden only shows the controls', async ({ page }) => {
    await add(page, 'One');
    await button(page, 'Start focus').tap();
    const stop = button(page, 'Stop');
    const box = (await stop.boundingBox())!;
    const bar = page.getByRole('navigation', { name: 'Timer controls' });
    await page.clock.fastForward(5000);
    await expect(bar).toHaveCSS('opacity', '0');
    await page.touchscreen.tap(box.x + 20, box.y + 20);
    await expect(bar).toHaveCSS('opacity', '1');
    await expect(status(page)).toHaveText('Focus');
    await stop.tap();
    await expect(button(page, 'Start focus')).toBeVisible();
  });
});
