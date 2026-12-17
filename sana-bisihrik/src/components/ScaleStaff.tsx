import type { ScaleNote } from "@/lib/types";
import { formatStep, layoutStaff } from "@/lib/scale";
import styles from "./ScaleStaff.module.css";

interface Props {
  scale: ScaleNote[];
  tonicNote: string;
  maqamName: string;
}

/* ===== القياسات (وحدات الـ viewBox) ===== */
const SP = 12; // المسافة بين خطوط المدرج
const STAFF_TOP = 84;
const STAFF_BOTTOM = STAFF_TOP + SP * 4;
const FIRST_X = 116;
const COL = 86;
const END_PAD = 58;
const NAME_Y = 30;
const BAND_TOP = 184; // شريط الأبعاد (مكان الـ TAB)
const BAND_GAP = 14;
const AR_Y = 252;
const SOL_Y = 274;
const HEIGHT = 292;

const noteY = (position: number) => STAFF_BOTTOM - position * (SP / 2);

/** مفتاح صول بخط واحد متصل — نفس روح شعار الدوائر */
const CLEF_PATH =
  "M15 32 C10 33 8 27 12 24 C17 21 23 26 21 32 C19 39 7 40 4 32 C1 24 9 17 15 11 C20 6 22 -1 20 -7 C19 -11 15 -12 13 -7 C11 -2 12 8 14 20 L18 48 C19 54 15 58 11 56 C8 54 8 50 12 49";

function Accidental({ value, x, y }: { value: number; x: number; y: number }) {
  const flat = "M0 -26 L0 6 C6 2 11 -3 9 -7 C7 -11 2 -8 0 -3";
  switch (value) {
    case -1:
      return <path d={flat} transform={`translate(${x} ${y})`} className={styles.accidental} />;
    case -0.5: // نصف بيمول: بيمول بشطبة
      return (
        <g transform={`translate(${x} ${y})`} className={styles.accidental}>
          <path d={flat} />
          <path d="M-4.5 -12 L5 -17" />
        </g>
      );
    case 1:
      return (
        <g transform={`translate(${x} ${y})`} className={styles.accidental}>
          <path d="M-2.5 -14 L-2.5 13 M2.5 -13 L2.5 14" />
          <path d="M-6 -3 L6 -7 M-6 6 L6 2" className={styles.accBar} />
        </g>
      );
    case 0.5: // نصف دييز: خط عمودي واحد
      return (
        <g transform={`translate(${x} ${y})`} className={styles.accidental}>
          <path d="M0 -13 L0 13" />
          <path d="M-5 -3 L5 -7 M-5 6 L5 2" className={styles.accBar} />
        </g>
      );
    case 0:
      return null;
    default:
      return (
        <text x={x} y={y + 5} textAnchor="middle" className={styles.accText}>
          {value > 0 ? "𝄪" : "𝄫"}
        </text>
      );
  }
}

function stepClass(step: number) {
  if (step % 1 !== 0) return styles.stepQuarter; // ¾ أو 1¼ — ربع تون
  if (step === 1) return styles.stepHalf;
  if (step >= 3) return styles.stepWide;
  return "";
}

export default function ScaleStaff({ scale, tonicNote, maqamName }: Props) {
  const { notes, octaveMark } = layoutStaff(tonicNote, scale);
  const width = FIRST_X + (scale.length - 1) * COL + END_PAD;
  const colX = (i: number) => FIRST_X + i * COL;
  const last = scale.length - 1;

  return (
    <div className={styles.scroller}>
      <svg
        viewBox={`0 0 ${width} ${HEIGHT}`}
        className={styles.svg}
        style={{ maxWidth: width * 1.45, direction: "ltr" }}
        role="img"
        aria-labelledby="staff-title"
      >
        <title id="staff-title">
          {`سلّم ${maqamName}: ${scale.map((n) => `${n.arabic} (${n.western})`).join("، ")}`}
        </title>

        {/* خطوط المدرج */}
        <g className={styles.staffLines}>
          {[0, 1, 2, 3, 4].map((l) => (
            <line key={l} x1={0} x2={width} y1={STAFF_TOP + l * SP} y2={STAFF_TOP + l * SP} />
          ))}
          <line x1={0.75} x2={0.75} y1={STAFF_TOP} y2={STAFF_BOTTOM} />
          <line x1={width - 9} x2={width - 9} y1={STAFF_TOP} y2={STAFF_BOTTOM} />
        </g>
        <rect
          x={width - 5}
          y={STAFF_TOP}
          width={5}
          height={SP * 4}
          className={styles.finalBar}
        />

        {/* المفتاح */}
        <path
          d={CLEF_PATH}
          transform={`translate(22 ${STAFF_TOP}) scale(${SP / 10})`}
          className={styles.clef}
          pathLength={1}
        />
        {octaveMark !== 0 && (
          <text
            x={22 + 13 * (SP / 10)}
            y={octaveMark > 0 ? STAFF_BOTTOM + 40 : STAFF_TOP - 22}
            textAnchor="middle"
            className={styles.octaveMark}
          >
            {Math.abs(octaveMark)}
          </text>
        )}

        {/* شريط الأبعاد — مكان الـ TAB */}
        <g className={styles.bandLines}>
          {[0, 1, 2].map((l) => (
            <line
              key={l}
              x1={0}
              x2={width}
              y1={BAND_TOP + l * BAND_GAP}
              y2={BAND_TOP + l * BAND_GAP}
            />
          ))}
          <line x1={0.75} x2={0.75} y1={BAND_TOP} y2={BAND_TOP + BAND_GAP * 2} />
          <line x1={width - 0.75} x2={width - 0.75} y1={BAND_TOP} y2={BAND_TOP + BAND_GAP * 2} />
        </g>
        <text x={50} y={BAND_TOP + BAND_GAP + 5} textAnchor="middle" className={styles.bandLabel}>
          الأبعاد
        </text>

        {/* النغمات */}
        {scale.map((n, i) => {
          const { position, accidental } = notes[i];
          const x = colX(i);
          const y = noteY(position);
          const isTonic = i === 0 || i === last;
          const isQuarter = accidental % 1 !== 0;
          const stemUp = position < 4;
          const ledgers: number[] = [];
          for (let q = -2; q >= position; q -= 2) ledgers.push(q);
          for (let q = 10; q <= position; q += 2) ledgers.push(q);

          return (
            <g
              key={i}
              className={`${styles.col} ${isTonic ? styles.tonic : ""} ${isQuarter ? styles.quarter : ""}`}
              style={{ animationDelay: `${150 + i * 70}ms` }}
            >
              <rect
                x={x - COL / 2 + 6}
                y={6}
                width={COL - 12}
                height={HEIGHT - 12}
                rx={14}
                className={styles.colBg}
              />
              <text x={x} y={NAME_Y} textAnchor="middle" className={styles.western}>
                {n.western}
              </text>

              {ledgers.map((q) => (
                <line
                  key={q}
                  x1={x - 12}
                  x2={x + 12}
                  y1={noteY(q)}
                  y2={noteY(q)}
                  className={styles.ledger}
                />
              ))}

              <Accidental value={accidental} x={x - 21} y={y} />

              <line
                x1={stemUp ? x + 6.4 : x - 6.4}
                x2={stemUp ? x + 6.4 : x - 6.4}
                y1={stemUp ? y - 1 : y + 1}
                y2={stemUp ? y - SP * 3.5 : y + SP * 3.5}
                className={styles.stem}
              />
              <ellipse
                cx={x}
                cy={y}
                rx={7.4}
                ry={5.3}
                transform={`rotate(-20 ${x} ${y})`}
                className={styles.head}
              />

              <text x={x} y={AR_Y} textAnchor="middle" className={styles.arabic}>
                {n.arabic}
              </text>
              <text x={x} y={SOL_Y} textAnchor="middle" className={styles.solfege}>
                {n.solfege}
              </text>
            </g>
          );
        })}

        {/* الأبعاد بين النغمات */}
        {scale.map((n, i) =>
          n.step === null ? null : (
            <g key={`s${i}`} className={`${styles.stepGroup} ${stepClass(n.step)}`}>
              <rect
                x={colX(i) - COL / 2 - 17}
                y={BAND_TOP + BAND_GAP - 11}
                width={34}
                height={22}
                rx={11}
                className={styles.stepPill}
              />
              <text
                x={colX(i) - COL / 2}
                y={BAND_TOP + BAND_GAP + 5}
                textAnchor="middle"
                className={styles.stepText}
              >
                {formatStep(n.step)}
              </text>
            </g>
          ),
        )}
      </svg>

      <ul className={styles.legend}>
        <li>
          <span className={`${styles.swatch} ${styles.swatchTonic}`} /> القرار والجواب
        </li>
        <li>
          <span className={`${styles.swatch} ${styles.swatchQuarter}`} /> ربع تون
        </li>
        <li>الأبعاد بالتون: 1 = تون كامل · ½ = نصف تون</li>
      </ul>
    </div>
  );
}
