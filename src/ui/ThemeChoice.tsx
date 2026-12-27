import { useState } from 'react';
import { Choices } from './Choices';
import type { Choice } from './Choices';
import { chooseTheme, loadTheme } from './theme';
import type { Theme } from './theme';

const THEMES: readonly Choice<Theme>[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Applies at once, unlike the game settings, which wait for the next game. */
export function ThemeChoice() {
  const [theme, setTheme] = useState(loadTheme);
  return (
    <Choices
      legend="Appearance"
      choices={THEMES}
      value={theme}
      onChange={(chosen) => {
        setTheme(chosen);
        chooseTheme(chosen);
      }}
    />
  );
}
