import { cn } from "cn";

export function FormGrid({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "grid grid-cols-1",
        "mobile-lg:grid-cols-2",
        "laptop:grid-cols-3",
        "gap-8",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
