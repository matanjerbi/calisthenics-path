# ⛰️ Calisthenics Path

אפליקציית אנדרואיד למסע קליסטניקס: 28 תחנות על הר תלת-ממדי, מהיסודות ועד Planche, Front lever, דגל אדם ומתח ביד אחת.

- **מסלול תלת-ממדי** – גוררים את ההר, נכנסים לכל תחנה.
- **תנאי מעבר** בכל תחנה – מסמנים "הצלחתי" והתחנה הבאה נפתחת.
- **אנימציה לכל תרגיל** + קישור להדגמה ביוטיוב, דגשי ביצוע וטעויות נפוצות.
- **אימונים מוכנים** לכל תחנה (A/B + שגרה יומית קצרה), נגן אימון עם טיימר ומנוחה.
- **מבחן מיקום**, היסטוריה ושיאים, תזכורות, גיבוי.

הסולמות והספים מבוססים על ה-Recommended Routine של r/bodyweightfitness, Overcoming Gravity ו-FitnessVolt.

## התקנה
הורידו את `CalisthenicsPath.apk` מה-[Release האחרון](../../releases/latest).

## פיתוח
```bash
npm install
npm run dev          # דפדפן
npm run build && npx cap sync android
```
ה-APK נבנה אוטומטית ב-GitHub Actions בכל push ל-main.
