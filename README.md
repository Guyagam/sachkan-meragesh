# שחקן מרגש ⚽

משחק ניחוש אגדות כדורגל (1990 → היום), באפליקציית אינטרנט שאפשר להתקין (PWA).
הרשמה עם אימייל וסיסמה, טבלת אלופים, ואתגר יומי.
חוקי המשחק, משפך הרמזים והניקוד: [GAME_DESIGN.md](GAME_DESIGN.md).
האפיון המלא: [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md).

## איך זה בנוי
```
דפדפן (React + Vite, אתר סטטי)
   │  מבקש פעולות: start / hint / guess / giveup / next
   ▼
Supabase Edge Function "game"   ← כל הלוגיקה והתשובות כאן, לא בדפדפן
   │  מנוע משותף (packages/engine): רמזים, חפיסה, ניקוד
   ▼
Postgres (פרופילים, שחקנים, משחקים, סיבובים, ניחושים) + Auth
```
הדפדפן לא מחזיק את המאגר ולא את התשובות. הניקוד, השעון והחפיסה מחושבים בשרת,
כך שאי אפשר לזייף ניקוד מהקונסולה.

```
client/                 React 18 + Vite
  public/                 manifest, service worker, אייקונים (התקנה כאפליקציה)
  src/api.js              קריאות לפונקציית השרת
  src/devMock.js          כלי פיתוח בלבד: ‏http://localhost:5173/?mock מריץ משחק בלי חשבון
  src/data/players.json   מאגר השחקנים (מקור האמת; נטען למסד הנתונים, לא לדפדפן)
  src/data/photos.json    כתובות תמונות מוויקיפדיה, נפתרות מראש
packages/engine/        המנוע המשותף ב-TypeScript, עם בדיקות
supabase/migrations/    סכמת מסד הנתונים ו-RLS
supabase/functions/     פונקציית השרת (game) והעתק של המנוע (_shared)
scripts/                כלי תחזוקה: תמונות, הזרעת מסד נתונים, סנכרון מנוע
.github/workflows/      בנייה ופרסום אוטומטי ל-GitHub Pages
```

## הרצה מקומית
```bash
cd client
npm install
cp .env.example .env.local   # ממלאים את כתובת הפרויקט והמפתח הציבורי של Supabase
npm run dev                  # http://localhost:5173
```
בדיקות המנוע: `cd packages/engine && npm install && npm test`

## פרסום
כל push ל-`master` בונה ומפרסם ל-GitHub Pages (`.github/workflows/pages.yml`).
המשתנים `VITE_SUPABASE_URL` ו-`VITE_SUPABASE_KEY` מוגדרים כ-variables של הריפו.
המפתח הוא ה-publishable key, שנועד להיות גלוי בדפדפן. אין להכניס לריפו את ה-secret key.

אחרי שינוי במנוע או בשרת:
```bash
node scripts/sync-engine.js   # מעתיק את המנוע לתיקיית הפונקציה
```
ואז פורסים מחדש את הפונקציה `game` (לוח הבקרה של Supabase, או `supabase functions deploy game`).

## התקנה כאפליקציה
בטלפון: פותחים את האתר בדפדפן ובוחרים "הוסף למסך הבית".
במחשב (Chrome/Edge): אייקון ההתקנה בשורת הכתובת.

## תקופות
שחקן משויך לתקופה אם לפחות 5 שנים מהקריירה שלו נופלות בה (או כל הקריירה, אם הייתה קצרה מכך).
`90s` (1990–2000), `00s` (2000–2010), `10s` (2010→), `all`.
כך שחקן שפרש ב-2011 לא מופיע בתקופה המודרנית.

## עריכת המאגר
עורכים את `client/src/data/players.json`. שדות:
`e/h` שם אנגלית/עברית · `nat` לאום · `pos` תפקיד · `b` שנת לידה · `r` שנת פרישה (0=פעיל) ·
`lg[]` ליגות · `cl[]` קבוצות · `num` מספר חולצה (0=אין רמז) · `f` עובדה ·
`w` כותרת ויקיפדיה (לשמות לא חד-משמעיים) · `y[start,end]` שנות קריירה ·
`t` דרגת קושי: 1 מוכר לכולם, 2 בינוני, 3 למביני עניין (קובע את המכפיל ואת הרכב החפיסה).

אחרי הוספת שחקנים:
```bash
node scripts/fetch-photos.js   # משלים תמונות
node scripts/seed-players.js   # מייצר supabase/seed.sql, ומריצים אותו במסד הנתונים
```
מי שלא נפתר צריך `w` מפורש: חיפוש חופשי בוויקיפדיה מחזיר לפעמים שחקן אחר,
ותמונה שגויה גרועה מאין תמונה. כרגע ל-701 מתוך 707 שחקנים יש תמונה.
