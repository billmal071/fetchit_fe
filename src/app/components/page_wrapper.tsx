import Footer from "./landing_page/footer";
import Navbar from "./navbar";



export default function PageWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      {/* Navbar is position:fixed, so reserve its height below lg — otherwise the
          hero renders underneath it on phones and tablets. The compact bar is
          h-16 / sm:h-20. From lg the sections carry their own top offset
          (Hero's lg:mt-48), so no padding here or they get pushed twice. */}
      <main className="flex-1 pt-16 sm:pt-20 lg:pt-0">{children}</main>
      <Footer />
    </div>
  );
}
