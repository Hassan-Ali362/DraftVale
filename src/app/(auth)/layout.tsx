import { Logo } from "@/components/brand/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-blue-soft px-4 py-10 sm:py-16">
      <main className="w-full max-w-[460px] rounded-[var(--radius-auth)] border border-[#dde4f3] bg-cotton px-6 pt-10 pb-9 shadow-[var(--cast-auth)] sm:px-10 sm:pt-11 sm:pb-10">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}
