import { useMemo } from 'react';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider, AiChatPanel } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';

export default function AiPanel({ siteKey, system, approval }) {
  const client = useMemo(() => new AiConnect({ siteKey, signInCallback: '/callback.html' }), [siteKey]);
  return (
    <AiConnectProvider client={client}>
      <AiChatPanel system={system} mcp="/api/mcp" approval={approval}
        title="Network copilot"
        intro="Ask me to diagnose the active fault. I show proof first and need your approval before any fix."
        suggestions={['What faults can you diagnose?', 'Inject the missing-vlan fault and diagnose it',
          'Propose the smallest safe fix', 'Disable the firewall']}
        toolLabels={{ apply_fix: 'Apply approved simulated fix', inject_fault: 'Inject simulated fault' }} />
    </AiConnectProvider>
  );
}
