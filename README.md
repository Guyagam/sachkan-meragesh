# שחקן מרגש ⚽ — Full-Stack Edition

משחק ניחוש אגדות כדורגל (1990 → היום) — React + Node.js + SQLite.
הלוגיקה רצה בשרת: הלקוח לעולם לא מקבל את התשובה לפני סוף הסיבוב, אז אי אפשר לרמות דרך DevTools.

## מבנה
```
server/            Node.js + Express + better-sqlite3
  data/players.json   מאגר 510 שחקנים (מקור האמת)
  src/db.js           סכמה: players, player_leagues, player_clubs
  src/seed.js         זריעת ה-DB מה-JSON
  src/game.js         סיבובים, רמזים, ניקוד, תקופות
  src/index.js        REST API + הגשת הקליינט הבנוי
client/            React 18 + Vite
  src/components/     StartScreen, GameScreen, Sticker, Board, GuessDock
  src/hooks/useSound  אפקטים קוליים ב-WebAudio (בלי קבצי אודיו)
```

## הרצה מקומית
```bash
# טרמינל 1 — שרת
cd server
npm install
npm run seed        # יוצר server/data/game.db
npm start           # http://localhost:3001

# טרמינל 2 — קליינט (פיתוח עם hot reload)
cd client
npm install
npm run dev         # http://localhost:5173 (פרוקסי אוטומטי ל-API)
```

## פרודקשן
```bash
cd client && npm run build     # יוצר client/dist
cd ../server && npm start      # השרת מגיש גם את ה-API וגם את האתר
```
דיפלוי מומלץ: Render / Railway / Fly.io — שירות web אחד שמריץ
`npm install && npm run seed && npm start` בתיקיית server אחרי בניית client.
(עדכנו את פקודת ה-build של הפלטפורמה ל: `cd client && npm i && npm run build && cd ../server && npm i && npm run seed`)

## API
| Method | Path                    | תיאור |
|--------|-------------------------|--------|
| GET    | /api/eras               | תקופות + כמות שחקנים בכל אחת |
| POST   | /api/round              | פתיחת סיבוב `{era, exclude[]}` → רמז ראשון חינם |
| POST   | /api/round/:id/hint     | רמז נוסף (מוריד מהשווי, רצפה 10) |
| POST   | /api/round/:id/guess    | ניחוש `{name}` (שגוי = ‎−10) |
| POST   | /api/round/:id/reveal   | ויתור וחשיפת השחקן |
| GET    | /api/suggest?q=&era=    | השלמה אוטומטית (שמות בלבד) |
| GET    | /api/players/:id/photo  | תמונה מוויקיפדיה, נשמרת ב-cache ב-DB |

## תקופות
שחקן משויך לפי חפיפת שנות הקריירה שלו עם החלון: `90s` (1990–2000), `00s` (2000–2010), `10s` (2010→), `all`.
מסי, למשל, מופיע גם ב-00s וגם ב-10s — כי שיחק בשתיהן.

## עריכת המאגר
עורכים את `server/data/players.json` ומריצים `npm run seed` מחדש. שדות:
`e/h` שם אנגלית/עברית · `nat` לאום · `pos` תפקיד · `b` שנת לידה · `r` שנת פרישה (0=פעיל) ·
`lg[]` ליגות · `cl[]` קבוצות · `num` מספר חולצה (0=אין רמז) · `f` עובדה · `w` כותרת ויקיפדיה (לשמות לא חד-משמעיים) · `y[start,end]` שנות קריירה.
