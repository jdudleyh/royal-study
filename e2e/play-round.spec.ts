import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { DEFAULT_SETTINGS, createGame } from '../src/engine/game';
import { encodeGame, encodePuzzle } from '../src/engine/serialize';
import { solve } from '../src/engine/solver';
import type { TransformOp } from '../src/engine/types';
import { squareName } from '../src/ui/notation';

/** docs/LAYOUT.md, "Target viewports". */
const VIEWPORTS = [
  { name: 'phone-small', width: 360, height: 640, touch: true },
  { name: 'phone', width: 390, height: 844, touch: true },
  { name: 'phone-large', width: 430, height: 932, touch: true },
  { name: 'phone-landscape', width: 844, height: 390, touch: true },
  { name: 'tablet', width: 820, height: 1180, touch: true },
  { name: 'laptop-small', width: 1280, height: 720, touch: false },
  { name: 'laptop', width: 1440, height: 900, touch: false },
];

const MIN_TAP_TARGET = 44;
const MIN_TAP_GAP = 8;

const TRANSFORM_BUTTONS: Readonly<Record<TransformOp, RegExp>> = {
  rotCW: /^Rotate card clockwise/,
  rotCCW: /^Rotate card counterclockwise/,
  flipH: /^Flip card left/,
  flipV: /^Flip card top/,
};

/** The first seed whose optimal plan both turns the card and moves pieces. */
function findPuzzle() {
  for (let seed = 1; seed <= 100; seed++) {
    const game = createGame({ ...DEFAULT_SETTINGS, level: 3 }, seed);
    const plan = solve(game.board, game.round.target, 3);
    if (plan.transformOps.length > 0 && plan.moves.length > 0) {
      const code = encodePuzzle(3, { from: game.board, target: game.round.target });
      const card = { from: game.board, target: game.round.target };
      const shared = { level: 3, mode: 'challenge', studyTimerSeconds: 60, cards: [card, card] } as const;
      return { seed, plan, code, gameCode: encodeGame(shared) };
    }
  }
  throw new Error('No suitable puzzle found');
}

const { seed: SEED, plan, code, gameCode } = findPuzzle();

/** Everything that breaks LAYOUT.md on the current screen; empty when all is well. */
function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(
    ({ minTarget, minGap }) => {
      const problems: string[] = [];
      if (document.documentElement.scrollHeight > innerHeight) problems.push('page scrolls down');
      if (document.documentElement.scrollWidth > innerWidth) problems.push('page scrolls sideways');

      // Subpixel layout can be off by a fraction of a pixel.
      const slack = 0.5;
      const describe = (element: Element) =>
        element.getAttribute('aria-label') ?? element.textContent ?? element.className;
      for (const element of document.querySelectorAll('.game button, .board, .hud')) {
        const box = element.getBoundingClientRect();
        if (
          box.left < -slack ||
          box.top < -slack ||
          box.right > innerWidth + slack ||
          box.bottom > innerHeight + slack
        ) {
          problems.push(`outside the viewport: ${describe(element)}`);
        }
      }

      // The result panel covers controls that can't be used at that point.
      const result = document.querySelector('.result');
      const buttons = [...document.querySelectorAll('.game button')].filter(
        (button) => !result || result.contains(button) || button.closest('.hud'),
      );
      for (const button of buttons) {
        const box = button.getBoundingClientRect();
        if (box.width < minTarget - slack || box.height < minTarget - slack) {
          problems.push(`too small to tap: ${describe(button)}`);
        }
        if (button.scrollWidth > button.clientWidth) problems.push(`clipped: ${describe(button)}`);
      }
      const controls = buttons.filter((button) => !button.closest('.board'));
      controls.forEach((first, index) => {
        const a = first.getBoundingClientRect();
        for (const second of [...controls.slice(index + 1), document.querySelector('.board')!]) {
          if (result) continue;
          const b = second.getBoundingClientRect();
          const gapX = Math.max(a.left - b.right, b.left - a.right);
          const gapY = Math.max(a.top - b.bottom, b.top - a.bottom);
          if (Math.max(gapX, gapY) < minGap - slack) {
            problems.push(`too close: ${describe(first)} and ${describe(second)}`);
          }
        }
      });
      return problems;
    },
    { minTarget: MIN_TAP_TARGET, minGap: MIN_TAP_GAP },
  );
}

/** The guide's buttons are always in view and easy to tap, and nothing is cut off sideways. */
function guideProblems(page: Page): Promise<string[]> {
  return page.evaluate((minTarget) => {
    const problems: string[] = [];
    const body = document.querySelector('.guide-body')!;
    if (body.scrollWidth > body.clientWidth) problems.push('cut off sideways');
    for (const button of document.querySelectorAll('.guide button')) {
      const box = button.getBoundingClientRect();
      const label = button.getAttribute('aria-label') ?? button.textContent;
      if (box.width < minTarget || box.height < minTarget) problems.push(`too small: ${label}`);
      if (body.contains(button)) continue;
      if (box.top < 0 || box.left < 0 || box.right > innerWidth || box.bottom > innerHeight) {
        problems.push(`outside the viewport: ${label}`);
      }
    }
    return problems;
  }, MIN_TAP_TARGET);
}

for (const { name, width, height, touch } of VIEWPORTS) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch });

    test('plays a round to the end', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      const button = (label: string | RegExp) => page.getByRole('button', { name: label });
      const screenshot = async (stage: string) => {
        await page.waitForFunction(() => document.getAnimations().length === 0);
        expect(await layoutProblems(page)).toEqual([]);
        await page.screenshot({ path: `e2e/screenshots/${name}-${project.name}-${stage}.png` });
      };

      const boardBox = () => page.getByRole('group', { name: 'Board' }).boundingBox();

      await page.goto('/');
      await page.getByRole('radio', { name: /^3:/ }).check();
      await press(page.getByText('More options'));
      await page.getByRole('textbox').fill(String(SEED));
      await press(button('Start game'));

      const bid = page.getByRole('status');
      while (Number(await bid.textContent()) < plan.cost) await press(button('One more'));
      while (Number(await bid.textContent()) > plan.cost) await press(button('One less'));
      await screenshot('1-bid');
      const boardAtStart = await boardBox();
      await press(button('Lock in bid'));

      for (const op of plan.transformOps) await press(button(TRANSFORM_BUTTONS[op]));
      for (const [index, { from, to }] of plan.moves.entries()) {
        await press(button(new RegExp(`^${squareName(from)},`)));
        if (index === 0) await screenshot('2-play');
        await press(button(new RegExp(`^${squareName(to)},`)));
      }

      await expect(page.getByText('Solved: 1 point')).toBeVisible();
      await expect(button('Next card')).toBeEnabled();
      await screenshot('3-result');
      expect(await boardBox()).toEqual(boardAtStart); // nothing may jump mid-round

      await press(button('Show solution'));
      for (let step = 0; step < plan.cost; step++) await press(button('Next step'));
      await expect(page.getByText(`Step ${plan.cost} of ${plan.cost}`)).toBeVisible();
      await screenshot('4-solution');
      expect(await boardBox()).toEqual(boardAtStart);
      await press(button('Done'));
      await expect(button('Next card')).toBeVisible();

      // The start screen may scroll down, but never sideways. Show its widest form.
      await page.evaluate(() => {
        const key = 'royal-study/stats';
        const stats = JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
        const big = { games: 128, rounds: 1280, points: 1280, perfectReads: 640, solved: 1100 };
        const tally = { ...big, extraMoves: 1430, streak: 0, bestStreak: 42 };
        localStorage.setItem(key, JSON.stringify({ ...stats, 1: tally, 2: tally, all: tally }));
        const record = { novice: { won: 12, lost: 3 }, master: { won: 0, lost: 4 } };
        localStorage.setItem('royal-study/computer-record', JSON.stringify(record));
      });
      await page.reload();
      await expect(page.getByText('Your stats')).toBeVisible();
      const overflow = () => document.documentElement.scrollWidth - innerWidth;
      expect(await page.evaluate(overflow)).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: `e2e/screenshots/${name}-${project.name}-5-start.png`,
        fullPage: true,
      });
    });

    test('plays against the computer', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      const button = (label: string) => page.getByRole('button', { name: label, exact: true });
      const boardBox = () => page.getByRole('group', { name: 'Board' }).boundingBox();
      const screenshot = async (stage: string) => {
        await page.waitForFunction(() => document.getAnimations().length === 0);
        expect(await layoutProblems(page)).toEqual([]);
        await page.screenshot({ path: `e2e/screenshots/${name}-${project.name}-${stage}.png` });
      };
      await page.clock.install();
      await page.goto('/');
      await page.getByRole('radio', { name: /^3:/ }).check();
      await page.getByRole('radio', { name: 'Novice' }).check();
      await press(page.getByText('More options'));
      await page.getByRole('textbox').fill(String(SEED));
      await press(button('Start match'));
      const boardAtStart = await boardBox();
      await page.clock.fastForward(150_000);
      await page.clock.fastForward(1000);
      await expect(button('Challenge')).toBeEnabled();
      await screenshot('7-answer');
      expect(await boardBox()).toEqual(boardAtStart);
      await press(button('Pass'));
      await expect(button('Skip')).toBeVisible();
      await screenshot('8-watching');
      await press(button('Skip'));
      await expect(page.getByText('Computer’s point')).toBeVisible();
      await page.clock.fastForward(1000);
      await expect(button('Next card')).toBeEnabled();
      await screenshot('9-duel-result');
      expect(await boardBox()).toEqual(boardAtStart);

      await press(button('Next card'));
      await page.clock.fastForward(1000);
      for (let bid = 6; bid > 1; bid--) await press(button('One less'));
      await press(button('Call it'));
      await page.clock.fastForward(15_000);
      await expect(page.getByRole('status').filter({ hasText: 'Your turn: 1 move' })).toBeVisible();
      await expect(page.getByText('The computer passes')).toBeVisible();
      await page.screenshot({ path: `e2e/screenshots/${name}-${project.name}-10-your-turn.png` });
      await screenshot('11-your-turn-after');
    });

    test('plays with two people', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      const button = (label: string) => page.getByRole('button', { name: label, exact: true });
      const screenshot = async (stage: string) => {
        await page.waitForFunction(() => document.getAnimations().length === 0);
        if (await page.locator('.board').count()) expect(await layoutProblems(page)).toEqual([]);
        else {
          // Between turns: everything in view, big enough, and nothing of the card or board.
          await expect(page.locator('.card')).toHaveCount(0);
          const problems = await page.evaluate((minTarget) => {
            const screen = document.querySelector('.pass-screen')!;
            const found = screen.scrollHeight > innerHeight || screen.scrollWidth > innerWidth ? ['scrolls'] : [];
            for (const element of screen.querySelectorAll('h1, p, button, .bids div')) {
              const box = element.getBoundingClientRect();
              const label = element.textContent ?? '';
              if (box.top < 0 || box.left < 0 || box.right > innerWidth || box.bottom > innerHeight) {
                found.push(`outside: ${label}`);
              }
              if (element.scrollWidth > element.clientWidth) found.push(`clipped: ${label}`);
              if (element.tagName === 'BUTTON' && box.height < minTarget) found.push(`small: ${label}`);
            }
            return found;
          }, MIN_TAP_TARGET);
          expect(problems).toEqual([]);
        }
        await page.screenshot({ path: `e2e/screenshots/${name}-${project.name}-two-${stage}.png` });
      };
      // The longest and widest names there can be.
      const [ONE, TWO] = ['Wilhelmina M', 'Bartholomews'];
      await page.goto('/');
      await page.getByRole('radio', { name: /^3:/ }).check();
      await page.getByRole('radio', { name: 'Two players' }).check();
      await page.getByLabel('Player 1').fill(ONE);
      await page.getByLabel('Player 2').fill(TWO);
      await press(page.getByText('More options'));
      await page.getByLabel(/^Seed/).fill('2');
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: `e2e/screenshots/${name}-${project.name}-two-0-start.png`,
        fullPage: true,
      });
      await press(button('Start match'));

      const title = await page.getByRole('heading').textContent();
      const [first, second] = title!.includes(ONE) ? [ONE, TWO] : [TWO, ONE];
      await screenshot('1-ready');
      await press(button(`${first} is ready`));
      await expect(button('Bid')).toBeEnabled();
      await screenshot('2-bid');
      await press(button('Bid'));
      await expect(button(`Hand over to ${second}`)).toBeEnabled();
      await screenshot('3-hand-over');
      await press(button(`Hand over to ${second}`));
      await press(button(`${second} is ready`));
      await press(button('Pass'));
      await expect(page.getByRole('heading', { name: `${first} plays` })).toBeVisible();
      await expect(button(`Hand over to ${first}`)).toBeEnabled();
      await screenshot('4-bids');
      await press(button(`Hand over to ${first}`));
      await expect(button(`${first} is ready`)).toBeEnabled();
      await screenshot('5-you-play');
      await press(button(`${first} is ready`));
      await screenshot('6-play');
      // Any one move, so there is something to step through afterward.
      for (const piece of await page.locator('.board .square[aria-pressed]').all()) {
        await press(piece);
        if (await page.locator('.square.destination').count()) break;
        await press(piece);
      }
      await press(page.locator('.square.destination').first());
      await press(button('Give up'));
      await press(button('Yes, give up'));
      await expect(button('Next card')).toBeEnabled();
      await screenshot('7-result');
      await press(button('Next card'));
      await press(button(`${first} is ready`));
      await press(button('Pass'));
      await press(button(`Hand over to ${second}`));
      await expect(button(`${second} is ready`)).toBeEnabled();
      await screenshot('8-recap');
      await press(button('Show moves'));
      await press(button('Next step'));
      await expect(page.getByText('Step 1 of 1')).toBeVisible();
      await screenshot('9-moves');
    });

    test('explains how to play', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      const button = (label: string) => page.getByRole('button', { name: label, exact: true });
      await page.goto('/');
      await press(button('How to play'));
      for (let step = 1; step <= 4; step++) {
        await expect(page.getByText(`${step} of 4`)).toBeVisible();
        if (step === 2) await press(button('c3, queen'));
        expect(await guideProblems(page)).toEqual([]);
        await page.screenshot({
          path: `e2e/screenshots/${name}-${project.name}-guide-${step}.png`,
        });
        await press(button(step === 4 ? 'Done' : 'Next'));
      }
      await expect(page.getByRole('dialog')).toBeHidden();
    });

    test('deletes a saved game', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      const button = (label: string | RegExp) => page.getByRole('button', { name: label });
      await page.goto('/');
      for (const opponent of ['Solo', 'Novice', 'Two players']) {
        await page.getByRole('radio', { name: opponent }).check();
        if (opponent === 'Two players') {
          await page.getByLabel('Player 1').fill('Wilhelmina M');
          await page.getByLabel('Player 2').fill('Bartholomews');
        }
        await press(button(/^Start/));
        await expect(button('Menu')).toBeVisible();
        await page.reload();
      }
      const remove = button('Delete saved two-player match');
      const box = await remove.boundingBox();
      expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(MIN_TAP_TARGET);
      await press(button('Delete saved game'));
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `e2e/screenshots/${name}-${project.name}-saved.png` });
      await press(button('Yes, delete'));
      await expect(button(/^Resume game/)).toBeHidden();
      await expect(button(/^Resume match/)).toBeVisible();
    });

    test('explains the home screen', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      await page.goto('/');
      const path = (stage: string) => `e2e/screenshots/${name}-${project.name}-home-${stage}.png`;
      await page.screenshot({ path: path('0-start'), fullPage: true });
      await press(page.getByRole('button', { name: 'Add to home screen' }));
      expect(await guideProblems(page)).toEqual([]);
      await page.screenshot({ path: path('1-steps') });
      await press(page.getByRole('button', { name: 'Done' }));
      await expect(page.getByRole('dialog')).toBeHidden();
    });

    test('plays a shared game', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      const button = (label: string) => page.getByRole('button', { name: label, exact: true });
      const screenshot = async (stage: string) => {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        await page.screenshot({
          path: `e2e/screenshots/${name}-${project.name}-${stage}.png`,
          fullPage: true,
        });
      };
      await page.goto(`/#game=${gameCode}`);
      await expect(page.getByText('Shared game')).toBeVisible();
      await screenshot('13-invitation');
      await press(button('Start game'));
      for (const next of ['Next card', 'See final score']) {
        await press(button('Lock in bid'));
        await press(button('Give up'));
        await press(button('Yes, give up'));
        await press(button(next));
      }
      await expect(button('Share this game')).toBeVisible();
      await screenshot('14-final-score');
    });

    test('opens a shared puzzle', async ({ page }, { project }) => {
      const press = (locator: Locator) => (touch ? locator.tap() : locator.click());
      const button = (label: string) => page.getByRole('button', { name: label, exact: true });
      await page.goto(`/#puzzle=${code}`);
      await expect(page.getByText('New to Royal Study?')).toBeVisible();
      await page.screenshot({ path: `e2e/screenshots/${name}-${project.name}-12-offer.png` });
      await press(button('Go to the puzzle'));
      await press(button('Lock in bid'));
      await press(button('Give up'));
      await press(button('Yes, give up'));
      await expect(button('Share')).toBeVisible();
      await expect(button('Done')).toBeEnabled();
      await page.waitForFunction(() => document.getAnimations().length === 0);
      expect(await layoutProblems(page)).toEqual([]);
      await page.screenshot({ path: `e2e/screenshots/${name}-${project.name}-6-puzzle.png` });
      await press(button('Done'));
      await expect(button('Start game')).toBeVisible();
      expect(new URL(page.url()).hash).toBe('');
    });
  });
}
