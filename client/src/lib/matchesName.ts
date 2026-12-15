export function matchesName(member: { firstName: string; lastName: string }, search: string): boolean {
  return `${member.firstName} ${member.lastName}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
}
