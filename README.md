# מסע מזרחה · סין ווייטנאם

פרויקט מקומי של מפת הטיול מ־6 באפריל עד 20 במאי 2027. התיקייה כוללת את 45 ימי המסלול המעודכן, הסיכות, קווי המעבר, החגים ותמונות היעדים.

## הפעלה ב־Windows

לחצו פעמיים על `Start.cmd` בסייר הקבצים. היישום נפתח בכתובת `http://127.0.0.1:4174`. השאירו את חלון ההפעלה פתוח כל עוד משתמשים ביישום. עצרו את השרת ב־`Ctrl+C`.

אם Node.js 22.13 ומעלה מותקן ומופיע ב־PATH, אפשר גם להריץ `npm start` מתיקיית הפרויקט. במקרה שהפורט תפוס, אפשר להריץ `npm start -- --port=4175`.

אפשר לפתוח ישירות את `public/index.html` בדפדפן כדי להשתמש במפת הבסיס המקומית. תצוגת הרחובות המפורטת דרך השרת טוענת את שכבת OpenFreeMap בחיבור לאינטרנט, ובעת ניתוק מוצגת מפת הבסיס המקומית.

לוח המשימות זמין דרך התפריט הראשי, וקובץ ה־ICS זמין להורדה מהלוח.

## מסד נתונים מקומי

השרת יוצר את `data/trip.sqlite`. המסד שומר סיכות, פרטי מעברים, סטטוסים ותיאורים של ימים, תגובות, סימוני משימות, הוצאות ומסנני תצוגה. כדי לגבות אותו אפשר להעתיק את הקובץ כשהשרת סגור.

בעמוד הוצאות אפשר לשייך הוצאה ליום מסוים או לכל הטיול. הסיכום מציג לכל מטבע בנפרד את הסכום שכל אחד שילם, את חלקו בהוצאות ואת היתרה להעברה. בחלוקה שווה עם יחידה כספית אחת שאי אפשר לחלק, היחידה הנוספת משויכת לאופיר.

בפתיחה בכתובת המקומית, האפליקציה מייבאת מהדפדפן נתונים שנשמרו בעבר באותה כתובת. רשומות שכבר קיימות במסד מקבלות עדיפות. פתיחה ישירה של קובצי HTML משתמשת באחסון הדפדפן.

## עריכת הקוד

| קובץ | תוכן |
| --- | --- |
| `public/data.js` | תאריכי המסלול, פעילויות, סיכות, מעברים, חגים והערות |
| `public/route-lines.js` | תוואי כביש, מסילה ושיט לפי יום ומעבר |
| `public/app.js` | סינון, ממשק המסלול ועריכת פרטים |
| `server.cjs`, `state.cjs` ו־`public/trip-store.js` | השרת, מסד SQLite וחיבור הממשק למסד |
| `public/map.js` | שכבות מפה, תקריב, סיכות וקווים |
| `public/photos.js` ו־`public/photos/` | תמונות מקומיות וקישורים למקורותיהן |
| `public/index.html` ו־`public/style.css` | מבנה האפליקציה ועיצוב |

אחרי עריכת קוד בצד הדפדפן, רעננו את הדף. אחרי עריכת קוד בצד השרת, הפעילו את השרת מחדש.

## Private cloud deployment

- Node.js 22.13+ (24 LTS recommended), `npm ci`, then `npm start`.
- Set `NODE_ENV=production`, `DATABASE_URL` (CockroachDB PostgreSQL connection URI for a dedicated database with `sslmode=verify-full`), and `TRIP_AUTH_PASSWORD` (random password, at least 20 characters). Optional `TRIP_AUTH_USER` defaults to `trip`.
- Render provides `PORT` and `RENDER_EXTERNAL_URL`. For other hosts specify `TRIP_PUBLIC_ORIGIN` as the exact HTTPS origin. Set health check path to `/healthz`. No secret belongs in source or the browser.
- All application pages, files and state API require HTTP Basic authentication in hosted mode. HTTPS is required. Local mode remains bound to 127.0.0.1 and continues using SQLite by default.
- To transfer a previously used local planner, securely supply the cloud DATABASE_URL to a local shell and run `node import-local.cjs data/trip.sqlite`. Entries are validated, and existing cloud entries are not overwritten; no local file is changed. Browser-only edits remain in their original browser and need export/import if they were never saved to SQLite.
- Reload from another device to see shared saved changes. This is shared persistence, not live collaborative cursors or instant updates.
