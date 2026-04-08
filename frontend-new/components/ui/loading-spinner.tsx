import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function LoadingSpinner({ size = "md", className }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "w-8 h-8 border-2",
    md: "w-16 h-16 border-4",
    lg: "w-24 h-24 border-4",
  };

  return (
    <div className="flex items-center justify-center h-96">
      <div
        className={cn(
          "border-[#3B82F6] border-t-transparent rounded-full animate-spin",
          sizeClasses[size],
          className
        )}
      />
    </div>
  );
}
