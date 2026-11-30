import { Link } from 'react-router-dom';

export default function PilotFeatureUnavailable({ feature }) {
  return (
    <main
      style={{
        maxWidth: 640,
        margin: '12vh auto',
        padding: '32px 24px',
        color: '#2E3825',
        background: '#FFFDF8',
        border: '1px solid rgba(46,56,37,0.14)',
        borderRadius: 16,
        textAlign: 'center',
      }}
    >
      <p style={{ margin: '0 0 8px', fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.08em' }}>
        PHILIPPINES PILOT
      </p>
      <h1 style={{ margin: '0 0 12px', fontSize: '1.6rem' }}>{feature} is not available</h1>
      <p style={{ margin: '0 auto 20px', lineHeight: 1.6, color: '#5C6652' }}>
        This feature is paused while its privacy, moderation, and server-side access controls are being completed.
        No orders or messages can be submitted here.
      </p>
      <Link to="/food" style={{ color: '#2E3825', fontWeight: 700 }}>
        Continue browsing shops
      </Link>
    </main>
  );
}
