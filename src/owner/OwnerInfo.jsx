import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { mediaUrl } from '../utils/formatting';
import './OwnerInfo.css';

function readFileAsDataUrl(file, setValue) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => setValue(reader.result);
  reader.readAsDataURL(file);
}

export default function OwnerInfo() {
  const { user, updateOwnerVerification, addCategoryRequest } = useAuth();
  const verification = user?.verification || { organizationName: '', offering_types: [], documents: [], social_media_link: '', verification_images: [], business_intro: '', submittedAt: '' };
  const [organizationName, setOrganizationName] = useState(verification.organizationName);
  const [offeringTypes, setOfferingTypes] = useState(verification.offering_types || (verification.category ? [verification.category] : []));
  const [socialMediaLink, setSocialMediaLink] = useState(verification.social_media_link || '');
  const [businessIntro, setBusinessIntro] = useState(verification.business_intro || '');
  const [documents, setDocuments] = useState(verification.documents || []);
  const [verificationImages, setVerificationImages] = useState(verification.verification_images || []);
  const [requestMessage, setRequestMessage] = useState('');
  const requests = user?.categoryRequests || [];

  const submitVerification = (event) => {
    event.preventDefault();
    if (!offeringTypes.length || !socialMediaLink.trim() || !businessIntro.trim()) return;
    updateOwnerVerification({
      organizationName: organizationName.trim(),
      category: offeringTypes[0],
      offering_types: offeringTypes,
      social_media_link: socialMediaLink.trim(),
      business_intro: businessIntro.trim(),
      documents,
      verification_images: verificationImages,
      submittedAt: new Date().toLocaleDateString(),
      status: 'Submitted'
    });
  };

  const toggleOfferingType = (type) => setOfferingTypes((current) => current.includes(type) ? current.filter((value) => value !== type) : [...current, type]);

  const addVerificationImages = (event) => {
    Array.from(event.target.files || []).forEach((file) => readFileAsDataUrl(file, (image) => setVerificationImages((current) => [...current, { name: file.name, data: image }])));
  };

  const submitCategoryRequest = (event) => {
    event.preventDefault();
    if (!requestMessage.trim()) return;
    addCategoryRequest(requestMessage.trim());
    setRequestMessage('');
  };

  return (
    <section className="owner-info-page">
      <header className="owner-page-header">
        <p className="eyebrow">Owner workspace</p>
        <h1>Information</h1>
        <p>Submit verification details and send requests to the admin team.</p>
      </header>

      <div className="owner-info-grid">
        <section className="owner-info-panel application-summary"><div className="panel-heading"><div><p className="eyebrow">Application record</p><h2>Submitted details</h2></div><strong>{user?.warnings?.length || 0} active warnings</strong></div><p><b>Application status:</b> {user?.approvalStatus || 'pending'}</p><p><b>Owner:</b> {user?.name} / {user?.email}</p><p><b>Shop:</b> {user?.shop?.name || 'Not submitted'}</p><p><b>Offering types:</b> {verification.offering_types?.join(', ') || 'Not submitted'}</p><p><b>Social proof:</b> {verification.social_media_link || 'Not submitted'}</p><p><b>Business intro:</b> {verification.business_intro || 'Not submitted'}</p><p><b>Verification images:</b> {verification.verification_images?.length || 0} submitted</p><p><b>Started:</b> {user?.ownerApplication?.startDateComment || 'Not submitted'}</p><p><b>Proof files:</b> {user?.ownerApplication?.proofImages?.length || 0} submitted</p>{user?.warnings?.length > 0 && <div className="warning-list">{user.warnings.map((warning, index) => <p key={`${warning.createdAt}-${index}`}>{warning.reason} <small>{warning.createdAt}</small></p>)}</div>}</section>
        <form className="owner-info-panel" onSubmit={submitVerification}>
          <div className="panel-heading"><div><p className="eyebrow">Verification</p><h2>Confirm your business</h2></div><div className="owner-status-stack"><span className={`owner-approval-status ${user?.approvalStatus || 'pending'}`}>{user?.approvalStatus === 'approved' ? 'Application approved' : `Application ${user?.approvalStatus || 'pending'}`}</span><span>{verification.status || 'Not submitted'}</span></div></div>
          <label>Shop Name or Organization Name<input value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Your registered shop or organization" required /></label>
          <fieldset className="verification-category-options"><legend>What does your shop offer?</legend>{['Food', 'Products', 'Services'].map((type) => <label key={type}><input type="checkbox" checked={offeringTypes.includes(type)} onChange={() => toggleOfferingType(type)} />{type}</label>)}</fieldset>
          <label>Social media or official website URL<input type="url" value={socialMediaLink} onChange={(event) => setSocialMediaLink(event.target.value)} placeholder="https://facebook.com/yourshop" required /></label>
          <label>Business story<textarea value={businessIntro} onChange={(event) => setBusinessIntro(event.target.value)} placeholder="How did your business start? Provide a brief intro to your story and offerings." required /></label>
          <label>Storefront, menu, inventory, or operations images<input type="file" accept="image/*" multiple onChange={addVerificationImages} /></label>
          {verificationImages.length > 0 && <div className="verification-files">{verificationImages.map((image, index) => <div key={`${image.name}-${index}`}><span>{image.name}</span><img src={mediaUrl(image.data)} alt={`Verification image ${index + 1}`} /></div>)}</div>}
          <label>Verification images or documents<input type="file" accept="image/*,.pdf" multiple onChange={(event) => Array.from(event.target.files || []).forEach((file) => readFileAsDataUrl(file, (document) => setDocuments((current) => [...current, { name: file.name, data: document }])))} /></label>
          {documents.length > 0 && <div className="verification-files">{documents.map((document, index) => <div key={`${document.name}-${index}`}><span>{document.name}</span>{document.data.startsWith('data:image') && <img src={document.data} alt="Verification preview" />}</div>)}</div>}
          <button type="submit">Save verification</button>
        </form>

        <form className="owner-info-panel" onSubmit={submitCategoryRequest}>
          <div className="panel-heading"><div><p className="eyebrow">Requests</p><h2>Request a category</h2></div></div>
          <p className="panel-copy">Ask the admin team to add a category that is not currently available.</p>
          <textarea value={requestMessage} onChange={(event) => setRequestMessage(event.target.value)} placeholder="Please add Dessert as an option under Food" required />
          <button type="submit">Send request</button>
          <div className="request-list">{requests.length === 0 ? <p className="panel-copy">No category requests yet.</p> : requests.map((request) => <div className="request-row" key={request.id}><span>{request.message}</span><small>{request.status} - {request.createdAt}</small></div>)}</div>
        </form>
      </div>
    </section>
  );
}
