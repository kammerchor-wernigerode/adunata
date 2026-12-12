/** Whether the full name of a member contains the search, ignoring case. */
export function matchesName(member: { firstName: string; lastName: string }, search: string): boolean {
  return `${member.firstName} ${member.lastName}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
}
