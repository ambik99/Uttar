import { useEffect, useRef } from "react";

// About Uttar: what it is, the privacy promise, and that it is not affiliated
// with CBSE or NCERT (PRODUCT.md). A modal dialog; on phones it rises from
// the bottom as a sheet.

interface Props {
  open: boolean;
  onClose: () => void;
}

export function AboutDialog({ open, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="about-dialog"
      aria-labelledby="about-title"
      // Escape, the Close button and a tap outside all close it.
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="about-body">
        <h2 id="about-title" className="about-title">
          About Uttar
        </h2>
        <p>
          Uttar (<span lang="hi">उत्तर</span>, “answer”) helps Class 10 and Class 12 CBSE students practise for their
          board exams. It is free and needs no sign-up.
        </p>
        <p>Your answers and scores stay on your device. Only the request for a Practice Paper is sent when you ask for one.</p>
        <p className="about-notice">
          <strong>Not affiliated with CBSE or NCERT.</strong> Uttar is an independent project and is not an official
          CBSE or NCERT product.
        </p>
        <div className="about-actions">
          <button type="button" className="button-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}
