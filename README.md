# FIS – Prayer & Praising Points

Static site for GitHub Pages. Files: `index.html`, `style.css`, `script.js`, `banner.png`.

## 1. Deploy on GitHub Pages
1. Create a repository (e.g. `FIS-Prayer`) and upload all four files to the root.
2. Repo → **Settings → Pages** → Source: **Deploy from a branch** → Branch: `main`, folder `/ (root)` → Save.
3. After ~1 minute the site is live at `https://<your-username>.github.io/FIS-Prayer/`.

## 2. Make submissions shared (Firebase, free tier)
GitHub Pages is static, so it needs a small database. Without this step the site still works, but saves only in each visitor's own browser.

1. Go to https://console.firebase.google.com → **Add project**.
2. **Build → Firestore Database → Create database** (production mode, pick a region).
3. **Project settings (gear) → Your apps → Web (`</>`)** → register app → copy the `firebaseConfig` values into the top of `script.js`.
4. **Firestore → Rules**, paste and publish:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /prayerRequests/{doc} {
      allow read: if true;
      allow create: if request.resource.data.keys().hasOnly(
          ['month','name','category','course','praising','prayer','createdAt'])
        && request.resource.data.name is string && request.resource.data.name.size() <= 80
        && request.resource.data.praising.size() <= 1000
        && request.resource.data.prayer.size() <= 1000;
      allow update, delete: if false;
    }
  }
}
```
5. Firebase **Authentication → Settings → Authorized domains**: add `<your-username>.github.io`.

Note: `read: if true` means anyone with the link can view requests, as in your current page. Keep the URL within your group if the content is private.

## 3. Customising
- Categories: edit `CATEGORIES` in `script.js`.
- Colours: edit the variables at the top of `style.css`.
- Download PDF: click **Download / Print PDF** → choose **Save as PDF**.
