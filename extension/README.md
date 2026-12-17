# Due Check extension

Keep the app's server and web app running while you use it.

The popup shows what is due next. If the app is not running it says so.

**Gmail scanning needs a one-time Google setup**, described below under "Gmail scanning". Until it is done,
the Scan Gmail button stays greyed out. Sending selected text and the reminders work without it.

## Load it
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this `extension` folder.

## Add selected text (no setup needed)
Select the text of an assignment email, right-click and choose **Send to Due Check**.
The app opens with the mail already read. Check it and click **Remember this mail**.

## Gmail scanning (needs a Google setup)
Load the extension first (above). Its ID depends on the folder it was loaded from, so if you move
the folder, load it again and update the OAuth client with the new ID.

1. Copy the extension's ID from `chrome://extensions`.
2. In the [Google Cloud console](https://console.cloud.google.com/), create a project and
   enable the **Gmail API** (APIs and services, then Library).
3. Set up the OAuth consent screen as **External**, keep it in **Testing**, and add the Gmail
   address you will scan as a test user.
4. Create an OAuth client of type **Chrome extension** using the extension ID.
5. Put the client ID in `manifest.json` in place of `YOUR_CLIENT_ID...`, then reload the extension.
   To keep your own ID out of Git, run `git update-index --skip-worktree extension/manifest.json`
   first.
6. Make sure Chrome is signed in to that Google account, click the extension icon, then
   **Scan Gmail** and allow read-only access. **Only new mail** reads this month the first time and
   only what arrived since after that. You can also pick one month or two dates. Mail already
   scanned is never read again. After a month or date scan the app opens showing all mail from those
   days. After the first scan, or as soon as a pre-intimation check is running, it checks by itself
   every minute while Chrome is open.

Access is read-only. The sender, subject and text of each scanned mail (no attachments) are stored
in your local MongoDB, on your computer only.

Do not commit your own client ID to a public repository.
