import { prisma } from "../../config/prisma";
import { BadRequestError, ConflictError, NotFoundError } from "../../utils/errors";

export async function listCategories(userId: string) {
  return prisma.category.findMany({
    where: { userId },
    orderBy: [{ parentId: "asc" }, { name: "asc" }],
    include: {
      parent: {
        select: { id: true, name: true },
      },
      _count: {
        select: {
          reels: {
            where: { status: "APPROVED" },
          },
          children: true,
        },
      },
    },
  });
}

async function assertValidParent(
  userId: string,
  parentId: string,
  categoryId?: string
): Promise<void> {
  if (categoryId && parentId === categoryId) {
    throw new BadRequestError("A category cannot be its own parent.", "INVALID_PARENT_CATEGORY");
  }

  const parent = await prisma.category.findFirst({
    where: { id: parentId, userId },
    select: { id: true, parentId: true },
  });

  if (!parent) {
    throw new NotFoundError("Parent category not found.");
  }

  // Prevent cycles up the ancestor chain
  if (categoryId) {
    let currentParentId: string | null = parent.parentId;
    const visited = new Set<string>([parent.id]);
    while (currentParentId) {
      if (currentParentId === categoryId) {
        throw new BadRequestError(
          "Circular category hierarchy is not allowed.",
          "CIRCULAR_CATEGORY_HIERARCHY"
        );
      }
      if (visited.has(currentParentId)) break;
      visited.add(currentParentId);
      const ancestor = await prisma.category.findFirst({
        where: { id: currentParentId, userId },
        select: { parentId: true },
      });
      currentParentId = ancestor?.parentId ?? null;
    }
  }
}

export async function createCategory(
  userId: string,
  input: {
    name: string;
    description?: string | null;
    icon?: string;
    parentId?: string | null;
  }
) {
  const existing = await prisma.category.findFirst({
    where: { userId, name: { equals: input.name, mode: "insensitive" } },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError("A category with this name already exists.", "CATEGORY_EXISTS");
  }

  if (input.parentId) {
    await assertValidParent(userId, input.parentId);
  }

  return prisma.category.create({
    data: {
      userId,
      name: input.name,
      description: input.description ?? null,
      icon: input.icon ?? "Folder",
      parentId: input.parentId ?? null,
    },
    include: {
      parent: { select: { id: true, name: true } },
      _count: {
        select: {
          reels: { where: { status: "APPROVED" } },
          children: true,
        },
      },
    },
  });
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  input: {
    name?: string;
    description?: string | null;
    icon?: string;
    parentId?: string | null;
  }
) {
  const existing = await prisma.category.findFirst({
    where: { id: categoryId, userId },
  });

  if (!existing) {
    throw new NotFoundError("Category not found.");
  }

  if (input.name && input.name.toLowerCase() !== existing.name.toLowerCase()) {
    const duplicate = await prisma.category.findFirst({
      where: {
        userId,
        name: { equals: input.name, mode: "insensitive" },
        NOT: { id: categoryId },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new ConflictError("A category with this name already exists.", "CATEGORY_EXISTS");
    }
  }

  if (input.parentId) {
    await assertValidParent(userId, input.parentId, categoryId);
  }

  return prisma.category.update({
    where: { id: categoryId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
      ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
    },
    include: {
      parent: { select: { id: true, name: true } },
      _count: {
        select: {
          reels: { where: { status: "APPROVED" } },
          children: true,
        },
      },
    },
  });
}

export async function deleteCategory(userId: string, categoryId: string): Promise<void> {
  const existing = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Category not found.");
  }

  await prisma.$transaction([
    prisma.category.updateMany({
      where: { userId, parentId: categoryId },
      data: { parentId: null },
    }),
    prisma.reel.updateMany({
      where: { userId, categoryId },
      data: { categoryId: null },
    }),
    prisma.category.delete({
      where: { id: categoryId },
    }),
  ]);
}
