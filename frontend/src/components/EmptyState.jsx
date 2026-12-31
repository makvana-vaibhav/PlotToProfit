// An empty list that says what to do next, e.g.
//   <EmptyState icon={Building2} title="No projects yet" text="Add your first project and its land." action={<button ...>} />
export default function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={30} strokeWidth={1.5} aria-hidden="true" />}
      <b>{title}</b>
      {text && <span>{text}</span>}
      {action}
    </div>
  );
}
