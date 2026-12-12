import { InvalidCategoryAssignment, InvalidCategoryParent } from "./catalog-errors";

export type CategoryNode = { id: string | null; typeId: string; parentId: string | null };

// Two levels at most, the parent of the same type (CDC 15.2).
export function assertValidParent(category: CategoryNode, parent: CategoryNode | null): void {
  if (!parent) return;
  if (category.id !== null && parent.id === category.id) throw new InvalidCategoryParent("self");
  if (parent.typeId !== category.typeId) throw new InvalidCategoryParent("otherType");
  if (parent.parentId !== null) throw new InvalidCategoryParent("tooDeep");
}

export type TypeAssignment = { id: string; name: string; assignment: "single" | "multiple" };

// A "single" type accepts at most one category per product (CDC 15.1).
export function assertAssignments(categories: { typeId: string }[], types: TypeAssignment[]): void {
  for (const type of types) {
    if (type.assignment === "single" && categories.filter((category) => category.typeId === type.id).length > 1) {
      throw new InvalidCategoryAssignment(type.name);
    }
  }
}
