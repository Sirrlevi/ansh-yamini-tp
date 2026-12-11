import { createRoot } from 'react-dom/client';
import InteractiveMascot from './InteractiveMascot';
import './mascot.css';

const mountNode = document.getElementById('yamini-mascot-root');

if (mountNode) {
  createRoot(mountNode).render(
    <InteractiveMascot
      initiallyVisible={false}
      variant="classic"
      wandering
      emotes
      label="Yamini’s little white bear mascot"
    />,
  );
}
