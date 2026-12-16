import { Link } from 'react-router-dom';
import { useTitle } from '../hooks/useTitle.js';

export default function ExtensionInfo() {
  useTitle('Extension');
  return (
    <div>
      <h1>Browser extension</h1>
      <p>A Chrome extension that brings assignment emails into this tracker.</p>

      <h2>What it does</h2>
      <ul>
        <li>Select text on any page, right-click and choose “Add to Assignment Tracker”.</li>
        <li>Scans recent Gmail, including spam, for your pinned words and senders.</li>
        <li>Shows a browser notification when something new is flagged.</li>
        <li>Opens the <Link to="/flagged">flagged mail page</Link> from its popup.</li>
      </ul>

      <h2>Install</h2>
      <ol>
        <li>Open <code>chrome://extensions</code> and turn on Developer mode.</li>
        <li>Click “Load unpacked” and choose the <code>extension</code> folder of this project.</li>
        <li>Keep this app and its server running.</li>
      </ol>

      <h2>Gmail scanning</h2>
      <p>
        Selecting text works straight away. Scanning Gmail also needs your own Google OAuth client ID:
        follow <code>extension/README.md</code>. Access is read-only, and only the sender, subject and a
        short preview of flagged emails are stored, on this computer.
      </p>
    </div>
  );
}
