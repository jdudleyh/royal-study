/** The title of a dialog, with a button to close it. */
export function DialogHeader(props: Readonly<{ id: string; title: string; onClose: () => void }>) {
  return (
    <header>
      <h2 id={props.id}>{props.title}</h2>
      <button type="button" className="icon-button primary" aria-label="Close" onClick={props.onClose}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </header>
  );
}
