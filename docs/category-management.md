# Category Management

## 1. What It Does
Manages user-owned knowledge categories, including 7 default learning categories seeded on registration and support for nested parent/child categories, icons, and descriptions.

## 2. Why It Exists
Gives saved Reels an intuitive topical hierarchy tailored to each learner's personal curriculum.

## 3. Default Categories
Automatically seeded per user in `categories.defaults.ts`:
1. Mind & Psychology (`Brain`)
2. Knowledge & Learning (`BookOpen`)
3. Technology & Career (`Laptop`)
4. Communication & Personality (`MessageSquare`)
5. Productivity & Discipline (`Target`)
6. Health & Fitness (`HeartPulse`)
7. Life Lessons & Philosophy (`Compass`)

## 4. Frontend Implementation
- `/categories` (`frontend/app/categories/page.tsx`) supports creating, renaming, editing icons/descriptions, assigning parent categories, deleting categories, and filtering `/library?categoryId=...`.

## 5. Backend Implementation
- `backend/src/modules/categories/categories.service.ts` implements `listCategories`, `createCategory`, `updateCategory`, `deleteCategory`, and `assertValidParent()` cycle detection.

## 6. Database Interactions
- `Category` self-references via `parentId` (`CategoryHierarchy`) and counts approved Reels per category.

## 7. API Endpoints
- `GET /api/categories`
- `POST /api/categories`
- `PATCH /api/categories/:id`
- `DELETE /api/categories/:id`

## 8. Business Logic
- Prevents self-parenting and multi-hop circular category hierarchies.
- Filtering `/api/reels?categoryId=<parent>` includes Reels in the parent category AND its direct child categories.

## 9. Error Handling
- Duplicate category names (case-insensitive per user) return `409 CATEGORY_EXISTS`.
- Cycles return `400 CIRCULAR_CATEGORY_HIERARCHY`.

## 10. Security Considerations
- Strictly scoped by `userId`; users cannot link or access another user's categories.

## 11. Example
Creating `"Deep Work Systems"` with parent `"Productivity & Discipline"` lets you filter by either the sub-category or the broader parent pillar.
