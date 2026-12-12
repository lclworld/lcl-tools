# Asēra OS setup

## 1. The Sheet (backend)
1. Sign in to the Asēra Google account and create a new Google Sheet called **Asēra OS**.
2. Go to Extensions > Apps Script, delete what is there, and paste in all of `Code.gs`. Save.
3. Pick `setup` from the function menu and press Run. Approve the permissions it asks for. This creates the tabs Items, Recipes, Ledger, Batches, Orders and SyncLog.
4. Go to Deploy > New deployment > type: Web app. Set Execute as **Me** and Who has access to **Anyone**. Deploy, then copy the URL that ends in `/exec`.

## 2. The app (frontend)
1. Upload `index.html`, `manifest.json`, `sw.js` and `icon.svg` to a new folder in the lcl-tools GitHub repo, for example `lcl-tools/asera-os/`.
2. Open lclworld.github.io/lcl-tools/asera-os/ and sign in with your PIN: manager **2635**, staff **2505**.
3. Go to Settings (the gear icon), paste the `/exec` URL and press Connect. On first connect, the app writes the 35 packaging items, 14 finished goods and all the recipes into the Sheet by itself.
4. On a phone, use Add to Home Screen so it opens like an app and works offline.

## 3. First day
1. Go to Stock > Stock take (manager only). Count every packaging item and type in what you have. Then switch to Finished goods and do the same. This is your opening stock.
2. The 5 December production run (3 batches) and the influencer allocation load by themselves on first connect, together with the recorded fill weights. Do your packaging stock take after connecting, so packaging matches what is really on the shelf.
2b. Go to Manager > Money and open Cost prices to enter your fixed cost per unit. Open Running costs to add the amounts for rent share, utilities and Bareconnect.
3. For each packaging item, open Settings to set the reorder point, the lead time (use the sea freight time if it ships by sea) and the unit cost.
4. From then on:
   * **Make > Log a batch** records units filled. Bottles, caps, heads, labels and boxes come off by themselves.
   * **Make > Assemble gift sets** turns 3 discovery bottles plus a Discovery Set Box into 1 Discovery Gift Set.
   * **Orders** takes the order number, items, outer packaging and an optional sticker. The ARC label and thank you card come off by themselves.
   * **Stock > item > Restock** is for when packaging arrives. **Adjust** is for spoiled or damaged items.

## Good to know
* Mistakes: tap any entry under Recent activity or Recent orders and choose **Reverse this entry** (manager only). The numbers go back as they were, and the reversal stays on record.
* Saving a PDF: on Reports, choose the period, tap Save PDF, then pick Save as PDF on the print screen. On iPhone, tap Print, then Share, then Save to Files.
* Changing PINs, product colours or the 95% yield: edit the `CONFIG` block at the top of `index.html`.
* Changing a recipe: edit the Recipes tab in the Sheet. Each row means one unit of `sku` uses `qty` of `itemId`.
* The Sheet is the record. Staff only ever use the app.
