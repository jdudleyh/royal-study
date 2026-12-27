import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from '../../src/ui/App';

const button = () => screen.queryByRole('button', { name: 'Add to home screen' });

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('the last button on the start page explains how to add the game to a home screen', () => {
  render(<App />);
  expect(screen.getAllByRole('button').at(-1)).toBe(button());
  fireEvent.click(button()!);
  expect(screen.getByRole('dialog', { name: 'Add to home screen' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'iPhone and iPad' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Android' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('is not offered when the game was opened from the home screen', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(display-mode: standalone)',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  render(<App />);
  expect(button()).toBeNull();
});
