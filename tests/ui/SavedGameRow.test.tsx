import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { App } from '../../src/ui/App';

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const resume = (noun: string) =>
  screen.queryByRole('button', { name: new RegExp(`^Resume ${noun}`) });

/** Starts a game of each kind, leaving each unfinished. */
function leaveThree() {
  for (const opponent of ['Solo', 'Novice', 'Two players']) {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: opponent }));
    press(/^Start/);
    cleanup();
  }
  return render(<App />);
}

test.each([
  ['game', 'royal-study/game'],
  ['match', 'royal-study/duel'],
  ['two-player match', 'royal-study/two-player'],
])('a saved %s can be deleted for good, and only that one', (noun, key) => {
  const { unmount } = leaveThree();
  press(`Delete saved ${noun}`);
  press('Yes, delete');
  for (const other of ['game', 'match', 'two-player match']) {
    expect(resume(other) === null).toBe(other === noun);
  }
  expect(localStorage.getItem(key)).toBeNull();
  unmount();
  render(<App />);
  expect(resume(noun)).toBeNull();
});

test('nothing is deleted without confirming', () => {
  leaveThree();
  press('Delete saved game');
  expect(localStorage.getItem('royal-study/game')).not.toBeNull();
  press('Keep it');
  press(/^Resume game/);
  expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy();
});
