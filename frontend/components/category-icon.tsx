import {
  BookOpen,
  Brain,
  Briefcase,
  Code2,
  Compass,
  Dumbbell,
  Folder,
  HeartPulse,
  Laptop,
  Lightbulb,
  MessageSquare,
  Music,
  Sparkles,
  Target,
} from "lucide-react";

const ICON_MAP = {
  Brain,
  BookOpen,
  Laptop,
  MessageSquare,
  Target,
  HeartPulse,
  Compass,
  Folder,
  Sparkles,
  Lightbulb,
  Code2,
  Dumbbell,
  Briefcase,
  Music,
} as const;

export const AVAILABLE_CATEGORY_ICONS = Object.keys(ICON_MAP) as Array<keyof typeof ICON_MAP>;

export function CategoryIcon({
  name,
  className = "h-4 w-4",
}: {
  name?: string | null;
  className?: string;
}) {
  const IconComponent =
    (name && ICON_MAP[name as keyof typeof ICON_MAP]) || Folder;
  return <IconComponent className={className} />;
}
