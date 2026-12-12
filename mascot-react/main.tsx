import { createRoot } from 'react-dom/client';
import InteractiveMascot, { type MascotVariant } from './InteractiveMascot';
import './mascot.css';

const mountNode = document.getElementById('yamini-mascot-root');
const settings = window.__PROPOSAL_MASCOT__;

if (mountNode) {
  createRoot(mountNode).render(
    <InteractiveMascot
      initiallyVisible
      variant={(settings?.variant ?? 'classic') as MascotVariant}
      wandering={settings ? settings.animation === 'lively' : true}
      emotes={settings ? settings.animation !== 'still' : true}
      label="Little white bear mascot"
    />,
  );
}
