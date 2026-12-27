import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/ui/App';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const press = (name: string) => fireEvent.click(button(name));

test.each([
  ['Solo', 'Start game', 'Lock in bid'],
  ['Novice', 'Start match', 'Call it'],
])('%s: a second tap on Next card does not make a bid', (opponent, start, bid) => {
  render(<App />);
  fireEvent.click(screen.getByRole('radio', { name: opponent }));
  press(start);
  wait(1000);
  press(bid);
  wait(15_000);
  press('Give up');
  press('Yes, give up');
  wait(1000);
  press('Next card');

  wait(300);
  expect(button(bid).disabled).toBe(true);
  press(bid);
  fireEvent.keyDown(document.body, { key: 'Enter' });
  expect(button(bid)).toBeTruthy(); // still bidding

  wait(500);
  expect(button(bid).disabled).toBe(false);
  press(bid);
  expect(screen.queryByRole('button', { name: bid })).toBeNull();
});
