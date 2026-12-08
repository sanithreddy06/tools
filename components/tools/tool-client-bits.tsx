"use client";
import { useEffect } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFavourites, useRecents } from "@/hooks/use-tool-prefs";
import { cn } from "@/lib/utils/cn";

export function FavouriteButton({ id, name }: { id: string; name: string }) {
  const { isFavourite, toggle } = useFavourites();
  const on = isFavourite(id);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => toggle(id)}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favourites` : `Add ${name} to favourites`}
      className="shrink-0"
    >
      <Star className={cn(on && "fill-current text-accent")} />
      <span className="hidden sm:inline">{on ? "Saved" : "Favourite"}</span>
    </Button>
  );
}

export function RecordVisit({ id }: { id: string }) {
  const { add } = useRecents();
  useEffect(() => {
    add(id);
  }, [id, add]);
  return null;
}
