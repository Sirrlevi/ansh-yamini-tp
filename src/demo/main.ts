// Personal demo: the original proposal, now rendered from the same config-driven template.
import '../../style.css';
import '../../mascot-fallback.css';
import '../../classic/theme.css';
import { demoConfig } from '../../supabase/functions/_shared/config.ts';
import names from '../../names.json';
import { builtinUrl, renderStory } from '../shared/runtime.ts';

const clean = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.trim() ? value.trim() : fallback;

const cfg = demoConfig({
  proposedBy: clean(names.proposedBy, 'Neeraj'),
  proposalFor: clean(names.proposalFor, 'Priya'),
});
cfg.content.finale.signature = 'Proposed by {from}';

const root = document.getElementById('app');
if (root) {
  void renderStory(root, cfg, {
    mode: 'demo',
    resolveImage: (ref) => builtinUrl(ref) ?? '',
    // The two songs bundled with the personal demo. They are NOT part of the platform's music library.
    songs: [
      { title: 'High On You', url: '/audio/High-On-You.mp3' },
      { title: 'Hypnotic', url: '/audio/hypnotic.mp3' },
    ],
  });
}
