import Image from "next/image";
import { Logo } from "@/components/brand/logo";
import editorShot from "../../../public/product/editor.png";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <main className="flex flex-col bg-paper px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[22.5rem]">{children}</div>
        </div>
        <p className="text-xs text-ink-3">DraftVale, built for the Ajaia product engineering assessment.</p>
      </main>

      <aside className="desk relative hidden overflow-hidden border-l border-rule lg:flex lg:flex-col lg:justify-center">
        <div className="relative mx-auto w-full max-w-[44rem] px-14">
          <h2 className="max-w-[16ch] text-[2.5rem] leading-[1.05] text-ink">Every draft, right where you left it.</h2>
          <p className="mt-4 max-w-[38ch] text-ink-2">
            Write, import and share documents. Every word saves as you type.
          </p>
          <figure className="mt-12 -mr-40">
            <div className="stock overflow-hidden rounded-[var(--radius-stock)] p-2">
              <Image
                src={editorShot}
                alt="The DraftVale editor with a formatted planning document"
                className="rounded-[4px]"
                sizes="(min-width: 1024px) 50vw, 0px"
                priority
              />
            </div>
          </figure>
        </div>
      </aside>
    </div>
  );
}
