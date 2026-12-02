import { useEffect, useRef, useState } from 'react';
import { useShopSettings } from '../context/ShopSettingsContext';
import StaffPinPromptModal from '../components/StaffPinPromptModal';

export default function DiscountVerificationModal({ onClose, onVerify }) {
  const { isPageLocked, unlockPageWithPin } = useShopSettings();
  const pinRequired = isPageLocked('discount');
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [discountId, setDiscountId] = useState('');
  const [snapshot, setSnapshot] = useState('');
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    if (pinRequired) return undefined;
    let active = true;
    const cameraRequest = navigator.mediaDevices?.getUserMedia?.({ video: { facingMode: 'environment' } });
    if (!cameraRequest) {
      setCameraError('Camera access is unavailable. Upload a photo of the ID instead.');
      return undefined;
    }
    cameraRequest
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => setCameraError('Camera access is unavailable. Upload a photo of the ID instead.'));
    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [pinRequired]);

  const captureSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    setSnapshot(canvas.toDataURL('image/jpeg', 0.85));
  };

  const handleUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setSnapshot(reader.result);
    reader.readAsDataURL(file);
  };

  const submit = (event) => {
    event.preventDefault();
    if (!discountId.trim() || !snapshot) return;
    onVerify({ id: discountId.trim(), image: snapshot });
  };

  if (pinRequired) {
    return (
      <StaffPinPromptModal
        isOpen={true}
        title="Staff PIN Required for Discount"
        description="Applying a 20% PWD / Senior Citizen discount requires staff authorization. Enter the 4–6 digit Staff PIN."
        onVerify={(pin) => unlockPageWithPin('discount', pin)}
        onCancel={onClose}
      />
    );
  }

  return <div className="discount-modal-backdrop" role="presentation"><form className="discount-modal" onSubmit={submit}>
    <div className="discount-modal-header"><div><p className="eyebrow">Discount verification</p><h2>PWD / Senior Citizen</h2></div><button type="button" className="shop-modal-close" onClick={onClose} aria-label="Close discount verification">×</button></div>
    <label>ID number<input value={discountId} onChange={(event) => setDiscountId(event.target.value)} placeholder="Enter ID number" required autoFocus /></label>
    <div className="discount-camera"><video ref={videoRef} autoPlay playsInline muted aria-label="ID camera preview" />{!snapshot && cameraError && <p>{cameraError}</p>}{snapshot && <img src={snapshot} alt="Discount ID snapshot" />}</div>
    <div className="discount-modal-actions"><button type="button" className="secondary-shop-button" onClick={captureSnapshot}>Capture ID</button><label className="discount-upload-button">Upload ID<input type="file" accept="image/*" onChange={handleUpload} /></label></div>
    <p className="discount-requirement">Enter the ID number and capture or upload an ID image before applying the 20% discount.</p>
    <div className="discount-modal-actions"><button type="button" className="secondary-shop-button" onClick={onClose}>Cancel</button><button type="submit" disabled={!discountId.trim() || !snapshot}>Apply discount</button></div>
  </form></div>;
}
