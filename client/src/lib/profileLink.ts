/** Path to a person's profile: own → /profile, handle → /@handle, else /user/:id. */
export function profilePath(
  target: { id?: number | null; handle?: string | null },
  currentUserId?: number | null,
): string {
  if (target.id && currentUserId && target.id === currentUserId) return "/profile";
  const handle = target.handle?.replace(/^@+/, "").trim();
  if (handle) return `/@/${handle}`;
  if (target.id) return `/user/${target.id}`;
  return "/explore";
}
