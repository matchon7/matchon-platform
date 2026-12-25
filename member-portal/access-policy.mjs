// Server-side policy only. Supply a principal from a verified server session,
// never from request body, query parameters or client claims.
export function canAccess(principal, resource, ownerId) {
  if (!principal || principal.status !== 'active' || principal.emailVerified !== true ||
      typeof principal.id !== 'string' || !principal.id.trim()) return false;
  if (!['member', 'partner', 'admin'].includes(principal.role)) return false;
  switch (resource) {
    case 'member-resources': return true;
    case 'own-profile':
    case 'own-consultations': return typeof ownerId === 'string' && ownerId === principal.id;
    case 'admin-members': return principal.role === 'admin';
    default: return false;
  }
}
