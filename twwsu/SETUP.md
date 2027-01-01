# TWWSU: connecting the Google Sheet

Do this once. The app works without it, but only on one device.

1. Go to script.google.com, click **New project** and name it `TWWSU`.
2. Delete what is in `Code.gs` and paste in everything from `twwsu/apps-script/Code.gs`. Save.
3. Project Settings (gear) > Script Properties. Add two:

   | Property | What to put |
   |---|---|
   | OWNER_EMAIL | The only Google account allowed to sign in |
   | OAUTH_CLIENT_ID | The same Client ID as the CEO Hub. Copy it from that project's Script Properties |

4. Back in the editor, choose **setup** and click **Run**. Allow the permissions. It makes a private Sheet called *TWWSU* in your Drive.
5. Deploy > New deployment > **Web app**. Execute as **Me**, who has access **Anyone**. Copy the link.
6. Put the link in `twwsu/config.js` as `HUB_URL`.
7. In the app: Month > Settings > Sign in with Google. Do this once on each device.

Never share the Sheet. Make changes in the app, not by typing in the Sheet.

**After any change to `Code.gs`:** Deploy > Manage deployments > pencil > New version > Deploy. The link stays the same.

**If a device is lost:** delete its row in the *Devices* tab.

## The devotional
Add each month's PDF in the app, on each device. It stays on that device and never goes to the Sheet or a backup.
Its pages are drawn by PDF.js, in `js/vendor/` (Apache licence, version 4.10.38).

## Private things
This repository is public. Never commit the blueprint, the devotional PDF, real dates or a backup file.
