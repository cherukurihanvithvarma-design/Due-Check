# Due Check extension

Keep the app's server and web app running while you use it.

The popup shows what is due next. If the app is not running it says so.

## Load it
1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this `extension` folder.

## Add selected text (no setup needed)
Select the text of an assignment email, right-click and choose **Send to Due Check**.
The app opens with the mail already read. Check it and click **Remember this mail**.

## Gmail scanning (needs a Google setup)
1. Copy the extension's ID from `chrome://extensions`.
2. In the [Google Cloud console](https://console.cloud.google.com/), create a project and
   enable the **Gmail API**.
3. Set up the OAuth consent screen as **External**, keep it in **Testing**, and add your own
   Gmail address as a test user.
4. Create an OAuth client of type **Chrome extension** using the extension ID.
5. Put the client ID in `manifest.json` in place of `YOUR_CLIENT_ID...`, then reload the extension.
6. Click the extension icon, then **Scan Gmail**. **Only new mail** reads this month the
   first time and only what arrived since after that. You can also pick one month or two dates. Mail
   already scanned is never read again. After a month or date scan the app opens showing all mail
   from those days. It scans by itself every five minutes.

Access is read-only. The sender, subject and text of each scanned mail (no attachments) are stored
in your local MongoDB, on your computer only.

Do not commit your own client ID to a public repository.
