import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from '../../src/ui/App';
import { update } from './pwaRegisterStub';

afterEach(() => {
  cleanup();
  update.ready = false;
});

test('a new version is offered on the start screen, and installed only when asked', () => {
  const install = vi.spyOn(update, 'install');
  render(<App />);
  expect(screen.queryByText('A new version is ready.')).toBeNull();
  cleanup();

  update.ready = true;
  render(<App />);
  expect(install).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Update' }));
  expect(install).toHaveBeenCalledTimes(1);
});
