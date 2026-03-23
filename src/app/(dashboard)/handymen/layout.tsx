import { Sidebar } from "@/app/components/dashboard/handymen/sidebar";
import { TopNav } from "@/app/components/dashboard/handymen/top-nav";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen bg-[#FAF7FF] md:bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <TopNav />
        <main className="flex-1 overflow-auto pb-24 md:pb-0">
          <div className="p-4 md:p-6 mb-safe">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
