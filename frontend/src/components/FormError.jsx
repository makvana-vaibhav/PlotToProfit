import { CircleAlert } from "lucide-react";

// What went wrong with a form, in red above its buttons. Shows nothing when there is no message.
export default function FormError({ children }) {
  if (!children) return null;
  return <div className="error-text" role="alert"><CircleAlert size={17} aria-hidden="true" /><span>{children}</span></div>;
}
