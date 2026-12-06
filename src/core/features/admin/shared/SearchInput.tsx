"use client";

import { SearchIcon, XIcon } from "lucide-react";

import { Button } from "@/core/components/ui/button";
import { Input } from "@/core/components/ui/input";
import { cn } from "@/core/utils/helpers";

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Reusable search input with quick-clear action for both mobile and desktop admin views.
 */
export function SearchInput({
  value,
  onChange,
  placeholder = "جستجو...",
  className,
}: SearchInputProps) {
  const hasValue = value.length > 0;

  return (
    <div className={cn("relative w-full", className)}>
      <SearchIcon
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
        aria-hidden="true"
      />
      <Input
        type="search"
        value={value}
        onValueChange={(val) => onChange(val)}
        placeholder={placeholder}
        className="min-h-11 w-full pr-10 pl-12 md:min-h-9 md:pl-10"
      />
      {hasValue && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="پاک کردن جستجو"
          onClick={() => onChange("")}
          className="text-muted-foreground hover:text-foreground absolute top-1/2 left-0 size-11 -translate-y-1/2 md:size-9"
        >
          <XIcon className="size-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
