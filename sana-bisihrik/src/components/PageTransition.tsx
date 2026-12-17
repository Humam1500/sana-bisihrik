"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ComponentProps,
  type MouseEvent,
} from "react";

type Navigate = (href: string, origin?: { x: number; y: number }) => void;

interface TransitionApi {
  navigate: Navigate;
  /** يجهّز الصفحة قبل الضغط حتى ما يتأخر الانتقال */
  warm: (href: string) => void;
}

const TransitionContext = createContext<TransitionApi | null>(null);

/** أقصى انتظار لرسم الصفحة الجديدة (المتصفح نفسه يلغي الانتقال بعد ~4 ثواني) */
const MAX_WAIT_MS = 3500;

/**
 * الانتقال بين الصفحات بالـ View Transitions API:
 * الصفحة الجديدة تنكشف بدائرة تتوسع من مكان الضغطة — نفس دوائر الشعار.
 * إذا المستخدم طافي الأنميشن بالنظام: تلاشي هادئ بدل الدائرة.
 * المتصفحات اللي ما تدعمها تنتقل عادي.
 */
export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const finish = useRef<(() => void) | null>(null);
  const warmed = useRef(new Set<string>());

  // الصفحة الجديدة انرسمت — نكمّل الانتقال.
  // (لا تستخدم requestAnimationFrame هنا: المتصفح يوقف الرسم أثناء تجهيز الانتقال
  //  فما ينفّذ إلا بعد انتهاء المهلة)
  useEffect(() => {
    finish.current?.();
    finish.current = null;
  }, [pathname]);

  const warm = useCallback(
    (href: string) => {
      const path = new URL(href, window.location.href).pathname;
      if (warmed.current.has(path) || path === window.location.pathname) return;
      warmed.current.add(path);
      router.prefetch(path);
      // بوضع التطوير Next ما يسوي prefetch ويترجم الصفحة أول مرة تنطلب،
      // فنطلبها مسبقاً حتى لا يضيع الانتقال بانتظار الترجمة
      if (process.env.NODE_ENV === "development") {
        fetch(path, { priority: "low" } as RequestInit).catch(() => {});
      }
    },
    [router],
  );

  const navigate = useCallback<Navigate>(
    (href, origin) => {
      const target = new URL(href, window.location.href);
      const samePage = target.pathname === window.location.pathname;

      if (samePage || typeof document.startViewTransition !== "function") {
        router.push(href);
        return;
      }

      const root = document.documentElement;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      root.dataset.vt = reduced ? "fade" : "reveal";
      root.style.setProperty("--vt-x", `${origin?.x ?? window.innerWidth / 2}px`);
      root.style.setProperty("--vt-y", `${origin?.y ?? window.innerHeight / 2}px`);

      const transition = document.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
              finish.current = null;
              resolve();
            }, MAX_WAIT_MS);
            finish.current = () => {
              clearTimeout(timer);
              resolve();
            };
            router.push(href);
          }),
      );
      transition.finished.finally(() => {
        delete root.dataset.vt;
        root.style.removeProperty("--vt-x");
        root.style.removeProperty("--vt-y");
      });
    },
    [router],
  );

  // نجهّز الصفحتين من البداية
  useEffect(() => {
    const id = setTimeout(() => {
      warm("/");
      warm("/about");
    }, 1500);
    return () => clearTimeout(id);
  }, [warm]);

  return (
    <TransitionContext.Provider value={{ navigate, warm }}>{children}</TransitionContext.Provider>
  );
}

/** رابط داخلي ينتقل بأنميشن */
export function TransitionLink({
  href,
  onClick,
  onPointerEnter,
  onFocus,
  ...rest
}: ComponentProps<typeof Link> & { href: string }) {
  const api = useContext(TransitionContext);

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (!api || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    // detail = 0 يعني الضغط من الكيبورد — نبدأ من نص الشاشة
    api.navigate(href, e.detail === 0 ? undefined : { x: e.clientX, y: e.clientY });
  };

  return (
    <Link
      href={href}
      onClick={handleClick}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        api?.warm(href);
      }}
      onFocus={(e) => {
        onFocus?.(e);
        api?.warm(href);
      }}
      {...rest}
    />
  );
}
