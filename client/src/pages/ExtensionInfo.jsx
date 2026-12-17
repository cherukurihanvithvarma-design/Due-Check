import { useTitle } from '../hooks/useTitle.js';

export default function ExtensionInfo() {
  useTitle('Extension');
  return (
    <div>
      <h1>Browser extension</h1>
      <p>A Chrome extension that brings your mail into Due Check.</p>

      <h2>What it does</h2>
      <ul>
        <li>Select a mail’s text, right-click and choose “Send to Due Check”.</li>
        <li>Shows your nearest deadline when you click its icon.</li>
        <li>Reminds you in the last two days before a deadline, more often for mail like what you taught.</li>
        <li>After a one-time Google setup, scans recent Gmail and flags mail that is serious or looks like what you taught.</li>
      </ul>

      <h2>Install</h2>
      <ol>
        <li>Open <code>chrome://extensions</code> and turn on Developer mode.</li>
        <li>Click “Load unpacked” and choose the <code>extension</code> folder of this project.</li>
        <li>Keep this app and its server running.</li>
      </ol>

      <h2>Gmail scanning</h2>
      <p>
        Sending selected text works straight away. Scanning Gmail also needs your own Google OAuth client ID:
        follow <code>extension/README.md</code>. Access is read-only. The sender, subject and text of each scanned
        mail (no attachments) are stored in a database on this computer only.
      </p>
    </div>
  );
}
