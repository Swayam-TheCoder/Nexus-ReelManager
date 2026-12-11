import { Prisma } from "@prisma/client";

export interface DefaultCategorySeed {
  name: string;
  description: string;
  icon: string;
}

export const DEFAULT_CATEGORIES: DefaultCategorySeed[] = [
  {
    name: "Mind & Psychology",
    description: "Cognitive biases, emotional intelligence, behavior, and mental models.",
    icon: "Brain",
  },
  {
    name: "Knowledge & Learning",
    description: "Study techniques, memory systems, science, and cross-disciplinary insights.",
    icon: "BookOpen",
  },
  {
    name: "Technology & Career",
    description: "Software engineering, AI, system design, career growth, and industry craft.",
    icon: "Laptop",
  },
  {
    name: "Communication & Personality",
    description: "Storytelling, persuasion, active listening, confidence, and charisma.",
    icon: "MessageSquare",
  },
  {
    name: "Productivity & Discipline",
    description: "Deep work, habit formation, focus systems, and time mastery.",
    icon: "Target",
  },
  {
    name: "Health & Fitness",
    description: "Nutrition, sleep science, strength, mobility, and longevity.",
    icon: "HeartPulse",
  },
  {
    name: "Life Lessons & Philosophy",
    description: "Stoicism, intentional living, ethics, wisdom, and perspective.",
    icon: "Compass",
  },
];

export async function seedDefaultCategoriesForUser(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  await tx.category.createMany({
    data: DEFAULT_CATEGORIES.map((cat) => ({
      userId,
      name: cat.name,
      description: cat.description,
      icon: cat.icon,
    })),
    skipDuplicates: true,
  });
}
