import { useState } from "react";
import type { Opt } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronsUpDown } from "@/lib/icons";
import { sentTo } from "@/lib/voice";
import { cn } from "@/lib/utils";

/** Pick any number of people, or everyone with one tap. Nobody picked means a private note. */
export function SendTo({
  value,
  onChange,
  options,
  empty = "Keep as my own note",
}: {
  value: string[];
  onChange: (v: string[]) => void;
  options: Opt[];
  /** shown while nobody is picked */
  empty?: string;
}) {
  const [open, setOpen] = useState(false);
  const all = options.length > 0 && options.every((o) => value.includes(o.value));
  const names = options.filter((o) => value.includes(o.value)).map((o) => o.label);
  const box = (checked: boolean) => (
    <Checkbox checked={checked} tabIndex={-1} aria-hidden className="pointer-events-none" />
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Send to"
          className={cn(
            "h-9 w-full min-w-0 justify-between rounded-lg px-3 font-normal shadow-none max-md:min-h-11",
            !names.length && "text-muted-foreground",
          )}
        >
          <span className="truncate">
            {!names.length
              ? empty
              : all && names.length > 1
                ? `All team (${names.length})`
                : sentTo(names)}
          </span>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[var(--radix-popover-trigger-width)] min-w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Search people…" />
          <CommandList>
            <CommandEmpty>No matches.</CommandEmpty>
            {options.length > 0 && (
              <CommandGroup>
                <CommandItem
                  value="All team everyone"
                  onSelect={() => onChange(all ? [] : options.map((o) => o.value))}
                  className="gap-2 font-medium max-md:min-h-11"
                >
                  {box(all)}
                  <span className="flex-1">All team</span>
                  <span className="text-xs text-muted-foreground">{options.length}</span>
                </CommandItem>
              </CommandGroup>
            )}
            <CommandSeparator />
            <CommandGroup>
              {options.map((o) => {
                const on = value.includes(o.value);
                return (
                  <CommandItem
                    key={o.value}
                    value={`${o.label} ${o.hint ?? ""}`}
                    onSelect={() =>
                      onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])
                    }
                    className="gap-2 max-md:min-h-11"
                  >
                    {box(on)}
                    <span className="flex-1 truncate">{o.label}</span>
                    {o.hint && <span className="text-xs text-muted-foreground">{o.hint}</span>}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
        <div className="flex items-center justify-between border-t p-2">
          <span className="meta">
            {names.length ? `${names.length} selected` : "Nobody selected"}
          </span>
          <Button size="sm" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
