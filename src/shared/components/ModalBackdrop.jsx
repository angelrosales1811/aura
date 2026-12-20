export default function ModalBackdrop({ children }) {
  return (
    <div className="modal-backdrop" role="presentation">
      {children}
    </div>
  );
}
