import { useNavigate } from 'react-router-dom';
import { useShopSettings } from '../context/ShopSettingsContext';
import StaffPinPromptModal from './StaffPinPromptModal';

export default function PinProtectedWrapper({ pageKey, title, description, children }) {
  const { isPageLocked, unlockPageWithPin } = useShopSettings();
  const navigate = useNavigate();

  const locked = isPageLocked(pageKey);

  const handleVerify = (pin) => {
    return unlockPageWithPin(pageKey, pin);
  };

  const handleCancel = () => {
    // Return to home or previous page
    navigate(-1);
  };

  if (locked) {
    return (
      <div className="pin-gate-container" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 16px' }}>
        <StaffPinPromptModal
          isOpen={true}
          title={title || 'Restricted Screen: Staff PIN Required'}
          description={description || 'This section contains protected operational controls or financial metrics. Please enter the staff PIN to proceed.'}
          onVerify={handleVerify}
          onCancel={handleCancel}
        />
      </div>
    );
  }

  return children;
}

