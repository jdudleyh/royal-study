import type { ReactNode } from 'react';

type Props = Readonly<{
  hud: ReactNode;
  card: ReactNode;
  board: ReactNode;
  actions: ReactNode;
  /** Briefly laid over the board. */
  banner?: ReactNode;
}>;

/** Stacked or side by side, decided by aspect ratio in styles.css (docs/LAYOUT.md). */
export function GameLayout({ hud, card, board, actions, banner }: Props) {
  return (
    <main className="game">
      {hud}
      {card}
      {board}
      {banner}
      {actions}
    </main>
  );
}
