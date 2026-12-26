# MyMoney

A free expense & income tracker for iPhone, as a web app.
Black (dark) and Warm Sand (light) themes, offline support, and nothing to install from an app store.

**Open it:** https://sek-az7.github.io/mymoney/

Your entries are stored only on your phone (in Safari). Nothing is sent to any server, and this repository holds only the app's code.

## Put it on your iPhone
1. Open the link above in **Safari**.
2. Tap **Share** → **Add to Home Screen**.
3. Turn **Open as Web App** *off*, then tap **Add**.
   (This keeps the Home Screen icon and Back Tap on the same data. With it on, iPhone gives the icon its own separate storage.)

## Double tap the back of your iPhone to add an entry
1. Open the **Shortcuts** app → **+** (new shortcut).
2. Add the action **Open URLs** and enter: `https://sek-az7.github.io/mymoney/#add`
   (or `.../#add?type=income` to start on income).
3. Name it **Add money** and tap **Done**.
4. Go to **Settings → Accessibility → Touch → Back Tap → Double Tap** and choose **Add money**.

Now a double tap on the back opens MyMoney straight on the number pad.

Handy links: `#add?type=expense&cat=coffee` opens the add screen with a category already picked
(`food, coffee, transport, shopping, rent, fun, health, bills, other, salary, freelance, gift, otherIncome`).

## Keep your data safe
Settings → **Save a backup** saves a file you can keep in Files or iCloud Drive. **Restore a backup** brings it back on any phone.

## Files
`index.html`, `app.css`, `app.js`: the app · `sw.js`: offline support · `manifest.webmanifest`, `icons/`: Home Screen icon
