import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import '../user/UserProfile.css';

export default function OwnerStoreDetails() {
  const { user, updateCurrentUser } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [shopName, setShopName] = useState(() => user?.shop?.name || `${user?.name || 'My'}'s Shop`);
  const [ownerName, setOwnerName] = useState(() => user?.name || '');
  const [username, setUsername] = useState(() => user?.username || '');
  const [phone, setPhone] = useState(() => user?.mobile_number || user?.phone || '');
  const [saveError, setSaveError] = useState('');

  const accountEmail = user?.email?.endsWith('.invalid')
    ? 'Not provided'
    : user?.email || 'Not provided';

  const cancelEditing = () => {
    setShopName(user?.shop?.name || `${user?.name || 'My'}'s Shop`);
    setOwnerName(user?.name || '');
    setUsername(user?.username || '');
    setPhone(user?.mobile_number || user?.phone || '');
    setSaveError('');
    setIsEditing(false);
  };

  const saveDetails = async (event) => {
    event.preventDefault();
    setSaveError('');
    const trimmedName = ownerName.trim();
    const trimmedUsername = username.trim().toLowerCase();
    if (!trimmedName || !trimmedUsername) {
      setSaveError('Owner name and username are required.');
      return;
    }

    const result = await updateCurrentUser({
      name: trimmedName,
      username: trimmedUsername,
      mobile_number: phone.trim(),
      phone: phone.trim(),
      shop: {
        ...(user?.shop || {}),
        name: shopName.trim() || `${trimmedName}'s Shop`,
      },
    });
    if (result?.error) {
      setSaveError(result.error);
      return;
    }
    setIsEditing(false);
  };

  return (
    <section className="profile-details-card" aria-labelledby="owner-details-heading">
      <div className="profile-details-header">
        <div className="profile-details-title-wrap">
          <img src="/Icons/store-details-header-darkgreen.svg" alt="" style={{ width: 24, height: 24 }} />
          <h2 id="owner-details-heading" className="profile-details-title">Store &amp; Personal Details</h2>
        </div>
        <button
          type="button"
          className="profile-edit-toggle-btn"
          onClick={() => (isEditing ? cancelEditing() : setIsEditing(true))}
        >
          {isEditing ? 'Cancel Editing' : (
            <>
              <img src="/Icons/pencil.svg" alt="" style={{ width: 18, height: 18, marginRight: 5 }} />
              Edit Details
            </>
          )}
        </button>
      </div>

      {isEditing ? (
        <form onSubmit={saveDetails}>
          <div className="profile-details-grid">
            <label className="profile-detail-cell">
              <span className="detail-label-text">Shop / Business Name</span>
              <input
                type="text"
                maxLength={120}
                required
                value={shopName}
                onChange={(event) => setShopName(event.target.value)}
                className="detail-input-field"
              />
            </label>
            <label className="profile-detail-cell">
              <span className="detail-label-text">Owner Name</span>
              <input
                type="text"
                maxLength={120}
                required
                value={ownerName}
                onChange={(event) => setOwnerName(event.target.value)}
                className="detail-input-field"
              />
            </label>
            <label className="profile-detail-cell">
              <span className="detail-label-text">Username</span>
              <input
                type="text"
                maxLength={80}
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="detail-input-field"
              />
            </label>
            <label className="profile-detail-cell">
              <span className="detail-label-text">Contact Phone (optional)</span>
              <input
                type="tel"
                autoComplete="tel"
                maxLength={40}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="detail-input-field"
              />
            </label>
          </div>
          {saveError && <p className="profile-modal-alert error" role="alert">{saveError}</p>}
          <p className="profile-modal-desc">Contact details are not shown in the public shop directory.</p>
          <div className="profile-details-save-row">
            <button type="button" className="profile-modal-btn secondary" onClick={cancelEditing}>
              Cancel
            </button>
            <button type="submit" className="profile-save-details-btn">
              Save Changes &rarr;
            </button>
          </div>
        </form>
      ) : (
        <div className="profile-details-grid">
          <div className="profile-detail-cell">
            <span className="detail-label-text">Shop / Business Name</span>
            <div className="detail-value-box">
              <span className="detail-value-text">{user?.shop?.name || `${user?.name || 'My'}'s Shop`}</span>
            </div>
          </div>
          <div className="profile-detail-cell">
            <span className="detail-label-text">Owner Name</span>
            <div className="detail-value-box">
              <span className="detail-value-text">{user?.name || 'Not provided'}</span>
            </div>
          </div>
          <div className="profile-detail-cell">
            <span className="detail-label-text">Email (private)</span>
            <div className="detail-value-box">
              <span className="detail-value-text">{accountEmail}</span>
            </div>
          </div>
          <div className="profile-detail-cell">
            <span className="detail-label-text">Contact Phone</span>
            <div className="detail-value-box">
              <span className="detail-value-text">{user?.mobile_number || user?.phone || 'Not provided'}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
