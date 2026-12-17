// Next.js يعرّف أنواع *.module.css بس، مو ملفات CSS العادية.
// TypeScript 6 يفحص الـ side-effect imports افتراضياً (noUncheckedSideEffectImports)،
// فبدون هذا التعريف يطلع خطأ على: import "./globals.css"
declare module "*.css";
