import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Akses dinonaktifkan · SWM",
};

export default function BlockedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg px-6 py-16">
      <section className="w-full max-w-xl rounded-md border border-line bg-raised p-8 shadow-sm sm:p-10">
        <p className="font-mono text-xs uppercase tracking-widest text-muted">SWM Fill log</p>
        <h1 className="mt-4 text-3xl font-medium tracking-tight">
          Akses situs dinonaktifkan sementara
        </h1>
        <p className="mt-1 text-base text-muted">Access temporarily disabled</p>
        <div className="mt-6 flex flex-col gap-3 text-sm leading-relaxed">
          <p>Langganan eco Mirai untuk akun ini tertunggak, jadi akses ke aplikasi ditahan sementara.</p>
          <p className="text-muted">
            The eco Mirai subscription for this account is overdue, so access to the application is paused.
          </p>
          <p>Hubungi eco Mirai untuk memulihkan akses.</p>
          <p className="text-muted">Contact the eco Mirai administrator to restore access.</p>
        </div>
        <p className="mt-8 border-t border-line pt-4 text-sm text-muted">
          Setelah pembayaran dikonfirmasi, muat ulang halaman ini. / Once payment is confirmed, reload this page.
        </p>
      </section>
    </main>
  );
}
