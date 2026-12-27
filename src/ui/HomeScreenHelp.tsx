import { DialogHeader } from './DialogHeader';
import { useModalKeys } from './useModalKeys';

/** How to put the game on a phone's home screen. Browsers don't let a page do it by itself. */
export function HomeScreenHelp({ onClose }: { onClose: () => void }) {
  useModalKeys(onClose);
  return (
    <div className="overlay">
      <section
        className="guide home-screen"
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-screen-title"
      >
        <DialogHeader id="home-screen-title" title="Add to home screen" onClose={onClose} />
        <div className="guide-body">
          <section>
            <h3>iPhone and iPad</h3>
            <ol>
              <li>
                Open this page in <strong>Safari</strong>. Some other browsers can’t do this.
              </li>
              <li>
                Tap <strong>Share</strong>, the square with an arrow pointing up. If you don’t see
                it, tap <strong>•••</strong> first.
              </li>
              <li>
                Scroll down and tap <strong>Add to Home Screen</strong>.
              </li>
              <li>
                If you see <strong>Open as Web App</strong>, leave it on. Tap <strong>Add</strong>.
              </li>
            </ol>
          </section>
          <section>
            <h3>Android</h3>
            <ol>
              <li>
                Open this page in <strong>Chrome</strong>.
              </li>
              <li>
                Tap the <strong>⋮</strong> menu at the top right.
              </li>
              <li>
                Tap <strong>Add to home screen</strong>, then <strong>Install</strong>.
              </li>
            </ol>
          </section>
          <section className="both">
            <h3>Good to know</h3>
            <p>
              The game then opens full screen, even without a connection. Finish any game here
              first: saved games and statistics may not carry over.
            </p>
          </section>
        </div>
        <footer>
          <button type="button" className="primary" autoFocus onClick={onClose}>
            Done
          </button>
        </footer>
      </section>
    </div>
  );
}
