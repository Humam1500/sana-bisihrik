import type { Metadata } from "next";
import Header from "@/components/Header";
import { TransitionLink } from "@/components/PageTransition";
import { ACTIVE_MAQAMAT, MAQAMAT } from "@/lib/maqamat";
import { PIPELINE, stageNumber } from "@/lib/pipeline";
import pageStyles from "../page.module.css";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "عن المشروع — صنع بسحرك",
  description: "ما هو «صُنع بسحرك»، وكيف تستخدمه، ولماذا سُمّي بهذا الاسم.",
};

const STEPS = [
  {
    title: "أسمِعنا اللحن",
    text: "ارفع ملفاً صوتياً (MP3 أو WAV أو غيرها، حتى 20 ميغابايت) أو اسحبه إلى المربع، أو سجّل مباشرة من المايك.",
  },
  {
    title: "تابع التحليل",
    text: "تدور الدائرة على مراحل التحليل واحدة تلو الأخرى: تنظيف الصوت، تتبّع النغمة، تصنيف المقام، ثم تحديد القرار.",
  },
  {
    title: "اقرأ النتيجة",
    text: "يضيء حرف المقام في الدائرة، وتظهر طبقة القرار ونسبة ثقة النموذج واحتمالات المقامات الأخرى.",
  },
  {
    title: "تأمّل السلّم",
    text: "يُرسم السلّم على المدرج الموسيقي بأسماء درجاته العربية والغربية، مع الأبعاد بين كل درجتين، وأرباع التون مميّزة بلونها.",
  },
];

const TIPS = [
  "تسجيل واضح بصوت أو آلة واحدة يعطي أدق نتيجة.",
  "اجعل اللحن ينتهي على القرار — فالنظام يستدلّ على القرار من خاتمة اللحن.",
];

const listFormatter = new Intl.ListFormat("ar", { type: "conjunction" });

/* ===== دائرة الحروف — نفس شكل الشعار ودائرة الصفحة الرئيسية ===== */
const C = 210;
const R_LETTERS = 158;

function LettersEmblem() {
  return (
    <svg viewBox="0 0 420 420" className={styles.emblem} aria-hidden="true">
      <circle cx={C} cy={C} r={198} className={styles.ringOuter} />
      <circle cx={C} cy={C} r={R_LETTERS} className={styles.ringTrack} />
      <circle cx={C} cy={C} r={124} className={styles.ringDashed} />
      <circle cx={C} cy={C} r={92} className={styles.core} />

      {/* الشعار بالمنتصف */}
      <g className={styles.logo}>
        <circle cx={C} cy={C} r={46} className={styles.logoRing} />
        <circle cx={C} cy={C} r={28} className={styles.logoDashed} />
        <circle cx={C} cy={C} r={7} className={styles.logoDot} />
      </g>

      {MAQAMAT.map((m, i) => {
        // نفس ترتيب الدائرة بالرئيسية: ص فوق، وبعكس عقارب الساعة
        const a = ((-90 - i * 45) * Math.PI) / 180;
        const x = C + R_LETTERS * Math.cos(a);
        const y = C + R_LETTERS * Math.sin(a);
        return (
          <g
            key={m.id}
            className={`${styles.node} ${m.active ? styles.nodeActive : ""}`}
            style={{ animationDelay: `${250 + i * 70}ms` }}
          >
            <circle cx={x} cy={y} r={27} className={styles.nodeCircle} />
            <text x={x} y={y + 10} textAnchor="middle" className={styles.nodeLetter}>
              {m.letter}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function About() {
  const activeNames = listFormatter.format(ACTIVE_MAQAMAT.map((m) => m.name));

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.container}>
        <Header current="about" />

        <main className={styles.main}>
          {/* ===== المقدمة ===== */}
          <section className={`${styles.hero} ${styles.enter}`} aria-labelledby="about-title">
            <div className={styles.heroText}>
              <p className={pageStyles.eyebrow}>عن المشروع</p>
              <h1 id="about-title" className={pageStyles.title}>
                ثمانية حروف،
                <br />
                ثمانية مقامات
              </h1>
              <p className={pageStyles.lead}>
                «صُنع بسحرك» نظامٌ يتعرّف على المقامات العربية من التسجيل الصوتي. يستمع إلى اللحن —
                غناءً كان أو عزفاً — فيستخرج منه مسار النغمة، ويصنّف المقام بنموذج تعلّم عميق، ثم
                يحدد طبقة القرار ويرسم السلّم كاملاً على المدرج الموسيقي.
              </p>
              <p className={styles.activeNote}>
                <span className={styles.dot} />
                المقامات المفعّلة حالياً: <strong>{activeNames}</strong>
              </p>
            </div>
            <div className={styles.heroArt}>
              <LettersEmblem />
            </div>
          </section>

          {/* ===== كيف يعمل ===== */}
          <section className={`${styles.section} ${styles.enter}`} aria-labelledby="pipeline-title">
            <header className={styles.sectionHead}>
              <p className={pageStyles.eyebrow}>من الصوت إلى المقام</p>
              <h2 id="pipeline-title" className={styles.sectionTitle}>
                كيف يعمل
              </h2>
            </header>
            <ol className={styles.pipeline}>
              {PIPELINE.map((s, i) => (
                <li key={s.id} className={styles.pipeItem}>
                  <span className={styles.pipeNode}>{stageNumber(i)}</span>
                  <span className={styles.pipeTitle}>{s.title}</span>
                  <span className={styles.pipeOut}>{s.output}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* ===== طريقة الاستخدام ===== */}
          <section className={`${styles.section} ${styles.enter}`} aria-labelledby="usage-title">
            <header className={styles.sectionHead}>
              <p className={pageStyles.eyebrow}>أربع خطوات</p>
              <h2 id="usage-title" className={styles.sectionTitle}>
                طريقة الاستخدام
              </h2>
            </header>
            <ol className={styles.steps}>
              {STEPS.map((s, i) => (
                <li key={s.title} className={styles.step}>
                  <span className={styles.stepNode}>{i + 1}</span>
                  <h3 className={styles.stepTitle}>{s.title}</h3>
                  <p className={styles.stepText}>{s.text}</p>
                </li>
              ))}
            </ol>
            <ul className={styles.tips}>
              {TIPS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>

          {/* ===== سبب التسمية ===== */}
          <section className={`${styles.section} ${styles.enter}`} aria-labelledby="name-title">
            <header className={styles.sectionHead}>
              <p className={pageStyles.eyebrow}>سبب التسمية</p>
              <h2 id="name-title" className={styles.sectionTitle}>
                لماذا «صُنع بسحرك»؟
              </h2>
            </header>
            <p className={styles.body}>
              «صُنع بسحرك» عبارةٌ يحفظ بها دارسو الموسيقى العربية المقامات الرئيسية الثمانية: كل حرف
              من حروفها هو أول حرف من اسم مقام.
            </p>
            <ul className={styles.letters}>
              {MAQAMAT.map((m, i) => (
                <li
                  key={m.id}
                  className={`${styles.letter} ${m.active ? styles.letterActive : ""}`}
                  style={{ animationDelay: `${400 + i * 60}ms` }}
                >
                  <span className={styles.glyph}>{m.letter}</span>
                  <span className={styles.letterName}>{m.name}</span>
                </li>
              ))}
            </ul>
            <p className={styles.body}>
              وللاسم معنى ثانٍ: اللحن الذي تُسمِعنا إياه <em>صُنع بسحرك</em> أنت — بصوتك أو بآلتك —
              والنظام يقرأ ذلك السحر ويعيده إليك مقاماً وقراراً وسلّماً. لذلك صارت الحروف الثمانية
              دائرةً في قلب الواجهة، يضيء منها حرف المقام الذي جاء منه لحنك.
            </p>
            <div className={styles.legend}>
              <span className={styles.legendItem}>
                <span className={`${styles.legendDot} ${styles.legendActive}`} /> مفعّل
              </span>
              <span className={styles.legendItem}>
                <span className={styles.legendDot} /> قريباً
              </span>
            </div>
          </section>

          <div className={`${styles.cta} ${styles.enter}`}>
            <p className={styles.ctaText}>جاهز تسمعنا لحنك؟</p>
            <TransitionLink href="/#analyze" className={styles.ctaButton}>
              جرّب الآن
            </TransitionLink>
          </div>
        </main>
      </div>
    </div>
  );
}
