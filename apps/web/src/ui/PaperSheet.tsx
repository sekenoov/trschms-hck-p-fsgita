interface PaperSheetProps {
  label: string;
  name: string;
  facts?: string[];
  className?: string;
}

export function PaperSheet({ label, name, facts, className = "" }: PaperSheetProps) {
  return (
    <div className={`sheet ${className}`}>
      <div className="sheet__label">{label}</div>
      <div className="sheet__name">{name}</div>
      {facts && (
        <div className="sheet__facts tabular">
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </div>
      )}
    </div>
  );
}
