# Publishing Pancake's Games to Apple App Store & Google Play

Pancake's Games is now an installable Progressive Web App (PWA) and includes a pre-configured `capacitor.config.json` (`com.pancakesgames.app`) so you can ship it on iOS and Android in two ways.

## Can You Publish on Both Stores for $0?

- **Official Apple App Store**: Always requires an **Apple Developer Program** account (**$99/year**) plus a Mac with Xcode (rare fee waivers exist only for registered nonprofits, accredited schools, or government entities).
- **Official Google Play Store**: Always requires a **Google Play Console** account (**$25 one-time fee**).

### 100% Free ($0) Ways to Ship Today
1. **Direct Phone Install (iPhone, iPad, Android — $0)**: Share your deployed web URL. Friends can install it straight to their home screen as a full-screen standalone app with the custom Pancake's Games icon:
   - **iPhone / iPad (Safari)**: Tap **Share** -> **Add to Home Screen**.
   - **Android (Chrome / Edge)**: Tap **Install App** on the homepage hero (or **⋮ -> Install app**).
2. **Free Android `.apk` Download ($0 Stores)**: Use [pwabuilder.com](https://www.pwabuilder.com/) or Capacitor + Android Studio (`Build -> Build APK(s)`) to export a free `.apk` installer and publish it for **$0** on **Amazon Appstore** (free developer account) or **itch.io** (free).
3. **Free Personal iPhone Sideload ($0)**: On a Mac with Xcode, plug in your iPhone and run `npx cap open ios` using a free personal Apple ID (no $99 membership required for personal device installs; renews every 7 days).

---

## Option 2: Google Play Store (Android `.aab`)

You need a **Google Play Console** developer account ($25 one-time fee).

### Fast Path — Trusted Web Activity (Bubblewrap / PWABuilder)
1. Deploy the latest production build (`npm run build`) to your public HTTPS domain.
2. Go to [pwabuilder.com](https://www.pwabuilder.com/) or run Bubblewrap locally:
   ```bash
   npx @bubblewrap/cli init --manifest https://YOUR-DOMAIN/manifest.webmanifest
   npx @bubblewrap/cli build
   ```
3. Upload the generated signed `.aab` bundle to **Google Play Console**.
4. Place the generated `assetlinks.json` at `public/.well-known/assetlinks.json` and redeploy so the Chrome URL bar disappears completely.

### Full Native Wrapper Path — Capacitor + Android Studio
1. Export/download this project folder to your computer.
2. Install Capacitor and add Android:
   ```bash
   npm install @capacitor/core
   npm install -D @capacitor/cli @capacitor/android
   npx cap add android
   npm run build && npx cap sync android
   npx cap open android
   ```
3. In **Android Studio**, choose **Build -> Generate Signed Bundle / APK -> Android App Bundle (.aab)** and upload it to Google Play Console.

---

## Option 3: Apple App Store (iOS / iPadOS `.ipa`)

You need a **Mac with Xcode** installed and an **Apple Developer Program** membership ($99/year).

1. Export/download this project folder onto your Mac.
2. Install Capacitor iOS tooling and sync the web build into Xcode:
   ```bash
   npm install @capacitor/core
   npm install -D @capacitor/cli @capacitor/ios
   npx cap add ios
   npm run build && npx cap sync ios
   npx cap open ios
   ```
3. In **Xcode**:
   - Select your Apple Developer Team under **Signing & Capabilities**.
   - Ensure the Bundle Identifier matches `com.pancakesgames.app` (or update `capacitor.config.json`).
   - Run **Product -> Archive -> Distribute App -> App Store Connect**.
4. **Important Apple App Store Review Note (Guideline 4.7 & 4.2)**:
   - Apple rejects apps that only wrap a remote website or stream third-party HTML5 games from external domains without native integration or bundled gameplay.
   - To pass App Review cleanly, bundle your core playable games directly inside `public/games/` (with local assets) and keep external links/browser portals optional or disabled in the App Store build.
