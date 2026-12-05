import { Dialog } from "./Dialog.tsx";

// About Uttar: what it is, the privacy promise, and that it is not affiliated
// with CBSE or NCERT (PRODUCT.md).

interface Props {
  open: boolean;
  onClose: () => void;
}

export function AboutDialog({ open, onClose }: Props) {
  return (
    <Dialog
      open={open}
      title="About Uttar"
      onClose={onClose}
      actions={
        <button type="button" className="button-primary" onClick={onClose}>
          Close
        </button>
      }
    >
      <p>
        Uttar (<span lang="hi">उत्तर</span>, “answer”) helps Class 10 and Class 12 CBSE students practise for their board
        exams. It is free and needs no sign-up.
      </p>
      <p>Your answers and scores stay on your device. Only the request for a Practice Paper is sent when you ask for one.</p>
      <p className="notice">
        <strong>Not affiliated with CBSE or NCERT.</strong> Uttar is an independent project and is not an official CBSE or
        NCERT product.
      </p>
    </Dialog>
  );
}
