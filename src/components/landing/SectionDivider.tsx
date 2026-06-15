interface Props {
  variant?: "line" | "dots" | "gradient";
}

const SectionDivider = ({ variant = "line" }: Props) => {
  if (variant === "dots") {
    return (
      <div className="relative max-w-7xl mx-auto px-4 py-2 flex items-center justify-center gap-2" aria-hidden>
        <span className="h-1 w-1 rounded-full bg-primary/40" />
        <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
        <span className="h-2 w-2 rounded-full bg-primary" />
        <span className="h-1.5 w-1.5 rounded-full bg-primary/70" />
        <span className="h-1 w-1 rounded-full bg-primary/40" />
      </div>
    );
  }
  if (variant === "gradient") {
    return (
      <div className="relative max-w-7xl mx-auto px-4 py-2" aria-hidden>
        <div className="h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
      </div>
    );
  }
  return (
    <div className="relative max-w-7xl mx-auto px-4 py-2" aria-hidden>
      <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />
    </div>
  );
};

export default SectionDivider;
