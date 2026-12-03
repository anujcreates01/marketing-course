/** Shared legacy items are claimable; authored items remain private to their author. */
export function canManageStoryContent(owner: number | null | undefined, actor: number): boolean {
  return owner == null || owner === actor;
}
