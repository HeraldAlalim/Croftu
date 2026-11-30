import UserProfile from '../user/UserProfile';

/**
 * OwnerProfile - Synchronized unified profile page.
 * Uses the exact same modern card-based cream & forest design as UserProfile,
 * while automatically activating all Owner privileges (cover banner, avatar uploader,
 * shop name management, verified merchant status, milestone tiers, public shareable link,
 * and security controls).
 */
export default function OwnerProfile() {
  return <UserProfile isOwnerView={true} />;
}
