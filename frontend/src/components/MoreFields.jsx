// Fields a form can do without, folded away so the form starts short.
// It starts open when one of them already has something in it.
//
//   <MoreFields label="Seller and other details" open={!!form.sellerName}> ...fields... </MoreFields>
export default function MoreFields({ label, open, children }) {
  return (
    <details className="more-fields" open={open}>
      <summary>{label}</summary>
      <div className="m-form">{children}</div>
    </details>
  );
}
